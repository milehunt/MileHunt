import type { Job, WorkMode } from '@prisma/client';

export type ApiWorkMode = 'Remote' | 'Hybrid' | 'On-site';

export function workModeToApi(mode: WorkMode): ApiWorkMode {
  return mode === 'OnSite' ? 'On-site' : mode;
}

export function workModeFromApi(mode: ApiWorkMode): WorkMode {
  return mode === 'On-site' ? 'OnSite' : mode;
}

export interface SerializedJob {
  id: number;
  title: string;
  company: string;
  monogram: string;
  location: string;
  workMode: ApiWorkMode;
  salary: string;
  minSalary: number;
  maxSalary: number;
  experience: string;
  match: number;
  category?: string;
  skills: string[];
  postedAgo: string;
  hiringGroup: string;
  description: string;
  moderationStatus: Job['moderationStatus'];
  featured: boolean;
  recruiterId: string | null;
}

export function serializeJob(job: Job): SerializedJob {
  return {
    id: job.id,
    title: job.title,
    company: job.company,
    monogram: job.monogram,
    location: job.location,
    workMode: workModeToApi(job.workMode),
    salary: job.salary,
    minSalary: job.minSalary,
    maxSalary: job.maxSalary,
    experience: job.experience,
    match: job.match,
    ...(job.category ? { category: job.category } : {}),
    skills: job.skills,
    postedAgo: job.postedAgo,
    hiringGroup: job.hiringGroup,
    description: job.description,
    moderationStatus: job.moderationStatus,
    featured: job.featured,
    recruiterId: job.recruiterId,
  };
}

export function makeMonogram(company: string): string {
  const cleaned = company.replace(/[^a-zA-Z0-9\s]/g, '').trim();
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return (cleaned.slice(0, 2) || 'MH').toUpperCase();
}

export function formatSalaryRange(minSalary: number, maxSalary: number): string {
  const fmt = (n: number) => (Number.isInteger(n) ? `${n}` : n.toFixed(1));
  return `₹${fmt(minSalary)}–${fmt(maxSalary)} LPA`;
}

export function formatDisplayDate(date = new Date()): string {
  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}
