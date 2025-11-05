import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { SpecialistsService } from './specialists.service';
import { SpecialistsController } from './specialists.controller';
import { Specialist, SpecialistSchema } from './schemas/specialist.schema';
import { SpecialistsRepository } from './repositories/specialists.repository';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: Specialist.name, schema: SpecialistSchema }]),
    AuthModule,
  ],
  controllers: [SpecialistsController],
  providers: [SpecialistsService, SpecialistsRepository],
  exports: [SpecialistsService, SpecialistsRepository],
})
export class SpecialistsModule {}
