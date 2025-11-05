import { 
  IsNotEmpty, 
  IsString, 
  IsArray, 
  IsOptional, 
  MaxLength, 
  MinLength,
  ArrayNotEmpty,
  IsEmail,
  IsPhoneNumber,
  Matches,
  ArrayMaxSize,
  ValidateNested,
  IsEnum,
  IsNumber,
  Min,
  Max,
  IsMongoId,
  IsUrl,
  IsBoolean
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsValidSchedule } from './validators/doctor.validators';

// Enum cho học hàm
export enum AcademicTitle {
  PROFESSOR = 'Giáo sư',
  ASSOCIATE_PROFESSOR = 'Phó Giáo sư',
  DOCTOR = 'Tiến sĩ',
  MASTER = 'Thạc sĩ',
  PHYSICIAN = 'Bác sĩ',
  SPECIALIST_I = 'Bác sĩ Chuyên khoa I',
  SPECIALIST_II = 'Bác sĩ Chuyên khoa II'
}

// Enum cho học vị
export enum AcademicDegree {
  PHD_MEDICINE = 'Tiến sĩ Y khoa',
  MASTER_MEDICINE = 'Thạc sĩ Y khoa',
  DOCTOR_MEDICINE = 'Bác sĩ Y khoa',
  BACHELOR_MEDICINE = 'Cử nhân Y khoa'
}

// DTO cho lịch làm việc
export class WorkScheduleDto {
  @ApiProperty({
    description: 'Ngày trong tuần',
    example: 'Monday',
    enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
  })
  @IsNotEmpty({ message: 'Ngày trong tuần không được để trống' })
  @IsEnum(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], {
    message: 'Ngày trong tuần không hợp lệ'
  })
  dayOfWeek: string;

  @ApiProperty({
    description: 'Giờ bắt đầu (HH:mm)',
    example: '09:00'
  })
  @IsNotEmpty({ message: 'Giờ bắt đầu không được để trống' })
  @Matches(/^([01]\d|2[0-3]):([0-5]\d)$/, {
    message: 'Giờ bắt đầu phải có định dạng HH:mm'
  })
  startTime: string;

  @ApiProperty({
    description: 'Giờ kết thúc (HH:mm)',
    example: '17:00'
  })
  @IsNotEmpty({ message: 'Giờ kết thúc không được để trống' })
  @Matches(/^([01]\d|2[0-3]):([0-5]\d)$/, {
    message: 'Giờ kết thúc phải có định dạng HH:mm'
  })
  endTime: string;
}

// DTO cho thành viên tổ chức
export class MembershipDto {
  @ApiProperty({
    description: 'Tên tổ chức',
    example: 'Hội Tim mạch Việt Nam'
  })
  @IsNotEmpty({ message: 'Tên tổ chức không được để trống' })
  @IsString({ message: 'Tên tổ chức phải là chuỗi' })
  @MaxLength(200, { message: 'Tên tổ chức không được vượt quá 200 ký tự' })
  organizationName: string;

  @ApiProperty({
    description: 'Loại thành viên',
    example: 'Thành viên chính thức'
  })
  @IsNotEmpty({ message: 'Loại thành viên không được để trống' })
  @IsString({ message: 'Loại thành viên phải là chuỗi' })
  @MaxLength(100, { message: 'Loại thành viên không được vượt quá 100 ký tự' })
  membershipType: string;

  @ApiPropertyOptional({
    description: 'Ngày gia nhập',
    example: '2020-01-15T00:00:00.000Z'
  })
  @IsOptional()
  @Transform(({ value }) => value ? new Date(value) : undefined)
  joinDate?: Date;

  @ApiPropertyOptional({
    description: 'Số chứng chỉ',
    example: 'CV-2020-001'
  })
  @IsOptional()
  @IsString({ message: 'Số chứng chỉ phải là chuỗi' })
  @MaxLength(50, { message: 'Số chứng chỉ không được vượt quá 50 ký tự' })
  certificateNumber?: string;
}

// DTO cho đào tạo
export class EducationDto {
  @ApiProperty({
    description: 'Bằng cấp',
    example: 'Bác sĩ'
  })
  @IsNotEmpty({ message: 'Bằng cấp không được để trống' })
  @IsString({ message: 'Bằng cấp phải là chuỗi' })
  @MaxLength(100, { message: 'Bằng cấp không được vượt quá 100 ký tự' })
  degree: string;

  @ApiProperty({
    description: 'Trường đại học',
    example: 'Đại học Y Hà Nội'
  })
  @IsNotEmpty({ message: 'Trường đại học không được để trống' })
  @IsString({ message: 'Trường đại học phải là chuỗi' })
  @MaxLength(200, { message: 'Trường đại học không được vượt quá 200 ký tự' })
  institution: string;

  @ApiProperty({
    description: 'Chuyên ngành',
    example: 'Y khoa'
  })
  @IsNotEmpty({ message: 'Chuyên ngành không được để trống' })
  @IsString({ message: 'Chuyên ngành phải là chuỗi' })
  @MaxLength(100, { message: 'Chuyên ngành không được vượt quá 100 ký tự' })
  major: string;

  @ApiPropertyOptional({
    description: 'Năm tốt nghiệp',
    example: 2020
  })
  @IsOptional()
  @IsNumber({}, { message: 'Năm tốt nghiệp phải là số' })
  @Min(1900, { message: 'Năm tốt nghiệp không hợp lệ' })
  @Max(new Date().getFullYear(), { message: 'Năm tốt nghiệp không được lớn hơn năm hiện tại' })
  graduationYear?: number;

  @ApiPropertyOptional({
    description: 'Điểm trung bình',
    example: 3.8
  })
  @IsOptional()
  @IsNumber({}, { message: 'Điểm trung bình phải là số' })
  @Min(0, { message: 'Điểm trung bình không được âm' })
  @Max(4, { message: 'Điểm trung bình không được vượt quá 4.0' })
  gpa?: number;
}

// DTO cho chuyên môn
export class ExpertiseDto {
  @ApiProperty({
    description: 'Tên chuyên môn',
    example: 'Phẫu thuật tim mạch'
  })
  @IsNotEmpty({ message: 'Tên chuyên môn không được để trống' })
  @IsString({ message: 'Tên chuyên môn phải là chuỗi' })
  @MaxLength(200, { message: 'Tên chuyên môn không được vượt quá 200 ký tự' })
  name: string;

  @ApiPropertyOptional({
    description: 'Trình độ',
    example: 'Chuyên gia',
    enum: ['Chuyên viên', 'Chuyên gia', 'Thạo thuộc', 'Xuất sắc']
  })
  @IsOptional()
  @IsString({ message: 'Trình độ phải là chuỗi' })
  @IsEnum(['Chuyên viên', 'Chuyên gia', 'Thạo thuộc', 'Xuất sắc'], {
    message: 'Trình độ không hợp lệ'
  })
  level?: string;

  @ApiPropertyOptional({
    description: 'Ngày chứng nhận',
    example: '2021-05-20T00:00:00.000Z'
  })
  @IsOptional()
  @Transform(({ value }) => value ? new Date(value) : undefined)
  certificationDate?: Date;

  @ApiPropertyOptional({
    description: 'Mô tả chuyên môn',
    example: 'Có kinh nghiệm 10 năm trong phẫu thuật tim mạch...'
  })
  @IsOptional()
  @IsString({ message: 'Mô tả chuyên môn phải là chuỗi' })
  @MaxLength(500, { message: 'Mô tả chuyên môn không được vượt quá 500 ký tự' })
  description?: string;
}

/**
 * ✅ HIGHLY OPTIMIZED: Create Doctor DTO
 * - Comprehensive professional information
 * - Advanced validation with Vietnamese enums
 * - Structured sub-objects for complex data
 * - Business logic validation
 * - Vietnamese error messages
 */
export class CreateDoctorDto {
  @ApiProperty({
    description: 'Tên bác sĩ đầy đủ',
    example: 'Nguyễn Văn An',
    minLength: 2,
    maxLength: 100,
  })
  @IsNotEmpty({ message: 'Tên bác sĩ không được để trống' })
  @IsString({ message: 'Tên bác sĩ phải là chuỗi' })
  @MinLength(2, { message: 'Tên bác sĩ phải có ít nhất 2 ký tự' })
  @MaxLength(100, { message: 'Tên bác sĩ không được vượt quá 100 ký tự' })
  @Transform(({ value }) => value?.trim())
  name: string;

  @ApiProperty({
    description: 'ID chuyên khoa (tham chiếu đến bảng specialists)',
    example: '507f1f77bcf86cd799439011'
  })
  @IsNotEmpty({ message: 'ID chuyên khoa không được để trống' })
  @IsString({ message: 'ID chuyên khoa phải là chuỗi' })
  @IsMongoId({ message: 'ID chuyên khoa không hợp lệ' })
  specialtyId: string;

  @ApiProperty({
    description: 'Học hàm',
    enum: AcademicTitle,
    example: AcademicTitle.PROFESSOR
  })
  @IsNotEmpty({ message: 'Học hàm không được để trống' })
  @IsEnum(AcademicTitle, { message: 'Học hàm không hợp lệ' })
  academicTitle: AcademicTitle;

  @ApiProperty({
    description: 'Học vị',
    enum: AcademicDegree,
    example: AcademicDegree.PHD_MEDICINE
  })
  @IsNotEmpty({ message: 'Học vị không được để trống' })
  @IsEnum(AcademicDegree, { message: 'Học vị không hợp lệ' })
  academicDegree: AcademicDegree;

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
    type: [MembershipDto],
    example: [{
      organizationName: 'Hội Tim mạch Việt Nam',
      membershipType: 'Thành viên chính thức',
      joinDate: '2020-01-15T00:00:00.000Z',
      certificateNumber: 'CV-2020-001'
    }]
  })
  @IsOptional()
  @IsArray({ message: 'Danh sách thành viên phải là mảng' })
  @ValidateNested({ each: true })
  @Type(() => MembershipDto)
  memberships?: MembershipDto[];

  @ApiPropertyOptional({
    description: 'Quá trình đào tạo',
    type: [EducationDto],
    example: [{
      degree: 'Tiến sĩ Y khoa',
      institution: 'Đại học Y Hà Nội',
      major: 'Tim mạch',
      graduationYear: 2015,
      gpa: 3.8
    }]
  })
  @IsOptional()
  @IsArray({ message: 'Danh sách đào tạo phải là mảng' })
  @ValidateNested({ each: true })
  @Type(() => EducationDto)
  education?: EducationDto[];

  @ApiProperty({
    description: 'Số năm kinh nghiệm',
    example: 15,
    minimum: 0,
    maximum: 50
  })
  @IsNotEmpty({ message: 'Số năm kinh nghiệm không được để trống' })
  @IsNumber({}, { message: 'Số năm kinh nghiệm phải là số' })
  @Min(0, { message: 'Số năm kinh nghiệm không được âm' })
  @Max(50, { message: 'Số năm kinh nghiệm không được vượt quá 50 năm' })
  @Type(() => Number)
  experienceYears: number;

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
    type: [WorkScheduleDto],
    example: [
      { dayOfWeek: 'Monday', startTime: '08:00', endTime: '12:00' },
      { dayOfWeek: 'Monday', startTime: '14:00', endTime: '17:00' },
      { dayOfWeek: 'Wednesday', startTime: '08:00', endTime: '17:00' }
    ]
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
    type: [ExpertiseDto],
    example: [{
      name: 'Phẫu thuật tim hở',
      level: 'Chuyên gia',
      certificationDate: '2020-06-15T00:00:00.000Z',
      description: 'Chuyên về các ca phẫu thuật tim phức tạp'
    }]
  })
  @IsOptional()
  @IsArray({ message: 'Danh sách chuyên môn phải là mảng' })
  @ValidateNested({ each: true })
  @Type(() => ExpertiseDto)
  expertises?: ExpertiseDto[];

  // Thông tin liên hệ
  @ApiProperty({
    description: 'Email liên hệ của bác sĩ',
    example: 'dr.nguyen@hospital.com',
    format: 'email'
  })
  @IsNotEmpty({ message: 'Email không được để trống' })
  @IsEmail({}, { message: 'Email không hợp lệ' })
  @MaxLength(100, { message: 'Email không được vượt quá 100 ký tự' })
  @Transform(({ value }) => value?.toLowerCase().trim())
  email: string;

  @ApiProperty({
    description: 'Số điện thoại liên hệ',
    example: '+84901234567'
  })
  @IsNotEmpty({ message: 'Số điện thoại không được để trống' })
  @IsString({ message: 'Số điện thoại phải là chuỗi' })
  @Matches(/^(\+84|84|0)([3|5|7|8|9])+([0-9]{8})$/, {
    message: 'Số điện thoại không đúng định dạng Việt Nam'
  })
  phone: string;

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
    example: true,
    default: true
  })
  @IsOptional()
  @IsBoolean({ message: 'Trạng thái hoạt động phải là boolean' })
  isActive?: boolean = true;

  @ApiPropertyOptional({
    description: 'Có thể đặt lịch hẹn không',
    example: true,
    default: true
  })
  @IsOptional()
  @IsBoolean({ message: 'Trạng thái đặt lịch phải là boolean' })
  isAvailableForBooking?: boolean = true;
}

