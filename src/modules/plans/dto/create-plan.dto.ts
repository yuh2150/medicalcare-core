import {
  IsNotEmpty,
  IsString,
  IsDateString,
  Matches,
  IsArray,
  IsOptional,
  MaxLength,
  IsMongoId,
  ValidateNested,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { TimeSlotDto } from './time-slot.dto';
import { normalizeDateToStartOfDay } from '../../../common/utils/transformers';

export class CreatePlanDto {
  @ApiProperty({
    description: 'ID của bác sĩ',
    example: '507f1f77bcf86cd799439011',
  })
  @IsNotEmpty({ message: 'Doctor ID is required' })
  @IsMongoId({ message: 'Invalid doctor ID format' })
  doctorId: string;

  @ApiProperty({
    description: 'Ngày lập kế hoạch (YYYY-MM-DD)',
    example: '2027-11-15',
  })
  @IsNotEmpty({ message: 'Date is required' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true }, { message: 'Invalid date format' })
  @Transform(normalizeDateToStartOfDay)
  date: string;

  @ApiProperty({
    description: 'Danh sách khung giờ làm việc',
    example: [
      { time: '08:00-09:00', isBooked: false },
      { time: '09:00-10:00', isBooked: false },
      { time: '14:00-15:00', isBooked: false },
    ],
    type: [TimeSlotDto],
  })
  @IsNotEmpty({ message: 'Time slots are required' })
  @IsArray({ message: 'Time slots must be an array' })
  @ValidateNested({ each: true })
  @Type(() => TimeSlotDto)
  timeSlots: TimeSlotDto[];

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
