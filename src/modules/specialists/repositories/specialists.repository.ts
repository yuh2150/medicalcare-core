import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, QueryFilter } from 'mongoose';
import { CollectionQueryDto } from '../../../common/dto/collection-query.dto';
import { escapedSearch, paginate } from '../../../common/utils/paginate';
import { CreateSpecialistDto, UpdateSpecialistDto } from '../dto';
import { Specialist, SpecialistDocument } from '../schemas/specialist.schema';

@Injectable()
export class SpecialistsRepository {
  private readonly logger = new Logger(SpecialistsRepository.name);

  constructor(
    @InjectModel(Specialist.name)
    private readonly specialistModel: Model<Specialist>,
  ) {}

  findPage(query: CollectionQueryDto) {
    const filter: QueryFilter<Specialist> = {};
    if (query.search) filter.name = escapedSearch(query.search);
    return paginate(this.specialistModel, query, filter);
  }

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

  async update(
    id: string,
    updateDto: UpdateSpecialistDto,
  ): Promise<SpecialistDocument | null> {
    return this.specialistModel
      .findByIdAndUpdate(id, updateDto, {
        returnDocument: 'after',
        runValidators: true,
      })
      .exec();
  }

  async delete(id: string): Promise<SpecialistDocument | null> {
    return this.specialistModel.findByIdAndDelete(id).exec();
  }

  async count(): Promise<number> {
    return this.specialistModel.countDocuments().exec();
  }
}
