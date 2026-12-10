import { Doctor, DoctorSchema } from '../doctors/schemas/doctor.schema';
import { User, UserSchema } from '../users/schemas/user.schema';
import { Module, forwardRef } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AppointmentsService } from './appointments.service';
import { AppointmentsController } from './appointments.controller';
import { Appointment, AppointmentSchema } from './schemas/appointment.schema';
import { AuthModule } from '../auth/auth.module';
import { AppointmentsRepository } from './repositories/appointments.repository';
import { PlansModule } from '../plans/plans.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Doctor.name, schema: DoctorSchema },
      { name: User.name, schema: UserSchema },

      { name: Appointment.name, schema: AppointmentSchema },
    ]),
    AuthModule,
    forwardRef(() => PlansModule),
  ],
  controllers: [AppointmentsController],
  providers: [AppointmentsService, AppointmentsRepository],
  exports: [AppointmentsService, AppointmentsRepository],
})
export class AppointmentsModule {}
