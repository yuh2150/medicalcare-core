import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { ApiProperty } from '@nestjs/swagger';

export type DoctorDocument = Doctor & Document;

@Schema({ 
  timestamps: true,
  collection: 'doctors',
  versionKey: false,
})
export class Doctor {
  @ApiProperty({
    description: 'Tên bác sĩ',
    example: 'BS. Nguyễn Văn A',
  })
  @Prop({ required: true, trim: true, maxlength: 100 })
  name: string;

  @ApiProperty({
    description: 'ID chuyên khoa',
    example: '507f1f77bcf86cd799439011',
  })
  @Prop({ type: Types.ObjectId, ref: 'Specialist', required: true })
  specialtyId: Types.ObjectId;

  @ApiProperty({
    description: 'Học hàm',
    example: 'Tiến sĩ',
  })
  @Prop({ 
    required: true, 
    enum: ['Giáo sư', 'Phó Giáo sư', 'Tiến sĩ', 'Thạc sĩ', 'Bác sĩ', 'Bác sĩ Chuyên khoa I', 'Bác sĩ Chuyên khoa II'] 
  })
  academicTitle: string;

  @ApiProperty({
    description: 'Học vị',
    example: 'Tiến sĩ Y khoa',
  })
  @Prop({ 
    required: true,
    enum: ['Tiến sĩ Y khoa', 'Thạc sĩ Y khoa', 'Bác sĩ Y khoa', 'Cử nhân Y khoa'] 
  })
  academicDegree: string;

  @ApiProperty({
    description: 'URL hình ảnh đại diện',
    example: '/images/doctors/doctor1.jpg',
    required: false,
  })
  @Prop()
  profileImage?: string;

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

export const DoctorSchema = SchemaFactory.createForClass(Doctor);
