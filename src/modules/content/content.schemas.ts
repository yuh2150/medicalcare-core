import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

const options = {
  timestamps: true,
  toJSON: {
    transform: (_doc: unknown, value: Record<string, unknown>) => {
      value.id = String(value._id);
      delete value.__v;
      delete value.data;
      return value;
    },
  },
};

@Schema({ ...options, collection: 'articles' })
export class Article {
  @Prop({ required: true, maxlength: 200 }) title: string;
  @Prop({ required: true, unique: true, maxlength: 200 }) slug: string;
  @Prop({ maxlength: 1000 }) excerpt?: string;
  @Prop({ required: true, maxlength: 50000 }) content: string;
  @Prop() authorId: string;
  @Prop() authorName: string;
  @Prop() categoryName?: string;
  @Prop() featuredImage?: string;
  @Prop({ type: [String], default: [] }) tags: string[];
  @Prop({ enum: ['draft', 'published', 'archived'], default: 'draft' })
  status: string;
  @Prop() publishedAt?: Date;
  @Prop({ default: 0 }) viewsCount: number;
  @Prop({ default: 0 }) likesCount: number;
  @Prop({ default: 0 }) commentsCount: number;
  @Prop() deletedAt?: Date;
}
export type ArticleDocument = HydratedDocument<Article>;
export const ArticleSchema = SchemaFactory.createForClass(Article);
ArticleSchema.index({ createdAt: -1 });
ArticleSchema.index({ status: 1, deletedAt: 1, publishedAt: -1, _id: 1 });

@Schema({ ...options, collection: 'media' })
export class Media {
  @Prop({ required: true }) filename: string;
  @Prop({ required: true, maxlength: 255 }) originalName: string;
  @Prop({ required: true }) mimeType: string;
  @Prop({ required: true }) size: number;
  @Prop() url: string;
  @Prop() thumbnailUrl: string;
  @Prop({ maxlength: 500 }) alt?: string;
  @Prop({ maxlength: 30 }) category?: string;
  @Prop() uploadedBy: string;
  @Prop() uploaderName: string;
  @Prop({ type: Buffer, required: true, select: false }) data: Buffer;
  @Prop() deletedAt?: Date;
}
export type MediaDocument = HydratedDocument<Media>;
export const MediaSchema = SchemaFactory.createForClass(Media);
MediaSchema.index({ createdAt: -1 });

@Schema({ ...options, collection: 'contacts' })
export class Contact {
  @Prop({ required: true, maxlength: 100 }) name: string;
  @Prop({ required: true, maxlength: 254 }) email: string;
  @Prop({ maxlength: 30 }) phone?: string;
  @Prop({ required: true, maxlength: 200 }) subject: string;
  @Prop({ required: true, maxlength: 5000 }) message: string;
}
export type ContactDocument = HydratedDocument<Contact>;
export const ContactSchema = SchemaFactory.createForClass(Contact);
ContactSchema.index({ createdAt: -1 });

@Schema({ ...options, collection: 'audit_events' })
export class AuditEvent {
  @Prop({ required: true }) action: string;
  @Prop({ required: true }) entity: string;
  @Prop() entityId: string;
  @Prop() userId: string;
  @Prop() userName: string;
  @Prop() userRole: string;
  @Prop({ enum: ['info', 'success', 'warning', 'error'], default: 'info' })
  level: string;
  @Prop() message: string;
  @Prop({ type: { ip: String, userAgent: String }, _id: false }) details: {
    ip: string;
    userAgent: string;
  };
}
export type AuditDocument = HydratedDocument<AuditEvent>;
export const AuditSchema = SchemaFactory.createForClass(AuditEvent);
AuditSchema.index({ createdAt: -1 });

@Schema({ ...options, collection: 'orders' })
export class Order {
  createdAt: Date;
  updatedAt: Date;
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  patientId: Types.ObjectId;
  @Prop() patientName: string;
  @Prop({ type: Types.ObjectId, ref: 'Doctor' }) doctorId?: Types.ObjectId;
  @Prop() doctorName?: string;
  @Prop({ enum: ['consultation', 'medicine', 'package'], required: true })
  type: string;
  @Prop({
    type: [
      {
        id: String,
        name: String,
        quantity: Number,
        price: Number,
        total: Number,
      },
    ],
    required: true,
  })
  items: {
    id: string;
    name: string;
    quantity: number;
    price: number;
    total: number;
  }[];
  @Prop({ required: true, min: 0 }) totalAmount: number;
  @Prop({
    enum: ['pending', 'confirmed', 'completed', 'cancelled'],
    default: 'pending',
  })
  status: string;
  @Prop({ enum: ['pending', 'paid', 'refunded'], default: 'pending' })
  paymentStatus: string;
  @Prop() paymentMethod?: string;
  @Prop({ maxlength: 1000 }) notes?: string;
  @Prop() deletedAt?: Date;
}
export type OrderDocument = HydratedDocument<Order>;
export const OrderSchema = SchemaFactory.createForClass(Order);
OrderSchema.index({ createdAt: -1 });
