import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'crypto';
import { Request } from 'express';
import { AuthRateLimitService } from '../services/auth-rate-limit.service';

interface RequestWithUser extends Request {
  user?: { id?: string; sub?: string };
}

@Injectable()
export class AiRateLimitGuard implements CanActivate {
  private readonly maxAttempts: number;
  private readonly windowMs: number;

  constructor(
    private readonly rateLimitService: AuthRateLimitService,
    configService: ConfigService,
  ) {
    const configuredMax = Number(
      configService.get<string>('AI_RATE_LIMIT_MAX'),
    );
    const configuredWindow = Number(
      configService.get<string>('AI_RATE_LIMIT_WINDOW_MS'),
    );
    this.maxAttempts =
      Number.isFinite(configuredMax) && configuredMax > 0 ? configuredMax : 30;
    this.windowMs =
      Number.isFinite(configuredWindow) && configuredWindow >= 1000
        ? configuredWindow
        : 60_000;
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const actor =
      request.user?.id ||
      request.user?.sub ||
      request.ip ||
      request.socket.remoteAddress ||
      'unknown';
    const endpoint =
      request.originalUrl?.split('?')[0] || request.baseUrl || 'ai';
    const actorHash = createHash('sha256').update(String(actor)).digest('hex');

    await this.rateLimitService.consume(
      `medicalcare:ai-rate-limit:${endpoint}:${actorHash}`,
      {
        maxAttempts: this.maxAttempts,
        windowMs: this.windowMs,
        errorMessage: 'Too many AI requests; please try again shortly',
        unavailableMessage: 'AI rate limiting is temporarily unavailable',
      },
    );
    return true;
  }
}
