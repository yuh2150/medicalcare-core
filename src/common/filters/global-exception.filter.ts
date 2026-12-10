import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { Error as MongooseError, mongo } from 'mongoose';

interface ExceptionResponseBody {
  message?: string | string[];
  error?: string | string[];
}

function isExceptionResponseBody(
  value: unknown,
): value is ExceptionResponseBody {
  return typeof value === 'object' && value !== null;
}

/**
 * Global exception filter to handle all exceptions in the application
 * Provides consistent error response format and logging
 */
@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message: string | string[] = 'Internal server error';
    let error: string | string[] | undefined = undefined;

    if (
      typeof exception === 'object' &&
      exception !== null &&
      'type' in exception
    ) {
      const parserErrors: Record<string, { status: number; message: string }> =
        {
          'entity.too.large': {
            status: 413,
            message: 'Request body is too large',
          },
          'entity.parse.failed': {
            status: 400,
            message: 'Invalid request body',
          },
          'encoding.unsupported': {
            status: 415,
            message: 'Unsupported content encoding',
          },
          'request.aborted': { status: 400, message: 'Request was aborted' },
        };
      if (typeof exception.type === 'string' && parserErrors[exception.type]) {
        ({ status, message } = parserErrors[exception.type]);
      }
    }

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const exceptionResponse = exception.getResponse();

      if (typeof exceptionResponse === 'string') {
        message = exceptionResponse;
      } else if (isExceptionResponseBody(exceptionResponse)) {
        message = exceptionResponse.message ?? message;
        error = exceptionResponse.error;
      }
    }

    if (
      exception instanceof MongooseError.ValidationError ||
      exception instanceof MongooseError.CastError
    ) {
      status = HttpStatus.BAD_REQUEST;
      message = 'Invalid request data';
    }
    if (
      exception instanceof mongo.MongoServerError &&
      exception.code === 11000
    ) {
      status = HttpStatus.CONFLICT;
      message = 'A record with these unique fields already exists';
    }

    // Log the error for debugging (only log full stack in development)
    const errorLog = {
      status,
      message,
      path: request.path,
      method: request.method,
      timestamp: new Date().toISOString(),
      ...(process.env.NODE_ENV !== 'production' && {
        stack: exception instanceof Error ? exception.stack : undefined,
      }),
    };

    if (status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(
        'Internal Server Error',
        exception instanceof Error ? exception.stack : JSON.stringify(errorLog),
      );
    } else {
      this.logger.warn('Client Error', JSON.stringify(errorLog));
    }

    response.status(status).json({
      success: false,
      statusCode: status,
      message:
        status >= HttpStatus.INTERNAL_SERVER_ERROR
          ? 'Internal server error'
          : message,
      ...(error && { error }),
      timestamp: new Date().toISOString(),
      path: request.path,
    });
  }
}
