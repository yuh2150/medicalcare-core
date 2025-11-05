import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { GlobalExceptionFilter } from './common/filters/global-exception.filter';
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
    const app = await NestFactory.create(AppModule, {
      logger: ['error', 'warn', 'log', 'debug', 'verbose'],
    });

    // Global exception filter for centralized error handling
    app.useGlobalFilters(new GlobalExceptionFilter());

    // Global validation pipe with security and performance optimizations
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,                // Remove non-whitelisted properties
        forbidNonWhitelisted: true,     // Throw error if non-whitelisted properties are present
        transform: true,                // Automatically transform payloads to DTO instances
        disableErrorMessages: process.env.NODE_ENV === 'production', // Hide detailed errors in production
        validationError: {
          target: false,                // Don't expose target object in errors
          value: false,                 // Don't expose value in errors
        },
      }),
    );

    // Set global API prefix
    app.setGlobalPrefix('api/v1');

    // Configure CORS for security
    const corsOrigins = process.env.CORS_ORIGINS?.split(',') || ['http://localhost:3000'];
    app.enableCors({
      origin: process.env.NODE_ENV === 'production' ? corsOrigins : '*',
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

    // Security headers
    app.use((req: any, res: any, next: any) => {
      res.header('X-Content-Type-Options', 'nosniff');
      res.header('X-Frame-Options', 'DENY');
      res.header('X-XSS-Protection', '1; mode=block');
      res.header('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
      next();
    });

    // Swagger documentation setup (only in non-production environments)
    if (process.env.NODE_ENV !== 'production') {
      const config = new DocumentBuilder()
        .setTitle('Medical Care API')
        .setDescription('Comprehensive medical care management system API')
        .setVersion('1.0.0')
        .setContact(
          'Medical Care Team',
          'https://medicalcare.com',
          'support@medicalcare.com'
        )
        .setLicense('MIT', 'https://opensource.org/licenses/MIT')
        .addServer('http://localhost:3000', 'Development Server')
        .addServer('https://api.medicalcare.com', 'Production Server')
        .addBearerAuth(
          {
            type: 'http',
            scheme: 'bearer',
            bearerFormat: 'JWT',
            name: 'JWT',
            description: 'Enter JWT token',
            in: 'header',
          },
          'JWT-auth',
        )
        .addTag('Health Check', 'API health and status endpoints')
        .addTag('Authentication', 'User authentication and authorization')
        .addTag('Users', 'User management endpoints')
        .addTag('Specialists', 'Medical specialists management')
        .addTag('Doctors', 'Doctor profiles and information')
        .addTag('Appointments', 'Appointment booking and management')
        .addTag('Plans', 'Treatment plans and schedules')
        .build();

      const document = SwaggerModule.createDocument(app, config);
      SwaggerModule.setup('docs', app, document, {
        swaggerOptions: {
          persistAuthorization: true,
          displayRequestDuration: true,
          filter: true,
          showExtensions: true,
          showCommonExtensions: true,
        },
      });
    }

    // Get port from environment with fallback
    const port = parseInt(process.env.PORT || '3000', 10);
    
    // Validate port
    if (isNaN(port) || port < 1 || port > 65535) {
      throw new Error(`Invalid port number: ${process.env.PORT}`);
    }

    // Start the server
    await app.listen(port, '0.0.0.0');
    
    // Log startup information
    logger.log(`🚀 Medical Care API started successfully`);
    logger.log(`📡 Server running on: http://localhost:${port}`);
    logger.log(`🌍 Environment: ${process.env.NODE_ENV || 'development'}`);
    
    if (process.env.NODE_ENV !== 'production') {
      logger.log(`📚 API Documentation: http://localhost:${port}/docs`);
      logger.log(`🔍 Health Check: http://localhost:${port}/api/v1`);
    }

  } catch (error) {
    logger.error('❌ Failed to start the application:', error.message);
    logger.error(error.stack);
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

process.on('unhandledRejection', (reason, promise) => {
  const logger = new Logger('UnhandledRejection');
  logger.error('Unhandled Rejection at:', promise);
  logger.error('Reason:', reason);
  process.exit(1);
});

/**
 * Handle graceful shutdown
 */
process.on('SIGTERM', () => {
  const logger = new Logger('SIGTERM');
  logger.log('SIGTERM received, shutting down gracefully...');
  process.exit(0);
});

process.on('SIGINT', () => {
  const logger = new Logger('SIGINT');
  logger.log('SIGINT received, shutting down gracefully...');
  process.exit(0);
});

// Start the application
bootstrap();
