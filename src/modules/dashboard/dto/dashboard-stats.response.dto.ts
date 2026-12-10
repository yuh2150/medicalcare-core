import { ApiProperty } from '@nestjs/swagger';

class DashboardAppointmentStatsDto {
  @ApiProperty({ example: 120 })
  total: number;

  @ApiProperty({ example: 18 })
  pending: number;

  @ApiProperty({ example: 62 })
  confirmed: number;

  @ApiProperty({ example: 22 })
  cancelled: number;

  @ApiProperty({ example: 18 })
  completed: number;
}

class DailyMetric {
  @ApiProperty() total: number;
  @ApiProperty() today: number;
  @ApiProperty({ nullable: true, type: Number }) growth: number | null;
}
class PatientMetric {
  @ApiProperty() total: number;
  @ApiProperty() new: number;
  @ApiProperty({ nullable: true, type: Number }) growth: number | null;
}
class BookingMetric {
  @ApiProperty() total: number;
  @ApiProperty() today: number;
  @ApiProperty() pending: number;
}
class OrderStatusMetric {
  @ApiProperty() pending: number;
  @ApiProperty() confirmed: number;
  @ApiProperty() completed: number;
  @ApiProperty() cancelled: number;
}
export class DashboardStatsResponseDto {
  @ApiProperty({ type: OrderStatusMetric }) orderStatuses: OrderStatusMetric;
  @ApiProperty({ type: DailyMetric }) orders: DailyMetric;
  @ApiProperty({ type: DailyMetric }) revenue: DailyMetric;
  @ApiProperty({ type: PatientMetric }) patients: PatientMetric;
  @ApiProperty({ type: BookingMetric }) bookings: BookingMetric;
  @ApiProperty({ example: 420 })
  users: number;

  @ApiProperty({ example: 35 })
  doctors: number;

  @ApiProperty({ example: 12 })
  specialists: number;

  @ApiProperty({ example: 56 })
  plans: number;

  @ApiProperty({ type: DashboardAppointmentStatsDto })
  appointments: DashboardAppointmentStatsDto;
}
