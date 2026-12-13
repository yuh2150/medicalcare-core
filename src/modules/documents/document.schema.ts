import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export const DOCUMENT_STATUSES = [
  'uploading',
  'upload_failed',
  'pending',
  'processing',
  'indexed',
  'failed',
  'pending_delete',
  'deleting',
  'delete_failed',
  'deleted',
] as const;
@Schema({
  collection: 'documents',
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
  toJSON: {
    transform: (_doc, value: Record<string, unknown>) => {
      value.id = String(value._id);
      delete value.__v;
      delete value.lease_until;
      return value;
    },
  },
})
export class ManagedDocument {
  @Prop({ required: true }) filename: string;
  @Prop() storage_key?: string;
  @Prop({ required: true }) mime_type: string;
  @Prop({ required: true }) size: number;
  @Prop({ required: true, maxlength: 80, default: 'general' }) category: string;
  @Prop({ required: true }) checksum: string;
  @Prop({ required: true }) uploaded_by: string;
  @Prop() requested_by?: string;
  @Prop({ required: true }) tenant_id: string;
  @Prop({ required: true }) rag_document_id: string;
  @Prop({ required: true, enum: DOCUMENT_STATUSES }) processing_status: string;
  @Prop({ default: false }) deleted: boolean;
  @Prop() lease_until?: Date;
  @Prop() last_error?: string;
  @Prop() approval_status?: string;
  @Prop({ default: 0 }) attempts: number;
  created_at: Date;
  updated_at: Date;
}
export type ManagedDocumentRecord = HydratedDocument<ManagedDocument>;
export const ManagedDocumentSchema =
  SchemaFactory.createForClass(ManagedDocument);
ManagedDocumentSchema.index(
  { tenant_id: 1, checksum: 1 },
  {
    unique: true,
    partialFilterExpression: { deleted: false },
    name: 'documents_active_checksum',
  },
);
ManagedDocumentSchema.index({ tenant_id: 1, deleted: 1, created_at: -1 });
ManagedDocumentSchema.index({ processing_status: 1, lease_until: 1 });
