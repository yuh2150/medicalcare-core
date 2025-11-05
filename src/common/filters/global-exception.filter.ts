import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Response } from 'express';

/**
 * Global exception filter to handle all exceptions in the application
 * Provides consistent error response format and logging
 */
@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Internal server error';
    let error: string | string[] | undefined = undefined;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const exceptionResponse = exception.getResponse();
      
      if (typeof exceptionResponse === 'string') {
        message = exceptionResponse;
      } else if (typeof exceptionResponse === 'object' && exceptionResponse !== null) {
        const responseObj = exceptionResponse as Record<string, any>;
        message = responseObj.message || message;
        error = responseObj.error;
      }
    } else if (exception instanceof Error) {
      message = exception.message;
    }

    // Log the error for debugging (only log full stack in development)
    const errorLog = {
      status,
      message,
      path: request.url,
      method: request.method,
      timestamp: new Date().toISOString(),
      ...(process.env.NODE_ENV !== 'production' && {
        stack: exception instanceof Error ? exception.stack : undefined,
      }),
    };

    if (status >= 500) {
      this.logger.error('Internal Server Error', exception instanceof Error ? exception.stack : JSON.stringify(errorLog));
    } else {
      this.logger.warn('Client Error', JSON.stringify(errorLog));
    }

    response.status(status).json({
      success: false,
      statusCode: status,
      message,
      ...(error && { error }),
      timestamp: new Date().toISOString(),
      path: request.url,
    });
  }
}
