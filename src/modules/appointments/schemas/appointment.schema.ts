import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

@Schema()
export class Appointment extends Document {
  @Prop({ required: true })
  doctorId: string;

  @Prop({ required: true })
  customerId: string;

  @Prop({ required: true })
  time: Date;

  @Prop()
  reason: string;
}

export const AppointmentSchema = SchemaFactory.createForClass(Appointment);
