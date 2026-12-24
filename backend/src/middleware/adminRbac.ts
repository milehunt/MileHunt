import type { NextFunction, Request, Response } from 'express';
import { AppError } from './errorHandler.js';

export const ADMIN_PERMISSION_KEYS = [
  'overview',
  'recruiter_approvals',
  'job_moderation',
  'users',
  'social_users',
  'reports',
  'sent_emails',
  'ads_manager',
  'plans_revenue',
  'audit_log',
  'settings',
  'employees',
] as const;

export type AdminPermission = (typeof ADMIN_PERMISSION_KEYS)[number];

export function normalizeAdminPermissions(value: unknown): AdminPermission[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (permission): permission is AdminPermission =>
      typeof permission === 'string' &&
      ADMIN_PERMISSION_KEYS.includes(permission as AdminPermission)
  );
}

export function requireAdminPermission(permission: AdminPermission) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
      return;
    }
    if (req.user.role === 'admin') {
      next();
      return;
    }
    if (
      req.user.role === 'employee' &&
      req.user.isActive === true &&
      req.user.permissions?.includes(permission) === true
    ) {
      next();
      return;
    }
    next(
      new AppError(
        403,
        'FORBIDDEN',
        'You do not have permission to access this resource'
      )
    );
  };
}
