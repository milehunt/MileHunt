import type { Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { normalizeAdminPermissions, requireAdminPermission } from '../middleware/adminRbac.js';
import { requireRole } from '../middleware/auth.js';

function requestAs(
  role: 'admin' | 'employee',
  permissions: string[] = [],
  isActive = true
) {
  return {
    user: {
      id: 'user-1',
      name: 'Test User',
      email: 'test@example.com',
      role,
      verified: true,
      permissions,
      isActive,
    },
  } as Request;
}

describe('admin section RBAC', () => {
  it('lets admins bypass section permissions', () => {
    const next = vi.fn();
    requireAdminPermission('settings')(
      requestAs('admin', [], true),
      {} as Response,
      next
    );
    expect(next).toHaveBeenCalledOnce();
    expect(next.mock.calls[0]).toEqual([]);
  });

  it('allows only an active employee with the requested permission', () => {
    const next = vi.fn();
    requireAdminPermission('reports')(
      requestAs('employee', ['reports'], true),
      {} as Response,
      next
    );
    expect(next).toHaveBeenCalledOnce();
    expect(next.mock.calls[0]).toEqual([]);
  });

  it.each([
    ['missing permission', ['users'], true],
    ['inactive employee', ['reports'], false],
    ['unknown permission', ['super_admin'], true],
  ])('denies an employee with %s', (_label, permissions, isActive) => {
    const next = vi.fn();
    requireAdminPermission('reports')(
      requestAs('employee', permissions as string[], isActive as boolean),
      {} as Response,
      next
    );
    expect(next).toHaveBeenCalledOnce();
    expect(next.mock.calls[0]?.[0]).toMatchObject({ statusCode: 403 });
  });

  it('normalizes stored permissions to known section keys', () => {
    expect(normalizeAdminPermissions(['overview', 'bogus', 'users', 3])).toEqual([
      'overview',
      'users',
    ]);
  });

  it('keeps employee management writes admin-only', () => {
    const next = vi.fn();
    requireRole('admin')(
      requestAs('employee', ['employees'], true),
      {} as Response,
      next
    );
    expect(next.mock.calls[0]?.[0]).toMatchObject({ statusCode: 403 });
  });
});
