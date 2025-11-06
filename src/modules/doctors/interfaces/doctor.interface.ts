import { Types } from 'mongoose';
import { DoctorStatus } from '../../../enums/doctor-status.enum';

export interface IDoctor {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  specialtyId: Types.ObjectId;
  academicTitle: string;
  academicDegree: string;
  description?: string;
  membership?: string;
  training?: string;
  experience?: string;
  avatar?: string;
  additionalImages?: string[];
  consultationFee?: number;
  status: DoctorStatus;
  createdAt: Date;
  updatedAt: Date;
}
