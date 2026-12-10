import {
  IsNotEmpty,
  IsString,
  IsOptional,
  MaxLength,
  MinLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { trimString } from '../../../common/utils/transformers';

export class CreateSpecialistDto {
  @ApiProperty({
    description: 'Tên chuyên khoa',
    example: 'Tim mạch',
    minLength: 2,
    maxLength: 100,
  })
  @IsNotEmpty({ message: 'Specialist name is required' })
  @IsString({ message: 'Specialist name must be a string' })
  @MinLength(2, { message: 'Specialist name must be at least 2 characters' })
  @MaxLength(100, { message: 'Specialist name cannot exceed 100 characters' })
  @Transform(trimString)
  name: string;

  @ApiPropertyOptional({
    description: 'URL hoặc path của hình ảnh chuyên khoa',
    example: '/images/specialists/cardiology.jpg',
    maxLength: 500,
  })
  @IsOptional()
  @IsString({ message: 'Image must be a string' })
  @MaxLength(500, { message: 'Image path cannot exceed 500 characters' })
  @Transform(trimString)
  image?: string;

  @ApiPropertyOptional({
    description: 'Mô tả chi tiết về chuyên khoa',
    example: 'Chuyên khoa Tim mạch chuyên điều trị các bệnh về tim và mạch máu',
    maxLength: 2000,
  })
  @IsOptional()
  @IsString({ message: 'Description must be a string' })
  @MaxLength(2000, { message: 'Description cannot exceed 2000 characters' })
  @Transform(trimString)
  description?: string;
}
