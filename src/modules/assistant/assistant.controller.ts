import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AssistantService } from './assistant.service';
import {
  AssistantRunDto,
  FacilityDto,
  HealthRecordDto,
  ReviewDecisionDto,
  SpecialtyRoutingDto,
} from './assistant.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AiRateLimitGuard } from '../auth/guards/ai-rate-limit.guard';
import { GetUser } from '../../common/decorators/get-user.decorator';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { ObjectIdValidationPipe } from '../../common/pipes/object-id-validation.pipe';

@ApiTags('Assistant tools')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard)
@Controller('assistant')
export class AssistantController {
  constructor(private readonly service: AssistantService) {}
  @Get('tools') catalog(@GetUser() actor: AuthenticatedUser) {
    return this.service.catalog(actor);
  }
  @Get('options') options(@GetUser() actor: AuthenticatedUser) {
    return this.service.options(actor);
  }
  @Get('health-record') health(@GetUser() actor: AuthenticatedUser) {
    return this.service.health(actor);
  }
  @Post('run')
  @UseGuards(AiRateLimitGuard)
  run(
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Body() dto: AssistantRunDto,
    @GetUser() actor: AuthenticatedUser,
  ) {
    return this.service.run(dto, actor, idempotencyKey);
  }
  @Put('health-record') saveHealth(
    @Body() dto: HealthRecordDto,
    @GetUser() actor: AuthenticatedUser,
  ) {
    return this.service.saveHealth(dto, actor);
  }
  @Post('facilities') createFacility(
    @Body() dto: FacilityDto,
    @GetUser() actor: AuthenticatedUser,
  ) {
    return this.service.facility(dto, actor);
  }
  @Put('specialty-routes') saveSpecialtyRoute(
    @Body() dto: SpecialtyRoutingDto,
    @GetUser() actor: AuthenticatedUser,
  ) {
    return this.service.specialtyRoute(dto, actor);
  }
  @Put('facilities/:id') updateFacility(
    @Param('id', ObjectIdValidationPipe) id: string,
    @Body() dto: FacilityDto,
    @GetUser() actor: AuthenticatedUser,
  ) {
    return this.service.facility(dto, actor, id);
  }
  @Get('reminders') reminders(@GetUser() actor: AuthenticatedUser) {
    return this.service.dueReminders(actor);
  }
  @Get('reviews') reviews(@GetUser() actor: AuthenticatedUser) {
    return this.service.reviews(actor);
  }
  @Post('reviews/:id/decision') review(
    @Param('id', ObjectIdValidationPipe) id: string,
    @Body() dto: ReviewDecisionDto,
    @GetUser() actor: AuthenticatedUser,
  ) {
    return this.service.review(id, dto, actor);
  }
}
