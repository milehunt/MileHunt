import type { UserRole } from '@prisma/client';
import type { AdminPermission } from '../middleware/adminRbac.js';

export interface SafeUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  verified: boolean;
  avatarUrl?: string | null;
  approvalStatus?: string;
  companyName?: string;
  permissions?: AdminPermission[];
  isActive?: boolean;
}

declare global {
  namespace Express {
    interface Request {
      user?: SafeUser;
    }
  }
}

export {};
