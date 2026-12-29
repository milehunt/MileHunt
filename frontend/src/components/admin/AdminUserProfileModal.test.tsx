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
  resumes: [
    {
      id: 'res-1',
      displayName: 'Asha_Patel_CV.pdf',
      fileSize: '120 KB',
      createdAt: '2026-12-27T10:00:00.000Z',
      downloadUrl: '/api/profile/resumes/user-1/res-1',
    },
  ],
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
    const cvLink = screen.getByRole('link', { name: 'Download CV' });
    expect(cvLink).toHaveAttribute('href', expect.stringContaining('/api/profile/resumes/user-1/res-1'));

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

  it('renders the two-section recruiter profile and saves recruiter updates', async () => {
    const recruiterUser: AdminUserRecord = {
      ...USER,
      id: 'rec-1',
      name: 'Arth Jadav',
      email: 'arth@acmetech.in',
      role: 'recruiter',
      verified: true,
      approvalStatus: 'approved',
      companyName: 'Acme Tech',
      companyWebsite: 'https://acmetech.in',
    };
    const recruiterProfile: AdminUserProfile = {
      ...recruiterUser,
      emailVerified: true,
      avatarUrl: null,
      resumes: [],
      profile: {
        ...PROFILE.profile,
        phone: '+91 98765 43210',
        currentRole: 'Talent Acquisition Lead',
        currentCompany: 'Acme Tech',
        companyName: 'Acme Tech',
        companyWebsite: 'https://acmetech.in',
        companyLegalName: 'Acme Technologies Pvt. Ltd.',
        companyLogoUrl: '',
        companyIndustry: 'IT Services',
        companySize: '51–200 employees',
        companyType: 'Private Limited',
        companyAddress: '101 Tech Park, Andheri East',
        location: 'Mumbai',
        companyState: 'Maharashtra',
        companyPinCode: '400069',
        linkedinUrl: 'https://linkedin.com/company/acme-tech',
        companyAbout: 'Building hiring tools for modern teams.',
      },
    };
    const fetchProfile = vi.fn().mockResolvedValue(recruiterProfile);
    const updateProfile = vi.fn().mockImplementation(
      async (_id: string, updates: Partial<AdminUserProfile['profile']> & { name?: string }) => ({
        ...recruiterProfile,
        name: updates.name ?? recruiterProfile.name,
        companyName: updates.companyName ?? recruiterProfile.companyName,
        companyWebsite: updates.companyWebsite ?? recruiterProfile.companyWebsite,
        profile: { ...recruiterProfile.profile, ...updates },
      })
    );
    useMileHuntStore.setState({
      fetchAdminUserProfile: fetchProfile,
      updateAdminUserProfile: updateProfile,
    });

    render(<AdminUserProfileModal user={recruiterUser} onClose={vi.fn()} />);

    expect(await screen.findByText('1. Account & Contact Details')).toBeInTheDocument();
    expect(screen.getByText('2. Company / Organization Details')).toBeInTheDocument();
    expect(screen.getByText('Talent Acquisition Lead')).toBeInTheDocument();
    expect(screen.getByText('Acme Technologies Pvt. Ltd.')).toBeInTheDocument();
    expect(screen.getByText('IT Services')).toBeInTheDocument();
    expect(screen.getByText('101 Tech Park, Andheri East')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'https://acmetech.in' })).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'https://linkedin.com/company/acme-tech' })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Edit profile' }));
    fireEvent.change(screen.getByLabelText('Designation'), {
      target: { value: 'HR Manager' },
    });
    fireEvent.change(screen.getByLabelText('Legal Company Name'), {
      target: { value: 'Acme India' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save profile' }));

    await waitFor(() =>
      expect(updateProfile).toHaveBeenCalledWith(
        'rec-1',
        expect.objectContaining({
          currentRole: 'HR Manager',
          companyLegalName: 'Acme India',
          companyName: 'Acme India',
          currentCompany: 'Acme India',
        })
      )
    );
    expect(await screen.findByText('HR Manager')).toBeInTheDocument();
    expect(screen.getByText('Acme India')).toBeInTheDocument();
  });
});
