import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Appointment } from '../schemas/appointment.schema';
import { CreateAppointmentDto } from '../dto/create-appointment.dto';
import { BaseRepository } from '../../../common/repositories/base.repository';


@Injectable()
export class AppointmentsRepository extends BaseRepository<Appointment> {
  protected readonly modelName = 'Appointment';

  constructor(
    @InjectModel(Appointment.name) appointmentModel: Model<Appointment>,
  ) {
    super(appointmentModel);
  }

  /**
   * Find appointments by customer ID
   */
  async findByCustomerId(customerId: string) {
    return this.findAll({ customerId });
  }

  /**
   * Find appointments by doctor ID
   */
  async findByDoctorId(doctorId: string) {
    return this.findAll({ doctorId });
  }

  /**
   * Find appointments by date range
   */
  async findByDateRange(startDate: Date, endDate: Date) {
    return this.findAll({
      time: {
        $gte: startDate,
        $lte: endDate,
      },
    });
  }
}

