import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { ApiProperty } from '@nestjs/swagger';
import { AppointmentStatus } from '../../../enums/appointment-status.enum';

export type AppointmentDocument = Appointment & Document;

@Schema({ 
  timestamps: true,
  collection: 'appointments',
  versionKey: false,
})
export class Appointment {
  @ApiProperty({
    description: 'ID của bác sĩ',
    example: '507f1f77bcf86cd799439011',
  })
  @Prop({ type: Types.ObjectId, ref: 'Doctor', required: true })
  doctorId: Types.ObjectId;

  @ApiProperty({
    description: 'ID của khách hàng/bệnh nhân',
    example: '507f1f77bcf86cd799439012',
  })
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  customerId: Types.ObjectId;

  @ApiProperty({
    description: 'ID của Plan tương ứng (ngày làm việc của bác sĩ)',
    example: '655f1f77bcf86cd799439099',
    required: false,
  })
  @Prop({
    type: Types.ObjectId,
    ref: 'Plan',
    required: false,
  })
  planId?: Types.ObjectId;

  @ApiProperty({
    description: 'Khung giờ cụ thể trong ngày (ví dụ: "09:00-10:00")',
    example: '09:00-10:00',
  })
  @Prop({ type: String, required: true })
  timeSlot: string;

  @ApiProperty({
    description: 'Ngày hẹn (cùng ngày với plan.date)',
    example: '2025-11-15',
  })
  @Prop({ type: Date, required: true })
  date: Date;

  @ApiProperty({
    description: 'Lý do khám bệnh',
    example: 'Đau đầu và sốt nhẹ',
    required: false,
  })
  @Prop({ maxlength: 500 })
  reason?: string;

  @ApiProperty({
    description: 'Trạng thái cuộc hẹn',
    enum: AppointmentStatus,
    example: AppointmentStatus.PENDING,
  })
  @Prop({
    type: String,
    enum: Object.values(AppointmentStatus),
    default: AppointmentStatus.PENDING,
  })
  status: AppointmentStatus;

  @ApiProperty({
    description: 'Ghi chú thêm',
    example: 'Bệnh nhân cần chuẩn bị xét nghiệm máu',
    required: false,
  })
  @Prop({ maxlength: 1000 })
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

export const AppointmentSchema = SchemaFactory.createForClass(Appointment);
