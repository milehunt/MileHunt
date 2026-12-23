import type { UserRole } from '@prisma/client';

export interface SafeUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  phone_number?: string | null;
  is_phone_verified?: boolean;
}

declare global {
  namespace Express {
    interface Request {
      user?: SafeUser;
    }
  }
}

export {};
