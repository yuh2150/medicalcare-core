import {
  IsNotEmpty,
  IsString,
  IsOptional,
  MaxLength,
  IsMongoId,
  IsDateString,
  Matches,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { trimString } from '../../../common/utils/transformers';

export class CreateAppointmentDto {
  @ApiPropertyOptional({
    description: 'ID của bác sĩ',
    example: '507f1f77bcf86cd799439011',
  })
  @IsNotEmpty({ message: 'Doctor ID is required' })
  @IsMongoId({ message: 'Invalid doctor ID format' })
  doctorId: string;

  @ApiProperty({
    description: 'ID của khách hàng/bệnh nhân',
    example: '507f1f77bcf86cd799439012',
  })
  @IsOptional()
  @IsMongoId({ message: 'Invalid customer ID format' })
  customerId?: string;

  @ApiPropertyOptional({
    description: 'ID của Plan tương ứng (ngày làm việc của bác sĩ)',
    example: '655f1f77bcf86cd799439099',
  })
  @IsNotEmpty()
  @IsMongoId({ message: 'Invalid plan ID format' })
  planId: string;

  @ApiProperty({
    description: 'Khung giờ cụ thể trong ngày',
    example: '09:00-10:00',
  })
  @IsNotEmpty({ message: 'Time slot is required' })
  @IsString({ message: 'Time slot must be a string' })
  @Transform(trimString)
  @Matches(/^([01]\d|2[0-3]):[0-5]\d-([01]\d|2[0-3]):[0-5]\d$/)
  timeSlot: string;

  @ApiProperty({
    description: 'Ngày hẹn (YYYY-MM-DD)',
    example: '2025-11-15',
  })
  @IsNotEmpty({ message: 'Appointment date is required' })
  @IsDateString({}, { message: 'Invalid date format' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'Appointment date must use YYYY-MM-DD format',
  })
  date: string;

  @ApiPropertyOptional({
    description: 'Lý do khám bệnh',
    example: 'Đau đầu và sốt nhẹ',
    maxLength: 500,
  })
  @IsOptional()
  @IsString({ message: 'Reason must be a string' })
  @MaxLength(500, { message: 'Reason cannot exceed 500 characters' })
  @Transform(trimString)
  reason?: string;

  @ApiPropertyOptional({
    description: 'Ghi chú thêm',
    example: 'Bệnh nhân cần chuẩn bị xét nghiệm máu',
    maxLength: 1000,
  })
  @IsOptional()
  @IsString({ message: 'Notes must be a string' })
  @MaxLength(1000, { message: 'Notes cannot exceed 1000 characters' })
  @Transform(trimString)
  notes?: string;
}
