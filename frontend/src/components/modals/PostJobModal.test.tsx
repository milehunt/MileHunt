import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useMileHuntStore } from '../../store/useMileHuntStore';
import { PostJobModal } from './PostJobModal';

describe('PostJobModal', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    useMileHuntStore.setState({ postJobModalOpen: false, user: null });
  });

  it('auto-fills company, location, and logo from recruiter profile and submits custom experience', async () => {
    const postNewJob = vi.fn().mockResolvedValue({});
    const fetchProfile = vi.fn().mockResolvedValue(undefined);
    useMileHuntStore.setState({
      postJobModalOpen: true,
      user: {
        id: 'rec-1',
        name: 'trueHRS',
        email: 'hr@example.com',
        role: 'recruiter',
        approvalStatus: 'approved',
      },
      profile: {
        ...useMileHuntStore.getState().profile,
        companyLegalName: 'Acme Technologies Pvt. Ltd.',
        location: 'Mumbai',
        companyLogoUrl: 'https://cdn.example.com/acme.png',
      },
      fetchProfile,
      postNewJob,
    });

    render(
      <MemoryRouter>
        <PostJobModal />
      </MemoryRouter>
    );

    expect(screen.getByPlaceholderText('e.g., WorkGrid')).toHaveValue(
      'Acme Technologies Pvt. Ltd.'
    );
    expect(screen.getByPlaceholderText('e.g., Mumbai')).toHaveValue('Mumbai');
    expect(screen.getByAltText('Company logo preview')).toHaveAttribute(
      'src',
      'https://cdn.example.com/acme.png'
    );

    const expInput = screen.getByLabelText('Experience');
    expect(expInput).toHaveValue('1–3 yrs');

    fireEvent.change(screen.getByPlaceholderText('e.g., Senior React Developer'), {
      target: { value: 'Frontend Engineer' },
    });
    fireEvent.change(expInput, { target: { value: '2–5 yrs' } });
    fireEvent.change(screen.getByPlaceholderText('React, TypeScript, Node.js, Tailwind CSS'), {
      target: { value: 'React, TypeScript' },
    });
    fireEvent.change(screen.getByPlaceholderText('Brief summary of the role...'), {
      target: { value: 'Build and maintain modern web interfaces.' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Publish to Live Feed' }));

    await waitFor(() => {
      expect(postNewJob).toHaveBeenCalledWith(
        expect.objectContaining({
          company: 'Acme Technologies Pvt. Ltd.',
          location: 'Mumbai',
          companyLogoUrl: 'https://cdn.example.com/acme.png',
          experience: '2–5 yrs',
        })
      );
    });
  });
});
