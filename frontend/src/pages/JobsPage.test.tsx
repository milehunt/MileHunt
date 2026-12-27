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

describe('JobsPage individual swipeable rows', () => {
  beforeEach(() => {
    useMileHuntStore.setState({
      isAuthenticated: false,
      user: null,
      jobs: [1, 2, 3, 4, 5, 6, 7].map(makeJob),
      jobsLoading: false,
      jobsError: null,
      jobsPagination: { page: 1, limit: 24, total: 7, totalPages: 1 },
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

  it('keeps at most 3 rows and lets each row navigate independently', () => {
    render(
      <MemoryRouter initialEntries={['/jobs']}>
        <JobsPage />
      </MemoryRouter>
    );

    const row0 = screen.getByTestId('job-row-0');
    const row1 = screen.getByTestId('job-row-1');
    const row2 = screen.getByTestId('job-row-2');

    expect(within(row0).getAllByRole('article')).toHaveLength(3);
    expect(within(row1).getAllByRole('article')).toHaveLength(2);
    expect(within(row2).getAllByRole('article')).toHaveLength(2);

    expect(within(row0).getByText('1 / 3')).toBeInTheDocument();
    expect(within(row1).getByText('1 / 2')).toBeInTheDocument();
    expect(within(row2).getByText('1 / 2')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Next job in row 1' }));

    expect(within(row0).getByText('2 / 3')).toBeInTheDocument();
    expect(within(row1).getByText('1 / 2')).toBeInTheDocument();
    expect(within(row2).getByText('1 / 2')).toBeInTheDocument();
  });
});
