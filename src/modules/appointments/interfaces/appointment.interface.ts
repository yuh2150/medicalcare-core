import { Types } from 'mongoose';
import { AppointmentStatus } from '../../../enums/appointment-status.enum';

export interface IAppointment {
  id: string;
  doctorId: Types.ObjectId;
  customerId: Types.ObjectId;
  planId?: Types.ObjectId;
  timeSlot: string;
  date: Date;
  reason?: string;
  status: AppointmentStatus;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}
