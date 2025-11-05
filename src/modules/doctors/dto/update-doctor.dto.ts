import { 
  IsOptional, 
  IsString, 
  MaxLength, 
  MinLength,
  IsEnum,
  IsMongoId,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { AcademicTitle, AcademicDegree } from './create-doctor.dto';

export class UpdateDoctorDto {
  @ApiPropertyOptional({
    description: 'Tên bác sĩ',
    example: 'BS. Nguyễn Văn A',
    minLength: 2,
    maxLength: 100,
  })
  @IsOptional()
  @IsString({ message: 'Doctor name must be a string' })
  @MinLength(2, { message: 'Doctor name must be at least 2 characters' })
  @MaxLength(100, { message: 'Doctor name cannot exceed 100 characters' })
  @Transform(({ value }) => value?.trim())
  name?: string;

  @ApiPropertyOptional({
    description: 'ID chuyên khoa',
    example: '507f1f77bcf86cd799439011',
  })
  @IsOptional()
  @IsMongoId({ message: 'Invalid specialty ID format' })
  specialtyId?: string;

  @ApiPropertyOptional({
    description: 'Học hàm',
    example: 'Tiến sĩ',
    enum: AcademicTitle,
  })
  @IsOptional()
  @IsEnum(AcademicTitle, { message: 'Invalid academic title' })
  academicTitle?: AcademicTitle;

  @ApiPropertyOptional({
    description: 'Học vị',
    example: 'Tiến sĩ Y khoa',
    enum: AcademicDegree,
  })
  @IsOptional()
  @IsEnum(AcademicDegree, { message: 'Invalid academic degree' })
  academicDegree?: AcademicDegree;

  @ApiPropertyOptional({
    description: 'URL hình ảnh đại diện',
    example: '/images/doctors/doctor1.jpg',
    maxLength: 500,
  })
  @IsOptional()
  @IsString({ message: 'Profile image must be a string' })
  @MaxLength(500, { message: 'Profile image path cannot exceed 500 characters' })
  @Transform(({ value }) => value?.trim())
  profileImage?: string;
}
