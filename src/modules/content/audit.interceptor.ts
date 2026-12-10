import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Request } from 'express';
import { Model } from 'mongoose';
import { Observable, catchError, concatMap, defer, switchMap } from 'rxjs';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { AuditEvent } from './content.schemas';

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(
    @InjectModel(AuditEvent.name) private readonly events: Model<AuditEvent>,
  ) {}
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context
      .switchToHttp()
      .getRequest<Request & { user?: AuthenticatedUser }>();
    if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method))
      return next.handle();
    const actor = request.user,
      entity = request.path.split('/').filter(Boolean)[2] ?? 'system';
    const action = request.path.endsWith('/login')
      ? 'LOGIN'
      : request.path.endsWith('/logout')
        ? 'LOGOUT'
        : request.method === 'POST'
          ? 'CREATE'
          : request.method === 'DELETE'
            ? 'DELETE'
            : 'UPDATE';
    return defer(() =>
      this.events.create({
        action,
        entity,
        entityId:
          typeof request.params.id === 'string' ? request.params.id : '',
        userId: actor?.id ?? '',
        userName: actor?.name ?? 'Anonymous',
        userRole: actor?.role ?? 'anonymous',
        level: 'info',
        message: `${action} ${entity}: started`,
        details: {
          ip: request.ip ?? '',
          userAgent: request.get('user-agent') ?? '',
        },
      }),
    ).pipe(
      switchMap((event) =>
        next.handle().pipe(
          concatMap(async (value: unknown) => {
            try {
              await this.events.updateOne(
                { _id: event._id },
                {
                  $set: {
                    level: 'success',
                    message: `${action} ${entity}: completed`,
                  },
                },
              );
            } catch {
              throw new ServiceUnavailableException(
                'Operation completed but audit confirmation failed; reload before retrying',
              );
            }
            return value;
          }),
          catchError(async (error: unknown) => {
            await this.events.updateOne(
              { _id: event._id },
              {
                $set: {
                  level: 'error',
                  message: `${action} ${entity}: request failed or confirmation unavailable`,
                },
              },
            );
            throw error;
          }),
        ),
      ),
    );
  }
}
