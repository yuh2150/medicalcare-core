import { 
  IsNotEmpty, 
  IsString, 
  IsOptional, 
  MaxLength,
  IsMongoId,
  IsDateString,
  IsEnum
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { AppointmentStatus } from '../../../enums/appointment-status.enum';

export class CreateAppointmentDto {
  @ApiProperty({
    description: 'ID của bác sĩ',
    example: '507f1f77bcf86cd799439011'
  })
  @IsNotEmpty({ message: 'Doctor ID is required' })
  @IsMongoId({ message: 'Invalid doctor ID format' })
  doctorId: string;

  @ApiProperty({
    description: 'ID của khách hàng/bệnh nhân',
    example: '507f1f77bcf86cd799439012'
  })
  @IsNotEmpty({ message: 'Customer ID is required' })
  @IsMongoId({ message: 'Invalid customer ID format' })
  customerId: string;

  @ApiPropertyOptional({
    description: 'ID của Plan tương ứng (ngày làm việc của bác sĩ)',
    example: '655f1f77bcf86cd799439099'
  })
  @IsOptional()
  @IsMongoId({ message: 'Invalid plan ID format' })
  planId?: string;

  @ApiProperty({
    description: 'Khung giờ cụ thể trong ngày',
    example: '09:00-10:00'
  })
  @IsNotEmpty({ message: 'Time slot is required' })
  @IsString({ message: 'Time slot must be a string' })
  @Transform(({ value }) => value?.trim())
  timeSlot: string;

  @ApiProperty({
    description: 'Ngày hẹn (YYYY-MM-DD hoặc ISO string)',
    example: '2025-11-15'
  })
  @IsNotEmpty({ message: 'Appointment date is required' })
  @IsDateString({}, { message: 'Invalid date format' })
  date: string;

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
