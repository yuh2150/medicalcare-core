import { Injectable, Logger, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { PlansRepository } from './repositories/plans.repository';
import { CreatePlanDto, UpdatePlanDto } from './dto';
import { PlanDocument } from './schemas/plan.schema';

@Injectable()
export class PlansService {
  private readonly logger = new Logger(PlansService.name);

  constructor(private readonly plansRepository: PlansRepository) {}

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

  async bookTimeSlot(planId: string, timeSlot: string, userId: string): Promise<PlanDocument> {
    this.logger.log(`Booking time slot ${timeSlot} in plan ${planId} for user ${userId}`);

    const plan = await this.plansRepository.findById(planId);
    if (!plan) {
      throw new NotFoundException('Plan not found');
    }

    const slot = plan.timeSlots.find(ts => ts.time === timeSlot);
    if (!slot) {
      throw new NotFoundException('Time slot not found');
    }

    if (slot.isBooked) {
      throw new ConflictException('Time slot is already booked');
    }

    slot.isBooked = true;
    slot.bookedBy = userId;

    const updatedPlan = await this.plansRepository.update(planId, { timeSlots: plan.timeSlots });
    this.logger.log(`Successfully booked time slot ${timeSlot} for user ${userId}`);
    return updatedPlan!;
  }

  async cancelBooking(planId: string, timeSlot: string, userId: string): Promise<PlanDocument> {
    this.logger.log(`Canceling booking for time slot ${timeSlot} in plan ${planId} by user ${userId}`);

    const plan = await this.plansRepository.findById(planId);
    if (!plan) {
      throw new NotFoundException('Plan not found');
    }

    const slot = plan.timeSlots.find(ts => ts.time === timeSlot);
    if (!slot) {
      throw new NotFoundException('Time slot not found');
    }

    if (!slot.isBooked) {
      throw new BadRequestException('Time slot is not booked');
    }

    if (slot.bookedBy !== userId) {
      throw new BadRequestException('You can only cancel your own bookings');
    }

    slot.isBooked = false;
    slot.bookedBy = undefined;

    const updatedPlan = await this.plansRepository.update(planId, { timeSlots: plan.timeSlots });
    this.logger.log(`Successfully canceled booking for time slot ${timeSlot}`);
    return updatedPlan!;
  }

  async getAvailableTimeSlots(planId: string): Promise<string[]> {
    this.logger.log(`Getting available time slots for plan ${planId}`);

    const plan = await this.plansRepository.findById(planId);
    if (!plan) {
      throw new NotFoundException('Plan not found');
    }

    const availableSlots = plan.timeSlots
      .filter(slot => !slot.isBooked)
      .map(slot => slot.time);

    this.logger.log(`Found ${availableSlots.length} available time slots`);
    return availableSlots;
  }

  async getUserBookings(userId: string): Promise<PlanDocument[]> {
    this.logger.log(`Getting bookings for user: ${userId}`);
    const plans = await this.plansRepository.findByUserId(userId);
    this.logger.log(`Found ${plans.length} plans with bookings for user: ${userId}`);
    return plans;
  }

  async findByDate(date: string): Promise<PlanDocument[]> {
    this.logger.log(`Finding plans for date: ${date}`);
    const searchDate = new Date(date);
    const plans = await this.plansRepository.findByDate(searchDate);
    this.logger.log(`Found ${plans.length} plans for date: ${date}`);
    return plans;
  }

  async findByDateAndDoctor(date: string, doctorId: string): Promise<PlanDocument | null> {
    this.logger.log(`Finding plan for date ${date} and doctor ${doctorId}`);
    const searchDate = new Date(date);
    const plan = await this.plansRepository.findByDateAndDoctor(searchDate, doctorId);
    if (plan) {
      this.logger.log(`Found plan for date ${date} and doctor ${doctorId}`);
    } else {
      this.logger.log(`No plan found for date ${date} and doctor ${doctorId}`);
    }
    return plan;
  }
}
