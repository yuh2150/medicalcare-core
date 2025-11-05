import { Injectable, NotFoundException } from '@nestjs/common';
import { AppointmentsRepository } from './repositories/appointments.repository';
import { CreateAppointmentDto } from './dto/create-appointment.dto';
import { UpdateAppointmentDto } from './dto/update-appointment.dto';
import { Appointment } from './schemas/appointment.schema';

@Injectable()
export class AppointmentsService {
  constructor(
    private readonly appointmentsRepository: AppointmentsRepository,
  ) {}

  async findAll(): Promise<Appointment[]> {
    return this.appointmentsRepository.findAll();
  }

  async findById(id: string): Promise<Appointment> {
    const appointment = await this.appointmentsRepository.findById(id);
    if (!appointment) {
      throw new NotFoundException('Appointment not found');
    }
    return appointment;
  }

  async create(createAppointmentDto: CreateAppointmentDto): Promise<Appointment> {
    return this.appointmentsRepository.create({
      ...createAppointmentDto,
      time: new Date(createAppointmentDto.time),
    });
  }

  async update(id: string, updateAppointmentDto: UpdateAppointmentDto): Promise<Appointment> {
    const updateData: any = { ...updateAppointmentDto };
    if (updateAppointmentDto.time) {
      updateData.time = new Date(updateAppointmentDto.time);
    }
    
    const updated = await this.appointmentsRepository.update(id, updateData);
    if (!updated) {
      throw new NotFoundException('Appointment not found');
    }
    return updated;
  }

  async delete(id: string): Promise<Appointment> {
    const deleted = await this.appointmentsRepository.delete(id);
    if (!deleted) {
      throw new NotFoundException('Appointment not found');
    }
    return deleted;
  }
}

