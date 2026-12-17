import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { randomUUID } from 'crypto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AiRateLimitGuard } from '../auth/guards/ai-rate-limit.guard';
import { GetUser } from '../../common/decorators/get-user.decorator';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { AssistantEvidenceService } from './assistant-evidence.service';

export class KnowledgeChatDto {
  @IsString() @MinLength(1) @MaxLength(4000) message!: string;
  @IsOptional()
  @IsString()
  @Matches(/^[A-Za-z0-9_-]{16,128}$/)
  conversation_id?: string;
}

class ConversationIdDto {
  @IsString() @Matches(/^[A-Za-z0-9_-]{16,128}$/) id!: string;
}

@Controller('assistant/knowledge')
@UseGuards(JwtAuthGuard)
export class AssistantKnowledgeController {
  constructor(private readonly evidence: AssistantEvidenceService) {}

  @Get('status') @Header('Cache-Control', 'no-store') status() {
    return { enabled: this.evidence.configured(), evidence_required: true };
  }

  @Post('chat')
  @UseGuards(AiRateLimitGuard)
  @Header('Cache-Control', 'no-store')
  chat(@Body() body: KnowledgeChatDto, @GetUser() actor: AuthenticatedUser) {
    return this.evidence.chat(
      body.message,
      actor,
      body.conversation_id || randomUUID(),
    );
  }

  @Delete('conversations/:id')
  @HttpCode(204)
  async clear(
    @Param() params: ConversationIdDto,
    @GetUser() actor: AuthenticatedUser,
  ) {
    await this.evidence.clear(actor, params.id);
  }
}
