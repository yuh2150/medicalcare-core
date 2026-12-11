import { referenceFilter } from '../../../common/utils/reference-filter';
import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ClientSession, Model, QueryFilter } from 'mongoose';
import { CollectionQueryDto } from '../../../common/dto/collection-query.dto';
import { enumQuery } from '../../../common/utils/enum-query';
import { escapedSearch, paginate } from '../../../common/utils/paginate';
import { AppointmentStatus } from '../../../enums/appointment-status.enum';
import { DoctorStatus } from '../../../enums/doctor-status.enum';
import { UserRole } from '../../../enums/user-role.enum';
import { UserStatus } from '../../../enums/user-status.enum';
import { Doctor } from '../../doctors/schemas/doctor.schema';
import { User } from '../../users/schemas/user.schema';
import { CreateAppointmentDto, UpdateAppointmentDto } from '../dto';
import { AppointmentReadModel } from '../interfaces/appointment-read.interface';
import {
  Appointment,
  AppointmentDocument,
} from '../schemas/appointment.schema';

@Injectable()
export class AppointmentsRepository {
  private readonly logger = new Logger(AppointmentsRepository.name);

  constructor(
    @InjectModel(Appointment.name)
    private readonly appointmentModel: Model<Appointment>,
    @InjectModel(Doctor.name)
    private readonly doctorModel: Model<Doctor>,
    @InjectModel(User.name) private readonly userModel: Model<User>,
  ) {}

  findByBookingRequest(key: string) {
    return this.appointmentModel
      .findOne({ bookingRequestKey: key })
      .select('+bookingRequestHash +bookingRequestKey')
      .exec();
  }

  async findPage(query: CollectionQueryDto) {
    const filter: QueryFilter<Appointment> = {};
    if (query.search) {
      const [doctors, customers] = await Promise.all([
        this.doctorModel
          .find({ name: escapedSearch(query.search) })
          .distinct('_id'),
        this.userModel
          .find({ name: escapedSearch(query.search) })
          .distinct('_id'),
      ]);
      filter.$or = [
        { doctorId: { $in: doctors } },
        { customerId: { $in: customers } },
      ];
    }
    if (query.doctorId) filter.doctorId = referenceFilter(query.doctorId);
    if (query.dateFrom || query.dateTo)
      filter.date = {
        ...(query.dateFrom ? { $gte: new Date(query.dateFrom) } : {}),
        ...(query.dateTo ? { $lte: new Date(query.dateTo) } : {}),
      };
    if (query.date) filter.date = new Date(query.date);
    if (query.customerId) filter.customerId = referenceFilter(query.customerId);
    if (query.status)
      filter.status = enumQuery(query.status, AppointmentStatus);
    return paginate(this.appointmentModel, query, filter, [
      { path: 'doctorId', select: 'name academicTitle' },
      { path: 'customerId', select: 'name email phone' },
      { path: 'planId', select: 'date timeSlots.time timeSlots.isBooked' },
    ]);
  }

  async assertReferences(
    doctorId: string,
    customerId: string,
    session: ClientSession,
  ): Promise<void> {
    const doctor = await this.doctorModel
      .findOne({
        _id: doctorId,
        status: DoctorStatus.ACTIVE,
        deletedAt: { $exists: false },
      })
      .session(session)
      .exec();
    const customer = await this.userModel
      .findOne({
        _id: customerId,
        status: UserStatus.ACTIVE,
        role: { $in: [UserRole.CUSTOMER, UserRole.ADMIN] },
        deletedAt: { $exists: false },
      })
      .session(session)
      .exec();
    if (!doctor || !customer)
      throw new BadRequestException(
        'An active doctor and patient are required',
      );
  }
  async create(
    createDto: CreateAppointmentDto,
    session?: ClientSession,
  ): Promise<AppointmentDocument> {
    const appointment = new this.appointmentModel({
      ...createDto,
      date: new Date(createDto.date),
    });
    return appointment.save({ session });
  }

  findAll(): Promise<AppointmentReadModel[]> {
    return this.appointmentModel
      .find()
      .populate('doctorId', 'name academicTitle')
      .populate('customerId', 'name email phone')
      .populate('planId', 'date timeSlots.time timeSlots.isBooked')
      .exec();
  }

  findById(id: string): Promise<AppointmentReadModel | null> {
    return this.appointmentModel
      .findById(id)
      .populate('doctorId', 'name academicTitle')
      .populate('customerId', 'name email phone')
      .populate('planId', 'date timeSlots.time timeSlots.isBooked')
      .exec();
  }

  async findByIdForMutation(
    id: string,
    session?: ClientSession,
  ): Promise<AppointmentDocument | null> {
    return this.appointmentModel
      .findById(id)
      .session(session ?? null)
      .exec();
  }

  findByDoctorId(doctorId: string): Promise<AppointmentReadModel[]> {
    return this.appointmentModel
      .find({ doctorId })
      .populate('customerId', 'name email phone')
      .populate('planId', 'date timeSlots.time timeSlots.isBooked')
      .exec();
  }

  findByCustomerId(customerId: string): Promise<AppointmentReadModel[]> {
    return this.appointmentModel
      .find({ customerId })
      .populate('doctorId', 'name academicTitle')
      .populate('planId', 'date timeSlots.time timeSlots.isBooked')
      .exec();
  }

  findByStatus(status: AppointmentStatus): Promise<AppointmentReadModel[]> {
    return this.appointmentModel
      .find({ status })
      .populate('doctorId', 'name academicTitle')
      .populate('customerId', 'name email phone')
      .populate('planId', 'date timeSlots.time timeSlots.isBooked')
      .exec();
  }

  async countByDateRange(start: Date, end: Date) {
    return this.appointmentModel.aggregate<{ _id: string; count: number }>([
      { $match: { date: { $gte: start, $lte: end } } },
      {
        $group: {
          _id: {
            $dateToString: {
              format: '%Y-%m-%d',
              date: '$date',
              timezone: 'UTC',
            },
          },
          count: { $sum: 1 },
        },
      },
    ]);
  }
  findByDateRange(
    startDate: Date,
    endDate: Date,
  ): Promise<AppointmentReadModel[]> {
    return this.appointmentModel
      .find({
        date: {
          $gte: startDate,
          $lte: endDate,
        },
      })
      .populate('doctorId', 'name academicTitle')
      .populate('customerId', 'name email phone')
      .populate('planId', 'date timeSlots.time timeSlots.isBooked')
      .exec();
  }

  findRecent(limit: number): Promise<AppointmentReadModel[]> {
    return this.appointmentModel
      .find()
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate('doctorId', 'name academicTitle')
      .populate('customerId', 'name email phone')
      .populate('planId', 'date timeSlots.time timeSlots.isBooked')
      .exec();
  }

  async findConflicting(
    doctorId: string,
    date: Date,
    timeSlot: string,
  ): Promise<AppointmentDocument[]> {
    return this.appointmentModel
      .find({
        doctorId,
        date: {
          $gte: new Date(
            Date.UTC(
              date.getUTCFullYear(),
              date.getUTCMonth(),
              date.getUTCDate(),
            ),
          ),
          $lt: new Date(
            Date.UTC(
              date.getUTCFullYear(),
              date.getUTCMonth(),
              date.getUTCDate() + 1,
            ),
          ),
        },
        timeSlot,
        status: {
          $in: [AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED],
        },
      })
      .exec();
  }

  async update(
    id: string,
    updateDto: UpdateAppointmentDto,
    session?: ClientSession,
  ): Promise<AppointmentDocument | null> {
    const { date, ...updateFields } = updateDto;
    const updateData: Omit<UpdateAppointmentDto, 'date'> & { date?: Date } = {
      ...updateFields,
      ...(date ? { date: new Date(date) } : {}),
    };

    return this.appointmentModel
      .findByIdAndUpdate(id, updateData, {
        returnDocument: 'after',
        runValidators: true,
        session,
      })
      .populate('doctorId', 'name academicTitle')
      .populate('customerId', 'name email phone')
      .populate('planId', 'date timeSlots.time timeSlots.isBooked')
      .exec();
  }

  async delete(
    id: string,
    session?: ClientSession,
  ): Promise<AppointmentDocument | null> {
    return this.appointmentModel.findByIdAndDelete(id, { session }).exec();
  }

  async count(): Promise<number> {
    return this.appointmentModel.countDocuments().exec();
  }

  async countByStatus(status: AppointmentStatus): Promise<number> {
    return this.appointmentModel.countDocuments({ status }).exec();
  }
}
