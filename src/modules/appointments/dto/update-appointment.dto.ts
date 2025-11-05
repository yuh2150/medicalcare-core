import { PartialType } from '@nestjs/swagger';
import { 
  IsOptional, 
  IsString, 
  MinLength, 
  MaxLength,
  IsMongoId,
  IsISO8601
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { CreateAppointmentDto } from './create-appointment.dto';

export class UpdateAppointmentDto extends PartialType(CreateAppointmentDto) {
  @ApiPropertyOptional({
    description: 'ID của bác sĩ mới',
    example: '507f1f77bcf86cd799439011'
  })
  @IsOptional()
  @IsString({ message: 'ID bác sĩ phải là chuỗi' })
  @IsMongoId({ message: 'ID bác sĩ không hợp lệ' })
  doctorId?: string;

  @ApiPropertyOptional({
    description: 'ID của khách hàng/bệnh nhân mới',
    example: '507f1f77bcf86cd799439012'
  })
  @IsOptional()
  @IsString({ message: 'ID khách hàng phải là chuỗi' })
  @IsMongoId({ message: 'ID khách hàng không hợp lệ' })
  customerId?: string;

  @ApiPropertyOptional({
    description: 'Thời gian hẹn mới (ISO 8601 format)',
    example: '2025-11-15T14:30:00.000Z'
  })
  @IsOptional()
  @IsISO8601({ strict: true }, { message: 'Thời gian hẹn phải có định dạng ISO 8601' })
  @Transform(({ value }) => new Date(value).toISOString())
  time?: string;

  @ApiPropertyOptional({
    description: 'Lý do khám bệnh mới',
    example: 'Tái khám sau điều trị',
    minLength: 5,
    maxLength: 500
  })
  @IsOptional()
  @IsString({ message: 'Lý do khám phải là chuỗi' })
  @MinLength(5, { message: 'Lý do khám phải có ít nhất 5 ký tự' })
  @MaxLength(500, { message: 'Lý do khám không được vượt quá 500 ký tự' })
  reason?: string;
}
