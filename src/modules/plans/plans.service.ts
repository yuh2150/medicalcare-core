import { Injectable } from '@nestjs/common';
import { PlansRepository } from './repositories/plans.repository';
import { CreatePlanDto } from './dto/create-plan.dto';
import { UpdatePlanDto } from './dto/update-plan.dto';
import { Plan } from './schemas/plan.schema';

@Injectable()
export class PlansService {
  constructor(private readonly plansRepository: PlansRepository) {}

  async findAll(): Promise<Plan[]> {
    return this.plansRepository.findAll();
  }

  async findById(id: string): Promise<Plan> {
    return this.plansRepository.findById(id);
  }

  async create(createPlanDto: CreatePlanDto): Promise<Plan> {
    return this.plansRepository.create(createPlanDto);
  }

  async update(id: string, updatePlanDto: UpdatePlanDto): Promise<Plan> {
    return this.plansRepository.update(id, updatePlanDto);
  }

  async delete(id: string): Promise<Plan> {
    return this.plansRepository.delete(id);
  }
}
