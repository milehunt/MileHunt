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

  it('includes Experience with default value and submits custom experience', async () => {
    const postNewJob = vi.fn().mockResolvedValue({});
    useMileHuntStore.setState({
      postJobModalOpen: true,
      user: {
        id: 'rec-1',
        name: 'Recruiter',
        email: 'hr@example.com',
        role: 'recruiter',
        approvalStatus: 'approved',
      },
      postNewJob,
    });

    render(
      <MemoryRouter>
        <PostJobModal />
      </MemoryRouter>
    );

    const expInput = screen.getByLabelText('Experience');
    expect(expInput).toHaveValue('1–3 yrs');

    fireEvent.change(screen.getByPlaceholderText('e.g., Senior React Developer'), {
      target: { value: 'Frontend Engineer' },
    });
    fireEvent.change(screen.getByPlaceholderText('e.g., WorkGrid'), {
      target: { value: 'Acme Corp' },
    });
    fireEvent.change(screen.getByPlaceholderText('e.g., Mumbai'), {
      target: { value: 'Bengaluru' },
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
        expect.objectContaining({ experience: '2–5 yrs' })
      );
    });
  });
});
