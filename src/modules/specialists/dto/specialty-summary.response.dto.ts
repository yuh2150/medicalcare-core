import { ApiProperty } from '@nestjs/swagger';

export class SpecialtySummaryResponseDto {
  @ApiProperty({ example: 'specialtyId' })
  specialtyId: string;

  @ApiProperty({ example: 'Răng Hàm Mặt' })
  name: string;
}
