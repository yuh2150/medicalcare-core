import { Logger, ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { SwaggerModule } from '@nestjs/swagger';
import { createApiDocument } from './common/openapi';
import { json, urlencoded } from 'express';
import helmet from 'helmet';
import { GlobalExceptionFilter } from './common/filters/global-exception.filter';
import { ApiResponseInterceptor } from './common/interceptors/api-response.interceptor';

export interface AppSetupOptions {
  enableSwagger?: boolean;
}

export function configureApp(
  app: NestExpressApplication,
  options: AppSetupOptions = {},
): void {
  const corsOrigins = (process.env.CORS_ORIGINS ?? 'http://localhost:3000')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  const trustProxyHops = Number(process.env.TRUST_PROXY_HOPS ?? 0);
  const requestBodyLimit = process.env.REQUEST_BODY_LIMIT ?? '1mb';

  app.set('trust proxy', trustProxyHops);
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'same-site' } }));
  app.use(json({ limit: requestBodyLimit }));
  app.use(urlencoded({ extended: false, limit: requestBodyLimit }));
  app.useGlobalFilters(new GlobalExceptionFilter());
  app.useGlobalInterceptors(new ApiResponseInterceptor());
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      disableErrorMessages: process.env.NODE_ENV === 'production',
      validationError: { target: false, value: false },
    }),
  );
  app.setGlobalPrefix('api/v1');
  app.enableCors({
    origin: corsOrigins,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'X-Requested-With',
      'Accept',
      'Origin',
    ],
    credentials: true,
    optionsSuccessStatus: 200,
  });
  if (
    options.enableSwagger ??
    (process.env.NODE_ENV !== 'production' ||
      process.env.ENABLE_SWAGGER === 'true')
  ) {
    SwaggerModule.setup('api/v1/docs', app, createApiDocument(app));
  }
}

export function logStartup(logger: Logger, port: number): void {
  logger.log(
    `Medical Care API started successfully on http://localhost:${port}`,
  );
  if (process.env.NODE_ENV !== 'production') {
    logger.log(`API documentation: http://localhost:${port}/api/v1/docs`);
  }
}
