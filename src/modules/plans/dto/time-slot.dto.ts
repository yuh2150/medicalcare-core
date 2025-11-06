import { IsNotEmpty, IsString, IsBoolean, IsOptional, IsMongoId } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class TimeSlotDto {
  @ApiProperty({
    description: 'Khung giờ',
    example: '08:00-09:00',
  })
  @IsNotEmpty({ message: 'Time is required' })
  @IsString({ message: 'Time must be a string' })
  time: string;

  @ApiPropertyOptional({
    description: 'Trạng thái đã được đặt',
    example: false,
    default: false,
  })
  @IsOptional()
  @IsBoolean({ message: 'isBooked must be a boolean' })
  isBooked?: boolean;

  @ApiPropertyOptional({
    description: 'ID của user đã đặt lịch',
    example: '507f1f77bcf86cd799439012',
  })
  @IsOptional()
  @IsMongoId({ message: 'Invalid user ID format' })
  bookedBy?: string;
}
