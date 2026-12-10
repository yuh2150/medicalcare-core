import { ExecutionContext } from '@nestjs/common';
import { createHash } from 'crypto';
import { Request } from 'express';
import { AuthRateLimitService } from '../services/auth-rate-limit.service';
import { AuthRateLimitGuard } from './auth-rate-limit.guard';

describe('AuthRateLimitGuard', () => {
  it('uses a shared-store key with a hashed client address and endpoint', async () => {
    const consume = jest.fn<Promise<void>, [string]>().mockResolvedValue();
    const rateLimitService = { consume } as unknown as AuthRateLimitService;
    const guard = new AuthRateLimitGuard(rateLimitService);
    const request = {
      ip: '203.0.113.10',
      route: { path: '/login' },
      originalUrl: '/login',
      socket: { remoteAddress: '203.0.113.10' },
    } as unknown as Request;
    const context = {
      switchToHttp: () => ({ getRequest: <T>() => request as T }),
    } as ExecutionContext;

    await expect(guard.canActivate(context)).resolves.toBe(true);

    const addressHash = createHash('sha256')
      .update('203.0.113.10')
      .digest('hex');
    expect(consume).toHaveBeenCalledWith(
      `medicalcare:auth-rate-limit:/login:${addressHash}`,
    );
  });
});
