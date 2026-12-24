import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../../lib/api';
import { SocialUsersPanel } from './SocialUsersPanel';

vi.mock('../../lib/api', () => ({
  api: {
    get: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
  ApiError: class ApiError extends Error {},
}));

const SOCIAL_USER = {
  id: 'social-1',
  name: 'Sofia Social',
  email: 'sofia@example.com',
  avatar: null,
  role: 'seeker' as const,
  isVerified: true,
  authProvider: 'google',
  googleId: 'google-account-id',
  linkedinId: 'linkedin-account-id',
  createdAt: '2026-01-03T00:00:00.000Z',
  updatedAt: '2026-01-04T00:00:00.000Z',
};

const RESPONSE = {
  items: [SOCIAL_USER],
  total: 1,
  googleCount: 1,
  linkedinCount: 1,
  pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
};

describe('SocialUsersPanel', () => {
  beforeEach(() => {
    vi.mocked(api.get).mockResolvedValue(RESPONSE);
    vi.mocked(api.patch).mockResolvedValue({ user: SOCIAL_USER });
    vi.mocked(api.delete).mockResolvedValue({ deleted: true });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('shows provider counts and saves an edited social account', async () => {
    render(<SocialUsersPanel />);

    expect(await screen.findByText('Sofia Social')).toBeInTheDocument();
    expect(screen.getByText('Total Social Users')).toBeInTheDocument();
    expect(screen.getByText('Google Users')).toBeInTheDocument();
    expect(screen.getByText('LinkedIn Users')).toBeInTheDocument();
    expect(screen.getByText('Google', { selector: 'span' })).toBeInTheDocument();
    expect(screen.getByText('LinkedIn', { selector: 'span' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    fireEvent.change(screen.getByLabelText('Name'), {
      target: { value: 'Sofia Updated' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() =>
      expect(api.patch).toHaveBeenCalledWith(
        '/api/admin/social-users/social-1',
        expect.objectContaining({ name: 'Sofia Updated' })
      )
    );
    await waitFor(() => expect(api.get).toHaveBeenCalledTimes(2));
  });

  it('requires confirmation before deleting and reloads the list', async () => {
    render(<SocialUsersPanel />);
    expect(await screen.findByText('Sofia Social')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Delete Sofia Social' }));
    expect(screen.getByRole('alertdialog')).toHaveTextContent(
      'Sofia Social · sofia@example.com'
    );
    expect(api.delete).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Delete permanently' }));
    await waitFor(() =>
      expect(api.delete).toHaveBeenCalledWith(
        '/api/admin/social-users/social-1'
      )
    );
    await waitFor(() => expect(api.get).toHaveBeenCalledTimes(2));
  });
});
