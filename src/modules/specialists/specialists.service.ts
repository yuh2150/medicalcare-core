import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Specialist } from './schemas/specialist.schema';
import { CreateSpecialistDto } from './dto/create-specialist.dto';
import { UpdateSpecialistDto } from './dto/update-specialist.dto';
import { SpecialistsRepository } from './repositories/specialists.repository';

@Injectable()
export class SpecialistsService {
  constructor(
    private readonly specialistsRepository: SpecialistsRepository,
  ) {}

  async findAll(): Promise<Specialist[]> {
    return this.specialistsRepository.findAll();
  }

  async findById(id: string): Promise<Specialist> {
    return this.specialistsRepository.findById(id);
  }

  async create(createSpecialistDto: CreateSpecialistDto): Promise<Specialist> {
    return this.specialistsRepository.create(createSpecialistDto);
  }

  async update(id: string, updateSpecialistDto: UpdateSpecialistDto): Promise<Specialist> {
    return this.specialistsRepository.update(id, updateSpecialistDto);
  }

  async delete(id: string): Promise<Specialist> {
    return this.specialistsRepository.delete(id);
  }
}
