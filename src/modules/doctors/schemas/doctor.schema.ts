import { isEmail } from 'class-validator';
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { ApiProperty } from '@nestjs/swagger';
import { DoctorStatus } from '../../../enums/doctor-status.enum';

export type DoctorDocument = HydratedDocument<Doctor>;

@Schema({
  timestamps: true,
  collection: 'doctors',
  versionKey: false,
})
export class Doctor {
  @Prop() deletedAt?: Date;
  @ApiProperty({
    description: 'Tên bác sĩ',
    example: 'BS. Nguyễn Văn A',
  })
  @Prop({ required: true, trim: true, maxlength: 100 })
  name: string;

  @ApiProperty({
    description: 'Email bác sĩ',
    example: 'doctor@hospital.com',
    required: false,
  })
  @Prop({
    required: false,
    lowercase: true,
    trim: true,
    validate: {
      validator: (value: string) => isEmail(value),
      message: 'Please enter a valid email',
    },
  })
  email?: string;

  @ApiProperty({
    description: 'Số điện thoại bác sĩ',
    example: '+84901234567',
    required: false,
  })
  @Prop({
    required: false,
    trim: true,
    match: [/^\+?[1-9]\d{1,14}$/, 'Please enter a valid phone number'],
  })
  phone?: string;

  @ApiProperty({
    description: 'ID chuyên khoa',
    example: '507f1f77bcf86cd799439011',
  })
  @Prop({ type: Types.ObjectId, ref: 'Specialist', required: true })
  specialtyId: Types.ObjectId;

  @ApiProperty({
    description: 'Học hàm',
    example: 'Tiến sĩ',
  })
  @Prop({
    required: true,
    enum: [
      'Giáo sư',
      'Phó Giáo sư',
      'Tiến sĩ',
      'Thạc sĩ',
      'Bác sĩ',
      'Bác sĩ Chuyên khoa I',
      'Bác sĩ Chuyên khoa II',
    ],
  })
  academicTitle: string;

  @ApiProperty({
    description: 'Học vị',
    example: 'Tiến sĩ Y khoa',
  })
  @Prop({
    required: true,
    enum: [
      'Tiến sĩ Y khoa',
      'Thạc sĩ Y khoa',
      'Bác sĩ Y khoa',
      'Cử nhân Y khoa',
    ],
  })
  academicDegree: string;

  @ApiProperty({
    description: 'Mô tả về bác sĩ',
    example: 'Bác sĩ có nhiều năm kinh nghiệm trong lĩnh vực tim mạch',
    required: false,
  })
  @Prop({ trim: true, maxlength: 5000 })
  description?: string;

  @ApiProperty({
    description: 'Thành viên các tổ chức y tế',
    example: 'Hội Tim mạch Việt Nam, Hiệp hội Bác sĩ Châu Á',
    required: false,
  })
  @Prop({ trim: true, maxlength: 500 })
  membership?: string;

  @ApiProperty({
    description: 'Quá trình đào tạo',
    example: 'Tốt nghiệp Đại học Y Hà Nội, Thạc sĩ tại Đại học Tokyo',
    required: false,
  })
  @Prop({ trim: true, maxlength: 1000 })
  training?: string;

  @ApiProperty({
    description: 'Kinh nghiệm làm việc',
    example: '10 năm kinh nghiệm tại Bệnh viện Bạch Mai, 5 năm tại Singapore',
    required: false,
  })
  @Prop({ trim: true, maxlength: 1000 })
  experience?: string;

  @ApiProperty({
    description: 'URL hình ảnh đại diện',
    example: '/images/doctors/doctor1.jpg',
    required: false,
  })
  @Prop()
  avatar?: string;

  @ApiProperty({
    description: 'Các URL hình ảnh bổ sung',
    example: ['/images/doctors/cert1.jpg', '/images/doctors/cert2.jpg'],
    required: false,
  })
  @Prop({ type: [String] })
  additionalImages?: string[];

  @ApiProperty({
    description: 'Giá khám chuyên môn (VND)',
    example: 500000,
    required: false,
  })
  @Prop({ min: 0 })
  consultationFee?: number;

  @ApiProperty({
    description: 'Trạng thái hoạt động',
    enum: DoctorStatus,
    example: DoctorStatus.ACTIVE,
  })
  @Prop({
    type: String,
    enum: Object.values(DoctorStatus),
    default: DoctorStatus.ACTIVE,
  })
  status: DoctorStatus;

  @ApiProperty({
    description: 'Thời gian tạo',
    example: '2025-11-05T10:30:00.000Z',
  })
  createdAt: Date;

  @ApiProperty({
    description: 'Thời gian cập nhật cuối',
    example: '2025-11-05T15:45:00.000Z',
  })
  updatedAt: Date;
}

export const DoctorSchema = SchemaFactory.createForClass(Doctor);

DoctorSchema.index({ createdAt: -1, _id: 1 });
DoctorSchema.index({ specialtyId: 1, createdAt: -1 });
