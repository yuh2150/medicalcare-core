import { ApiProperty } from '@nestjs/swagger';

class CommercePoint {
  @ApiProperty() date: string;
  @ApiProperty() orders: number;
  @ApiProperty() revenue: number;
  @ApiProperty() patients: number;
}
export class DashboardChartResponseDto {
  @ApiProperty({ type: [CommercePoint] }) series: CommercePoint[];
  @ApiProperty({
    example: [
      '2026-05-20',
      '2026-05-21',
      '2026-05-22',
      '2026-05-23',
      '2026-05-24',
      '2026-05-25',
      '2026-05-26',
    ],
  })
  labels: string[];

  @ApiProperty({ example: [4, 7, 5, 3, 6, 2, 8] })
  values: number[];
}
