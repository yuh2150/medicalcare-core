import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { User, UserSchema } from '../users/schemas/user.schema';
import { JwtStrategy } from './strategies/jwt.strategy';
import { JwtUtilService } from '../../utils/jwt.service';
import { AuthRateLimitGuard } from './guards/auth-rate-limit.guard';
import {
  AUTH_RATE_LIMIT_REDIS,
  AuthRateLimitService,
} from './services/auth-rate-limit.service';
import Redis from 'ioredis';
import { SignOptions } from 'jsonwebtoken';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: User.name, schema: UserSchema }]),
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => {
        const secret = configService.get<string>('JWT_ACCESS_SECRET');
        if (!secret || secret === 'default_secret') {
          throw new Error(
            'JWT_ACCESS_SECRET must be set in environment variables',
          );
        }
        const expiresIn =
          configService.get<string>('JWT_ACCESS_EXPIRES_IN') || '3600s';
        return {
          secret,
          signOptions: { expiresIn: expiresIn as SignOptions['expiresIn'] },
        };
      },
      inject: [ConfigService],
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    JwtStrategy,
    JwtUtilService,
    AuthRateLimitGuard,
    AuthRateLimitService,
    {
      provide: AUTH_RATE_LIMIT_REDIS,
      useFactory: (configService: ConfigService): Redis => {
        const redisUrl = configService.get<string>('REDIS_URL');
        if (!redisUrl) {
          throw new Error('REDIS_URL must be set in environment variables');
        }

        return new Redis(redisUrl, {
          lazyConnect: true,
          enableOfflineQueue: false,
          maxRetriesPerRequest: 1,
          connectTimeout: 5_000,
          commandTimeout: 2_000,
          retryStrategy: (attempt) =>
            attempt > 10 ? null : Math.min(attempt * 100, 1_000),
          tls: redisUrl.startsWith('rediss://')
            ? {
                rejectUnauthorized:
                  configService.get<string>('REDIS_TLS_REJECT_UNAUTHORIZED') !==
                  'false',
              }
            : undefined,
        });
      },
      inject: [ConfigService],
    },
  ],
  exports: [
    AuthRateLimitGuard,
    AuthRateLimitService,
    AuthService,
    JwtUtilService,
    PassportModule,
    JwtModule,
    AUTH_RATE_LIMIT_REDIS,
  ],
})
export class AuthModule {}
