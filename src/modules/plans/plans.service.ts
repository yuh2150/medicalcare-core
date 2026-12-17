import { dateOnly } from '../../common/utils/booking-time';
import { CollectionQueryDto } from '../../common/dto/collection-query.dto';
import {
  Injectable,
  Logger,
  NotFoundException,
  ConflictException,
  BadRequestException,
  Optional,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ClientSession, Model } from 'mongoose';
import { PlansRepository } from './repositories/plans.repository';
import { CreatePlanDto, UpdatePlanDto } from './dto';
import { PlanDocument } from './schemas/plan.schema';
import { Doctor } from '../doctors/schemas/doctor.schema';

@Injectable()
export class PlansService {
  private readonly logger = new Logger(PlansService.name);

  constructor(
    private readonly plansRepository: PlansRepository,
    @Optional()
    @InjectModel(Doctor.name)
    private readonly doctorModel?: Model<Doctor>,
  ) {}

  findPage(query: CollectionQueryDto) {
    return this.plansRepository.findPage(query);
  }

  async findByDoctorEmail(email: string, query: CollectionQueryDto) {
    const doctor =
      this.doctorModel && email
        ? await this.doctorModel
            .findOne({ email: email.trim().toLowerCase() })
            .select('_id')
            .lean()
            .exec()
        : null;
    if (!doctor?._id) {
      return {
        data: [],
        pagination: {
          page: query.page ?? 1,
          limit: query.limit ?? 10,
          total: 0,
          totalPages: 0,
          hasNext: false,
          hasPrev: false,
        },
      };
    }
    query.doctorId = doctor._id.toString();
    return this.plansRepository.findPage(query);
  }

  async create(createDto: CreatePlanDto): Promise<PlanDocument> {
    this.logger.log(`Creating plan for doctor: ${createDto.doctorId}`);

    const plan = await this.plansRepository.create(createDto);
    this.logger.log(`Successfully created plan: ${plan.id}`);
    return plan;
  }

  async findAll(): Promise<PlanDocument[]> {
    this.logger.log('Finding all plans');
    const plans = await this.plansRepository.findAll();
    this.logger.log(`Found ${plans.length} plans`);
    return plans;
  }

  async findById(id: string): Promise<PlanDocument> {
    this.logger.log(`Finding plan by ID: ${id}`);
    const plan = await this.plansRepository.findById(id);

    if (!plan) {
      throw new NotFoundException('Plan not found');
    }

    this.logger.log(`Successfully found plan: ${id}`);
    return plan;
  }

  async findByDoctorId(doctorId: string): Promise<PlanDocument[]> {
    this.logger.log(`Finding plans for doctor: ${doctorId}`);
    const plans = await this.plansRepository.findByDoctorId(doctorId);
    this.logger.log(`Found ${plans.length} plans for doctor: ${doctorId}`);
    return plans;
  }

  async update(id: string, updateDto: UpdatePlanDto): Promise<PlanDocument> {
    this.logger.log(`Updating plan: ${id}`);

    const existingPlan = await this.plansRepository.findById(id);
    if (!existingPlan) {
      throw new NotFoundException('Plan not found');
    }

    const updatedPlan = await this.plansRepository.update(id, updateDto);
    this.logger.log(`Successfully updated plan: ${id}`);
    return updatedPlan!;
  }

  async delete(id: string): Promise<void> {
    this.logger.log(`Deleting plan: ${id}`);

    const plan = await this.plansRepository.findById(id);
    if (!plan) {
      throw new NotFoundException('Plan not found');
    }

    await this.plansRepository.delete(id);
    this.logger.log(`Successfully deleted plan: ${id}`);
  }

  async count(): Promise<number> {
    return this.plansRepository.count();
  }

  async bookTimeSlot(
    planId: string,
    timeSlot: string,
    userId: string,
    session?: ClientSession,
  ): Promise<PlanDocument> {
    this.logger.log('Booking time slot');

    const updatedPlan = await this.plansRepository.reserveTimeSlot(
      planId,
      timeSlot,
      userId,
      session,
    );
    if (!updatedPlan) {
      throw new ConflictException('Time slot is already booked');
    }
    this.logger.log('Time slot booked');
    return updatedPlan;
  }

  async assertSlotMatchesAppointment(
    planId: string,
    doctorId: string,
    date: Date,
    timeSlot: string,
    session?: ClientSession,
  ): Promise<void> {
    const plan = await this.plansRepository.findById(planId, session);
    const planDate = plan ? new Date(plan.date) : undefined;
    const hasMatchingSlot = plan?.timeSlots.some(
      (slot) => slot.time === timeSlot,
    );
    if (
      !plan ||
      plan.doctorId.toString() !== doctorId ||
      !planDate ||
      planDate.getTime() !== date.getTime() ||
      !hasMatchingSlot
    ) {
      throw new BadRequestException(
        'Plan must belong to the appointment doctor, date, and time slot',
      );
    }
  }

  async cancelBooking(
    planId: string,
    timeSlot: string,
    userId: string,
    session?: ClientSession,
  ): Promise<PlanDocument> {
    this.logger.log('Canceling booked time slot');

    const updatedPlan = await this.plansRepository.releaseTimeSlot(
      planId,
      timeSlot,
      userId,
      session,
    );
    if (!updatedPlan) {
      throw new BadRequestException('Time slot is not booked by this user');
    }
    this.logger.log(`Successfully canceled booking for time slot ${timeSlot}`);
    return updatedPlan;
  }

  async getAvailableTimeSlots(planId: string): Promise<string[]> {
    this.logger.log(`Getting available time slots for plan ${planId}`);

    const plan = await this.plansRepository.findById(planId);
    if (!plan) {
      throw new NotFoundException('Plan not found');
    }

    const availableSlots = plan.timeSlots
      .filter((slot) => !slot.isBooked)
      .map((slot) => slot.time);

    this.logger.log(`Found ${availableSlots.length} available time slots`);
    return availableSlots;
  }

  async getUserBookings(userId: string, query: CollectionQueryDto) {
    const page = await this.plansRepository.findPage(query, {
      timeSlots: { $elemMatch: { bookedBy: userId, isBooked: true } },
    });
    return {
      ...page,
      data: page.data.map((plan) => ({
        id: plan._id.toString(),
        doctorId: plan.doctorId.toString(),
        date: dateOnly(plan.date),
        timeSlots: plan.timeSlots.map((slot) => ({
          time: slot.time,
          isBooked: slot.isBooked,
        })),
      })),
    };
  }

  async findByDate(date: string): Promise<PlanDocument[]> {
    this.logger.log(`Finding plans for date: ${date}`);
    const searchDate = new Date(dateOnly(date));
    const plans = await this.plansRepository.findByDate(searchDate);
    this.logger.log(`Found ${plans.length} plans for date: ${date}`);
    return plans;
  }

  async findByDateAndDoctor(
    date: string,
    doctorId: string,
  ): Promise<PlanDocument | null> {
    this.logger.log(`Finding plan for date ${date} and doctor ${doctorId}`);
    const searchDate = new Date(dateOnly(date));
    const plan = await this.plansRepository.findByDateAndDoctor(
      searchDate,
      doctorId,
    );
    if (plan) {
      this.logger.log(`Found plan for date ${date} and doctor ${doctorId}`);
    } else {
      this.logger.log(`No plan found for date ${date} and doctor ${doctorId}`);
    }
    return plan;
  }
}
