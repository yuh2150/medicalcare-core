import { Injectable } from '@nestjs/common';
import { DoctorsRepository } from './repositories/doctors.repository';
import { CreateDoctorDto } from './dto/create-doctor.dto';
import { UpdateDoctorDto } from './dto/update-doctor.dto';
import { Doctor } from './schemas/doctor.schema';

@Injectable()
export class DoctorsService {
  constructor(private readonly doctorsRepository: DoctorsRepository) {}

  async findAll(): Promise<Doctor[]> {
    return this.doctorsRepository.findAll();
  }

  async findById(id: string): Promise<Doctor> {
    return this.doctorsRepository.findById(id);
  }

  async create(createDoctorDto: CreateDoctorDto): Promise<Doctor> {
    return this.doctorsRepository.create(createDoctorDto);
  }

  async update(id: string, updateDoctorDto: UpdateDoctorDto): Promise<Doctor> {
    return this.doctorsRepository.update(id, updateDoctorDto);
  }

  async delete(id: string): Promise<Doctor> {
    return this.doctorsRepository.delete(id);
  }
}
