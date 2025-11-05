import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
import { ApiProperty } from '@nestjs/swagger';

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
  @Prop({ required: true })
  doctorId: string;

  @ApiProperty({
    description: 'ID của khách hàng',
    example: '507f1f77bcf86cd799439012',
  })
  @Prop({ required: true })
  customerId: string;

  @ApiProperty({
    description: 'Thời gian hẹn',
    example: '2025-11-15T14:30:00.000Z',
  })
  @Prop({ required: true })
  time: Date;

  @ApiProperty({
    description: 'Lý do khám bệnh',
    example: 'Đau đầu và sốt nhẹ',
    required: false,
  })
  @Prop()
  reason?: string;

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
