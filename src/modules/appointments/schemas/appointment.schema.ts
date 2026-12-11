import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { ApiProperty } from '@nestjs/swagger';
import { AppointmentStatus } from '../../../enums/appointment-status.enum';

export type AppointmentDocument = HydratedDocument<Appointment>;

@Schema({
  timestamps: true,
  collection: 'appointments',
  versionKey: false,
})
export class Appointment {
  @Prop({ select: false }) bookingRequestKey?: string;
  @Prop({ select: false }) bookingRequestHash?: string;
  @Prop({ maxlength: 900 }) cancelReason?: string;
  @Prop({ maxlength: 5000 }) diagnosis?: string;
  @Prop({ maxlength: 5000 }) prescription?: string;
  @Prop({ min: 0 }) fee?: number;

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

AppointmentSchema.index(
  { doctorId: 1, date: 1, timeSlot: 1 },
  {
    name: 'appointment_active_slot_unique_v2',
    unique: true,
    partialFilterExpression: {
      status: {
        $in: [
          AppointmentStatus.PENDING,
          AppointmentStatus.CONFIRMED,
          AppointmentStatus.IN_PROGRESS,
        ],
      },
    },
  },
);

AppointmentSchema.index(
  { bookingRequestKey: 1 },
  { unique: true, sparse: true, name: 'appointment_booking_request_unique' },
);
AppointmentSchema.index({ createdAt: -1, _id: 1 });
AppointmentSchema.index({ customerId: 1, createdAt: -1 });
AppointmentSchema.index({ planId: 1 });
AppointmentSchema.index({ date: 1 });
