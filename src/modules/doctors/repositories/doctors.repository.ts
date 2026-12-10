import { referenceFilter } from '../../../common/utils/reference-filter';
import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, QueryFilter } from 'mongoose';
import { CollectionQueryDto } from '../../../common/dto/collection-query.dto';
import { enumQuery } from '../../../common/utils/enum-query';
import { escapedSearch, paginate } from '../../../common/utils/paginate';
import { DoctorStatus } from '../../../enums/doctor-status.enum';
import { Specialist } from '../../specialists/schemas/specialist.schema';
import { CreateDoctorDto, UpdateDoctorDto } from '../dto';
import { Doctor, DoctorDocument } from '../schemas/doctor.schema';

@Injectable()
export class DoctorsRepository {
  private readonly logger = new Logger(DoctorsRepository.name);

  constructor(
    @InjectModel(Specialist.name)
    private readonly specialties: Model<Specialist>,
    @InjectModel(Doctor.name)
    private readonly doctorModel: Model<Doctor>,
  ) {}

  async findPage(query: CollectionQueryDto) {
    const filter: QueryFilter<Doctor> = {
      deletedAt: { $exists: false },
    };
    if (query.specialty) {
      const ids = await this.specialties
        .find({ name: escapedSearch(query.specialty) })
        .distinct('_id');
      filter.specialtyId = { $in: ids.flatMap((id) => [id, String(id)]) };
    }
    if (query.search) {
      const ids = await this.specialties
        .find({ name: escapedSearch(query.search) })
        .distinct('_id');
      filter.$or = [
        { name: escapedSearch(query.search) },
        { specialtyId: { $in: ids.flatMap((id) => [id, String(id)]) } },
      ];
    }
    if (query.specialtyId)
      filter.specialtyId = referenceFilter(query.specialtyId);
    if (query.status) filter.status = enumQuery(query.status, DoctorStatus);
    if (query.maxFee !== undefined)
      filter.consultationFee = { $lt: query.maxFee };
    return paginate(this.doctorModel, query, filter, [
      { path: 'specialtyId', select: 'name' },
    ]);
  }

  async create(createDto: CreateDoctorDto): Promise<DoctorDocument> {
    const doctor = new this.doctorModel(createDto);
    return doctor.save();
  }

  async findAll(): Promise<DoctorDocument[]> {
    return this.doctorModel
      .find({ deletedAt: { $exists: false } })
      .populate('specialtyId', 'name')
      .exec();
  }

  async findById(id: string): Promise<DoctorDocument | null> {
    return this.doctorModel.findById(id).populate('specialtyId', 'name').exec();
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
    return this.doctorModel
      .findOne({ email: email.toLowerCase().trim() })
      .exec();
  }

  async findByPhone(phone: string): Promise<DoctorDocument | null> {
    return this.doctorModel.findOne({ phone: phone.trim() }).exec();
  }

  async findBySpecialtyId(specialtyId: string): Promise<DoctorDocument[]> {
    return this.doctorModel
      .find({ specialtyId: referenceFilter(specialtyId) })
      .populate('specialtyId', 'name')
      .exec();
  }

  async findByStatus(status: string): Promise<DoctorDocument[]> {
    return this.doctorModel
      .find({ status: enumQuery(status, DoctorStatus) })
      .exec();
  }

  async update(
    id: string,
    updateDto: UpdateDoctorDto,
  ): Promise<DoctorDocument | null> {
    return this.doctorModel
      .findByIdAndUpdate(id, updateDto, {
        returnDocument: 'after',
        runValidators: true,
      })
      .exec();
  }

  async delete(id: string): Promise<DoctorDocument | null> {
    return this.doctorModel
      .findByIdAndUpdate(
        id,
        { $set: { deletedAt: new Date(), status: 'inactive' } },
        { returnDocument: 'after' },
      )
      .exec();
  }

  async count(): Promise<number> {
    return this.doctorModel
      .countDocuments({ deletedAt: { $exists: false } })
      .exec();
  }
}
