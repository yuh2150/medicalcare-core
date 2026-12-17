import { AssistantRagDemoController } from './assistant-rag-demo.controller';
import { SkinResearchController } from './skin-research.controller';
import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module';
import { AppointmentsModule } from '../appointments/appointments.module';
import { DoctorsModule } from '../doctors/doctors.module';
import { SpecialistsModule } from '../specialists/specialists.module';
import { PlansModule } from '../plans/plans.module';
import { Order, OrderSchema } from '../content/content.schemas';
import { User, UserSchema } from '../users/schemas/user.schema';
import {
  AssistantDraft,
  AssistantDraftSchema,
  AssistantFacility,
  AssistantFacilitySchema,
  AssistantHealthRecord,
  AssistantHealthRecordSchema,
  AssistantReminder,
  AssistantReminderSchema,
  AssistantSpecialtyRoute,
  AssistantSpecialtyRouteSchema,
} from './assistant.schemas';
import { AssistantAgentController } from './assistant-agent.controller';
import { AssistantController } from './assistant.controller';
import { AssistantService } from './assistant.service';
import { AssistantRepository } from './assistant.repository';
import { AssistantEvidenceService } from './assistant-evidence.service';
import { AssistantKnowledgeController } from './assistant-knowledge.controller';

@Module({
  imports: [
    AuthModule,
    AppointmentsModule,
    DoctorsModule,
    SpecialistsModule,
    PlansModule,
    MongooseModule.forFeature([
      { name: AssistantHealthRecord.name, schema: AssistantHealthRecordSchema },
      { name: AssistantFacility.name, schema: AssistantFacilitySchema },
      {
        name: AssistantSpecialtyRoute.name,
        schema: AssistantSpecialtyRouteSchema,
      },
      { name: AssistantReminder.name, schema: AssistantReminderSchema },
      { name: AssistantDraft.name, schema: AssistantDraftSchema },
      { name: Order.name, schema: OrderSchema },
      { name: User.name, schema: UserSchema },
    ]),
  ],
  controllers: [
    AssistantController,
    AssistantAgentController,
    AssistantRagDemoController,
    SkinResearchController,
    AssistantKnowledgeController,
  ],
  providers: [AssistantService, AssistantRepository, AssistantEvidenceService],
})
export class AssistantModule {}
