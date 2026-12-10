import { ApiProperty } from '@nestjs/swagger';

export class DoctorPlanResponseDto {
  @ApiProperty({ example: 'planId' })
  planId: string;

  @ApiProperty({ example: 'doctorId' })
  doctorId: string;

  @ApiProperty({ example: '2025-11-15' })
  date: string;

  @ApiProperty({ example: ['08:00-09:00', '09:00-10:00'] })
  timeSlots: string[];
}
