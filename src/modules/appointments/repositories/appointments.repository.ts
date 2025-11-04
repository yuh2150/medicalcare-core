import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Appointment } from '../schemas/appointment.schema';
import { CreateAppointmentDto } from '../dto/create-appointment.dto';

@Injectable()
export class AppointmentsRepository {
  constructor(
    @InjectModel(Appointment.name) private appointmentModel: Model<Appointment>,
  ) {}

  async findAll(): Promise<Appointment[]> {
    return this.appointmentModel.find().exec();
  }

  async findById(id: string): Promise<Appointment> {
    const appointment = await this.appointmentModel.findById(id).exec();
    if (!appointment) {
      throw new NotFoundException('Appointment not found');
    }
    return appointment;
  }

  async create(createAppointmentDto: CreateAppointmentDto): Promise<Appointment> {
    const newAppointment = new this.appointmentModel(createAppointmentDto);
    return newAppointment.save();
  }

  async delete(id: string): Promise<Appointment> {
    const deletedAppointment = await this.appointmentModel.findByIdAndDelete(id).exec();
    if (!deletedAppointment) {
      throw new NotFoundException('Appointment not found');
    }
    return deletedAppointment;
  }
}
