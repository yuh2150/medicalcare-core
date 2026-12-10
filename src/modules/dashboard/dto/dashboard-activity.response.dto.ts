import { ApiProperty } from '@nestjs/swagger';

export class DashboardActivityResponseDto {
  @ApiProperty({ example: '6639a7f9f5fdb6b3e96c2f15' })
  id: string;

  @ApiProperty({ example: 'appointment' })
  type: string;

  @ApiProperty({
    example:
      'Appointment confirmed - John Doe with Dr. Smith on 2026-05-26 09:00-10:00',
  })
  message: string;

  @ApiProperty({ example: 'CONFIRMED' })
  status: string;

  @ApiProperty({ example: '2026-05-26T13:34:51.689Z' })
  timestamp: string;
}
