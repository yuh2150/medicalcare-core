import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Plan } from '../schemas/plan.schema';
import { CreatePlanDto } from '../dto/create-plan.dto';
import { UpdatePlanDto } from '../dto/update-plan.dto';

@Injectable()
export class PlansRepository {
  constructor(
    @InjectModel(Plan.name) private planModel: Model<Plan>,
  ) {}

  async findAll(): Promise<Plan[]> {
    return this.planModel.find().exec();
  }

  async findById(id: string): Promise<Plan> {
    const plan = await this.planModel.findById(id).exec();
    if (!plan) {
      throw new NotFoundException('Plan not found');
    }
    return plan;
  }

  async create(createPlanDto: CreatePlanDto): Promise<Plan> {
    const newPlan = new this.planModel(createPlanDto);
    return newPlan.save();
  }

  async update(id: string, updatePlanDto: UpdatePlanDto): Promise<Plan> {
    const updatedPlan = await this.planModel.findByIdAndUpdate(id, updatePlanDto, { new: true }).exec();
    if (!updatedPlan) {
      throw new NotFoundException('Plan not found');
    }
    return updatedPlan;
  }

  async delete(id: string): Promise<Plan> {
    const deletedPlan = await this.planModel.findByIdAndDelete(id).exec();
    if (!deletedPlan) {
      throw new NotFoundException('Plan not found');
    }
    return deletedPlan;
  }
}
