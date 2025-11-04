import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { PlansService } from './plans.service';
import { PlansController } from './plans.controller';
import { Plan, PlanSchema } from './schemas/plan.schema';
import { PlansRepository } from './repositories/plans.repository';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: Plan.name, schema: PlanSchema }]),
    AuthModule, // Import AuthModule để cung cấp JwtService
  ],
  controllers: [PlansController],
  providers: [PlansService, PlansRepository],
})
export class PlansModule {}
