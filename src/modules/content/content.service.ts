import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, QueryFilter, Types } from 'mongoose';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { escapedSearch, paginate } from '../../common/utils/paginate';
import { DoctorStatus } from '../../enums/doctor-status.enum';
import { UserStatus } from '../../enums/user-status.enum';
import { Doctor } from '../doctors/schemas/doctor.schema';
import { User } from '../users/schemas/user.schema';
import {
  ContentQueryDto,
  CreateArticleDto,
  CreateContactDto,
  CreateOrderDto,
  PublicArticleQueryDto,
  UpdateArticleDto,
  UpdateMediaDto,
  UpdateOrderDto,
} from './content.dto';
import {
  Article,
  ArticleDocument,
  AuditEvent,
  Contact,
  Media,
  Order,
} from './content.schemas';

export interface IncomingImage {
  buffer: Buffer;
  originalname: string;
  mimetype: string;
  size: number;
}

export function imageType(data: Buffer): { mime: string; extension: string } {
  if (
    data.length >= 8 &&
    data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  )
    return { mime: 'image/png', extension: 'png' };
  if (data.length >= 3 && data[0] === 255 && data[1] === 216 && data[2] === 255)
    return { mime: 'image/jpeg', extension: 'jpg' };
  if (
    data.length >= 12 &&
    data.toString('ascii', 0, 4) === 'RIFF' &&
    data.toString('ascii', 8, 12) === 'WEBP'
  )
    return { mime: 'image/webp', extension: 'webp' };
  if (
    data.length >= 6 &&
    ['GIF87a', 'GIF89a'].includes(data.toString('ascii', 0, 6))
  )
    return { mime: 'image/gif', extension: 'gif' };
  throw new BadRequestException(
    'Only PNG, JPEG, WebP and GIF images are supported',
  );
}

@Injectable()
export class ContentService {
  constructor(
    @InjectModel(Article.name)
    private readonly articles: Model<Article>,
    @InjectModel(Media.name) private readonly media: Model<Media>,
    @InjectModel(Contact.name)
    private readonly contacts: Model<Contact>,
    @InjectModel(Order.name) private readonly orders: Model<Order>,
    @InjectModel(AuditEvent.name) private readonly audit: Model<AuditEvent>,
    @InjectModel(User.name) private readonly users: Model<User>,
    @InjectModel(Doctor.name) private readonly doctors: Model<Doctor>,
  ) {}
  listArticles(query: ContentQueryDto) {
    const filter: QueryFilter<Article> = {
      deletedAt: { $exists: false },
    };
    if (query.search) filter.title = escapedSearch(query.search);
    if (query.status) filter.status = query.status;
    if (query.category) filter.categoryName = query.category;
    if (query.author) filter.authorName = escapedSearch(query.author);
    if (query.dateFrom || query.dateTo)
      filter.createdAt = {
        ...(query.dateFrom ? { $gte: new Date(query.dateFrom) } : {}),
        ...(query.dateTo
          ? { $lt: new Date(new Date(query.dateTo).getTime() + 86400000) }
          : {}),
      };
    return paginate(this.articles, query, filter);
  }
  private publicArticle(article: ArticleDocument, includeContent = false) {
    return {
      id: article._id.toString(),
      slug: article.slug,
      title: article.title,
      excerpt: article.excerpt ?? '',
      author: article.authorName,
      featuredImage: article.featuredImage,
      tags: article.tags,
      publishedAt: article.publishedAt?.toISOString(),
      ...(includeContent ? { content: article.content } : {}),
    };
  }
  async listPublishedArticles(query: PublicArticleQueryDto) {
    const paging = Object.assign(new ContentQueryDto(), query, {
      sortBy: 'publishedAt',
      sortOrder: 'desc',
    });
    const page = await paginate(this.articles, paging, {
      status: 'published',
      deletedAt: { $exists: false },
      publishedAt: { $lte: new Date() },
      ...(query.search ? { title: escapedSearch(query.search) } : {}),
    });
    return {
      ...page,
      data: page.data.map((article) => this.publicArticle(article)),
    };
  }
  async getPublishedArticle(id: string) {
    const article = await this.articles.findOne({
      _id: id,
      status: 'published',
      deletedAt: { $exists: false },
      publishedAt: { $lte: new Date() },
    });
    if (!article) throw new NotFoundException('Article not found');
    return this.publicArticle(article, true);
  }
  async createArticle(dto: CreateArticleDto, actor: AuthenticatedUser) {
    return this.articles.create({
      ...dto,
      authorId: actor.id,
      authorName: dto.authorName || actor.name,
      ...(dto.status === 'published' ? { publishedAt: new Date() } : {}),
    });
  }
  async updateArticle(id: string, dto: UpdateArticleDto) {
    const article = await this.articles.findOneAndUpdate(
      { _id: id, deletedAt: { $exists: false } },
      {
        $set: {
          ...dto,
          ...(dto.status === 'published' ? { publishedAt: new Date() } : {}),
        },
      },
      { returnDocument: 'after', runValidators: true },
    );
    if (!article) throw new NotFoundException('Article not found');
    return article;
  }
  async deleteArticle(id: string) {
    const result = await this.articles.findOneAndUpdate(
      { _id: id, deletedAt: { $exists: false } },
      { $set: { deletedAt: new Date(), status: 'archived' } },
      { returnDocument: 'after' },
    );
    if (!result) throw new NotFoundException('Article not found');
  }
  listMedia(query: ContentQueryDto) {
    const filter: QueryFilter<Media> = {
      deletedAt: { $exists: false },
    };
    if (query.search) filter.originalName = escapedSearch(query.search);
    if (query.category) filter.category = query.category;
    return paginate(this.media, query, filter);
  }
  async uploadImage(file: IncomingImage | undefined, actor: AuthenticatedUser) {
    if (
      !file ||
      !Buffer.isBuffer(file.buffer) ||
      file.buffer.length > 5 * 1024 * 1024 ||
      file.originalname.length > 255
    )
      throw new BadRequestException('A valid image up to 5 MB is required');
    const type = imageType(file.buffer);
    if (file.mimetype !== type.mime)
      throw new BadRequestException(
        'Image MIME type does not match its contents',
      );
    const safeOriginalName = Array.from(
      file.originalname.replace(/\\/g, '/').split('/').pop()!,
    )
      .filter((ch) => ch.charCodeAt(0) >= 32 && ch.charCodeAt(0) !== 127)
      .join('')
      .slice(0, 255);
    const id = new Types.ObjectId(),
      url = `/api/v1/images/${id.toString()}/file`;
    return this.media.create({
      _id: id,
      filename: `${id.toString()}.${type.extension}`,
      originalName: safeOriginalName || `${id.toString()}.${type.extension}`,
      mimeType: type.mime,
      size: file.buffer.length,
      data: file.buffer,
      url,
      thumbnailUrl: url,
      uploadedBy: actor.id,
      uploaderName: actor.name,
      category: 'general',
    });
  }
  async imageFile(id: string) {
    const file = await this.media
      .findOne({ _id: id, deletedAt: { $exists: false } })
      .select('+data');
    if (!file) throw new NotFoundException('Image not found');
    return file;
  }
  async updateImage(id: string, dto: UpdateMediaDto) {
    const image = await this.media.findOneAndUpdate(
      { _id: id, deletedAt: { $exists: false } },
      { $set: dto },
      { returnDocument: 'after', runValidators: true },
    );
    if (!image) throw new NotFoundException('Image not found');
    return image;
  }
  async deleteImage(id: string) {
    const image = await this.media.findOneAndUpdate(
      { _id: id, deletedAt: { $exists: false } },
      { $set: { deletedAt: new Date() } },
      { returnDocument: 'after' },
    );
    if (!image) throw new NotFoundException('Image not found');
  }
  createContact(dto: CreateContactDto) {
    return this.contacts.create(dto);
  }
  listContacts(query: ContentQueryDto) {
    return paginate(
      this.contacts,
      query,
      query.search ? { name: escapedSearch(query.search) } : {},
    );
  }
  listAudit(query: ContentQueryDto) {
    const filter: QueryFilter<AuditEvent> = {};
    for (const key of ['level', 'action', 'entity', 'userRole'] as const)
      if (query[key]) filter[key] = query[key];
    if (query.dateFrom || query.dateTo)
      filter.createdAt = {
        ...(query.dateFrom ? { $gte: new Date(query.dateFrom) } : {}),
        ...(query.dateTo
          ? { $lt: new Date(new Date(query.dateTo).getTime() + 86400000) }
          : {}),
      };
    if (query.search)
      filter.$or = [
        { message: escapedSearch(query.search) },
        { userName: escapedSearch(query.search) },
      ];
    return paginate(this.audit, query, filter);
  }
  listOrders(query: ContentQueryDto) {
    const filter: QueryFilter<Order> = {
      deletedAt: { $exists: false },
    };
    if (query.status) filter.status = query.status;
    if (query.search) filter.patientName = escapedSearch(query.search);
    if (query.type) filter.type = query.type;
    if (query.paymentStatus) filter.paymentStatus = query.paymentStatus;
    if (query.dateFrom || query.dateTo)
      filter.createdAt = {
        ...(query.dateFrom ? { $gte: new Date(query.dateFrom) } : {}),
        ...(query.dateTo
          ? { $lt: new Date(new Date(query.dateTo).getTime() + 86400000) }
          : {}),
      };
    return paginate(this.orders, query, filter);
  }
  countOrders() {
    return this.orders.countDocuments({ deletedAt: { $exists: false } });
  }
  async getOrder(id: string) {
    const order = await this.orders.findOne({
      _id: id,
      deletedAt: { $exists: false },
    });
    if (!order) throw new NotFoundException('Order not found');
    return order;
  }
  private async orderData(dto: CreateOrderDto) {
    const patient = await this.users.findOne({
      _id: dto.patientId,
      status: UserStatus.ACTIVE,
      deletedAt: { $exists: false },
    });
    if (!patient)
      throw new BadRequestException('An active patient is required');
    const doctor = dto.doctorId
      ? await this.doctors.findOne({
          _id: dto.doctorId,
          status: DoctorStatus.ACTIVE,
          deletedAt: { $exists: false },
        })
      : null;
    if (dto.doctorId && !doctor)
      throw new BadRequestException('An active doctor is required');
    const items = dto.items.map((item) => ({
      ...item,
      id: item.id ?? new Types.ObjectId().toString(),
      total: Math.round(item.quantity * item.price * 100) / 100,
    }));
    return {
      ...dto,
      patientName: patient.name,
      doctorName: doctor?.name,
      items,
      totalAmount:
        Math.round(items.reduce((total, item) => total + item.total, 0) * 100) /
        100,
    };
  }
  async createOrder(dto: CreateOrderDto) {
    return this.orders.create(await this.orderData(dto));
  }
  async updateOrder(id: string, dto: UpdateOrderDto) {
    const existing = await this.getOrder(id);
    if (['completed', 'cancelled'].includes(existing.status))
      throw new BadRequestException('Historical orders cannot be modified');
    if (dto.status === 'pending' && existing.status !== 'pending')
      throw new BadRequestException('Invalid order status transition');
    const data = await this.orderData({
      ...dto,
      patientId: dto.patientId ?? existing.patientId.toString(),
      doctorId: dto.doctorId ?? existing.doctorId?.toString(),
      type: dto.type ?? existing.type,
      items: dto.items ?? existing.items,
    });
    const result = await this.orders.findOneAndUpdate(
      {
        _id: id,
        status: existing.status,
        updatedAt: existing.updatedAt,
        deletedAt: { $exists: false },
      },
      { $set: data },
      { returnDocument: 'after', runValidators: true },
    );
    if (!result)
      throw new BadRequestException('Order changed; reload before retrying');
    return result;
  }
  async deleteOrder(id: string) {
    await this.getOrder(id);
    await this.orders.updateOne(
      { _id: id },
      { $set: { deletedAt: new Date() } },
    );
  }
}
