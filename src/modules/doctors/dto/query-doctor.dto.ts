import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsEnum, IsNumber, Min, Max, IsMongoId } from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { AcademicTitle, AcademicDegree } from './create-doctor.dto';

export class GetDoctorsQueryDto {
  @ApiPropertyOptional({
    description: 'Tìm kiếm theo tên bác sĩ',
    example: 'Nguyễn'
  })
  @IsOptional()
  @IsString({ message: 'Tên tìm kiếm phải là chuỗi' })
  @Transform(({ value }) => value?.trim())
  name?: string;

  @ApiPropertyOptional({
    description: 'Lọc theo ID chuyên khoa',
    example: '507f1f77bcf86cd799439011'
  })
  @IsOptional()
  @IsString({ message: 'ID chuyên khoa phải là chuỗi' })
  @IsMongoId({ message: 'ID chuyên khoa không hợp lệ' })
  specialtyId?: string;

  @ApiPropertyOptional({
    description: 'Lọc theo học hàm',
    enum: AcademicTitle,
    example: AcademicTitle.PROFESSOR
  })
  @IsOptional()
  @IsEnum(AcademicTitle, { message: 'Học hàm không hợp lệ' })
  academicTitle?: AcademicTitle;

  @ApiPropertyOptional({
    description: 'Lọc theo học vị',
    enum: AcademicDegree,
    example: AcademicDegree.PHD_MEDICINE
  })
  @IsOptional()
  @IsEnum(AcademicDegree, { message: 'Học vị không hợp lệ' })
  academicDegree?: AcademicDegree;

  @ApiPropertyOptional({
    description: 'Số năm kinh nghiệm tối thiểu',
    example: 5,
    minimum: 0
  })
  @IsOptional()
  @IsNumber({}, { message: 'Số năm kinh nghiệm tối thiểu phải là số' })
  @Min(0, { message: 'Số năm kinh nghiệm tối thiểu không được âm' })
  @Type(() => Number)
  minExperience?: number;

  @ApiPropertyOptional({
    description: 'Số năm kinh nghiệm tối đa',
    example: 20,
    minimum: 0
  })
  @IsOptional()
  @IsNumber({}, { message: 'Số năm kinh nghiệm tối đa phải là số' })
  @Min(0, { message: 'Số năm kinh nghiệm tối đa không được âm' })
  @Type(() => Number)
  maxExperience?: number;

  @ApiPropertyOptional({
    description: 'Giá khám tối thiểu (VND)',
    example: 200000,
    minimum: 0
  })
  @IsOptional()
  @IsNumber({}, { message: 'Giá khám tối thiểu phải là số' })
  @Min(0, { message: 'Giá khám tối thiểu không được âm' })
  @Type(() => Number)
  minFee?: number;

  @ApiPropertyOptional({
    description: 'Giá khám tối đa (VND)',
    example: 1000000,
    minimum: 0
  })
  @IsOptional()
  @IsNumber({}, { message: 'Giá khám tối đa phải là số' })
  @Min(0, { message: 'Giá khám tối đa không được âm' })
  @Type(() => Number)
  maxFee?: number;

  @ApiPropertyOptional({
    description: 'Lọc theo thành phố',
    example: 'Hà Nội'
  })
  @IsOptional()
  @IsString({ message: 'Thành phố phải là chuỗi' })
  @Transform(({ value }) => value?.trim())
  city?: string;

  @ApiPropertyOptional({
    description: 'Chỉ hiển thị bác sĩ đang hoạt động',
    example: true,
    default: true
  })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  isActive?: boolean = true;

  @ApiPropertyOptional({
    description: 'Chỉ hiển thị bác sĩ có thể đặt lịch',
    example: true
  })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  isAvailableForBooking?: boolean;

  @ApiPropertyOptional({
    description: 'Số trang (bắt đầu từ 1)',
    example: 1,
    minimum: 1,
    default: 1
  })
  @IsOptional()
  @IsNumber({}, { message: 'Số trang phải là số' })
  @Min(1, { message: 'Số trang phải từ 1 trở lên' })
  @Type(() => Number)
  page?: number = 1;

  @ApiPropertyOptional({
    description: 'Số bản ghi trên mỗi trang',
    example: 10,
    minimum: 1,
    maximum: 100,
    default: 10
  })
  @IsOptional()
  @IsNumber({}, { message: 'Kích thước trang phải là số' })
  @Min(1, { message: 'Kích thước trang phải từ 1 trở lên' })
  @Max(100, { message: 'Kích thước trang không được vượt quá 100' })
  @Type(() => Number)
  limit?: number = 10;

  @ApiPropertyOptional({
    description: 'Sắp xếp theo trường',
    example: 'name',
    enum: ['name', 'academicTitle', 'experienceYears', 'consultationFee', 'createdAt']
  })
  @IsOptional()
  @IsString({ message: 'Trường sắp xếp phải là chuỗi' })
  @IsEnum(['name', 'academicTitle', 'experienceYears', 'consultationFee', 'createdAt'], {
    message: 'Trường sắp xếp không hợp lệ'
  })
  sortBy?: string = 'name';

  @ApiPropertyOptional({
    description: 'Thứ tự sắp xếp',
    example: 'asc',
    enum: ['asc', 'desc']
  })
  @IsOptional()
  @IsString({ message: 'Thứ tự sắp xếp phải là chuỗi' })
  @IsEnum(['asc', 'desc'], { message: 'Thứ tự sắp xếp phải là asc hoặc desc' })
  sortOrder?: string = 'asc';
}

export class DoctorResponseDto {
  @ApiProperty({
    description: 'ID của bác sĩ',
    example: '507f1f77bcf86cd799439011'
  })
  id: string;

  @ApiProperty({
    description: 'Tên bác sĩ',
    example: 'Nguyễn Văn An'
  })
  name: string;

  @ApiProperty({
    description: 'ID chuyên khoa',
    example: '507f1f77bcf86cd799439012'
  })
  specialtyId: string;

  @ApiProperty({
    description: 'Học hàm',
    enum: AcademicTitle,
    example: AcademicTitle.PROFESSOR
  })
  academicTitle: AcademicTitle;

  @ApiProperty({
    description: 'Học vị',
    enum: AcademicDegree,
    example: AcademicDegree.PHD_MEDICINE
  })
  academicDegree: AcademicDegree;

  @ApiProperty({
    description: 'Email liên hệ',
    example: 'dr.nguyen@hospital.com'
  })
  email: string;

  @ApiProperty({
    description: 'Số điện thoại',
    example: '+84901234567'
  })
  phone: string;

  @ApiProperty({
    description: 'Số năm kinh nghiệm',
    example: 15
  })
  experienceYears: number;

  @ApiProperty({
    description: 'Mô tả về bác sĩ',
    example: 'Bác sĩ chuyên khoa tim mạch...',
    required: false
  })
  description?: string;

  @ApiProperty({
    description: 'URL hình ảnh đại diện',
    example: 'https://example.com/profile/doctor-image.jpg',
    required: false
  })
  profileImage?: string;

  @ApiProperty({
    description: 'Lịch làm việc',
    type: 'array',
    required: false
  })
  workSchedule?: any[];

  @ApiProperty({
    description: 'Địa chỉ',
    example: 'Bệnh viện Bạch Mai, Hà Nội',
    required: false
  })
  address?: string;

  @ApiProperty({
    description: 'Giá khám (VND)',
    example: 800000,
    required: false
  })
  consultationFee?: number;

  @ApiProperty({
    description: 'Danh sách thành viên tổ chức',
    type: 'array',
    required: false
  })
  memberships?: any[];

  @ApiProperty({
    description: 'Quá trình đào tạo',
    type: 'array',
    required: false
  })
  education?: any[];

  @ApiProperty({
    description: 'Chuyên môn đặc biệt',
    type: 'array',
    required: false
  })
  expertises?: any[];

  @ApiProperty({
    description: 'Trạng thái hoạt động',
    example: true
  })
  isActive: boolean;

  @ApiProperty({
    description: 'Có thể đặt lịch hẹn không',
    example: true
  })
  isAvailableForBooking: boolean;

  @ApiProperty({
    description: 'Ngày tạo',
    example: '2025-11-05T10:00:00.000Z'
  })
  createdAt: Date;

  @ApiProperty({
    description: 'Ngày cập nhật',
    example: '2025-11-05T10:00:00.000Z'
  })
  updatedAt: Date;
}

export class DoctorsListResponseDto {
  @ApiProperty({
    description: 'Danh sách bác sĩ',
    type: [DoctorResponseDto]
  })
  doctors: DoctorResponseDto[];

  @ApiProperty({
    description: 'Tổng số bác sĩ',
    example: 50
  })
  total: number;

  @ApiProperty({
    description: 'Trang hiện tại',
    example: 1
  })
  page: number;

  @ApiProperty({
    description: 'Số bản ghi trên mỗi trang',
    example: 10
  })
  limit: number;

  @ApiProperty({
    description: 'Tổng số trang',
    example: 5
  })
  totalPages: number;
}
