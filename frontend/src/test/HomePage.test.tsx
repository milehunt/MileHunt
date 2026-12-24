import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HomePage } from '../pages/HomePage';
import { useMileHuntStore } from '../store/useMileHuntStore';
import type { Job } from '../types';

vi.mock('../components/home/HeroDecorations', () => ({
  HeroDecorations: () => null,
}));
vi.mock('../components/home/HomeSearchBar', () => ({
  HomeSearchBar: () => null,
}));
vi.mock('../components/home/LiveTicker', () => ({
  LiveTicker: () => null,
}));
vi.mock('../components/home/PlatformStats', () => ({
  PlatformStats: () => null,
}));

const latestJob: Job = {
  id: 91,
  title: 'Operations Manager',
  company: 'KiteStack',
  monogram: 'KS',
  location: 'Mumbai',
  workMode: 'Hybrid',
  salary: '₹8–14 LPA',
  minSalary: 8,
  maxSalary: 14,
  experience: '0–2 yrs',
  match: 95,
  skills: ['Operations'],
  postedAgo: 'Just now',
  hiringGroup: 'Recruiter Direct Post',
  description: 'Manage operations.',
};

function CurrentPath() {
  return <output>{useLocation().pathname}</output>;
}

describe('HomePage latest jobs', () => {
  beforeEach(() => {
    useMileHuntStore.setState({
      jobs: [latestJob],
      drawerJobId: null,
      savedOnly: false,
    });
  });

  it('opens job details without navigating away from Home', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <HomePage />
        <CurrentPath />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: /Operations Manager/ }));

    expect(useMileHuntStore.getState().drawerJobId).toBe(latestJob.id);
    expect(screen.getByText('/')).toBeInTheDocument();
  });
});
