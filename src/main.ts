import { NestFactory } from '@nestjs/core';
import { Logger } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { configureApp, logStartup } from './app.setup';
import * as dotenv from 'dotenv';

// Load environment variables early
dotenv.config();

/**
 * Production-ready bootstrap function with comprehensive configuration
 */
async function bootstrap(): Promise<void> {
  const logger = new Logger('Bootstrap');

  try {
    // Create NestJS application
    const app = await NestFactory.create<NestExpressApplication>(AppModule, {
      logger:
        process.env.NODE_ENV === 'production'
          ? ['error', 'warn', 'log']
          : ['error', 'warn', 'log', 'debug', 'verbose'],
    });

    configureApp(app);
    app.enableShutdownHooks();

    // Get port from environment with fallback (aligned with Dockerfile and docker-compose.yml)
    const port = parseInt(process.env.PORT || '4000', 10);

    // Validate port
    if (isNaN(port) || port < 1 || port > 65535) {
      throw new Error(`Invalid port number: ${process.env.PORT}`);
    }

    // Start the server
    await app.listen(port, '0.0.0.0');

    logStartup(logger, port);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    logger.error(`Failed to start the application: ${message}`);
    if (error instanceof Error && error.stack) {
      logger.error(error.stack);
    }
    process.exit(1);
  }
}

/**
 * Handle uncaught exceptions and unhandled promise rejections
 */
process.on('uncaughtException', (error) => {
  const logger = new Logger('UncaughtException');
  logger.error('Uncaught Exception:', error.message);
  logger.error(error.stack);
  process.exit(1);
});

process.on('unhandledRejection', (reason: unknown) => {
  const logger = new Logger('UnhandledRejection');
  logger.error(
    `Unhandled rejection: ${reason instanceof Error ? reason.message : 'Unknown error'}`,
  );
  process.exit(1);
});

// Start the application
void bootstrap();
