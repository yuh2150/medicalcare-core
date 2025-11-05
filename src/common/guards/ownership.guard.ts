import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { OWNERSHIP_KEY, OWNERSHIP_REQUIRED } from '../decorators/ownership.decorator';

/**
 * Guard để check ownership của resource
 * Chỉ cho phép user sở hữu resource hoặc admin truy cập
 */
@Injectable()
export class OwnershipGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const ownershipRequired = this.reflector.getAllAndOverride<string>(OWNERSHIP_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    // Nếu không có decorator, không check ownership
    if (!ownershipRequired) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;
    const paramId = request.params.id;

    if (!user) {
      throw new ForbiddenException('User not authenticated');
    }

    // Admin có thể truy cập tất cả
    if (user.role === 'admin') {
      return true;
    }

    // Check ownership nếu required
    if (ownershipRequired === OWNERSHIP_REQUIRED && user.id !== paramId) {
      throw new ForbiddenException('You do not have permission to access this resource');
    }

    return true;
  }
}

