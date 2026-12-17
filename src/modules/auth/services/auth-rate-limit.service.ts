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

export interface RateLimitOptions {
  maxAttempts?: number;
  windowMs?: number;
  errorMessage?: string;
  unavailableMessage?: string;
}

@Injectable()
export class AuthRateLimitService implements OnModuleDestroy {
  private readonly logger = new Logger(AuthRateLimitService.name);
  private readonly maxAttempts = 10;
  private readonly windowMs = 15 * 60 * 1000;

  constructor(@Inject(AUTH_RATE_LIMIT_REDIS) private readonly redis: Redis) {}

  async consume(key: string, options?: RateLimitOptions): Promise<void> {
    const maxAttempts = options?.maxAttempts ?? this.maxAttempts;
    const windowMs = options?.windowMs ?? this.windowMs;
    const errorMessage =
      options?.errorMessage ?? 'Too many authentication attempts';
    const unavailableMessage =
      options?.unavailableMessage ??
      'Authentication is temporarily unavailable';

    try {
      if (this.redis.status === 'wait') {
        await this.redis.connect();
      }

      const result: unknown = await this.redis.eval(
        RATE_LIMIT_SCRIPT,
        1,
        key,
        windowMs,
      );
      const count = this.getCount(result);

      if (count > maxAttempts) {
        throw new HttpException(errorMessage, HttpStatus.TOO_MANY_REQUESTS);
      }
    } catch (error: unknown) {
      if (error instanceof HttpException && error.getStatus() === 429) {
        throw error;
      }

      this.logger.error('Rate limit store is unavailable');
      throw new ServiceUnavailableException(unavailableMessage);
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
