import { CollectionQueryDto } from '../../common/dto/collection-query.dto';
import {
  Injectable,
  Logger,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { DoctorsRepository } from './repositories/doctors.repository';
import { CreateDoctorDto, UpdateDoctorDto } from './dto';
import { DoctorDocument } from './schemas/doctor.schema';

@Injectable()
export class DoctorsService {
  private readonly logger = new Logger(DoctorsService.name);

  constructor(private readonly doctorsRepository: DoctorsRepository) {}

  findPage(query: CollectionQueryDto) {
    return this.doctorsRepository.findPage(query);
  }

  async create(createDto: CreateDoctorDto): Promise<DoctorDocument> {
    this.logger.log(`Creating doctor: ${createDto.name}`);

    // Check if doctor with same name already exists
    const existingDoctor = await this.doctorsRepository.findByName(
      createDto.name,
    );
    if (existingDoctor) {
      throw new ConflictException('Doctor with this name already exists');
    }

    // Check if email is provided and already exists
    if (createDto.email) {
      const existingEmailDoctor = await this.doctorsRepository.findByEmail(
        createDto.email,
      );
      if (existingEmailDoctor) {
        throw new ConflictException('Doctor with this email already exists');
      }
    }

    // Check if phone is provided and already exists
    if (createDto.phone) {
      const existingPhoneDoctor = await this.doctorsRepository.findByPhone(
        createDto.phone,
      );
      if (existingPhoneDoctor) {
        throw new ConflictException(
          'Doctor with this phone number already exists',
        );
      }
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
    this.logger.log(
      `Found ${doctors.length} doctors for specialty: ${specialtyId}`,
    );
    return doctors;
  }

  async searchByName(name: string): Promise<DoctorDocument[]> {
    this.logger.log(`Searching doctors by name: ${name}`);
    const doctors = await this.doctorsRepository.searchByName(name);
    this.logger.log(`Found ${doctors.length} doctors for name: ${name}`);
    return doctors;
  }

  async findByEmail(email: string): Promise<DoctorDocument | null> {
    this.logger.log(`Finding doctor by email: ${email}`);
    const doctor = await this.doctorsRepository.findByEmail(email);
    if (doctor) {
      this.logger.log(`Successfully found doctor by email: ${email}`);
    } else {
      this.logger.log(`No doctor found with email: ${email}`);
    }
    return doctor;
  }

  async findByPhone(phone: string): Promise<DoctorDocument | null> {
    this.logger.log(`Finding doctor by phone: ${phone}`);
    const doctor = await this.doctorsRepository.findByPhone(phone);
    if (doctor) {
      this.logger.log(`Successfully found doctor by phone: ${phone}`);
    } else {
      this.logger.log(`No doctor found with phone: ${phone}`);
    }
    return doctor;
  }

  async findByStatus(status: string): Promise<DoctorDocument[]> {
    this.logger.log(`Finding doctors by status: ${status}`);
    const doctors = await this.doctorsRepository.findByStatus(status);
    this.logger.log(`Found ${doctors.length} doctors with status: ${status}`);
    return doctors;
  }

  async update(
    id: string,
    updateDto: UpdateDoctorDto,
  ): Promise<DoctorDocument> {
    this.logger.log(`Updating doctor: ${id}`);

    const existingDoctor = await this.doctorsRepository.findById(id);
    if (!existingDoctor) {
      throw new NotFoundException('Doctor not found');
    }

    // Check if name is being updated and if it conflicts with another doctor
    if (updateDto.name && updateDto.name !== existingDoctor.name) {
      const conflictingDoctor = await this.doctorsRepository.findByName(
        updateDto.name,
      );
      if (conflictingDoctor && conflictingDoctor.id !== id) {
        throw new ConflictException('Doctor with this name already exists');
      }
    }

    // Check if email is being updated and if it conflicts with another doctor
    if (updateDto.email && updateDto.email !== existingDoctor.email) {
      const conflictingEmailDoctor = await this.doctorsRepository.findByEmail(
        updateDto.email,
      );
      if (conflictingEmailDoctor && conflictingEmailDoctor.id !== id) {
        throw new ConflictException('Doctor with this email already exists');
      }
    }

    // Check if phone is being updated and if it conflicts with another doctor
    if (updateDto.phone && updateDto.phone !== existingDoctor.phone) {
      const conflictingPhoneDoctor = await this.doctorsRepository.findByPhone(
        updateDto.phone,
      );
      if (conflictingPhoneDoctor && conflictingPhoneDoctor.id !== id) {
        throw new ConflictException(
          'Doctor with this phone number already exists',
        );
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
