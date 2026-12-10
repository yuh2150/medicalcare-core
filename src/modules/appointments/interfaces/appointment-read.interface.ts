import { Types } from 'mongoose';
import { AppointmentStatus } from '../../../enums/appointment-status.enum';
import { AppointmentPlanTimeSlotResponseDto } from '../dto/appointment-detail.response.dto';

type ObjectIdReference = Types.ObjectId;

interface DoctorReference {
  _id: Types.ObjectId;
  name?: string;
  academicTitle?: string;
}

interface CustomerReference {
  _id: Types.ObjectId;
  name?: string;
  email?: string;
  phone?: string;
}

interface PlanReference {
  _id: Types.ObjectId;
  date?: Date;
  timeSlots?: AppointmentPlanTimeSlotResponseDto[];
}

export interface AppointmentReadModel {
  cancelReason?: string;
  diagnosis?: string;
  prescription?: string;
  fee?: number;

  _id: Types.ObjectId;
  id?: string;
  doctorId: ObjectIdReference | DoctorReference | null;
  customerId: ObjectIdReference | CustomerReference | null;
  planId?: ObjectIdReference | PlanReference;
  timeSlot: string;
  date: Date;
  reason?: string;
  status: AppointmentStatus;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}
