import { ContentModule } from '../content/content.module';
import { Module } from '@nestjs/common';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';
import { AuthModule } from '../auth/auth.module';
import { UsersModule } from '../users/users.module';
import { DoctorsModule } from '../doctors/doctors.module';
import { SpecialistsModule } from '../specialists/specialists.module';
import { PlansModule } from '../plans/plans.module';
import { AppointmentsModule } from '../appointments/appointments.module';

@Module({
  imports: [
    ContentModule,
    AuthModule,
    UsersModule,
    DoctorsModule,
    SpecialistsModule,
    PlansModule,
    AppointmentsModule,
  ],
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}
