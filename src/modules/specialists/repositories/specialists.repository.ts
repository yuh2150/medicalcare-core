import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Specialist } from '../schemas/specialist.schema';
import { CreateSpecialistDto } from '../dto/create-specialist.dto';
import { UpdateSpecialistDto } from '../dto/update-specialist.dto';

@Injectable()
export class SpecialistsRepository {
  constructor(
    @InjectModel(Specialist.name) private specialistModel: Model<Specialist>,
  ) {}

  async findAll(): Promise<Specialist[]> {
    return this.specialistModel.find().exec();
  }

  async findById(id: string): Promise<Specialist> {
    const specialist = await this.specialistModel.findById(id).exec();
    if (!specialist) {
      throw new NotFoundException('Specialist not found');
    }
    return specialist;
  }

  async create(createSpecialistDto: CreateSpecialistDto): Promise<Specialist> {
    const newSpecialist = new this.specialistModel(createSpecialistDto);
    return newSpecialist.save();
  }

  async update(id: string, updateSpecialistDto: UpdateSpecialistDto): Promise<Specialist> {
    const updatedSpecialist = await this.specialistModel.findByIdAndUpdate(id, updateSpecialistDto, { new: true }).exec();
    if (!updatedSpecialist) {
      throw new NotFoundException('Specialist not found');
    }
    return updatedSpecialist;
  }

  async delete(id: string): Promise<Specialist> {
    const deletedSpecialist = await this.specialistModel.findByIdAndDelete(id).exec();
    if (!deletedSpecialist) {
      throw new NotFoundException('Specialist not found');
    }
    return deletedSpecialist;
  }
}
