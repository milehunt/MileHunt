import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useMileHuntStore } from '../../store/useMileHuntStore';
import type { AdminUserProfile, AdminUserRecord } from '../../types';
import { AdminUserProfileModal } from './AdminUserProfileModal';

const USER: AdminUserRecord = {
  id: 'user-1',
  name: 'Asha Patel',
  email: 'asha@example.com',
  role: 'seeker',
  status: 'Active',
  verified: false,
  joinedAt: '12 Jan 2026',
  city: 'Mumbai',
};

const PROFILE: AdminUserProfile = {
  ...USER,
  emailVerified: true,
  avatarUrl: null,
  profile: {
    headline: 'Product Designer',
    bio: '',
    location: 'Mumbai',
    phone: '',
    currentRole: 'Designer',
    currentCompany: 'Studio',
    summary: '',
    preferredLocations: ['Pune'],
    preferredRole: 'Senior Designer',
    preferredSalary: '',
    preferredShift: '',
    jobType: '',
    employmentType: '',
    totalExperience: '',
    currentSalary: '',
    noticePeriod: '',
    skills: ['Figma'],
    openToWork: true,
  },
};

describe('AdminUserProfileModal', () => {
  afterEach(() => {
    cleanup();
  });

  it('loads a user profile and saves edited profile fields', async () => {
    const fetchProfile = vi.fn().mockResolvedValue(PROFILE);
    const updateProfile = vi.fn().mockImplementation(
      async (_id: string, updates: Partial<AdminUserProfile['profile']> & { name?: string }) => ({
        ...PROFILE,
        name: updates.name ?? PROFILE.name,
        profile: { ...PROFILE.profile, ...updates },
      })
    );
    useMileHuntStore.setState({
      fetchAdminUserProfile: fetchProfile,
      updateAdminUserProfile: updateProfile,
    });

    render(
      <AdminUserProfileModal user={USER} onClose={vi.fn()} />
    );

    expect(await screen.findByText('Product Designer')).toBeInTheDocument();
    expect(fetchProfile).toHaveBeenCalledWith(USER.id);

    fireEvent.click(screen.getByRole('button', { name: 'Edit profile' }));
    fireEvent.change(screen.getByLabelText('Name'), {
      target: { value: 'Asha P.' },
    });
    fireEvent.change(screen.getByLabelText('Headline'), {
      target: { value: 'Lead Product Designer' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save profile' }));

    await waitFor(() =>
      expect(updateProfile).toHaveBeenCalledWith(
        USER.id,
        expect.objectContaining({
          name: 'Asha P.',
          headline: 'Lead Product Designer',
          preferredLocations: ['Pune'],
          skills: ['Figma'],
        })
      )
    );
    expect(await screen.findByText('Lead Product Designer')).toBeInTheDocument();
  });
});
