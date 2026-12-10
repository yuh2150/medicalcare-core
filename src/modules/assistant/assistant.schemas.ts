import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Schema as MongoSchema } from 'mongoose';

@Schema({ timestamps: true, collection: 'assistant_health_records' })
export class AssistantHealthRecord {
  @Prop({ required: true, unique: true }) patientId: string;
  @Prop({ type: [String], default: [] }) careTeamIds: string[];
  @Prop({ type: [String], default: undefined }) medicalHistory?: string[];
  @Prop({ type: [String], default: undefined }) allergies?: string[];
  @Prop({ type: [String], default: undefined }) medications?: string[];
  @Prop({ type: MongoSchema.Types.Mixed }) vitals?: Record<string, unknown>;
  @Prop({ type: MongoSchema.Types.Mixed }) symptoms?: Record<string, unknown>;
  @Prop({ default: 'patient_reported_unverified' }) source: string;
}
export const AssistantHealthRecordSchema = SchemaFactory.createForClass(
  AssistantHealthRecord,
);

@Schema({ timestamps: true, collection: 'assistant_facilities' })
export class AssistantFacility {
  @Prop({ required: true, maxlength: 200 }) name: string;
  @Prop({ required: true, maxlength: 500 }) address: string;
  @Prop({ type: [String], default: [] }) specialtyIds: string[];
  @Prop({ default: true }) active: boolean;
}
export const AssistantFacilitySchema =
  SchemaFactory.createForClass(AssistantFacility);

@Schema({ timestamps: true, collection: 'assistant_specialty_routes' })
export class AssistantSpecialtyRoute {
  @Prop({ required: true, maxlength: 100 }) phrase: string;
  @Prop({ required: true }) specialtyId: string;
  @Prop({ required: true }) sourceUrl: string;
  @Prop({ required: true }) approvedBy: string;
  @Prop({ default: true }) active: boolean;
}
export const AssistantSpecialtyRouteSchema = SchemaFactory.createForClass(
  AssistantSpecialtyRoute,
);
AssistantSpecialtyRouteSchema.index(
  { phrase: 1, specialtyId: 1 },
  { unique: true },
);

@Schema({ timestamps: true, collection: 'assistant_reminders' })
export class AssistantReminder {
  @Prop({ required: true }) patientId: string;
  @Prop({ required: true }) appointmentId: string;
  @Prop({ required: true }) remindAt: Date;
  @Prop({ required: true }) appointmentStart: Date;
}
export const AssistantReminderSchema =
  SchemaFactory.createForClass(AssistantReminder);
AssistantReminderSchema.index(
  { patientId: 1, appointmentId: 1 },
  { unique: true },
);
AssistantReminderSchema.index({ patientId: 1, remindAt: 1 });

@Schema({ timestamps: true, collection: 'assistant_clinical_drafts' })
export class AssistantDraft {
  @Prop({ required: true }) patientId: string;
  @Prop({ required: true }) authorId: string;
  @Prop({ required: true }) kind: string;
  @Prop({ required: true, maxlength: 12000 }) content: string;
  @Prop({
    enum: ['draft', 'pending_review', 'approved', 'rejected'],
    default: 'draft',
  })
  status: string;
  @Prop() reviewerId?: string;
  @Prop({ maxlength: 1000 }) reviewNote?: string;
}
export const AssistantDraftSchema =
  SchemaFactory.createForClass(AssistantDraft);
AssistantDraftSchema.index({ authorId: 1, status: 1, createdAt: -1 });
