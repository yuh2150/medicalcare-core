import { Types } from 'mongoose';

export interface IDoctor {
  id: string;
  name: string;
  specialtyId: Types.ObjectId;
  academicTitle: string;
  academicDegree: string;
  profileImage?: string;
  createdAt: Date;
  updatedAt: Date;
}
