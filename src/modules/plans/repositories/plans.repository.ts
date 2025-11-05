import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Plan, PlanDocument } from '../schemas/plan.schema';
import { CreatePlanDto, UpdatePlanDto } from '../dto';

@Injectable()
export class PlansRepository {
  private readonly logger = new Logger(PlansRepository.name);

  constructor(
    @InjectModel(Plan.name) private readonly planModel: Model<PlanDocument>,
  ) {}

  async create(createDto: CreatePlanDto): Promise<PlanDocument> {
    const plan = new this.planModel({
      ...createDto,
      date: new Date(createDto.date),
    });
    return plan.save();
  }

  async findAll(): Promise<PlanDocument[]> {
    return this.planModel.find().exec();
  }

  async findById(id: string): Promise<PlanDocument | null> {
    return this.planModel.findById(id).exec();
  }

  async findByDoctorId(doctorId: string): Promise<PlanDocument[]> {
    return this.planModel.find({ doctorId }).exec();
  }

  async update(id: string, updateDto: UpdatePlanDto): Promise<PlanDocument | null> {
    const updateData: any = { ...updateDto };
    if (updateDto.date) {
      updateData.date = new Date(updateDto.date);
    }
    return this.planModel.findByIdAndUpdate(id, updateData, { new: true }).exec();
  }

  async delete(id: string): Promise<PlanDocument | null> {
    return this.planModel.findByIdAndDelete(id).exec();
  }

  async count(): Promise<number> {
    return this.planModel.countDocuments().exec();
  }
}
