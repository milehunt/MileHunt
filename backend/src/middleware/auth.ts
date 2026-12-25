import type { UserRole } from '@prisma/client';
import type { NextFunction, Request, Response } from 'express';
import { clearSessionCookie, verifySessionToken } from '../lib/auth.js';
import { getEnv } from '../lib/env.js';
import { prisma } from '../lib/prisma.js';
import { AppError } from './errorHandler.js';
import { normalizeAdminPermissions } from './adminRbac.js';

export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const env = getEnv();
    const token = req.cookies?.[env.COOKIE_NAME];
    if (!token || typeof token !== 'string') {
      next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
      return;
    }

    let payload;
    try {
      payload = verifySessionToken(token);
    } catch {
      clearSessionCookie(res);
      next(new AppError(401, 'UNAUTHORIZED', 'Invalid or expired session'));
      return;
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        verified: true,
        avatarUrl: true,
        status: true,
        emailVerified: true,
        approvalStatus: true,
        companyName: true,
        tokenVersion: true,
        permissions: true,
        isActive: true,
      },
    });

    if (!user) {
      clearSessionCookie(res);
      next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
      return;
    }

    if (user.status === 'Suspended') {
      clearSessionCookie(res);
      next(
        new AppError(
          403,
          'ACCOUNT_SUSPENDED',
          'Your account has been suspended'
        )
      );
      return;
    }

    if (user.role === 'employee' && !user.isActive) {
      clearSessionCookie(res);
      next(new AppError(403, 'ACCOUNT_DISABLED', 'Your employee account is disabled'));
      return;
    }

    if ((user.tokenVersion ?? 0) !== payload.ver) {
      clearSessionCookie(res);
      next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
      return;
    }

    if (user.emailVerified === false) {
      clearSessionCookie(res);
      next(
        new AppError(
          403,
          'EMAIL_NOT_VERIFIED',
          'Please verify your email address before continuing.'
        )
      );
      return;
    }

    if (
      user.role === 'recruiter' &&
      user.approvalStatus &&
      user.approvalStatus !== 'approved' &&
      user.approvalStatus !== 'pending_approval'
    ) {
      clearSessionCookie(res);
      next(
        new AppError(
          403,
          user.approvalStatus === 'rejected'
            ? 'RECRUITER_REJECTED'
            : 'EMAIL_NOT_VERIFIED',
          user.approvalStatus === 'rejected'
            ? 'Your recruiter account request was rejected.'
            : 'Please verify your email address before continuing.'
        )
      );
      return;
    }

    req.user = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      verified: user.verified,
      avatarUrl: user.avatarUrl,
      ...(user.role === 'recruiter'
        ? {
            approvalStatus: user.approvalStatus ?? 'approved',
            companyName: user.companyName ?? '',
          }
        : {}),
      ...(user.role === 'employee'
        ? {
            permissions: normalizeAdminPermissions(user.permissions),
            isActive: user.isActive,
          }
        : {}),
    };
    next();
  } catch (err) {
    next(err);
  }
}

export async function optionalAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const env = getEnv();
    const token = req.cookies?.[env.COOKIE_NAME];
    if (!token || typeof token !== 'string') {
      next();
      return;
    }
    let payload;
    try {
      payload = verifySessionToken(token);
    } catch {
      next();
      return;
    }
    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        verified: true,
        avatarUrl: true,
        status: true,
        emailVerified: true,
        approvalStatus: true,
        companyName: true,
        tokenVersion: true,
        permissions: true,
        isActive: true,
      },
    });
    if (
      user &&
      user.status !== 'Suspended' &&
      (user.role !== 'employee' || user.isActive) &&
      user.emailVerified !== false &&
      (user.role !== 'recruiter' ||
        !user.approvalStatus ||
        user.approvalStatus === 'approved') &&
      (user.tokenVersion ?? 0) === payload.ver
    ) {
      req.user = {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        verified: user.verified,
        avatarUrl: user.avatarUrl,
        ...(user.role === 'employee'
          ? {
              permissions: normalizeAdminPermissions(user.permissions),
              isActive: user.isActive,
            }
          : {}),
      };
    }
    next();
  } catch {
    next();
  }
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      next(
        new AppError(
          403,
          'FORBIDDEN',
          'You do not have permission to access this resource'
        )
      );
      return;
    }
    next();
  };
}
