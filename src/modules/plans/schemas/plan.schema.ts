import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { ApiProperty } from '@nestjs/swagger';

export type PlanDocument = Plan & Document;

@Schema({
  timestamps: true,
  collection: 'plans',
  versionKey: false,
})
export class Plan {
  @ApiProperty({
    description: 'ID của bác sĩ',
    example: '507f1f77bcf86cd799439011',
  })
  @Prop({
    type: Types.ObjectId,
    ref: 'Doctor',
    required: true,
  })
  doctorId: Types.ObjectId;

  @ApiProperty({
    description: 'Ngày lập kế hoạch',
    example: '2025-11-15',
  })
  @Prop({
    type: Date,
    required: true,
  })
  date: Date;

  @ApiProperty({
    description: 'Danh sách khung giờ làm việc',
    example: ['08:00-09:00', '09:00-10:00', '14:00-15:00'],
  })
  @Prop({
    type: [String],
    required: true,
  })
  timeSlots: string[];

  @ApiProperty({
    description: 'Ghi chú thêm',
    example: 'Lịch làm việc đặc biệt cho ngày lễ',
    required: false,
  })
  @Prop({
    type: String,
    maxlength: 500,
  })
  notes?: string;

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

export const PlanSchema = SchemaFactory.createForClass(Plan);
