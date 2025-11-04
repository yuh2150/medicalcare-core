import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

@Schema()
export class Plan extends Document {
  @Prop({ required: true })
  doctorId: string;

  @Prop({ required: true })
  date: Date;

  @Prop({ required: true })
  timeSlots: string[];
}

export const PlanSchema = SchemaFactory.createForClass(Plan);
