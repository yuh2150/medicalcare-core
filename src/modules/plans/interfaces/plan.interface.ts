import { Types } from 'mongoose';

export interface IPlan {
  id: string;
  doctorId: Types.ObjectId;
  date: Date;
  timeSlots: string[];
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}
