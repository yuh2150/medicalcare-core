import { Injectable, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { AppointmentsRepository } from './repositories/appointments.repository';
import { CreateAppointmentDto } from './dto/create-appointment.dto';
import { Appointment } from './schemas/appointment.schema';
import { PaginationDto, PaginatedResponse } from '../../common/dto/pagination.dto';
import { DoctorsRepository } from '../doctors/repositories/doctors.repository';

/**
 * ✅ OPTIMIZED SERVICE
 * - Business logic validation
 * - Doctor existence check
 * - Ownership validation
 * - Pagination support
 */
@Injectable()
export class AppointmentsService {
  constructor(
    private readonly appointmentsRepository: AppointmentsRepository,
    private readonly doctorsRepository: DoctorsRepository,
  ) {}

  async findAll(
    paginationDto: PaginationDto,
    filter: any = {},
  ): Promise<PaginatedResponse<Appointment>> {
    const [data, total] = await Promise.all([
      this.appointmentsRepository.findAll(filter, {
        skip: paginationDto.skip,
        limit: paginationDto.limit,
        sort: { time: -1 }, // Sort by time descending
      }),
      this.appointmentsRepository.count(filter),
    ]);

    return {
      data,
      meta: {
        page: paginationDto.page,
        limit: paginationDto.limit,
        total,
        totalPages: Math.ceil(total / paginationDto.limit),
      },
    };
  }

  async findById(id: string, user: { id: string; role: string }): Promise<Appointment> {
    const appointment = await this.appointmentsRepository.findById(id);

    // Check ownership: admin hoặc customer sở hữu appointment
    if (user.role !== 'admin' && appointment.customerId !== user.id) {
      throw new ForbiddenException('You do not have permission to view this appointment');
    }

    return appointment;
  }

  async create(createAppointmentDto: CreateAppointmentDto & { customerId: string }): Promise<Appointment> {
    // Validate doctor exists
    const doctor = await this.doctorsRepository.findById(createAppointmentDto.doctorId);
    if (!doctor) {
      throw new NotFoundException('Doctor not found');
    }

    // Validate appointment time is in the future
    const appointmentTime = new Date(createAppointmentDto.time);
    if (appointmentTime <= new Date()) {
      throw new BadRequestException('Appointment time must be in the future');
    }

    // TODO: Check for conflicts (same doctor, same time)
    // TODO: Check doctor availability

    return this.appointmentsRepository.create({
      ...createAppointmentDto,
      time: appointmentTime,
    });
  }

  async delete(id: string, user: { id: string; role: string }): Promise<void> {
    const appointment = await this.appointmentsRepository.findById(id);

    // Check ownership: admin hoặc customer sở hữu appointment
    if (user.role !== 'admin' && appointment.customerId !== user.id) {
      throw new ForbiddenException('You do not have permission to cancel this appointment');
    }

    await this.appointmentsRepository.delete(id);
  }
}

