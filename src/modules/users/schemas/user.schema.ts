import { isEmail } from 'class-validator';
import { normalizePhone } from '../../../common/utils/phone';
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import * as bcrypt from 'bcryptjs';
import { ApiProperty } from '@nestjs/swagger';
import { UserRole } from '../../../enums/user-role.enum';
import { UserStatus } from '../../../enums/user-status.enum';

export type UserDocument = HydratedDocument<User>;

@Schema({
  timestamps: true,
  collection: 'users',
  versionKey: false,
  toJSON: {
    transform: (_doc, ret: Record<string, unknown>) => {
      ret.id = ret._id;
      delete ret._id;
      delete ret.__v;
      delete ret.password;
      delete ret.refreshToken;
      return ret;
    },
  },
})
export class User {
  @Prop() deletedAt?: Date;
  @ApiProperty({
    description: 'User full name',
    example: 'John Doe',
  })
  @Prop({ required: true, trim: true, maxlength: 100 })
  name: string;

  @ApiProperty({
    description: 'User email address',
    example: 'user@example.com',
  })
  @Prop({
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
    validate: {
      validator: (value: string) => isEmail(value),
      message: 'Please enter a valid email',
    },
  })
  email: string;

  @ApiProperty({
    description: 'User phone number',
    example: '+1234567890',
  })
  @Prop({
    required: true,
    unique: true,
    trim: true,
    set: normalizePhone,
    match: [/^\+[1-9]\d{7,14}$/, 'Please enter a valid phone number'],
  })
  phone: string;

  @Prop({ required: true, minlength: 12, select: false })
  password: string;

  @ApiProperty({
    description: 'User role',
    enum: UserRole,
    example: UserRole.CUSTOMER,
  })
  @Prop({
    type: String,
    enum: Object.values(UserRole),
    default: UserRole.CUSTOMER,
  })
  role: UserRole;

  @ApiProperty({
    description: 'User status',
    enum: UserStatus,
    example: UserStatus.ACTIVE,
  })
  @Prop({
    type: String,
    enum: Object.values(UserStatus),
    default: UserStatus.ACTIVE,
  })
  status: UserStatus;

  @ApiProperty({
    description: 'User avatar URL',
    example: '/images/avatar.jpg',
    required: false,
  })
  @Prop()
  avatar?: string;

  @Prop({ select: false })
  refreshToken?: string;

  @ApiProperty({
    description: 'Thời gian tạo',
    example: '2025-11-05T10:30:00.000Z',
  })
  createdAt: Date;

  @ApiProperty({
    description: 'Thời gian cập nhật cuối',
    example: '2025-11-05T15:45:00.000Z',
  })
  updatedAt: Date;
}

export const UserSchema = SchemaFactory.createForClass(User);

UserSchema.pre('save', async function hashPassword() {
  if (!this.isModified('password')) {
    return;
  }

  this.password = await bcrypt.hash(this.password, 12);
});

UserSchema.index({ createdAt: -1, _id: 1 });
