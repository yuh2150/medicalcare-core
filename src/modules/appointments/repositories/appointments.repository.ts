import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Appointment, AppointmentDocument } from '../schemas/appointment.schema';
import { CreateAppointmentDto, UpdateAppointmentDto } from '../dto';
import { AppointmentStatus } from '../../../enums/appointment-status.enum';

@Injectable()
export class AppointmentsRepository {
  private readonly logger = new Logger(AppointmentsRepository.name);

  constructor(
    @InjectModel(Appointment.name) 
    private readonly appointmentModel: Model<AppointmentDocument>,
  ) {}

  async create(createDto: CreateAppointmentDto): Promise<AppointmentDocument> {
    const appointment = new this.appointmentModel({
      ...createDto,
      date: new Date(createDto.date),
    });
    return appointment.save();
  }

  async findAll(): Promise<AppointmentDocument[]> {
    return this.appointmentModel
      .find()
      .populate('doctorId', 'name academicTitle')
      .populate('customerId', 'name email phone')
      .populate('planId', 'date timeSlots')
      .exec();
  }

  async findById(id: string): Promise<AppointmentDocument | null> {
    return this.appointmentModel
      .findById(id)
      .populate('doctorId', 'name academicTitle')
      .populate('customerId', 'name email phone')
      .populate('planId', 'date timeSlots')
      .exec();
  }

  async findByDoctorId(doctorId: string): Promise<AppointmentDocument[]> {
    return this.appointmentModel
      .find({ doctorId })
      .populate('customerId', 'name email phone')
      .populate('planId', 'date timeSlots')
      .exec();
  }

  async findByCustomerId(customerId: string): Promise<AppointmentDocument[]> {
    return this.appointmentModel
      .find({ customerId })
      .populate('doctorId', 'name academicTitle')
      .populate('planId', 'date timeSlots')
      .exec();
  }

  async findByStatus(status: AppointmentStatus): Promise<AppointmentDocument[]> {
    return this.appointmentModel
      .find({ status })
      .populate('doctorId', 'name academicTitle')
      .populate('customerId', 'name email phone')
      .populate('planId', 'date timeSlots')
      .exec();
  }

  async findByDateRange(startDate: Date, endDate: Date): Promise<AppointmentDocument[]> {
    return this.appointmentModel
      .find({
        date: {
          $gte: startDate,
          $lte: endDate
        }
      })
      .populate('doctorId', 'name academicTitle')
      .populate('customerId', 'name email phone')
      .populate('planId', 'date timeSlots')
      .exec();
  }

  async findConflicting(doctorId: string, date: Date, timeSlot: string): Promise<AppointmentDocument[]> {
    return this.appointmentModel
      .find({
        doctorId,
        date: {
          $gte: new Date(date.getFullYear(), date.getMonth(), date.getDate()),
          $lt: new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1)
        },
        timeSlot,
        status: { $in: [AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED] }
      })
      .exec();
  }

  async update(id: string, updateDto: UpdateAppointmentDto): Promise<AppointmentDocument | null> {
    const updateData: any = { ...updateDto };
    if (updateDto.date) {
      updateData.date = new Date(updateDto.date);
    }
    
    return this.appointmentModel
      .findByIdAndUpdate(id, updateData, { new: true })
      .populate('doctorId', 'name academicTitle')
      .populate('customerId', 'name email phone')
      .populate('planId', 'date timeSlots')
      .exec();
  }

  async delete(id: string): Promise<AppointmentDocument | null> {
    return this.appointmentModel.findByIdAndDelete(id).exec();
  }

  async count(): Promise<number> {
    return this.appointmentModel.countDocuments().exec();
  }

  async countByStatus(status: AppointmentStatus): Promise<number> {
    return this.appointmentModel.countDocuments({ status }).exec();
  }
}

