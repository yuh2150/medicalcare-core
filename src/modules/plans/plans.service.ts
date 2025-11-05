import { Injectable, Logger, NotFoundException, ConflictException } from '@nestjs/common';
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
}
