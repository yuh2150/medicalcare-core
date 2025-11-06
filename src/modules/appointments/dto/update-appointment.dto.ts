import { 
  IsOptional, 
  IsString, 
  MaxLength,
  IsMongoId,
  IsDateString,
  IsEnum
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { AppointmentStatus } from '../../../enums/appointment-status.enum';

export class UpdateAppointmentDto {
  @ApiPropertyOptional({
    description: 'ID của bác sĩ',
    example: '507f1f77bcf86cd799439011'
  })
  @IsOptional()
  @IsMongoId({ message: 'Invalid doctor ID format' })
  doctorId?: string;

  @ApiPropertyOptional({
    description: 'ID của khách hàng/bệnh nhân',
    example: '507f1f77bcf86cd799439012'
  })
  @IsOptional()
  @IsMongoId({ message: 'Invalid customer ID format' })
  customerId?: string;

  @ApiPropertyOptional({
    description: 'ID của Plan tương ứng',
    example: '655f1f77bcf86cd799439099'
  })
  @IsOptional()
  @IsMongoId({ message: 'Invalid plan ID format' })
  planId?: string;

  @ApiPropertyOptional({
    description: 'Khung giờ cụ thể trong ngày',
    example: '09:00-10:00'
  })
  @IsOptional()
  @IsString({ message: 'Time slot must be a string' })
  @Transform(({ value }) => value?.trim())
  timeSlot?: string;

  @ApiPropertyOptional({
    description: 'Ngày hẹn',
    example: '2025-11-15'
  })
  @IsOptional()
  @IsDateString({}, { message: 'Invalid date format' })
  date?: string;

  @ApiPropertyOptional({
    description: 'Lý do khám bệnh',
    example: 'Đau đầu và sốt nhẹ',
    maxLength: 500
  })
  @IsOptional()
  @IsString({ message: 'Reason must be a string' })
  @MaxLength(500, { message: 'Reason cannot exceed 500 characters' })
  @Transform(({ value }) => value?.trim())
  reason?: string;

  @ApiPropertyOptional({
    description: 'Trạng thái cuộc hẹn',
    enum: AppointmentStatus,
    example: AppointmentStatus.CONFIRMED
  })
  @IsOptional()
  @IsEnum(AppointmentStatus, { message: 'Invalid appointment status' })
  status?: AppointmentStatus;

  @ApiPropertyOptional({
    description: 'Ghi chú thêm',
    example: 'Bệnh nhân cần chuẩn bị xét nghiệm máu',
    maxLength: 1000
  })
  @IsOptional()
  @IsString({ message: 'Notes must be a string' })
  @MaxLength(1000, { message: 'Notes cannot exceed 1000 characters' })
  @Transform(({ value }) => value?.trim())
  notes?: string;
}
