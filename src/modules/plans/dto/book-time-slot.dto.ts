import { IsNotEmpty, IsString, IsMongoId } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class BookTimeSlotDto {
  @ApiProperty({
    description: 'Khung giờ cần đặt',
    example: '08:00-09:00',
  })
  @IsNotEmpty({ message: 'Time slot is required' })
  @IsString({ message: 'Time slot must be a string' })
  timeSlot: string;

  @ApiProperty({
    description: 'ID của user đặt lịch',
    example: '507f1f77bcf86cd799439012',
  })
  @IsNotEmpty({ message: 'User ID is required' })
  @IsMongoId({ message: 'Invalid user ID format' })
  userId: string;
}
