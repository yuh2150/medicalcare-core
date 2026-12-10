import {
  Specialist,
  SpecialistSchema,
} from '../specialists/schemas/specialist.schema';
import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { DoctorsService } from './doctors.service';
import { DoctorsController } from './doctors.controller';
import { Doctor, DoctorSchema } from './schemas/doctor.schema';
import { DoctorsRepository } from './repositories/doctors.repository';
import { AuthModule } from '../auth/auth.module';
import { SpecialistsModule } from '../specialists/specialists.module';
import { PlansModule } from '../plans/plans.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Specialist.name, schema: SpecialistSchema },
      { name: Doctor.name, schema: DoctorSchema },
    ]),
    AuthModule,
    SpecialistsModule,
    PlansModule,
  ],
  controllers: [DoctorsController],
  providers: [DoctorsService, DoctorsRepository],
  exports: [DoctorsService, DoctorsRepository],
})
export class DoctorsModule {}
