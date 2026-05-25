import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class DoctorSummaryResponseDto {
  @ApiProperty({ example: 'doctorId' })
  doctorId: string;

  @ApiProperty({ example: 'Nguyễn Văn Nam' })
  name: string;

  @ApiPropertyOptional({ example: 'specialtyId', nullable: true })
  specialtyId?: string | null;

  @ApiPropertyOptional({ example: 'Răng Hàm Mặt', nullable: true })
  specialtyName?: string | null;

  @ApiPropertyOptional({ example: '0901234567', nullable: true })
  phone?: string | null;

  @ApiProperty({ example: 'ACTIVE' })
  status: string;
}