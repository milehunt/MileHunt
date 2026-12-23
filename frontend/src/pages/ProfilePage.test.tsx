import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ProfilePage } from './ProfilePage';
import { useMileHuntStore } from '../store/useMileHuntStore';
import type { ChatPerson } from '../types';

const CONNECTION: ChatPerson = {
  id: 'peer-1',
  name: 'Maya Recruiter',
  role: 'recruiter',
  city: 'Mumbai',
  headline: 'Hiring Manager',
  photoUrl: '',
  avatarUrl: null,
  verified: true,
  isSelf: false,
  isLiveProfile: true,
  isOnline: false,
  unreadCount: 0,
  lastMessage: null,
  lastMessageFromMe: false,
  lastMessageAt: null,
  connectionStatus: 'accepted',
  connectionId: 'connection-1',
  connectionsCount: 1,
};

describe('ProfilePage connections', () => {
  beforeEach(() => {
    useMileHuntStore.setState({
      user: {
        id: 'user-1',
        name: 'Arth Jadav',
        email: 'arth@milehunt.in',
        role: 'seeker',
      },
      isAuthenticated: true,
      chatPeople: [CONNECTION],
      fetchProfile: vi.fn().mockResolvedValue(undefined),
      fetchChatPeople: vi.fn().mockResolvedValue(undefined),
    });
  });

  afterEach(() => {
    cleanup();
  });

  it('removes the inline connections panel and opens the full list from the profile count', () => {
    render(
      <MemoryRouter>
        <ProfilePage />
      </MemoryRouter>
    );

    expect(screen.queryByText('Your connections')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'View 1 connections' }));

    const dialog = screen.getByRole('dialog', { name: 'Your connections' });
    expect(dialog).toHaveTextContent('Maya Recruiter');
    expect(dialog).toHaveTextContent('Recruiter · Mumbai');
  });
});
