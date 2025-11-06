import { UserRole } from '../enums/user-role.enum';
import { UserStatus } from '../enums/user-status.enum';

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
        phone: string;
        role: UserRole;
        status: UserStatus;
        name: string;
      };
    }
  }
}

export {};