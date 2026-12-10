import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
  Query,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ContentService, IncomingImage } from './content.service';
import {
  ContentQueryDto,
  PublicArticleQueryDto,
  CreateArticleDto,
  CreateContactDto,
  CreateOrderDto,
  OrderStatusDto,
  UpdateArticleDto,
  UpdateMediaDto,
  UpdateOrderDto,
} from './content.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../../enums/user-role.enum';
import { ObjectIdValidationPipe } from '../../common/pipes/object-id-validation.pipe';
import { GetUser } from '../../common/decorators/get-user.decorator';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { AuthRateLimitGuard } from '../auth/guards/auth-rate-limit.guard';
import { ApiPageResponse } from '../../common/openapi';
import { ApiOkResponse } from '@nestjs/swagger';

@Controller('news')
export class PublishedArticlesController {
  constructor(private readonly content: ContentService) {}
  @Get() @ApiPageResponse() list(@Query() query: PublicArticleQueryDto) {
    return this.content.listPublishedArticles(query);
  }
  @Get(':id') get(@Param('id', ObjectIdValidationPipe) id: string) {
    return this.content.getPublishedArticle(id);
  }
}

@Controller('articles')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class ArticlesController {
  constructor(private readonly content: ContentService) {}
  @Get() @ApiPageResponse() list(@Query() query: ContentQueryDto) {
    return this.content.listArticles(query);
  }
  @Post() create(
    @Body() dto: CreateArticleDto,
    @GetUser() actor: AuthenticatedUser,
  ) {
    return this.content.createArticle(dto, actor);
  }
  @Put(':id') update(
    @Param('id', ObjectIdValidationPipe) id: string,
    @Body() dto: UpdateArticleDto,
  ) {
    return this.content.updateArticle(id, dto);
  }
  @Delete(':id') @HttpCode(204) remove(
    @Param('id', ObjectIdValidationPipe) id: string,
  ) {
    return this.content.deleteArticle(id);
  }
}
@Controller('images')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class ImagesController {
  constructor(private readonly content: ContentService) {}
  @Get() @ApiPageResponse() list(@Query() query: ContentQueryDto) {
    return this.content.listMedia(query);
  }
  @Post()
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 0 },
    }),
  )
  upload(
    @UploadedFile() file: IncomingImage | undefined,
    @GetUser() actor: AuthenticatedUser,
  ) {
    return this.content.uploadImage(file, actor);
  }
  @Put(':id') update(
    @Param('id', ObjectIdValidationPipe) id: string,
    @Body() dto: UpdateMediaDto,
  ) {
    return this.content.updateImage(id, dto);
  }
  @Delete(':id') @HttpCode(204) remove(
    @Param('id', ObjectIdValidationPipe) id: string,
  ) {
    return this.content.deleteImage(id);
  }
}
@Controller('images')
export class ImageFilesController {
  constructor(private readonly content: ContentService) {}
  @Get(':id/file')
  @ApiOkResponse({
    content: Object.fromEntries(
      ['image/png', 'image/jpeg', 'image/webp', 'image/gif'].map((type) => [
        type,
        { schema: { type: 'string', format: 'binary' } },
      ]),
    ),
  })
  @Header('Content-Security-Policy', "default-src 'none'; sandbox")
  @Header('X-Content-Type-Options', 'nosniff')
  async file(@Param('id', ObjectIdValidationPipe) id: string) {
    const file = await this.content.imageFile(id);
    return new StreamableFile(file.data, {
      type: file.mimeType,
      length: file.size,
      disposition: 'inline',
    });
  }
}
@Controller('contacts')
export class ContactsController {
  constructor(private readonly content: ContentService) {}
  @Post() @UseGuards(AuthRateLimitGuard) async create(
    @Body() dto: CreateContactDto,
  ) {
    const contact = await this.content.createContact(dto);
    return { id: contact._id.toString(), received: true };
  }
  @Get()
  @ApiPageResponse()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  list(@Query() query: ContentQueryDto) {
    return this.content.listContacts(query);
  }
}
@Controller('audit-logs')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class AuditLogsController {
  constructor(private readonly content: ContentService) {}
  @Get() @ApiPageResponse() list(@Query() query: ContentQueryDto) {
    return this.content.listAudit(query);
  }
}
@Controller('orders')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class OrdersController {
  constructor(private readonly content: ContentService) {}
  @Get() @ApiPageResponse() list(@Query() query: ContentQueryDto) {
    return this.content.listOrders(query);
  }
  @Get('stats/count') async count() {
    return { count: await this.content.countOrders() };
  }
  @Get(':id') get(@Param('id', ObjectIdValidationPipe) id: string) {
    return this.content.getOrder(id);
  }
  @Post() create(@Body() dto: CreateOrderDto) {
    return this.content.createOrder(dto);
  }
  @Put(':id') update(
    @Param('id', ObjectIdValidationPipe) id: string,
    @Body() dto: UpdateOrderDto,
  ) {
    return this.content.updateOrder(id, dto);
  }
  @Patch(':id/status') status(
    @Param('id', ObjectIdValidationPipe) id: string,
    @Body() dto: OrderStatusDto,
  ) {
    return this.content.updateOrder(id, dto);
  }
  @Delete(':id') @HttpCode(204) remove(
    @Param('id', ObjectIdValidationPipe) id: string,
  ) {
    return this.content.deleteOrder(id);
  }
}
