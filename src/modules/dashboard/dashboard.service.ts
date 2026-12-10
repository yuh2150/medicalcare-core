import { clinicClock } from '../../common/utils/clinic-day';
import { ContentAnalytics } from '../content/content.analytics';
import { Injectable, Logger } from '@nestjs/common';
import { AppointmentsRepository } from '../appointments/repositories/appointments.repository';
import { AppointmentsService } from '../appointments/appointments.service';
import { DoctorsService } from '../doctors/doctors.service';
import { UsersService } from '../users/users.service';
import { SpecialistsService } from '../specialists/specialists.service';
import { PlansService } from '../plans/plans.service';
import {
  DashboardActivityResponseDto,
  DashboardChartResponseDto,
  DashboardStatsResponseDto,
} from './dto';

@Injectable()
export class DashboardService {
  private readonly logger = new Logger(DashboardService.name);

  constructor(
    private readonly contentAnalytics: ContentAnalytics,
    private readonly appointmentsRepository: AppointmentsRepository,
    private readonly appointmentsService: AppointmentsService,
    private readonly doctorsService: DoctorsService,
    private readonly usersService: UsersService,
    private readonly specialistsService: SpecialistsService,
    private readonly plansService: PlansService,
  ) {}

  async getStats(): Promise<DashboardStatsResponseDto> {
    this.logger.log('Building dashboard stats');

    const [users, doctors, specialists, plans, appointmentStats] =
      await Promise.all([
        this.usersService.getCount(),
        this.doctorsService.count(),
        this.specialistsService.count(),
        this.plansService.count(),
        this.getAppointmentStats(),
      ]);

    return {
      ...(await this.contentAnalytics.summary()),
      users,
      doctors,
      specialists,
      plans,
      appointments: appointmentStats,
    };
  }

  async getChart(): Promise<DashboardChartResponseDto> {
    this.logger.log('Building dashboard chart');

    const { start, end, labels } = this.getLastSevenDaysRange();
    const counts = await this.appointmentsRepository.countByDateRange(
      start,
      end,
    );
    const countsByDate = new Map(counts.map((row) => [row._id, row.count]));
    const values = labels.map((label) => countsByDate.get(label) ?? 0);

    return { labels, values, series: await this.contentAnalytics.series() };
  }

  async getActivities(limit = 10): Promise<DashboardActivityResponseDto[]> {
    const safeLimit = Math.max(1, Math.min(limit, 50));
    this.logger.log(`Building dashboard activities (limit=${safeLimit})`);

    const appointments =
      await this.appointmentsRepository.findRecent(safeLimit);

    return appointments.map((appointment) => {
      const doctorName =
        this.getPopulatedName(appointment.doctorId) || 'Unknown doctor';
      const customerName =
        this.getPopulatedName(appointment.customerId) || 'Unknown customer';
      const dateLabel = this.formatDateKey(appointment.date);

      return {
        id: appointment._id.toString(),
        type: 'appointment',
        message: `Appointment ${String(appointment.status).toLowerCase()} - ${customerName} with ${doctorName} on ${dateLabel} ${appointment.timeSlot}`,
        status: appointment.status,
        timestamp: (appointment.createdAt instanceof Date
          ? appointment.createdAt
          : new Date(appointment.createdAt)
        ).toISOString(),
      };
    });
  }

  private async getAppointmentStats(): Promise<
    DashboardStatsResponseDto['appointments']
  > {
    return this.appointmentsService.getStatistics();
  }

  private getLastSevenDaysRange(): {
    start: Date;
    end: Date;
    labels: string[];
  } {
    const end = new Date(clinicClock().date);
    end.setUTCHours(23, 59, 59, 999);

    const start = new Date(end);
    start.setUTCDate(end.getUTCDate() - 6);
    start.setUTCHours(0, 0, 0, 0);

    const labels: string[] = [];
    for (let i = 0; i < 7; i += 1) {
      const date = new Date(start);
      date.setUTCDate(start.getUTCDate() + i);
      labels.push(this.formatDateKey(date));
    }

    return { start, end, labels };
  }

  private formatDateKey(value: Date | string): string {
    const date = value instanceof Date ? value : new Date(value);
    return date.toISOString().split('T')[0];
  }

  private getPopulatedName(value: unknown): string | undefined {
    if (!value || typeof value !== 'object') {
      return undefined;
    }

    if ('name' in value) {
      const name = (value as { name?: unknown }).name;
      return typeof name === 'string' ? name : undefined;
    }

    return undefined;
  }
}
