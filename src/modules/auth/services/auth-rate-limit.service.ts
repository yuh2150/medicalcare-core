import {
  Inject,
  Injectable,
  HttpException,
  HttpStatus,
  Logger,
  OnModuleDestroy,
  ServiceUnavailableException,
} from '@nestjs/common';
import Redis from 'ioredis';

export const AUTH_RATE_LIMIT_REDIS = Symbol('AUTH_RATE_LIMIT_REDIS');

const RATE_LIMIT_SCRIPT = `
local count = redis.call('INCR', KEYS[1])
if count == 1 then
  redis.call('PEXPIRE', KEYS[1], ARGV[1])
end
return { count, redis.call('PTTL', KEYS[1]) }
`;

@Injectable()
export class AuthRateLimitService implements OnModuleDestroy {
  private readonly logger = new Logger(AuthRateLimitService.name);
  private readonly maxAttempts = 10;
  private readonly windowMs = 15 * 60 * 1000;

  constructor(@Inject(AUTH_RATE_LIMIT_REDIS) private readonly redis: Redis) {}

  async consume(key: string): Promise<void> {
    try {
      if (this.redis.status === 'wait') {
        await this.redis.connect();
      }

      const result: unknown = await this.redis.eval(
        RATE_LIMIT_SCRIPT,
        1,
        key,
        this.windowMs,
      );
      const count = this.getCount(result);

      if (count > this.maxAttempts) {
        throw new HttpException(
          'Too many authentication attempts',
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
    } catch (error: unknown) {
      if (error instanceof HttpException && error.getStatus() === 429) {
        throw error;
      }

      this.logger.error('Authentication rate limit store is unavailable');
      throw new ServiceUnavailableException(
        'Authentication is temporarily unavailable',
      );
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.redis.status === 'end') {
      return;
    }

    try {
      await this.redis.quit();
    } catch {
      this.redis.disconnect();
    }
  }

  private getCount(result: unknown): number {
    if (
      !Array.isArray(result) ||
      result.length !== 2 ||
      typeof result[0] !== 'number'
    ) {
      throw new Error('Invalid response from authentication rate limit store');
    }

    return result[0];
  }
}
