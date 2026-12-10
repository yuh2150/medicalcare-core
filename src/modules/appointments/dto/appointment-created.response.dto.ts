import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AppointmentStatus } from '../../../enums/appointment-status.enum';

export class AppointmentCreatedResponseDto {
  @ApiProperty({ example: 'appointmentId' })
  id: string;

  @ApiProperty({ example: 'doctorId' })
  doctorId: string;

  @ApiProperty({ example: 'customerId' })
  customerId: string;

  @ApiPropertyOptional({ example: 'planId', nullable: true })
  planId?: string | null;

  @ApiProperty({ example: '09:00-10:00' })
  timeSlot: string;

  @ApiProperty({ example: '2025-11-15' })
  date: string;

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
