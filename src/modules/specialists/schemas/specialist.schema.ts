import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

@Schema()
export class Specialist extends Document {
  @Prop({ required: true })
  name: string;

  @Prop()
  description: string;

  @Prop({ type: [{ type: String }] })
  doctors: string[];
}

export const SpecialistSchema = SchemaFactory.createForClass(Specialist);
