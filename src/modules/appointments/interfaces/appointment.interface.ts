export interface IAppointment {
  doctorId: string;
  customerId: string;
  time: Date;
  reason?: string;
  createdAt: Date;
  updatedAt: Date;
}
