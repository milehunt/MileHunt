import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AdminUserRecord } from '../../types';
import { AdminUserChatModal } from './AdminUserChatModal';

const apiRequestMock = vi.fn();

vi.mock('../../lib/api', () => ({
  apiRequest: (...args: unknown[]) => apiRequestMock(...args),
}));

const USER: AdminUserRecord = {
  id: 'user-1',
  name: 'Riya Singh',
  email: 'riya@example.com',
  role: 'seeker',
  status: 'Active',
  verified: false,
  joinedAt: '27 Dec 2026',
  city: 'Nagpur',
  profileCompletion: 73,
};

describe('AdminUserChatModal', () => {
  afterEach(() => {
    cleanup();
    apiRequestMock.mockReset();
  });

  it('loads conversation, sends a message, and shows email delivery status', async () => {
    apiRequestMock
      .mockResolvedValueOnce({ messages: [] })
      .mockResolvedValueOnce({
        emailSent: true,
        message: {
          id: 'msg-1',
          senderId: 'admin-1',
          recipientId: USER.id,
          body: 'Please upload your resume.',
          readAt: null,
          createdAt: '2026-12-27T11:00:00.000Z',
          sender: {
            id: 'admin-1',
            name: 'MileHunt Admin',
            role: 'admin',
            avatarUrl: null,
          },
        },
      });

    const onViewProfile = vi.fn();
    render(
      <AdminUserChatModal
        user={USER}
        onClose={vi.fn()}
        onViewProfile={onViewProfile}
      />
    );

    expect(await screen.findByText('No messages yet')).toBeInTheDocument();
    expect(apiRequestMock).toHaveBeenCalledWith(
      '/api/admin/users/user-1/messages'
    );

    fireEvent.change(
      screen.getByPlaceholderText("Message will also be sent to user's email..."),
      { target: { value: 'Please upload your resume.' } }
    );
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));

    await waitFor(() =>
      expect(apiRequestMock).toHaveBeenCalledWith(
        '/api/admin/users/user-1/messages',
        {
          method: 'POST',
          body: { body: 'Please upload your resume.' },
        }
      )
    );
    expect(await screen.findByText('Please upload your resume.')).toBeInTheDocument();
    expect(screen.getByText('Sent to riya@example.com')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Profile' }));
    expect(onViewProfile).toHaveBeenCalledWith(USER);
  });
});
