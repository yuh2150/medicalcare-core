import { IsNotEmpty, IsString, IsOptional, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CancelAppointmentDto {
  @ApiProperty({
    description: 'Lý do hủy cuộc hẹn',
    example: 'Có việc đột xuất, không thể đến khám',
    maxLength: 300
  })
  @IsNotEmpty({ message: 'Lý do hủy không được để trống' })
  @IsString({ message: 'Lý do hủy phải là chuỗi' })
  @MaxLength(300, { message: 'Lý do hủy không được vượt quá 300 ký tự' })
  cancelReason: string;

  @ApiPropertyOptional({
    description: 'Ghi chú thêm',
    example: 'Sẽ đặt lại lịch hẹn vào tuần tới',
    maxLength: 200
  })
  @IsOptional()
  @IsString({ message: 'Ghi chú phải là chuỗi' })
  @MaxLength(200, { message: 'Ghi chú không được vượt quá 200 ký tự' })
  note?: string;
}

export class RescheduleAppointmentDto {
  @ApiProperty({
    description: 'Thời gian hẹn mới (ISO 8601 format)',
    example: '2025-11-20T15:00:00.000Z'
  })
  @IsNotEmpty({ message: 'Thời gian hẹn mới không được để trống' })
  @IsString({ message: 'Thời gian hẹn mới phải là chuỗi' })
  newTime: string;

  @ApiPropertyOptional({
    description: 'Lý do thay đổi lịch hẹn',
    example: 'Thay đổi theo yêu cầu của bệnh nhân',
    maxLength: 300
  })
  @IsOptional()
  @IsString({ message: 'Lý do thay đổi phải là chuỗi' })
  @MaxLength(300, { message: 'Lý do thay đổi không được vượt quá 300 ký tự' })
  rescheduleReason?: string;
}
