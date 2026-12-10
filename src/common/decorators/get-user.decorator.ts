import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { AuthenticatedUser } from '../interfaces/authenticated-user.interface';
import { AuthenticatedRequest } from '../interfaces/authenticated-request.interface';

/**
 * Decorator to extract user from request
 * @param data - Optional property name to extract from user object
 * @param ctx - Execution context
 * @returns User object or specific property if data is provided
 */
export const GetUser = createParamDecorator(
  (data: keyof AuthenticatedUser | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest<AuthenticatedRequest>();
    const user = request.user;

    if (!user) {
      return undefined;
    }

    return data ? user[data] : user;
  },
);
