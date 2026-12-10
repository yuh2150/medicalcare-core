import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { createHash } from 'crypto';
import { Request } from 'express';
import { AuthRateLimitService } from '../services/auth-rate-limit.service';

@Injectable()
export class AuthRateLimitGuard implements CanActivate {
  constructor(private readonly rateLimitService: AuthRateLimitService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const clientAddress =
      request.ip || request.socket.remoteAddress || 'unknown';
    const endpoint =
      request.originalUrl?.split('?')[0] || request.baseUrl || 'auth';
    const clientHash = createHash('sha256').update(clientAddress).digest('hex');

    await this.rateLimitService.consume(
      `medicalcare:auth-rate-limit:${endpoint}:${clientHash}`,
    );
    return true;
  }
}
