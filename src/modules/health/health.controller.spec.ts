import { ServiceUnavailableException } from '@nestjs/common';
import Redis from 'ioredis';
import { Connection } from 'mongoose';
import { HealthController } from './health.controller';

describe('HealthController', () => {
  function createController(
    options: { mongoFails?: boolean; redisFails?: boolean } = {},
  ) {
    const pingMongo = jest.fn().mockImplementation(() => {
      if (options.mongoFails) {
        return Promise.reject(new Error('MongoDB unavailable'));
      }
      return Promise.resolve({ ok: 1 });
    });
    const pingRedis = jest.fn().mockImplementation(() => {
      if (options.redisFails) {
        return Promise.reject(new Error('Redis unavailable'));
      }
      return Promise.resolve('PONG');
    });
    const connection = {
      db: { admin: () => ({ ping: pingMongo }) },
    } as unknown as Connection;
    const redis = { ping: pingRedis } as unknown as Redis;

    return new HealthController(connection, redis);
  }

  it('reports liveness without depending on infrastructure', () => {
    expect(createController().live()).toEqual({ status: 'ok' });
  });

  it('reports ready only when MongoDB and Redis respond', async () => {
    await expect(createController().ready()).resolves.toEqual({ status: 'ok' });
    await expect(
      createController({ redisFails: true }).ready(),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    await expect(
      createController({ mongoFails: true }).ready(),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('awaits the initial lazy Redis connection before pinging', async () => {
    const redis = {
      status: 'wait',
      connect: jest.fn().mockImplementation(async () => {
        await Promise.resolve();
        redis.status = 'ready';
      }),
      ping: jest.fn().mockImplementation(() => {
        if (redis.status !== 'ready') {
          return Promise.reject(new Error('Stream is not writeable'));
        }
        return Promise.resolve('PONG');
      }),
    };
    const connection = {
      db: { admin: () => ({ ping: jest.fn().mockResolvedValue({ ok: 1 }) }) },
    } as unknown as Connection;
    const controller = new HealthController(
      connection,
      redis as unknown as Redis,
    );

    await expect(controller.ready()).resolves.toEqual({ status: 'ok' });
    await expect(controller.ready()).resolves.toEqual({ status: 'ok' });
    expect(redis.connect).toHaveBeenCalledTimes(1);
    expect(redis.ping).toHaveBeenCalledTimes(2);
  });

  it('remains unavailable when the initial Redis connection fails', async () => {
    const redis = {
      status: 'wait',
      connect: jest.fn().mockRejectedValue(new Error('Redis unavailable')),
      ping: jest.fn(),
    };
    const connection = {
      db: { admin: () => ({ ping: jest.fn().mockResolvedValue({ ok: 1 }) }) },
    } as unknown as Connection;
    const controller = new HealthController(
      connection,
      redis as unknown as Redis,
    );

    await expect(controller.ready()).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    expect(redis.ping).not.toHaveBeenCalled();
  });
});
