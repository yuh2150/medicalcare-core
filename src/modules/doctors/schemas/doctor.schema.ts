import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

@Schema({ 
  timestamps: true,
  collection: 'doctors'
})
export class Doctor extends Document {
  @Prop({ required: true, trim: true, maxlength: 100 })
  name: string;

  @Prop({ type: Types.ObjectId, ref: 'Specialist', required: true })
  specialtyId: Types.ObjectId;

  @Prop({ 
    required: true, 
    enum: ['Giáo sư', 'Phó Giáo sư', 'Tiến sĩ', 'Thạc sĩ', 'Bác sĩ', 'Bác sĩ Chuyên khoa I', 'Bác sĩ Chuyên khoa II'] 
  })
  academicTitle: string; // Học hàm

  @Prop({ 
    required: true,
    enum: ['Tiến sĩ Y khoa', 'Thạc sĩ Y khoa', 'Bác sĩ Y khoa', 'Cử nhân Y khoa'] 
  })
  academicDegree: string; // Học vị

  @Prop({ maxlength: 2000 })
  description: string; // Mô tả

  @Prop({ required: true})
  memberships: String; // Thành viên các tổ chức

  @Prop({ type: [String], default: [] })
  education: String[]; // Đào tạo

  @Prop({ required: true, min: 0, max: 50 })
  experienceYears: number; // Kinh nghiệm (số năm)

  @Prop()
  profileImage: string; // URL hình ảnh

  @Prop({ min: 0 })
  consultationFee: number; // Giá khám

  @Prop({ type: [String], default: [] })
  expertises: String[]; // Chuyên môn

  // Thông tin liên hệ
  @Prop({ 
    required: true,
    match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    lowercase: true,
    trim: true 
  })
  email: string;

  @Prop({ 
    required: true,
    match: /^(\+84|84|0)([3|5|7|8|9])+([0-9]{8})$/
  })
  phone: string;

  @Prop({ maxlength: 200 })
  address: string;

  // Trạng thái
  @Prop({ default: true })
  isActive: boolean;

  @Prop({ default: true })
  isAvailableForBooking: boolean;
}

export const DoctorSchema = SchemaFactory.createForClass(Doctor);

// Tạo indexes
DoctorSchema.index({ specialtyId: 1 });
DoctorSchema.index({ academicTitle: 1 });
DoctorSchema.index({ experienceYears: 1 });
DoctorSchema.index({ consultationFee: 1 });
DoctorSchema.index({ name: 'text', description: 'text' });
