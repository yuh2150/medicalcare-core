import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Doctor } from '../schemas/doctor.schema';
import { BaseRepository } from '../../../common/repositories/base.repository';

/**
 * ✅ OPTIMIZED: Doctors Repository
 * - Extends BaseRepository để tránh code duplication
 * - Thêm custom methods cho business logic
 */
@Injectable()
export class DoctorsRepository extends BaseRepository<Doctor> {
  protected readonly modelName = 'Doctor';

  constructor(@InjectModel(Doctor.name) doctorModel: Model<Doctor>) {
    super(doctorModel);
  }

  /**
   * Find doctors by specialty ID
   * @param specialtyId - Specialty ID
   * @returns Array of doctors with matching specialty
   */
  async findBySpecialtyId(specialtyId: string): Promise<Doctor[]> {
    return this.findAll({ specialtyId });
  }

  /**
   * Search doctors by name
   * @param name - Doctor name to search
   * @returns Array of doctors matching the name
   */
  async searchByName(name: string): Promise<Doctor[]> {
    return this.findAll({ name: { $regex: name, $options: 'i' } }); // Case-insensitive search
  }

  /**
   * Find doctors with advanced filters and pagination
   * @param filter - Filter object
   * @param options - Pagination and sorting options
   * @returns Array of doctors
   */
  async findWithFilters(
    filter: {
      specialtyId?: string;
      name?: string;
      academicTitle?: string;
      academicDegree?: string;
      minExperience?: number;
      maxExperience?: number;
      minFee?: number;
      maxFee?: number;
      city?: string;
      isActive?: boolean;
      isAvailableForBooking?: boolean;
    },
    options?: { limit?: number; skip?: number; sort?: any },
  ): Promise<Doctor[]> {
    const mongoFilter: any = {};

    // Filter by specialty ID
    if (filter.specialtyId) {
      mongoFilter.specialtyId = filter.specialtyId;
    }

    // Filter by name (case-insensitive search)
    if (filter.name) {
      mongoFilter.name = { $regex: filter.name, $options: 'i' };
    }

    // Filter by academic title
    if (filter.academicTitle) {
      mongoFilter.academicTitle = filter.academicTitle;
    }

    // Filter by academic degree
    if (filter.academicDegree) {
      mongoFilter.academicDegree = filter.academicDegree;
    }

    // Filter by experience years range
    if (filter.minExperience !== undefined || filter.maxExperience !== undefined) {
      mongoFilter.experienceYears = {};
      if (filter.minExperience !== undefined) {
        mongoFilter.experienceYears.$gte = filter.minExperience;
      }
      if (filter.maxExperience !== undefined) {
        mongoFilter.experienceYears.$lte = filter.maxExperience;
      }
    }

    // Filter by consultation fee range
    if (filter.minFee !== undefined || filter.maxFee !== undefined) {
      mongoFilter.consultationFee = {};
      if (filter.minFee !== undefined) {
        mongoFilter.consultationFee.$gte = filter.minFee;
      }
      if (filter.maxFee !== undefined) {
        mongoFilter.consultationFee.$lte = filter.maxFee;
      }
    }

    // Filter by city (search in address field)
    if (filter.city) {
      mongoFilter.address = { $regex: filter.city, $options: 'i' };
    }

    // Filter by active status
    if (filter.isActive !== undefined) {
      mongoFilter.isActive = filter.isActive;
    }

    // Filter by booking availability
    if (filter.isAvailableForBooking !== undefined) {
      mongoFilter.isAvailableForBooking = filter.isAvailableForBooking;
    }

    return this.findAll(mongoFilter, options);
  }

  /**
   * Count doctors with filters
   * @param filter - Filter object
   * @returns Number of matching doctors
   */
  async countWithFilters(filter: any): Promise<number> {
    return this.model.countDocuments(filter);
  }

  /**
   * Find doctors by academic title
   * @param academicTitle - Academic title
   * @returns Array of doctors
   */
  async findByAcademicTitle(academicTitle: string): Promise<Doctor[]> {
    return this.findAll({ academicTitle });
  }

  /**
   * Find doctors by experience range
   * @param minYears - Minimum years of experience
   * @param maxYears - Maximum years of experience
   * @returns Array of doctors
   */
  async findByExperienceRange(minYears: number, maxYears: number): Promise<Doctor[]> {
    return this.findAll({
      experienceYears: { $gte: minYears, $lte: maxYears }
    });
  }

  /**
   * Find available doctors for booking
   * @returns Array of available doctors
   */
  async findAvailableForBooking(): Promise<Doctor[]> {
    return this.findAll({
      isActive: true,
      isAvailableForBooking: true
    });
  }

  /**
   * Update doctor availability status
   * @param doctorId - Doctor ID
   * @param isAvailable - Availability status
   * @returns Updated doctor
   */
  async updateAvailability(doctorId: string, isAvailable: boolean): Promise<Doctor> {
    return this.update(doctorId, { isAvailableForBooking: isAvailable });
  }
}

