import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { ApiProperty } from '@nestjs/swagger';
import { ITimeSlot } from '../interfaces/time-slot.interface';

export type PlanDocument = HydratedDocument<Plan>;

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
    description: 'Ngày làm việc',
    example: '2025-11-15',
  })
  @Prop({
    type: Date,
    required: true,
  })
  date: Date;

  @ApiProperty({
    description: 'Danh sách khung giờ làm việc với trạng thái booking',
    example: [
      { time: '08:00-09:00', isBooked: false },
      {
        time: '09:00-10:00',
        isBooked: true,
        bookedBy: '507f1f77bcf86cd799439012',
      },
      { time: '14:00-15:00', isBooked: false },
    ],
  })
  @Prop({
    type: [
      {
        time: { type: String, required: true },
        isBooked: { type: Boolean, default: false },
        bookedBy: { type: Types.ObjectId, ref: 'User', required: false },
      },
    ],
    required: true,
  })
  timeSlots: ITimeSlot[];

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

PlanSchema.index({ doctorId: 1, date: 1 }, { unique: true });

PlanSchema.index({ createdAt: -1, _id: 1 });
