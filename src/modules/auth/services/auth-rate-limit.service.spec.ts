import {
  HttpException,
  HttpStatus,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import Redis from 'ioredis';
import { AuthRateLimitService } from './auth-rate-limit.service';

describe('AuthRateLimitService', () => {
  let errorSpy: jest.SpyInstance;

  beforeEach(() => {
    errorSpy = jest.spyOn(Logger.prototype, 'error').mockImplementation();
  });

  afterEach(() => {
    errorSpy.mockRestore();
  });

  function createRedis(result: unknown): Redis {
    return {
      status: 'ready',
      connect: jest.fn(),
      eval: jest.fn().mockResolvedValue(result),
      quit: jest.fn().mockResolvedValue('OK'),
      disconnect: jest.fn(),
    } as unknown as Redis;
  }

  it('allows attempts at the configured limit', async () => {
    const redis = createRedis([10, 900_000]);
    const service = new AuthRateLimitService(redis);

    await expect(service.consume('rate-key')).resolves.toBeUndefined();
  });

  it('rejects attempts above the configured limit', async () => {
    const redis = createRedis([11, 900_000]);
    const service = new AuthRateLimitService(redis);

    await expect(service.consume('rate-key')).rejects.toBeInstanceOf(
      HttpException,
    );

    try {
      await service.consume('rate-key');
    } catch (error: unknown) {
      expect((error as HttpException).getStatus()).toBe(
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  });

  it('fails closed when Redis is unavailable', async () => {
    const redis = createRedis([1, 900_000]);
    jest
      .spyOn(redis, 'eval')
      .mockRejectedValue(new Error('connection refused'));
    const service = new AuthRateLimitService(redis);

    await expect(service.consume('rate-key')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
