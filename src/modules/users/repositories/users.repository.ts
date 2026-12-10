import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, QueryFilter, UpdateQuery } from 'mongoose';
import { CollectionQueryDto } from '../../../common/dto/collection-query.dto';
import { enumQuery } from '../../../common/utils/enum-query';
import { escapedSearch, paginate } from '../../../common/utils/paginate';
import { findPhoneOwner } from './phone-owner';
import { UserStatus } from '../../../enums/user-status.enum';
import { User, UserDocument } from '../schemas/user.schema';

export type CreateUserData = Pick<
  User,
  'name' | 'email' | 'phone' | 'password' | 'role' | 'status' | 'avatar'
>;

@Injectable()
export class UsersRepository {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<User>,
  ) {}

  findPage(query: CollectionQueryDto) {
    const filter: QueryFilter<User> = { deletedAt: { $exists: false } };
    if (query.search) filter.name = escapedSearch(query.search);
    if (query.role) filter.role = query.role;
    if (query.status) filter.status = enumQuery(query.status, UserStatus);
    return paginate(this.userModel, query, filter);
  }

  async create(createData: CreateUserData): Promise<UserDocument> {
    const created = new this.userModel(createData);
    return created.save();
  }

  async findAll(): Promise<UserDocument[]> {
    return this.userModel.find({ deletedAt: { $exists: false } }).exec();
  }

  async findById(id: string): Promise<UserDocument | null> {
    return this.userModel.findById(id).exec();
  }

  async findByEmail(email: string): Promise<UserDocument | null> {
    return this.userModel.findOne({ email: email.toLowerCase().trim() }).exec();
  }

  async findByPhone(phone: string): Promise<UserDocument | null> {
    const id = await findPhoneOwner(this.userModel, phone);
    return id ? this.findById(id) : null;
  }

  async findByStatus(status: UserStatus): Promise<UserDocument[]> {
    return this.userModel
      .find({ status: enumQuery(status, UserStatus) })
      .exec();
  }

  async update(
    id: string,
    updateData: UpdateQuery<UserDocument>,
  ): Promise<UserDocument | null> {
    return this.userModel
      .findByIdAndUpdate(id, updateData, {
        returnDocument: 'after',
        runValidators: true,
      })
      .exec();
  }

  async delete(id: string): Promise<UserDocument | null> {
    return this.userModel
      .findByIdAndUpdate(
        id,
        {
          $set: { deletedAt: new Date(), status: 'inactive' },
          $unset: { refreshToken: 1 },
        },
        { returnDocument: 'after' },
      )
      .exec();
  }

  async count(): Promise<number> {
    return this.userModel
      .countDocuments({ deletedAt: { $exists: false } })
      .exec();
  }
}
