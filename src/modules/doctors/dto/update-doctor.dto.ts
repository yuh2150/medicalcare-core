import { 
  IsOptional, 
  IsString, 
  MaxLength, 
  MinLength,
  IsEnum,
  IsMongoId,
  IsEmail,
  Matches,
  IsNumber,
  Min,
  IsArray,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { AcademicTitle, AcademicDegree } from './create-doctor.dto';
import { DoctorStatus } from '../../../enums/doctor-status.enum';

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
    description: 'Email bác sĩ',
    example: 'doctor@hospital.com',
    format: 'email',
  })
  @IsOptional()
  @IsEmail({}, { message: 'Please provide a valid email' })
  @Transform(({ value }) => value?.trim()?.toLowerCase())
  email?: string;

  @ApiPropertyOptional({
    description: 'Số điện thoại bác sĩ',
    example: '+84901234567',
    pattern: '^\\+?[1-9]\\d{1,14}$',
  })
  @IsOptional()
  @IsString({ message: 'Phone number must be a string' })
  @Matches(/^\+?[1-9]\d{1,14}$/, { message: 'Please provide a valid phone number' })
  @Transform(({ value }) => value?.trim())
  phone?: string;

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
    description: 'Mô tả về bác sĩ',
    example: 'Bác sĩ có nhiều năm kinh nghiệm trong lĩnh vực tim mạch',
    maxLength: 1000,
  })
  @IsOptional()
  @IsString({ message: 'Description must be a string' })
  @MaxLength(1000, { message: 'Description cannot exceed 1000 characters' })
  @Transform(({ value }) => value?.trim())
  description?: string;

  @ApiPropertyOptional({
    description: 'Thành viên các tổ chức y tế',
    example: 'Hội Tim mạch Việt Nam, Hiệp hội Bác sĩ Châu Á',
    maxLength: 500,
  })
  @IsOptional()
  @IsString({ message: 'Membership must be a string' })
  @MaxLength(500, { message: 'Membership cannot exceed 500 characters' })
  @Transform(({ value }) => value?.trim())
  membership?: string;

  @ApiPropertyOptional({
    description: 'Quá trình đào tạo',
    example: 'Tốt nghiệp Đại học Y Hà Nội, Thạc sĩ tại Đại học Tokyo',
    maxLength: 1000,
  })
  @IsOptional()
  @IsString({ message: 'Training must be a string' })
  @MaxLength(1000, { message: 'Training cannot exceed 1000 characters' })
  @Transform(({ value }) => value?.trim())
  training?: string;

  @ApiPropertyOptional({
    description: 'Kinh nghiệm làm việc',
    example: '10 năm kinh nghiệm tại Bệnh viện Bạch Mai, 5 năm tại Singapore',
    maxLength: 1000,
  })
  @IsOptional()
  @IsString({ message: 'Experience must be a string' })
  @MaxLength(1000, { message: 'Experience cannot exceed 1000 characters' })
  @Transform(({ value }) => value?.trim())
  experience?: string;

  @ApiPropertyOptional({
    description: 'URL hình ảnh đại diện',
    example: '/images/doctors/doctor1.jpg',
    maxLength: 500,
  })
  @IsOptional()
  @IsString({ message: 'Profile image must be a string' })
  @MaxLength(500, { message: 'Profile image path cannot exceed 500 characters' })
  @Transform(({ value }) => value?.trim())
  avatar?: string;

  @ApiPropertyOptional({
    description: 'Các URL hình ảnh bổ sung',
    example: ['/images/doctors/cert1.jpg', '/images/doctors/cert2.jpg'],
    type: [String],
  })
  @IsOptional()
  @IsArray({ message: 'Additional images must be an array' })
  @IsString({ each: true, message: 'Each image URL must be a string' })
  additionalImages?: string[];

  @ApiPropertyOptional({
    description: 'Giá khám chuyên môn (VND)',
    example: 500000,
    minimum: 0,
  })
  @IsOptional()
  @IsNumber({}, { message: 'Consultation fee must be a number' })
  @Min(0, { message: 'Consultation fee must be greater than or equal to 0' })
  @Type(() => Number)
  consultationFee?: number;

  @ApiPropertyOptional({
    description: 'Trạng thái hoạt động',
    enum: DoctorStatus,
  })
  @IsOptional()
  @IsEnum(DoctorStatus, { message: 'Invalid doctor status' })
  status?: DoctorStatus;
}
