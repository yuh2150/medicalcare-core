import { ApiProperty } from '@nestjs/swagger';
import { IsISO8601, IsOptional, IsMongoId, IsString } from 'class-validator';
import { Transform } from 'class-transformer';

export class GetAppointmentsDto {
  @ApiProperty({
    description: 'ID của bác sĩ để lọc cuộc hẹn',
    required: false,
    example: '507f1f77bcf86cd799439011'
  })
  @IsOptional()
  @IsString({ message: 'ID bác sĩ phải là chuỗi' })
  @IsMongoId({ message: 'ID bác sĩ không hợp lệ' })
  doctorId?: string;

  @ApiProperty({
    description: 'ID của khách hàng để lọc cuộc hẹn',
    required: false,
    example: '507f1f77bcf86cd799439012'
  })
  @IsOptional()
  @IsString({ message: 'ID khách hàng phải là chuỗi' })
  @IsMongoId({ message: 'ID khách hàng không hợp lệ' })
  customerId?: string;

  @ApiProperty({
    description: 'Ngày bắt đầu để lọc cuộc hẹn (ISO 8601)',
    required: false,
    example: '2025-11-01T00:00:00.000Z'
  })
  @IsOptional()
  @IsISO8601({ strict: true }, { message: 'Ngày bắt đầu phải có định dạng ISO 8601' })
  @Transform(({ value }) => new Date(value).toISOString())
  startDate?: string;

  @ApiProperty({
    description: 'Ngày kết thúc để lọc cuộc hẹn (ISO 8601)',
    required: false,
    example: '2025-11-30T23:59:59.999Z'
  })
  @IsOptional()
  @IsISO8601({ strict: true }, { message: 'Ngày kết thúc phải có định dạng ISO 8601' })
  @Transform(({ value }) => new Date(value).toISOString())
  endDate?: string;
}

export class AppointmentResponseDto {
  @ApiProperty({
    description: 'ID của cuộc hẹn',
    example: '507f1f77bcf86cd799439013'
  })
  id: string;

  @ApiProperty({
    description: 'ID của bác sĩ',
    example: '507f1f77bcf86cd799439011'
  })
  doctorId: string;

  @ApiProperty({
    description: 'ID của khách hàng',
    example: '507f1f77bcf86cd799439012'
  })
  customerId: string;

  @ApiProperty({
    description: 'Thời gian hẹn',
    example: '2025-11-15T14:30:00.000Z'
  })
  time: Date;

  @ApiProperty({
    description: 'Lý do khám bệnh',
    example: 'Đau đầu và sốt nhẹ',
    required: false
  })
  reason?: string;

  @ApiProperty({
    description: 'Ngày tạo cuộc hẹn',
    example: '2025-11-05T10:00:00.000Z'
  })
  createdAt: Date;

  @ApiProperty({
    description: 'Ngày cập nhật cuộc hẹn lần cuối',
    example: '2025-11-05T10:00:00.000Z'
  })
  updatedAt: Date;
}
