import { describe, expect, it } from 'vitest';
import { serializeUser } from '../lib/serializers.js';

describe('serializeUser employee session fields', () => {
  it('hydrates validated permissions and active state for employees', () => {
    expect(
      serializeUser({
        id: 'employee-1',
        name: 'Employee One',
        email: 'employee@example.com',
        role: 'employee',
        verified: true,
        avatarUrl: null,
        permissions: ['reports', 'unknown'],
        isActive: false,
      })
    ).toEqual({
      id: 'employee-1',
      name: 'Employee One',
      email: 'employee@example.com',
      role: 'employee',
      verified: true,
      avatarUrl: null,
      permissions: ['reports'],
      isActive: false,
    });
  });

  it('keeps the existing user payload unchanged for non-employee accounts', () => {
    expect(
      serializeUser({
        id: 'user-1',
        name: 'User One',
        email: 'user@example.com',
        role: 'seeker',
        verified: false,
        avatarUrl: null,
        permissions: ['reports'],
        isActive: true,
      })
    ).toEqual({
      id: 'user-1',
      name: 'User One',
      email: 'user@example.com',
      role: 'seeker',
      verified: false,
      avatarUrl: null,
    });
  });
});
