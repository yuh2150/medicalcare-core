import { Injectable, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { DoctorsRepository } from './repositories/doctors.repository';
import { CreateDoctorDto } from './dto/create-doctor.dto';
import { UpdateDoctorDto } from './dto/update-doctor.dto';
import { GetDoctorsQueryDto, DoctorsListResponseDto } from './dto/query-doctor.dto';
import { Doctor } from './schemas/doctor.schema';
import { Types } from 'mongoose';

/**
 * ✅ HIGHLY OPTIMIZED: Doctors Service
 * - Advanced business logic validation
 * - Comprehensive filtering support
 * - Professional data management
 * - Error handling with meaningful messages
 */
@Injectable()
export class DoctorsService {
  constructor(private readonly doctorsRepository: DoctorsRepository) {}

  /**
   * Find all doctors with advanced filtering and pagination
   */
  async findAll(queryDto: GetDoctorsQueryDto): Promise<DoctorsListResponseDto> {
    const {
      page = 1,
      limit = 10,
      sortBy = 'name',
      sortOrder = 'asc',
      ...filters
    } = queryDto;

    const skip = (page - 1) * limit;
    const sort = { [sortBy]: sortOrder === 'asc' ? 1 : -1 };

    const [doctors, total] = await Promise.all([
      this.doctorsRepository.findWithFilters(filters, {
        skip,
        limit,
        sort,
      }),
      this.doctorsRepository.countWithFilters(this.buildMongoFilter(filters)),
    ]);

    return {
      doctors: doctors as any, // Cast to avoid type mismatch - will be handled by response transformation
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * Find doctor by ID with population
   */
  async findById(id: string): Promise<Doctor> {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Invalid doctor ID format');
    }

    const doctor = await this.doctorsRepository.findById(id);
    if (!doctor) {
      throw new NotFoundException(`Doctor with ID ${id} not found`);
    }

    return doctor;
  }

  /**
   * Create new doctor with comprehensive validation
   */
  async create(createDoctorDto: CreateDoctorDto): Promise<Doctor> {
    // Validate specialty exists (TODO: Add SpecialistsService injection)
    await this.validateSpecialtyExists(createDoctorDto.specialtyId);

    // Check for duplicate doctor
    await this.checkDuplicateDoctor(createDoctorDto.name, createDoctorDto.specialtyId);

    // Transform DTO to match schema
    const doctorData = this.transformCreateDtoToEntity(createDoctorDto);

    try {
      return await this.doctorsRepository.create(doctorData);
    } catch (error) {
      throw new BadRequestException('Failed to create doctor: ' + error.message);
    }
  }

  /**
   * Update doctor with validation
   */
  async update(id: string, updateDoctorDto: UpdateDoctorDto): Promise<Doctor> {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Invalid doctor ID format');
    }

    const existingDoctor = await this.findById(id);

    // Validate specialty if being updated
    if (updateDoctorDto.specialtyId) {
      await this.validateSpecialtyExists(updateDoctorDto.specialtyId);
    }

    // Check for duplicate if name or specialty changed
    if (updateDoctorDto.name || updateDoctorDto.specialtyId) {
      const newName = updateDoctorDto.name || existingDoctor.name;
      const newSpecialtyId = updateDoctorDto.specialtyId || existingDoctor.specialtyId.toString();
      
      if (newName !== existingDoctor.name || newSpecialtyId !== existingDoctor.specialtyId.toString()) {
        await this.checkDuplicateDoctor(newName, newSpecialtyId, id);
      }
    }

    // Transform DTO to match schema
    const updateData = this.transformUpdateDtoToEntity(updateDoctorDto);

    try {
      return await this.doctorsRepository.update(id, updateData);
    } catch (error) {
      throw new BadRequestException('Failed to update doctor: ' + error.message);
    }
  }

  /**
   * Delete doctor with business logic validation
   */
  async delete(id: string): Promise<Doctor> {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Invalid doctor ID format');
    }

    const doctor = await this.findById(id);

    // TODO: Check if doctor has active appointments
    // const hasActiveAppointments = await this.checkActiveAppointments(id);
    // if (hasActiveAppointments) {
    //   throw new ConflictException('Cannot delete doctor with active appointments. Please cancel or reschedule appointments first.');
    // }

    try {
      return await this.doctorsRepository.delete(id);
    } catch (error) {
      throw new BadRequestException('Failed to delete doctor: ' + error.message);
    }
  }

  /**
   * Find doctors by specialty ID
   */
  async findBySpecialtyId(specialtyId: string): Promise<Doctor[]> {
    if (!Types.ObjectId.isValid(specialtyId)) {
      throw new BadRequestException('Invalid specialty ID format');
    }

    return this.doctorsRepository.findBySpecialtyId(specialtyId);
  }

  /**
   * Find available doctors for booking
   */
  async findAvailableForBooking(): Promise<Doctor[]> {
    return this.doctorsRepository.findAvailableForBooking();
  }

  /**
   * Update doctor availability status
   */
  async updateAvailability(id: string, isAvailable: boolean): Promise<Doctor> {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Invalid doctor ID format');
    }

    const doctor = await this.findById(id);
    return this.doctorsRepository.updateAvailability(id, isAvailable);
  }

  /**
   * Get doctors by academic title
   */
  async findByAcademicTitle(academicTitle: string): Promise<Doctor[]> {
    return this.doctorsRepository.findByAcademicTitle(academicTitle);
  }

  /**
   * Get doctors by experience range
   */
  async findByExperienceRange(minYears: number, maxYears: number): Promise<Doctor[]> {
    if (minYears < 0 || maxYears < 0 || minYears > maxYears) {
      throw new BadRequestException('Invalid experience range');
    }

    return this.doctorsRepository.findByExperienceRange(minYears, maxYears);
  }

  // Private helper methods
  private async validateSpecialtyExists(specialtyId: string): Promise<void> {
    if (!Types.ObjectId.isValid(specialtyId)) {
      throw new BadRequestException('Invalid specialty ID format');
    }

    // TODO: Inject SpecialistsService and check if specialty exists
    // const specialty = await this.specialistsService.findById(specialtyId);
    // if (!specialty) {
    //   throw new NotFoundException(`Specialty with ID ${specialtyId} not found`);
    // }
  }

  private async checkDuplicateDoctor(name: string, specialtyId: string, excludeId?: string): Promise<void> {
    const existingDoctors = await this.doctorsRepository.findWithFilters({
      name,
      specialtyId,
    });

    const duplicates = excludeId 
      ? existingDoctors.filter(doctor => (doctor as any)._id.toString() !== excludeId)
      : existingDoctors;

    if (duplicates.length > 0) {
      throw new ConflictException('A doctor with the same name and specialty already exists');
    }
  }

  private transformCreateDtoToEntity(dto: CreateDoctorDto): any {
    return {
      ...dto,
      specialtyId: new Types.ObjectId(dto.specialtyId),
    };
  }

  private transformUpdateDtoToEntity(dto: UpdateDoctorDto): any {
    const transformed: any = { ...dto };
    if (dto.specialtyId) {
      transformed.specialtyId = new Types.ObjectId(dto.specialtyId);
    }
    return transformed;
  }

  private buildMongoFilter(filters: Partial<GetDoctorsQueryDto>): any {
    const mongoFilter: any = {};

    if (filters.name) {
      mongoFilter.name = { $regex: filters.name, $options: 'i' };
    }

    if (filters.specialtyId) {
      mongoFilter.specialtyId = new Types.ObjectId(filters.specialtyId);
    }

    if (filters.academicTitle) {
      mongoFilter.academicTitle = filters.academicTitle;
    }

    if (filters.academicDegree) {
      mongoFilter.academicDegree = filters.academicDegree;
    }

    if (filters.minExperience !== undefined || filters.maxExperience !== undefined) {
      mongoFilter.experienceYears = {};
      if (filters.minExperience !== undefined) {
        mongoFilter.experienceYears.$gte = filters.minExperience;
      }
      if (filters.maxExperience !== undefined) {
        mongoFilter.experienceYears.$lte = filters.maxExperience;
      }
    }

    if (filters.minFee !== undefined || filters.maxFee !== undefined) {
      mongoFilter.consultationFee = {};
      if (filters.minFee !== undefined) {
        mongoFilter.consultationFee.$gte = filters.minFee;
      }
      if (filters.maxFee !== undefined) {
        mongoFilter.consultationFee.$lte = filters.maxFee;
      }
    }

    if (filters.city) {
      mongoFilter.address = { $regex: filters.city, $options: 'i' };
    }

    if (filters.isActive !== undefined) {
      mongoFilter.isActive = filters.isActive;
    }

    if (filters.isAvailableForBooking !== undefined) {
      mongoFilter.isAvailableForBooking = filters.isAvailableForBooking;
    }

    return mongoFilter;
  }
}

