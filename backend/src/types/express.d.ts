import type { UserRole } from '@prisma/client';

export interface SafeUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  verified: boolean;
  avatarUrl?: string | null;
}

declare global {
  namespace Express {
    interface Request {
      user?: SafeUser;
    }
  }
}

export {};
