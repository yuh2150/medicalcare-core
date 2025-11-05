import { 
  IsOptional, 
  IsString, 
  IsArray, 
  MaxLength, 
  MinLength,
  IsEmail,
  IsEnum,
  IsNumber,
  Min,
  Max,
  Matches,
  ValidateNested,
  IsMongoId,
  IsUrl,
  IsBoolean
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { 
  AcademicTitle, 
  AcademicDegree, 
  WorkScheduleDto,
  MembershipDto,
  EducationDto,
  ExpertiseDto
} from './create-doctor.dto';
import { IsValidSchedule } from './validators/doctor.validators';

/**
 * ✅ HIGHLY OPTIMIZED: Update Doctor DTO
 * - All fields optional with comprehensive validation
 * - Consistent with new doctor schema
 * - Vietnamese error messages
 */
export class UpdateDoctorDto {
  @ApiPropertyOptional({
    description: 'Tên bác sĩ đầy đủ',
    example: 'Nguyễn Văn An',
    minLength: 2,
    maxLength: 100,
  })
  @IsOptional()
  @IsString({ message: 'Tên bác sĩ phải là chuỗi' })
  @MinLength(2, { message: 'Tên bác sĩ phải có ít nhất 2 ký tự' })
  @MaxLength(100, { message: 'Tên bác sĩ không được vượt quá 100 ký tự' })
  @Transform(({ value }) => value?.trim())
  name?: string;

  @ApiPropertyOptional({
    description: 'ID chuyên khoa (tham chiếu đến bảng specialists)',
    example: '507f1f77bcf86cd799439011'
  })
  @IsOptional()
  @IsString({ message: 'ID chuyên khoa phải là chuỗi' })
  @IsMongoId({ message: 'ID chuyên khoa không hợp lệ' })
  specialtyId?: string;

  @ApiPropertyOptional({
    description: 'Học hàm',
    enum: AcademicTitle,
    example: AcademicTitle.PROFESSOR
  })
  @IsOptional()
  @IsEnum(AcademicTitle, { message: 'Học hàm không hợp lệ' })
  academicTitle?: AcademicTitle;

  @ApiPropertyOptional({
    description: 'Học vị',
    enum: AcademicDegree,
    example: AcademicDegree.PHD_MEDICINE
  })
  @IsOptional()
  @IsEnum(AcademicDegree, { message: 'Học vị không hợp lệ' })
  academicDegree?: AcademicDegree;

  @ApiPropertyOptional({
    description: 'Mô tả chi tiết về bác sĩ',
    example: 'Bác sĩ chuyên khoa tim mạch với hơn 15 năm kinh nghiệm trong phẫu thuật tim...',
    maxLength: 2000
  })
  @IsOptional()
  @IsString({ message: 'Mô tả phải là chuỗi' })
  @MaxLength(2000, { message: 'Mô tả không được vượt quá 2000 ký tự' })
  @Transform(({ value }) => value?.trim())
  description?: string;

  @ApiPropertyOptional({
    description: 'Danh sách thành viên các tổ chức y khoa',
    type: [MembershipDto]
  })
  @IsOptional()
  @IsArray({ message: 'Danh sách thành viên phải là mảng' })
  @ValidateNested({ each: true })
  @Type(() => MembershipDto)
  memberships?: MembershipDto[];

  @ApiPropertyOptional({
    description: 'Quá trình đào tạo',
    type: [EducationDto]
  })
  @IsOptional()
  @IsArray({ message: 'Danh sách đào tạo phải là mảng' })
  @ValidateNested({ each: true })
  @Type(() => EducationDto)
  education?: EducationDto[];

  @ApiPropertyOptional({
    description: 'Số năm kinh nghiệm',
    example: 15,
    minimum: 0,
    maximum: 50
  })
  @IsOptional()
  @IsNumber({}, { message: 'Số năm kinh nghiệm phải là số' })
  @Min(0, { message: 'Số năm kinh nghiệm không được âm' })
  @Max(50, { message: 'Số năm kinh nghiệm không được vượt quá 50 năm' })
  @Type(() => Number)
  experienceYears?: number;

  @ApiPropertyOptional({
    description: 'URL hình ảnh đại diện',
    example: 'https://example.com/profile/doctor-image.jpg'
  })
  @IsOptional()
  @IsString({ message: 'URL hình ảnh phải là chuỗi' })
  @IsUrl({}, { message: 'URL hình ảnh không hợp lệ' })
  profileImage?: string;

  @ApiPropertyOptional({
    description: 'Lịch làm việc của bác sĩ',
    type: [WorkScheduleDto]
  })
  @IsOptional()
  @IsArray({ message: 'Lịch làm việc phải là mảng' })
  @ValidateNested({ each: true })
  @Type(() => WorkScheduleDto)
  @IsValidSchedule({ message: 'Lịch làm việc không hợp lệ' })
  workSchedule?: WorkScheduleDto[];

  @ApiPropertyOptional({
    description: 'Giá khám (VND)',
    example: 800000,
    minimum: 0
  })
  @IsOptional()
  @IsNumber({}, { message: 'Giá khám phải là số' })
  @Min(0, { message: 'Giá khám không được âm' })
  @Type(() => Number)
  consultationFee?: number;

  @ApiPropertyOptional({
    description: 'Các chuyên môn đặc biệt',
    type: [ExpertiseDto]
  })
  @IsOptional()
  @IsArray({ message: 'Danh sách chuyên môn phải là mảng' })
  @ValidateNested({ each: true })
  @Type(() => ExpertiseDto)
  expertises?: ExpertiseDto[];

  // Thông tin liên hệ
  @ApiPropertyOptional({
    description: 'Email liên hệ của bác sĩ',
    example: 'dr.nguyen@hospital.com',
    format: 'email'
  })
  @IsOptional()
  @IsEmail({}, { message: 'Email không hợp lệ' })
  @MaxLength(100, { message: 'Email không được vượt quá 100 ký tự' })
  @Transform(({ value }) => value?.toLowerCase().trim())
  email?: string;

  @ApiPropertyOptional({
    description: 'Số điện thoại liên hệ',
    example: '+84901234567'
  })
  @IsOptional()
  @IsString({ message: 'Số điện thoại phải là chuỗi' })
  @Matches(/^(\+84|84|0)([3|5|7|8|9])+([0-9]{8})$/, {
    message: 'Số điện thoại không đúng định dạng Việt Nam'
  })
  phone?: string;

  @ApiPropertyOptional({
    description: 'Địa chỉ phòng khám/bệnh viện',
    example: 'Bệnh viện Bạch Mai, Số 78 Giải Phóng, Đống Đa, Hà Nội',
    maxLength: 200
  })
  @IsOptional()
  @IsString({ message: 'Địa chỉ phải là chuỗi' })
  @MaxLength(200, { message: 'Địa chỉ không được vượt quá 200 ký tự' })
  @Transform(({ value }) => value?.trim())
  address?: string;

  // Trạng thái
  @ApiPropertyOptional({
    description: 'Trạng thái hoạt động',
    example: true
  })
  @IsOptional()
  @IsBoolean({ message: 'Trạng thái hoạt động phải là boolean' })
  isActive?: boolean;

  @ApiPropertyOptional({
    description: 'Có thể đặt lịch hẹn không',
    example: true
  })
  @IsOptional()
  @IsBoolean({ message: 'Trạng thái đặt lịch phải là boolean' })
  isAvailableForBooking?: boolean;
}
