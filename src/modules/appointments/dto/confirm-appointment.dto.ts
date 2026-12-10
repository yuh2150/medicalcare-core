import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { AppointmentStatus } from '../../../enums/appointment-status.enum';
import { trimString } from '../../../common/utils/transformers';

export class ConfirmAppointmentDto {
  @ApiProperty({
    description: 'Trạng thái mới của cuộc hẹn',
    enum: AppointmentStatus,
    example: AppointmentStatus.CONFIRMED,
  })
  @IsEnum(AppointmentStatus, { message: 'Invalid appointment status' })
  status: AppointmentStatus;

  @ApiPropertyOptional({
    description: 'Ghi chú khi thay đổi trạng thái',
    example: 'Cuộc hẹn đã được xác nhận bởi admin',
    maxLength: 1000,
  })
  @IsOptional()
  @IsString({ message: 'Notes must be a string' })
  @MaxLength(1000, { message: 'Notes cannot exceed 1000 characters' })
  @Transform(trimString)
  notes?: string;
}
