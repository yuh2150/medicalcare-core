import { referenceFilter } from '../../../common/utils/reference-filter';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ClientSession, Model, QueryFilter, Types } from 'mongoose';
import { CollectionQueryDto } from '../../../common/dto/collection-query.dto';
import {
  dateOnly,
  validateTimeSlots,
} from '../../../common/utils/booking-time';
import { escapedSearch, paginate } from '../../../common/utils/paginate';
import { DoctorStatus } from '../../../enums/doctor-status.enum';
import { Appointment } from '../../appointments/schemas/appointment.schema';
import { Doctor } from '../../doctors/schemas/doctor.schema';
import { CreatePlanDto, UpdatePlanDto } from '../dto';
import { Plan, PlanDocument } from '../schemas/plan.schema';

@Injectable()
export class PlansRepository {
  private readonly logger = new Logger(PlansRepository.name);

  constructor(
    @InjectModel(Plan.name) private readonly planModel: Model<Plan>,
    @InjectModel(Doctor.name)
    private readonly doctorModel: Model<Doctor>,
    @InjectModel(Appointment.name)
    private readonly appointmentModel: Model<Appointment>,
  ) {}

  async findPage(query: CollectionQueryDto, scope: QueryFilter<Plan> = {}) {
    const filter: QueryFilter<Plan> = { ...scope };
    if (query.search)
      filter.doctorId = {
        $in: await this.doctorModel
          .find({ name: escapedSearch(query.search) })
          .distinct('_id'),
      };
    if (query.doctorId) filter.doctorId = referenceFilter(query.doctorId);
    if (query.dateFrom || query.dateTo)
      filter.date = {
        ...(query.dateFrom ? { $gte: new Date(query.dateFrom) } : {}),
        ...(query.dateTo ? { $lte: new Date(query.dateTo) } : {}),
      };
    if (query.date) filter.date = new Date(query.date);
    return paginate(this.planModel, query, filter);
  }

  async create(createDto: CreatePlanDto): Promise<PlanDocument> {
    validateTimeSlots(createDto.timeSlots);
    const doctor = await this.doctorModel.exists({
      _id: createDto.doctorId,
      status: DoctorStatus.ACTIVE,
      deletedAt: { $exists: false },
    });
    if (!doctor) throw new BadRequestException('An active doctor is required');
    dateOnly(createDto.date);
    const plan = new this.planModel({
      ...createDto,
      date: new Date(createDto.date),
    });
    return plan.save();
  }

  async findAll(): Promise<PlanDocument[]> {
    return this.planModel.find().exec();
  }

  async findById(
    id: string,
    session?: ClientSession,
  ): Promise<PlanDocument | null> {
    return this.planModel
      .findById(id)
      .session(session ?? null)
      .exec();
  }

  async findByDoctorId(doctorId: string): Promise<PlanDocument[]> {
    return this.planModel.find({ doctorId }).exec();
  }

  async findByUserId(userId: string): Promise<PlanDocument[]> {
    return this.planModel.find({ 'timeSlots.bookedBy': userId }).exec();
  }

  async update(id: string, dto: UpdatePlanDto): Promise<PlanDocument | null> {
    const session = await this.planModel.db.startSession();
    let result: PlanDocument | null = null;
    try {
      await session.withTransaction(async () => {
        const plan = await this.findById(id, session);
        if (!plan) throw new NotFoundException('Plan not found');
        const linked = await this.appointmentModel
          .exists({ planId: id })
          .session(session);
        if (
          linked &&
          ((dto.doctorId && dto.doctorId !== plan.doctorId.toString()) ||
            (dto.date && dateOnly(dto.date) !== dateOnly(plan.date)))
        )
          throw new ConflictException(
            'A referenced plan cannot change doctor or date',
          );
        if (dto.timeSlots) {
          validateTimeSlots(dto.timeSlots);
          const nextTimes = new Set(dto.timeSlots.map((slot) => slot.time));
          if (
            plan.timeSlots.some(
              (slot) => slot.isBooked && !nextTimes.has(slot.time),
            )
          )
            throw new ConflictException('Booked slots cannot be removed');
          plan.timeSlots = dto.timeSlots.map(
            (slot) =>
              plan.timeSlots.find(
                (existing) => existing.time === slot.time,
              ) ?? { time: slot.time, isBooked: false },
          );
        }
        if (dto.doctorId) {
          const doctor = await this.doctorModel
            .exists({
              _id: dto.doctorId,
              status: DoctorStatus.ACTIVE,
              deletedAt: { $exists: false },
            })
            .session(session);
          if (!doctor)
            throw new BadRequestException('An active doctor is required');
          plan.doctorId = new Types.ObjectId(dto.doctorId);
        }
        if (dto.date) plan.date = new Date(dateOnly(dto.date));
        if (dto.notes !== undefined) plan.notes = dto.notes;
        result = await plan.save({ session });
      });
      return result;
    } finally {
      await session.endSession();
    }
  }

  async reserveTimeSlot(
    planId: string,
    timeSlot: string,
    userId: string,
    session?: ClientSession,
  ): Promise<PlanDocument | null> {
    return this.planModel
      .findOneAndUpdate(
        {
          _id: planId,
          timeSlots: { $elemMatch: { time: timeSlot, isBooked: false } },
        },
        {
          $set: {
            'timeSlots.$.isBooked': true,
            'timeSlots.$.bookedBy': userId,
          },
        },
        { returnDocument: 'after', session, runValidators: true },
      )
      .exec();
  }

  async releaseTimeSlot(
    planId: string,
    timeSlot: string,
    userId: string,
    session?: ClientSession,
  ): Promise<PlanDocument | null> {
    return this.planModel
      .findOneAndUpdate(
        {
          _id: planId,
          timeSlots: {
            $elemMatch: { time: timeSlot, isBooked: true, bookedBy: userId },
          },
        },
        {
          $set: {
            'timeSlots.$.isBooked': false,
          },
          $unset: {
            'timeSlots.$.bookedBy': 1,
          },
        },
        { returnDocument: 'after', session, runValidators: true },
      )
      .exec();
  }

  async delete(id: string): Promise<PlanDocument | null> {
    const session = await this.planModel.db.startSession();
    let result: PlanDocument | null = null;
    try {
      await session.withTransaction(async () => {
        const plan = await this.findById(id, session);
        if (!plan) throw new NotFoundException('Plan not found');
        if (
          plan.timeSlots.some((slot) => slot.isBooked) ||
          (await this.appointmentModel.exists({ planId: id }).session(session))
        )
          throw new ConflictException(
            'A plan with appointment history cannot be deleted',
          );
        result = await this.planModel.findByIdAndDelete(id, { session }).exec();
      });
      return result;
    } finally {
      await session.endSession();
    }
  }

  async count(): Promise<number> {
    return this.planModel.countDocuments().exec();
  }

  async findByDate(date: Date): Promise<PlanDocument[]> {
    const startOfDay = new Date(date);
    startOfDay.setUTCHours(0, 0, 0, 0);

    const endOfDay = new Date(date);
    endOfDay.setUTCHours(23, 59, 59, 999);

    return this.planModel
      .find({
        date: {
          $gte: startOfDay,
          $lte: endOfDay,
        },
      })
      .exec();
  }

  async findByDateAndDoctor(
    date: Date,
    doctorId: string,
  ): Promise<PlanDocument | null> {
    const startOfDay = new Date(date);
    startOfDay.setUTCHours(0, 0, 0, 0);

    const endOfDay = new Date(date);
    endOfDay.setUTCHours(23, 59, 59, 999);

    return this.planModel
      .findOne({
        doctorId: referenceFilter(doctorId),
        date: {
          $gte: startOfDay,
          $lte: endOfDay,
        },
      })
      .exec();
  }
}
