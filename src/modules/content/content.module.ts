import { ContentAnalytics } from './content.analytics';
import {
  Appointment,
  AppointmentSchema,
} from '../appointments/schemas/appointment.schema';
import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { MongooseModule } from '@nestjs/mongoose';
import {
  Article,
  ArticleSchema,
  Media,
  MediaSchema,
  Contact,
  ContactSchema,
  Order,
  OrderSchema,
  AuditEvent,
  AuditSchema,
} from './content.schemas';
import {
  ArticlesController,
  PublishedArticlesController,
  ImagesController,
  ImageFilesController,
  ContactsController,
  AuditLogsController,
  OrdersController,
} from './content.controller';
import { ContentService } from './content.service';
import { AuditInterceptor } from './audit.interceptor';
import { AuthModule } from '../auth/auth.module';
import { User, UserSchema } from '../users/schemas/user.schema';
import { Doctor, DoctorSchema } from '../doctors/schemas/doctor.schema';

@Module({
  imports: [
    AuthModule,
    MongooseModule.forFeature([
      { name: Appointment.name, schema: AppointmentSchema },
      { name: Article.name, schema: ArticleSchema },
      { name: Media.name, schema: MediaSchema },
      { name: Contact.name, schema: ContactSchema },
      { name: Order.name, schema: OrderSchema },
      { name: AuditEvent.name, schema: AuditSchema },
      { name: User.name, schema: UserSchema },
      { name: Doctor.name, schema: DoctorSchema },
    ]),
  ],
  controllers: [
    PublishedArticlesController,
    ArticlesController,
    ImagesController,
    ImageFilesController,
    ContactsController,
    AuditLogsController,
    OrdersController,
  ],
  exports: [ContentService, ContentAnalytics],
  providers: [
    ContentService,
    ContentAnalytics,
    { provide: APP_INTERCEPTOR, useClass: AuditInterceptor },
  ],
})
export class ContentModule {}
