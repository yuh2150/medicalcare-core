import { ApiProperty } from '@nestjs/swagger';

export class AppointmentStatisticsResponseDto {
  @ApiProperty({ example: 120 })
  total: number;

  @ApiProperty({ example: 30 })
  pending: number;

  @ApiProperty({ example: 45 })
  confirmed: number;

  @ApiProperty({ example: 10 })
  cancelled: number;

  @ApiProperty({ example: 35 })
  completed: number;
}
