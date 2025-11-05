import {
  IsNotEmpty,
  IsString,
  IsDateString,
  IsArray,
  IsOptional,
  MaxLength,
  IsMongoId,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';

export class CreatePlanDto {
  @ApiProperty({
    description: 'ID của bác sĩ',
    example: '507f1f77bcf86cd799439011',
  })
  @IsNotEmpty({ message: 'Doctor ID is required' })
  @IsMongoId({ message: 'Invalid doctor ID format' })
  doctorId: string;

  @ApiProperty({
    description: 'Ngày lập kế hoạch (ISO string)',
    example: '2025-11-15T00:00:00.000Z',
  })
  @IsNotEmpty({ message: 'Date is required' })
  @IsDateString({}, { message: 'Invalid date format' })
  @Transform(({ value }) => {
    const date = new Date(value);
    date.setHours(0, 0, 0, 0);
    return date.toISOString();
  })
  date: string;

  @ApiProperty({
    description: 'Danh sách khung giờ làm việc',
    example: ['08:00-09:00', '09:00-10:00', '14:00-15:00'],
    type: [String],
  })
  @IsNotEmpty({ message: 'Time slots are required' })
  @IsArray({ message: 'Time slots must be an array' })
  timeSlots: string[];

  @ApiPropertyOptional({
    description: 'Ghi chú thêm',
    example: 'Lịch làm việc đặc biệt cho ngày lễ',
    maxLength: 500,
  })
  @IsOptional()
  @IsString({ message: 'Notes must be a string' })
  @MaxLength(500, { message: 'Notes cannot exceed 500 characters' })
  notes?: string;
}
