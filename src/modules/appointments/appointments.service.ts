import { Injectable } from '@nestjs/common';
import { AppointmentsRepository } from './repositories/appointments.repository';
import { CreateAppointmentDto } from './dto/create-appointment.dto';
import { Appointment } from './schemas/appointment.schema';

@Injectable()
export class AppointmentsService {
  constructor(private readonly appointmentsRepository: AppointmentsRepository) {}

  async findAll(): Promise<Appointment[]> {
    return this.appointmentsRepository.findAll();
  }

  async findById(id: string): Promise<Appointment> {
    return this.appointmentsRepository.findById(id);
  }

  async create(createAppointmentDto: CreateAppointmentDto): Promise<Appointment> {
    return this.appointmentsRepository.create(createAppointmentDto);
  }

  async delete(id: string): Promise<Appointment> {
    return this.appointmentsRepository.delete(id);
  }
}
