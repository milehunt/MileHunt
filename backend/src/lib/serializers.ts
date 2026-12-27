import type { Job, User, WorkMode } from '@prisma/client';
import { normalizeAdminPermissions } from '../middleware/adminRbac.js';

export type ApiWorkMode = 'Remote' | 'Hybrid' | 'On-site';

export type SerializedUser = Pick<
  User,
  'id' | 'name' | 'email' | 'role' | 'verified' | 'avatarUrl'
> &
  Partial<Pick<User, 'permissions' | 'isActive' | 'approvalStatus' | 'companyName'>>;

export function serializeUser(user: SerializedUser) {
  const safeUser = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    verified: user.verified,
    avatarUrl: user.avatarUrl,
    ...(user.role === 'recruiter'
      ? {
          approvalStatus: user.approvalStatus ?? 'approved',
          companyName: user.companyName ?? '',
        }
      : {}),
  };
  return user.role === 'employee'
    ? {
        ...safeUser,
        permissions: normalizeAdminPermissions(user.permissions),
        isActive: user.isActive ?? true,
      }
    : safeUser;
}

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
  companyLogoUrl: string | null;
  monogram: string;
  location: string;
  workMode: ApiWorkMode;
  salary: string;
  salaryNegotiable: boolean;
  minSalary: number;
  maxSalary: number;
  experience: string;
  match: number;
  category?: string;
  skills: string[];
  postedAgo: string;
  createdAt?: string;
  hiringGroup: string;
  description: string;
  moderationStatus: Job['moderationStatus'];
  featured: boolean;
  recruiterId: string | null;
  slug?: string | null;
  hrEmail?: string | null;
}

export function slugifyJobTitle(title: string, company?: string): string {
  const trimmed = title.trim();
  // If someone pasted a full URL (e.g. https://milehunt.in/jobs/software-dev),
  // extract only the trailing slug segment rather than slugifying the protocol/domain.
  if (/^https?:\/\//i.test(trimmed) || /^https-milehunt-in/i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      const segments = parsed.pathname
        .split('/')
        .map((s) => s.trim())
        .filter((s) => s && s.toLowerCase() !== 'jobs');
      if (segments.length > 0) {
        return slugifyJobTitle(segments[segments.length - 1]);
      }
    } catch {
      // Fall through to company / empty fallback
    }
    return company ? slugifyJobTitle(company) : '';
  }

  const combined = company ? `${trimmed}-${company}` : trimmed;
  return combined
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90);
}

export function formatRelativeTime(
  date: Date | string | null | undefined,
  now = new Date()
): string {
  if (!date) return 'Just now';
  const parsed = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(parsed.getTime())) return 'Just now';

  const diffSeconds = Math.floor((now.getTime() - parsed.getTime()) / 1000);
  if (diffSeconds < 60) return 'Just now';

  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;

  const diffWeeks = Math.floor(diffDays / 7);
  if (diffDays < 30) return `${diffWeeks}w ago`;

  const diffMonths = Math.floor(diffDays / 30);
  if (diffDays < 365) return `${diffMonths}mo ago`;

  const diffYears = Math.floor(diffDays / 365);
  return `${diffYears}y ago`;
}

export function serializeJob(
  job: Job,
  options?: { includeHrEmail?: boolean }
): SerializedJob {
  const createdAtDate =
    job.createdAt instanceof Date ? job.createdAt : new Date(job.createdAt);
  const createdAtIso = Number.isNaN(createdAtDate.getTime())
    ? undefined
    : createdAtDate.toISOString();

  return {
    id: job.id,
    title: job.title,
    company: job.company,
    companyLogoUrl: job.companyLogoUrl,
    monogram: job.monogram,
    location: job.location,
    workMode: workModeToApi(job.workMode),
    salary: job.salaryNegotiable
      ? job.salary
      : formatSalaryRange(job.minSalary, job.maxSalary),
    salaryNegotiable: job.salaryNegotiable,
    minSalary: job.minSalary,
    maxSalary: job.maxSalary,
    experience: job.experience,
    match: job.match,
    ...(job.category ? { category: job.category } : {}),
    skills: job.skills,
    postedAgo: formatRelativeTime(createdAtDate),
    ...(createdAtIso ? { createdAt: createdAtIso } : {}),
    hiringGroup: job.hiringGroup,
    description: job.description,
    moderationStatus: job.moderationStatus,
    featured: job.featured,
    recruiterId: job.recruiterId,
    ...(job.slug ? { slug: job.slug } : {}),
    ...(options?.includeHrEmail ? { hrEmail: job.hrEmail ?? null } : {}),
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
  if (minSalary === maxSalary) return `₹${fmt(minSalary)} LPA`;
  return `₹${fmt(minSalary)}–${fmt(maxSalary)} LPA`;
}

export function formatDisplayDate(date = new Date()): string {
  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}
