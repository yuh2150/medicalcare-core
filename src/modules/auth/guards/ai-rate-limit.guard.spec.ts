import { ExecutionContext } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AiRateLimitGuard } from './ai-rate-limit.guard';
import { AuthRateLimitService } from '../services/auth-rate-limit.service';

describe('AiRateLimitGuard', () => {
  it('keys rate limiting by authenticated actor and endpoint with configured bounds', async () => {
    const consume = jest.fn().mockResolvedValue(undefined);
    const rateLimitService = { consume } as unknown as AuthRateLimitService;
    const config = new ConfigService({
      AI_RATE_LIMIT_MAX: '25',
      AI_RATE_LIMIT_WINDOW_MS: '60000',
    });
    const guard = new AiRateLimitGuard(rateLimitService, config);

    const context = {
      switchToHttp: () => ({
        getRequest: () => ({
          user: { id: 'user-123' },
          originalUrl: '/api/v1/assistant/agent/chat?foo=1',
          ip: '127.0.0.1',
          socket: { remoteAddress: '127.0.0.1' },
        }),
      }),
    } as unknown as ExecutionContext;

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(consume).toHaveBeenCalledTimes(1);
    const [key, options] = consume.mock.calls[0] as [
      string,
      { maxAttempts: number; windowMs: number },
    ];
    expect(key).toMatch(
      /^medicalcare:ai-rate-limit:\/api\/v1\/assistant\/agent\/chat:[a-f0-9]{64}$/,
    );
    expect(options.maxAttempts).toBe(25);
    expect(options.windowMs).toBe(60000);
  });
});
