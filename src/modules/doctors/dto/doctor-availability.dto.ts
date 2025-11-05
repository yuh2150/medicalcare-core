import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsISO8601, IsMongoId, IsString } from 'class-validator';
import { Transform } from 'class-transformer';

export class GetDoctorAvailabilityDto {
  @ApiProperty({
    description: 'ID của bác sĩ',
    example: '507f1f77bcf86cd799439011'
  })
  @IsNotEmpty({ message: 'ID bác sĩ không được để trống' })
  @IsString({ message: 'ID bác sĩ phải là chuỗi' })
  @IsMongoId({ message: 'ID bác sĩ không hợp lệ' })
  doctorId: string;

  @ApiProperty({
    description: 'Ngày kiểm tra lịch trống (ISO 8601)',
    example: '2025-11-15T00:00:00.000Z'
  })
  @IsNotEmpty({ message: 'Ngày kiểm tra không được để trống' })
  @IsISO8601({ strict: true }, { message: 'Ngày kiểm tra phải có định dạng ISO 8601' })
  @Transform(({ value }) => new Date(value).toISOString())
  date: string;
}

export class TimeSlotDto {
  @ApiProperty({
    description: 'Thời gian bắt đầu',
    example: '09:00'
  })
  startTime: string;

  @ApiProperty({
    description: 'Thời gian kết thúc',
    example: '09:30'
  })
  endTime: string;

  @ApiProperty({
    description: 'Trạng thái slot (available/booked)',
    example: 'available',
    enum: ['available', 'booked']
  })
  status: 'available' | 'booked';
}

export class DoctorAvailabilityResponseDto {
  @ApiProperty({
    description: 'ID của bác sĩ',
    example: '507f1f77bcf86cd799439011'
  })
  doctorId: string;

  @ApiProperty({
    description: 'Tên bác sĩ',
    example: 'Bác sĩ Nguyễn Văn An'
  })
  doctorName: string;

  @ApiProperty({
    description: 'Ngày kiểm tra',
    example: '2025-11-15'
  })
  date: string;

  @ApiProperty({
    description: 'Ngày trong tuần',
    example: 'Friday'
  })
  dayOfWeek: string;

  @ApiProperty({
    description: 'Bác sĩ có làm việc trong ngày này không',
    example: true
  })
  isWorkingDay: boolean;

  @ApiProperty({
    description: 'Các khung giờ trong ngày',
    type: [TimeSlotDto]
  })
  timeSlots: TimeSlotDto[];

  @ApiProperty({
    description: 'Tổng số slot trống',
    example: 10
  })
  availableSlots: number;

  @ApiProperty({
    description: 'Tổng số slot đã đặt',
    example: 6
  })
  bookedSlots: number;
}

export class BulkDoctorAvailabilityDto {
  @ApiProperty({
    description: 'Danh sách ID bác sĩ',
    example: ['507f1f77bcf86cd799439011', '507f1f77bcf86cd799439012'],
    type: [String]
  })
  @IsNotEmpty({ message: 'Danh sách ID bác sĩ không được để trống' })
  @IsString({ each: true, message: 'Mỗi ID bác sĩ phải là chuỗi' })
  @IsMongoId({ each: true, message: 'Mỗi ID bác sĩ phải hợp lệ' })
  doctorIds: string[];

  @ApiProperty({
    description: 'Ngày bắt đầu kiểm tra (ISO 8601)',
    example: '2025-11-15T00:00:00.000Z'
  })
  @IsNotEmpty({ message: 'Ngày bắt đầu không được để trống' })
  @IsISO8601({ strict: true }, { message: 'Ngày bắt đầu phải có định dạng ISO 8601' })
  @Transform(({ value }) => new Date(value).toISOString())
  startDate: string;

  @ApiProperty({
    description: 'Ngày kết thúc kiểm tra (ISO 8601)',
    example: '2025-11-22T00:00:00.000Z'
  })
  @IsNotEmpty({ message: 'Ngày kết thúc không được để trống' })
  @IsISO8601({ strict: true }, { message: 'Ngày kết thúc phải có định dạng ISO 8601' })
  @Transform(({ value }) => new Date(value).toISOString())
  endDate: string;
}
