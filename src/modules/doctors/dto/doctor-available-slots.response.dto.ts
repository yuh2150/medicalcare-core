import { ApiProperty } from '@nestjs/swagger';

export class DoctorAvailableSlotsResponseDto {
  @ApiProperty({ example: 'doctorId' })
  doctorId: string;

  @ApiProperty({ example: '2025-11-15' })
  date: string;

  @ApiProperty({ example: 'planId' })
  planId: string;

  @ApiProperty({ example: ['09:00-10:00', '10:00-11:00'] })
  availableSlots: string[];
}
