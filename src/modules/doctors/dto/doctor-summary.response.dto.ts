import { ApiProperty, ApiPropertyOptional, OmitType } from '@nestjs/swagger';

import { CreateDoctorDto } from './create-doctor.dto';

export class DoctorSummaryResponseDto extends OmitType(CreateDoctorDto, [
  'phone',
  'specialtyId',
  'academicTitle',
  'academicDegree',
] as const) {
  @ApiProperty()
  academicTitle: string;
  @ApiProperty()
  academicDegree: string;
  @ApiProperty()
  id: string;
  @ApiProperty()
  _id: string;
  @ApiProperty()
  createdAt: Date;
  @ApiProperty()
  updatedAt: Date;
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
}
