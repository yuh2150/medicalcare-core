import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Doctor, DoctorDocument } from '../schemas/doctor.schema';
import { CreateDoctorDto, UpdateDoctorDto } from '../dto';

@Injectable()
export class DoctorsRepository {
  private readonly logger = new Logger(DoctorsRepository.name);

  constructor(
    @InjectModel(Doctor.name) private readonly doctorModel: Model<DoctorDocument>,
  ) {}

  async create(createDto: CreateDoctorDto): Promise<DoctorDocument> {
    const doctor = new this.doctorModel(createDto);
    return doctor.save();
  }

  async findAll(): Promise<DoctorDocument[]> {
    return this.doctorModel.find().exec();
  }

  async findById(id: string): Promise<DoctorDocument | null> {
    return this.doctorModel.findById(id).exec();
  }

  async findByName(name: string): Promise<DoctorDocument | null> {
    return this.doctorModel.findOne({ name }).exec();
  }

  async searchByName(name: string): Promise<DoctorDocument[]> {
    const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return this.doctorModel
      .find({ name: { $regex: escapedName, $options: 'i' } })
      .populate('specialtyId', 'name')
      .exec();
  }

  async findByEmail(email: string): Promise<DoctorDocument | null> {
    return this.doctorModel.findOne({ email: email.toLowerCase().trim() }).exec();
  }

  async findByPhone(phone: string): Promise<DoctorDocument | null> {
    return this.doctorModel.findOne({ phone: phone.trim() }).exec();
  }

  async findBySpecialtyId(specialtyId: string): Promise<DoctorDocument[]> {
    return this.doctorModel.find({ specialtyId }).exec();
  }

  async findByStatus(status: string): Promise<DoctorDocument[]> {
    return this.doctorModel.find({ status }).exec();
  }

  async update(id: string, updateDto: UpdateDoctorDto): Promise<DoctorDocument | null> {
    return this.doctorModel.findByIdAndUpdate(id, updateDto, { new: true }).exec();
  }

  async delete(id: string): Promise<DoctorDocument | null> {
    return this.doctorModel.findByIdAndDelete(id).exec();
  }

  async count(): Promise<number> {
    return this.doctorModel.countDocuments().exec();
  }
}
