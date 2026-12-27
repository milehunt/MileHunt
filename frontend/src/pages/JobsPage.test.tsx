import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { JobsPage } from './JobsPage';
import { useMileHuntStore } from '../store/useMileHuntStore';
import type { Job } from '../types';

vi.mock('../components/jobs/AdSidebar', () => ({
  AdSidebar: () => null,
}));

function makeJob(id: number): Job {
  return {
    id,
    title: `Role ${id}`,
    company: `Company ${id}`,
    monogram: `C${id}`,
    location: 'Mumbai',
    workMode: 'Hybrid',
    salary: '₹8–14 LPA',
    minSalary: 8,
    maxSalary: 14,
    experience: '0–2 yrs',
    match: 90,
    skills: ['Operations'],
    postedAgo: 'Just now',
    hiringGroup: 'Recruiter Direct Post',
    description: `Description ${id}`,
  };
}

describe('JobsPage swipeable 3-job slides', () => {
  beforeEach(() => {
    useMileHuntStore.setState({
      isAuthenticated: false,
      user: null,
      jobs: [1, 2, 3, 4, 5].map(makeJob),
      jobsLoading: false,
      jobsError: null,
      jobsPagination: { page: 1, limit: 24, total: 5, totalPages: 1 },
      fetchJobs: vi.fn().mockResolvedValue(undefined),
      keyword: '',
      location: '',
      activeFilter: 'All Jobs',
      sortBy: 'newest',
      savedOnly: false,
    });
  });

  afterEach(() => {
    cleanup();
  });

  it('groups jobs into slides of 3 and navigates left/right', () => {
    render(
      <MemoryRouter initialEntries={['/jobs']}>
        <JobsPage />
      </MemoryRouter>
    );

    const slide0 = screen.getByTestId('job-slide-0');
    const slide1 = screen.getByTestId('job-slide-1');
    expect(within(slide0).getAllByRole('article')).toHaveLength(3);
    expect(within(slide1).getAllByRole('article')).toHaveLength(2);
    expect(screen.getByText('1 / 2')).toBeInTheDocument();
    expect(screen.getByText(/Jobs 1–3 of 5/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Next jobs slide' }));
    expect(screen.getByText('2 / 2')).toBeInTheDocument();
    expect(screen.getByText(/Jobs 4–5 of 5/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Previous jobs slide' }));
    expect(screen.getByText('1 / 2')).toBeInTheDocument();
    expect(screen.getByText(/Jobs 1–3 of 5/)).toBeInTheDocument();
  });
});
