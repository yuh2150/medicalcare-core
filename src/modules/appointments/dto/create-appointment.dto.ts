import { 
  IsNotEmpty, 
  IsString, 
  IsDateString, 
  IsOptional, 
  MinLength, 
  MaxLength,
  IsMongoId,
  IsISO8601
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotPastDate, IsBusinessHours } from './validators/appointment.validators';

export class CreateAppointmentDto {
  @ApiProperty({
    description: 'ID của bác sĩ',
    example: '507f1f77bcf86cd799439011'
  })
  @IsNotEmpty({ message: 'ID bác sĩ không được để trống' })
  @IsString({ message: 'ID bác sĩ phải là chuỗi' })
  @IsMongoId({ message: 'ID bác sĩ không hợp lệ' })
  doctorId: string;

  @ApiProperty({
    description: 'ID của khách hàng/bệnh nhân',
    example: '507f1f77bcf86cd799439012'
  })
  @IsNotEmpty({ message: 'ID khách hàng không được để trống' })
  @IsString({ message: 'ID khách hàng phải là chuỗi' })
  @IsMongoId({ message: 'ID khách hàng không hợp lệ' })
  customerId: string;

  @ApiProperty({
    description: 'Thời gian hẹn (ISO 8601 format)',
    example: '2025-11-15T14:30:00.000Z'
  })
  @IsNotEmpty({ message: 'Thời gian hẹn không được để trống' })
  @IsISO8601({ strict: true }, { message: 'Thời gian hẹn phải có định dạng ISO 8601' })
  @IsNotPastDate({ message: 'Thời gian hẹn phải ít nhất 30 phút sau thời điểm hiện tại' })
  @IsBusinessHours({ message: 'Cuộc hẹn phải trong giờ làm việc (8:00-17:00, Thứ 2 - Thứ 7)' })
  @Transform(({ value }) => new Date(value).toISOString())
  time: string;

  @ApiPropertyOptional({
    description: 'Lý do khám bệnh',
    example: 'Đau đầu và sốt nhẹ',
    minLength: 5,
    maxLength: 500
  })
  @IsOptional()
  @IsString({ message: 'Lý do khám phải là chuỗi' })
  @MinLength(5, { message: 'Lý do khám phải có ít nhất 5 ký tự' })
  @MaxLength(500, { message: 'Lý do khám không được vượt quá 500 ký tự' })
  reason?: string;
}
