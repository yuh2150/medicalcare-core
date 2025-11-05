import { Injectable, Logger, NotFoundException, ConflictException } from '@nestjs/common';
import { DoctorsRepository } from './repositories/doctors.repository';
import { CreateDoctorDto, UpdateDoctorDto } from './dto';
import { DoctorDocument } from './schemas/doctor.schema';

@Injectable()
export class DoctorsService {
  private readonly logger = new Logger(DoctorsService.name);

  constructor(private readonly doctorsRepository: DoctorsRepository) {}

  async create(createDto: CreateDoctorDto): Promise<DoctorDocument> {
    this.logger.log(`Creating doctor: ${createDto.name}`);

    // Check if doctor with same name already exists
    const existingDoctor = await this.doctorsRepository.findByName(createDto.name);
    if (existingDoctor) {
      throw new ConflictException('Doctor with this name already exists');
    }

    const doctor = await this.doctorsRepository.create(createDto);
    this.logger.log(`Successfully created doctor: ${doctor.id}`);
    return doctor;
  }

  async findAll(): Promise<DoctorDocument[]> {
    this.logger.log('Finding all doctors');
    const doctors = await this.doctorsRepository.findAll();
    this.logger.log(`Found ${doctors.length} doctors`);
    return doctors;
  }

  async findById(id: string): Promise<DoctorDocument> {
    this.logger.log(`Finding doctor by ID: ${id}`);
    const doctor = await this.doctorsRepository.findById(id);
    
    if (!doctor) {
      throw new NotFoundException('Doctor not found');
    }

    this.logger.log(`Successfully found doctor: ${id}`);
    return doctor;
  }

  async findBySpecialtyId(specialtyId: string): Promise<DoctorDocument[]> {
    this.logger.log(`Finding doctors for specialty: ${specialtyId}`);
    const doctors = await this.doctorsRepository.findBySpecialtyId(specialtyId);
    this.logger.log(`Found ${doctors.length} doctors for specialty: ${specialtyId}`);
    return doctors;
  }

  async update(id: string, updateDto: UpdateDoctorDto): Promise<DoctorDocument> {
    this.logger.log(`Updating doctor: ${id}`);

    const existingDoctor = await this.doctorsRepository.findById(id);
    if (!existingDoctor) {
      throw new NotFoundException('Doctor not found');
    }

    // Check if name is being updated and if it conflicts with another doctor
    if (updateDto.name && updateDto.name !== existingDoctor.name) {
      const conflictingDoctor = await this.doctorsRepository.findByName(updateDto.name);
      if (conflictingDoctor && conflictingDoctor.id !== id) {
        throw new ConflictException('Doctor with this name already exists');
      }
    }

    const updatedDoctor = await this.doctorsRepository.update(id, updateDto);
    this.logger.log(`Successfully updated doctor: ${id}`);
    return updatedDoctor!;
  }

  async delete(id: string): Promise<void> {
    this.logger.log(`Deleting doctor: ${id}`);

    const doctor = await this.doctorsRepository.findById(id);
    if (!doctor) {
      throw new NotFoundException('Doctor not found');
    }

    await this.doctorsRepository.delete(id);
    this.logger.log(`Successfully deleted doctor: ${id}`);
  }

  async count(): Promise<number> {
    return this.doctorsRepository.count();
  }
}
