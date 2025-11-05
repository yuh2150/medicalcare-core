import { Module, Logger } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './modules/auth/auth.module';
import { SpecialistsModule } from './modules/specialists/specialists.module';
import { DoctorsModule } from './modules/doctors/doctors.module';
import { AppointmentsModule } from './modules/appointments/appointments.module';
import { UsersModule } from './modules/users/users.module';
import { PlansModule } from './modules/plans/plans.module';
import { getDatabaseConfig } from './config/database.config';

/**
 * Root application module
 * Configures global modules and feature modules for the Medical Care API
 */
@Module({
  imports: [
    // Global configuration module
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env.local', '.env'],
      cache: true,
      expandVariables: true,
    }),
    
    // Database connection with async configuration
    MongooseModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: getDatabaseConfig,
      inject: [ConfigService],
    }),
    
    // Core feature modules
    AuthModule,          // Authentication and authorization
    UsersModule,         // User management
    SpecialistsModule,   // Medical specialists
    DoctorsModule,       // Doctor profiles
    AppointmentsModule,  // Appointment booking
    PlansModule,         // Treatment plans
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {
  private readonly logger = new Logger(AppModule.name);

  constructor() {
    this.logger.log('Medical Care API Module initialized');
  }
}
