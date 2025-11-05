import { 
  IsNotEmpty, 
  IsString, 
  IsOptional, 
  MaxLength, 
  MinLength,
  IsEnum,
  IsMongoId,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';

export enum AcademicTitle {
  PROFESSOR = 'Giáo sư',
  ASSOCIATE_PROFESSOR = 'Phó Giáo sư',
  DOCTOR = 'Tiến sĩ',
  MASTER = 'Thạc sĩ',
  PHYSICIAN = 'Bác sĩ',
  SPECIALIST_I = 'Bác sĩ Chuyên khoa I',
  SPECIALIST_II = 'Bác sĩ Chuyên khoa II'
}

export enum AcademicDegree {
  PHD_MEDICINE = 'Tiến sĩ Y khoa',
  MASTER_MEDICINE = 'Thạc sĩ Y khoa',
  DOCTOR_MEDICINE = 'Bác sĩ Y khoa',
  BACHELOR_MEDICINE = 'Cử nhân Y khoa'
}

export class CreateDoctorDto {
  @ApiProperty({
    description: 'Tên bác sĩ',
    example: 'BS. Nguyễn Văn A',
    minLength: 2,
    maxLength: 100,
  })
  @IsNotEmpty({ message: 'Doctor name is required' })
  @IsString({ message: 'Doctor name must be a string' })
  @MinLength(2, { message: 'Doctor name must be at least 2 characters' })
  @MaxLength(100, { message: 'Doctor name cannot exceed 100 characters' })
  @Transform(({ value }) => value?.trim())
  name: string;

  @ApiProperty({
    description: 'ID chuyên khoa',
    example: '507f1f77bcf86cd799439011',
  })
  @IsNotEmpty({ message: 'Specialty ID is required' })
  @IsMongoId({ message: 'Invalid specialty ID format' })
  specialtyId: string;

  @ApiProperty({
    description: 'Học hàm',
    example: 'Tiến sĩ',
    enum: AcademicTitle,
  })
  @IsNotEmpty({ message: 'Academic title is required' })
  @IsEnum(AcademicTitle, { message: 'Invalid academic title' })
  academicTitle: AcademicTitle;

  @ApiProperty({
    description: 'Học vị',
    example: 'Tiến sĩ Y khoa',
    enum: AcademicDegree,
  })
  @IsNotEmpty({ message: 'Academic degree is required' })
  @IsEnum(AcademicDegree, { message: 'Invalid academic degree' })
  academicDegree: AcademicDegree;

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
