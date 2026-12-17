import {
  BadGatewayException,
  Body,
  Controller,
  Get,
  Post,
  ServiceUnavailableException,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { IsIn, IsString } from 'class-validator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AiRateLimitGuard } from '../auth/guards/ai-rate-limit.guard';
import { resolveServiceTimeoutMs } from '../../common/utils/upstream-url';

const questions = [
  'What time does the fictional demo help desk open?',
  'What time does the fictional demo library close?',
];
class RagDemoQuestion {
  @IsString()
  @IsIn(questions)
  question!: string;
}

@UseGuards(JwtAuthGuard)
@Controller('assistant/demo/rag')
export class AssistantRagDemoController {
  constructor(private readonly config: ConfigService) {}
  private enabled() {
    return (
      this.config.get('RAG_DEMO_ENABLED') === 'true' &&
      this.config.get('STAGING_ISOLATED') === 'true' &&
      this.config.get('DEPLOYMENT_ENVIRONMENT') === 'staging'
    );
  }
  @Get('status') status() {
    return { enabled: this.enabled(), mode: 'synthetic_only' };
  }
  @Post('chat')
  @UseGuards(AiRateLimitGuard)
  async chat(@Body() body: RagDemoQuestion) {
    if (!this.enabled())
      throw new ServiceUnavailableException('Staging FAQ demo disabled');
    const origin = this.config.get<string>('RAG_DEMO_ORIGIN');
    const key = this.config.get<string>('RAG_DEMO_SERVICE_KEY');
    if (
      !origin ||
      !key ||
      key.length < 32 ||
      origin !== 'https://core.internal/staging-rag/chat'
    )
      throw new ServiceUnavailableException('Staging FAQ demo not configured');
    // No browser credential, actor data or arbitrary prompt is sent to the RAG/LLM service.
    try {
      const timeoutMs = resolveServiceTimeoutMs(
        this.config,
        'RAG_DEMO_TIMEOUT_MS',
        70000,
      );
      const response = await fetch(origin, {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(timeoutMs),
        headers: {
          Authorization: `Bearer ${key}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ question: body.question }),
      });
      if (!response.ok) throw new Error('upstream_failed');
      const value = (await response.json()) as Record<string, unknown>;
      if (
        value.mode !== 'synthetic_only' ||
        typeof value.answer !== 'string' ||
        !Array.isArray(value.citations) ||
        typeof value.insufficient_evidence !== 'boolean'
      )
        throw new Error('invalid_upstream');
      return value;
    } catch {
      throw new BadGatewayException('Staging FAQ demo unavailable');
    }
  }
}
