import type { PlanCode } from '@prisma/client';

export interface PlanDefinition {
  code: PlanCode;
  name: string;
  priceInr: number;
  amountPaise: number;
  interval: string;
  role: 'all' | 'seeker' | 'recruiter';
  description: string;
  benefits: string[];
}

export const FREE_RECRUITER_JOB_LIMIT = 2;
export const PLAN_DURATION_DAYS = 30;

export const PLANS: Record<PlanCode, PlanDefinition> = {
  free: {
    code: 'free',
    name: 'Free',
    priceInr: 0,
    amountPaise: 0,
    interval: 'forever',
    role: 'all',
    description: 'Browse live jobs, apply, and post up to 2 active roles.',
    benefits: [
      'Browse and search all live jobs',
      'Save jobs and track applications',
      'Up to 2 active job posts for recruiters',
    ],
  },
  seeker_pass: {
    code: 'seeker_pass',
    name: 'Seeker Pass',
    priceInr: 199,
    amountPaise: 19900,
    interval: '/mo',
    role: 'seeker',
    description: 'Priority application tagging and highlighted seeker profile.',
    benefits: [
      'Priority Seeker status on applications',
      'Highlighted profile in candidate discovery',
      '30-day active pass',
    ],
  },
  recruiter_pass: {
    code: 'recruiter_pass',
    name: 'Recruiter Pass',
    priceInr: 499,
    amountPaise: 49900,
    interval: '/mo',
    role: 'recruiter',
    description: 'Unlimited job posts and Verified Hirer badge.',
    benefits: [
      'Unlimited active job posts',
      'Verified Hirer badge on your account',
      '30-day active pass',
    ],
  },
};

export function hasActivePaidPlan(
  plan: PlanCode | undefined,
  planExpiresAt: Date | null | undefined
): boolean {
  if (!plan || plan === 'free') return false;
  if (!planExpiresAt) return false;
  return planExpiresAt.getTime() > Date.now();
}
