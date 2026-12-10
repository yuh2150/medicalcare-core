import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { ApiProperty } from '@nestjs/swagger';

export type SpecialistDocument = HydratedDocument<Specialist>;

@Schema({
  timestamps: true,
  collection: 'specialists',
  versionKey: false,
})
export class Specialist {
  @ApiProperty({
    description: 'Tên chuyên khoa',
    example: 'Tim mạch',
  })
  @Prop({
    type: String,
    required: true,
    trim: true,
    maxlength: 100,
  })
  name: string;

  @ApiProperty({
    description: 'URL hoặc path của hình ảnh chuyên khoa',
    example: '/images/specialists/cardiology.jpg',
    required: false,
  })
  @Prop({
    type: String,
    trim: true,
    maxlength: 500,
  })
  image?: string;

  @ApiProperty({
    description: 'Mô tả chi tiết về chuyên khoa',
    example: 'Chuyên khoa Tim mạch chuyên điều trị các bệnh về tim và mạch máu',
    required: false,
  })
  @Prop({
    type: String,
    trim: true,
    maxlength: 2000,
  })
  description?: string;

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

export const SpecialistSchema = SchemaFactory.createForClass(Specialist);

SpecialistSchema.index({ createdAt: -1, _id: 1 });
