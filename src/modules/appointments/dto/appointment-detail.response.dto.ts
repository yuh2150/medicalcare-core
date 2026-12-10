import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AppointmentStatus } from '../../../enums/appointment-status.enum';

export class AppointmentDoctorRefResponseDto {
  @ApiProperty({ example: 'doctorId' })
  _id: string;

  @ApiProperty({ example: 'Nguyễn Văn Nam' })
  name: string;

  @ApiPropertyOptional({ example: 'Bác sĩ Chuyên khoa I', nullable: true })
  academicTitle?: string | null;
}

export class AppointmentCustomerRefResponseDto {
  @ApiProperty({ example: 'customerId' })
  _id: string;

  @ApiProperty({ example: 'Nguyễn Văn A' })
  name: string;

  @ApiProperty({ example: 'a@example.com' })
  email: string;

  @ApiProperty({ example: '0901234567' })
  phone: string;
}

export class AppointmentPlanTimeSlotResponseDto {
  @ApiProperty({ example: '09:00-10:00' })
  time: string;

  @ApiProperty({ example: false })
  isBooked: boolean;
}

export class AppointmentPlanRefResponseDto {
  @ApiProperty({ example: 'planId' })
  _id: string;

  @ApiProperty({ example: '2025-11-15' })
  date: Date;

  @ApiProperty({ type: [AppointmentPlanTimeSlotResponseDto] })
  timeSlots: AppointmentPlanTimeSlotResponseDto[];
}

export class AppointmentDetailResponseDto {
  @ApiPropertyOptional() cancelReason?: string;
  @ApiPropertyOptional() diagnosis?: string;
  @ApiPropertyOptional() prescription?: string;
  @ApiPropertyOptional() fee?: number;

  @ApiProperty({ example: 'appointmentId' })
  _id: string;

  @ApiProperty({ type: AppointmentDoctorRefResponseDto })
  doctorId: AppointmentDoctorRefResponseDto;

  @ApiProperty({ type: AppointmentCustomerRefResponseDto })
  customerId: AppointmentCustomerRefResponseDto;

  @ApiPropertyOptional({ type: AppointmentPlanRefResponseDto, nullable: true })
  planId?: AppointmentPlanRefResponseDto | null;

  @ApiProperty({ example: '09:00-10:00' })
  timeSlot: string;

  @ApiProperty({ example: '2025-11-15' })
  date: Date;

  @ApiPropertyOptional({ example: 'Đau răng', nullable: true })
  reason?: string | null;

  @ApiProperty({ example: AppointmentStatus.PENDING, enum: AppointmentStatus })
  status: AppointmentStatus;

  @ApiPropertyOptional({ example: 'Đặt qua AI chat', nullable: true })
  notes?: string | null;

  @ApiProperty({ example: '2025-11-15T10:30:00.000Z' })
  createdAt: Date;

  @ApiProperty({ example: '2025-11-15T10:30:00.000Z' })
  updatedAt: Date;
}
