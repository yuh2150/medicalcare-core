import { 
  IsNotEmpty, 
  IsString, 
  IsOptional, 
  MaxLength,
  IsMongoId,
  IsDateString
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateAppointmentDto {
  @ApiProperty({
    description: 'ID của bác sĩ',
    example: '507f1f77bcf86cd799439011'
  })
  @IsNotEmpty({ message: 'Doctor ID is required' })
  @IsString({ message: 'Doctor ID must be a string' })
  @IsMongoId({ message: 'Invalid doctor ID format' })
  doctorId: string;

  @ApiProperty({
    description: 'ID của khách hàng/bệnh nhân',
    example: '507f1f77bcf86cd799439012'
  })
  @IsNotEmpty({ message: 'Customer ID is required' })
  @IsString({ message: 'Customer ID must be a string' })
  @IsMongoId({ message: 'Invalid customer ID format' })
  customerId: string;

  @ApiProperty({
    description: 'Thời gian hẹn',
    example: '2025-11-15T14:30:00.000Z'
  })
  @IsNotEmpty({ message: 'Appointment time is required' })
  @IsDateString({}, { message: 'Invalid date format' })
  time: string;

  @ApiPropertyOptional({
    description: 'Lý do khám bệnh',
    example: 'Đau đầu và sốt nhẹ',
    maxLength: 500
  })
  @IsOptional()
  @IsString({ message: 'Reason must be a string' })
  @MaxLength(500, { message: 'Reason cannot exceed 500 characters' })
  reason?: string;
}
