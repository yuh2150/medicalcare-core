import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { SpecialistsService } from './specialists.service';
import { SpecialistsController } from './specialists.controller';
import { Specialist, SpecialistSchema } from './schemas/specialist.schema';
import { SpecialistsRepository } from './repositories/specialists.repository';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: Specialist.name, schema: SpecialistSchema }]),
  ],
  controllers: [SpecialistsController],
  providers: [SpecialistsService, SpecialistsRepository],
})
export class SpecialistsModule {}
