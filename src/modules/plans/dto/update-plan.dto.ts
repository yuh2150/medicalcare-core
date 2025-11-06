import {
  IsOptional,
  IsString,
  IsDateString,
  IsArray,
  MaxLength,
  IsMongoId,
  ValidateNested,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { TimeSlotDto } from './time-slot.dto';

export class UpdatePlanDto {
  @ApiPropertyOptional({
    description: 'ID của bác sĩ',
    example: '507f1f77bcf86cd799439011',
  })
  @IsOptional()
  @IsMongoId({ message: 'Invalid doctor ID format' })
  doctorId?: string;

  @ApiPropertyOptional({
    description: 'Ngày lập kế hoạch (ISO string)',
    example: '2025-11-15T00:00:00.000Z',
  })
  @IsOptional()
  @IsDateString({}, { message: 'Invalid date format' })
  @Transform(({ value }) => {
    if (value) {
      const date = new Date(value);
      date.setHours(0, 0, 0, 0);
      return date.toISOString();
    }
    return value;
  })
  date?: string;

  @ApiPropertyOptional({
    description: 'Danh sách khung giờ làm việc',
    example: [
      { time: '08:00-09:00', isBooked: false },
      { time: '09:00-10:00', isBooked: true, bookedBy: '507f1f77bcf86cd799439012' },
      { time: '14:00-15:00', isBooked: false }
    ],
    type: [TimeSlotDto],
  })
  @IsOptional()
  @IsArray({ message: 'Time slots must be an array' })
  @ValidateNested({ each: true })
  @Type(() => TimeSlotDto)
  timeSlots?: TimeSlotDto[];

  @ApiPropertyOptional({
    description: 'Ghi chú thêm',
    example: 'Lịch làm việc đã được cập nhật',
    maxLength: 500,
  })
  @IsOptional()
  @IsString({ message: 'Notes must be a string' })
  @MaxLength(500, { message: 'Notes cannot exceed 500 characters' })
  notes?: string;
}
