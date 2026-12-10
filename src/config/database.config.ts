import { ConfigService } from '@nestjs/config';
import { MongooseModuleOptions } from '@nestjs/mongoose';

export const getDatabaseConfig = (
  configService: ConfigService,
): MongooseModuleOptions => {
  const uri = configService.get<string>('MONGO_URI');
  if (!uri) {
    throw new Error('MONGO_URI must be configured');
  }

  return {
    uri,
    maxPoolSize: Number(configService.get<string>('MONGO_MAX_POOL_SIZE') ?? 20),
    minPoolSize: Number(configService.get<string>('MONGO_MIN_POOL_SIZE') ?? 2),
    serverSelectionTimeoutMS: 10_000,
    connectTimeoutMS: 10_000,
    socketTimeoutMS: 30_000,
    maxIdleTimeMS: 60_000,
    retryWrites: true,
    autoIndex: configService.get<string>('NODE_ENV') !== 'production',
  };
};
