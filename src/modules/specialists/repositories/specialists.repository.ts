import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Specialist, SpecialistDocument } from '../schemas/specialist.schema';
import { CreateSpecialistDto, UpdateSpecialistDto } from '../dto';

@Injectable()
export class SpecialistsRepository {
  private readonly logger = new Logger(SpecialistsRepository.name);

  constructor(
    @InjectModel(Specialist.name) private readonly specialistModel: Model<SpecialistDocument>,
  ) {}

  async create(createDto: CreateSpecialistDto): Promise<SpecialistDocument> {
    const specialist = new this.specialistModel(createDto);
    return specialist.save();
  }

  async findAll(): Promise<SpecialistDocument[]> {
    return this.specialistModel.find().exec();
  }

  async findById(id: string): Promise<SpecialistDocument | null> {
    return this.specialistModel.findById(id).exec();
  }

  async findByName(name: string): Promise<SpecialistDocument | null> {
    return this.specialistModel.findOne({ name }).exec();
  }

  async update(id: string, updateDto: UpdateSpecialistDto): Promise<SpecialistDocument | null> {
    return this.specialistModel.findByIdAndUpdate(id, updateDto, { new: true }).exec();
  }

  async delete(id: string): Promise<SpecialistDocument | null> {
    return this.specialistModel.findByIdAndDelete(id).exec();
  }

  async count(): Promise<number> {
    return this.specialistModel.countDocuments().exec();
  }
}
