import { CollectionQueryDto } from '../../common/dto/collection-query.dto';
import {
  Injectable,
  Logger,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { SpecialistsRepository } from './repositories/specialists.repository';
import { CreateSpecialistDto, UpdateSpecialistDto } from './dto';
import { SpecialistDocument } from './schemas/specialist.schema';

@Injectable()
export class SpecialistsService {
  private readonly logger = new Logger(SpecialistsService.name);

  constructor(private readonly specialistsRepository: SpecialistsRepository) {}

  findPage(query: CollectionQueryDto) {
    return this.specialistsRepository.findPage(query);
  }

  async create(createDto: CreateSpecialistDto): Promise<SpecialistDocument> {
    this.logger.log(`Creating specialist: ${createDto.name}`);

    // Check if specialist with same name already exists
    const existingSpecialist = await this.specialistsRepository.findByName(
      createDto.name,
    );
    if (existingSpecialist) {
      throw new ConflictException('Specialist with this name already exists');
    }

    const specialist = await this.specialistsRepository.create(createDto);
    this.logger.log(`Successfully created specialist: ${specialist.id}`);
    return specialist;
  }

  async findAll(): Promise<SpecialistDocument[]> {
    this.logger.log('Finding all specialists');
    const specialists = await this.specialistsRepository.findAll();
    this.logger.log(`Found ${specialists.length} specialists`);
    return specialists;
  }

  async findByName(name: string): Promise<SpecialistDocument | null> {
    this.logger.log(`Finding specialist by name: ${name}`);
    return this.specialistsRepository.findByName(name);
  }

  async findById(id: string): Promise<SpecialistDocument> {
    this.logger.log(`Finding specialist by ID: ${id}`);
    const specialist = await this.specialistsRepository.findById(id);

    if (!specialist) {
      throw new NotFoundException('Specialist not found');
    }

    this.logger.log(`Successfully found specialist: ${id}`);
    return specialist;
  }

  async update(
    id: string,
    updateDto: UpdateSpecialistDto,
  ): Promise<SpecialistDocument> {
    this.logger.log(`Updating specialist: ${id}`);

    // Check if specialist exists
    const existingSpecialist = await this.specialistsRepository.findById(id);
    if (!existingSpecialist) {
      throw new NotFoundException('Specialist not found');
    }

    // Check if name is being updated and if it conflicts with another specialist
    if (updateDto.name && updateDto.name !== existingSpecialist.name) {
      const conflictingSpecialist = await this.specialistsRepository.findByName(
        updateDto.name,
      );
      if (conflictingSpecialist && conflictingSpecialist.id !== id) {
        throw new ConflictException('Specialist with this name already exists');
      }
    }

    const updatedSpecialist = await this.specialistsRepository.update(
      id,
      updateDto,
    );
    this.logger.log(`Successfully updated specialist: ${id}`);
    return updatedSpecialist!;
  }

  async delete(id: string): Promise<void> {
    this.logger.log(`Deleting specialist: ${id}`);

    const specialist = await this.specialistsRepository.findById(id);
    if (!specialist) {
      throw new NotFoundException('Specialist not found');
    }

    await this.specialistsRepository.delete(id);
    this.logger.log(`Successfully deleted specialist: ${id}`);
  }

  async count(): Promise<number> {
    return this.specialistsRepository.count();
  }
}
