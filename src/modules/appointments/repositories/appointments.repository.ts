import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Appointment } from '../schemas/appointment.schema';

@Injectable()
export class AppointmentsRepository {
  constructor(
    @InjectModel(Appointment.name) private appointmentModel: Model<Appointment>,
  ) {}

  async create(createData: any): Promise<Appointment> {
    const created = new this.appointmentModel(createData);
    return created.save();
  }

  async findAll(): Promise<Appointment[]> {
    return this.appointmentModel.find().exec();
  }

  async findById(id: string): Promise<Appointment | null> {
    return this.appointmentModel.findById(id).exec();
  }

  async update(id: string, updateData: any): Promise<Appointment | null> {
    return this.appointmentModel.findByIdAndUpdate(id, updateData, { new: true }).exec();
  }

  async delete(id: string): Promise<Appointment | null> {
    return this.appointmentModel.findByIdAndDelete(id).exec();
  }
}

