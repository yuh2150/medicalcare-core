import { Types } from 'mongoose';
import { ITimeSlot } from './time-slot.interface';

export interface IPlan {
  id: string;
  doctorId: Types.ObjectId;
  date: Date;
  timeSlots: ITimeSlot[];
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}
