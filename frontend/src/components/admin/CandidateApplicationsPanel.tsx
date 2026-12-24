import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BadgeCheck,
  Briefcase,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Loader2,
  MapPin,
  RefreshCw,
  Search,
  UserCheck,
  UserMinus,
  Users,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';

interface CandidateApplicationEntry {
  id: string;
  jobId: number;
  jobTitle: string;
  company: string;
  location: string;
  workMode: string;
  status: string;
  appliedDate: string;
  createdAt: string;
}

interface CandidateActivityItem {
  id: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  city: string;
  status: 'Active' | 'Suspended';
  verified: boolean;
  joinedAt: string;
  lastSeenAt: string | null;
  applicationsCount: number;
  applications: CandidateApplicationEntry[];
}

interface CandidateActivitySummary {
  totalCandidates: number;
  activeCandidates: number;
  inactiveCandidates: number;
  totalApplications: number;
}

interface CandidateActivityResponse {
  summary: CandidateActivitySummary;
  items: CandidateActivityItem[];
}

type ActivityFilter = 'all' | 'active' | 'inactive';

function statusBadgeClass(status: string): string {
  switch (status) {
    case 'Hired':
      return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300';
    case 'Shortlisted':
    case 'Interview Scheduled':
      return 'bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300';
    case 'Rejected':
      return 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300';
    default:
      return 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300';
  }
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return (name.slice(0, 2) || 'U').toUpperCase();
}

function formatLastSeen(iso: string | null): string {
  if (!iso) return 'Never seen';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function CandidateApplicationsPanel() {
  const [query, setQuery] = useState('');
  const [activityFilter, setActivityFilter] = useState<ActivityFilter>('all');
  const [items, setItems] = useState<CandidateActivityItem[]>([]);
  const [summary, setSummary] = useState<CandidateActivitySummary>({
    totalCandidates: 0,
    activeCandidates: 0,
    inactiveCandidates: 0,
    totalApplications: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  const fetchData = useCallback(async (searchText: string, filter: ActivityFilter) => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (searchText.trim()) params.set('q', searchText.trim());
      if (filter !== 'all') params.set('activity', filter);
      const data = await apiRequest<CandidateActivityResponse>(
        `/api/admin/users/applications${params.toString() ? `?${params.toString()}` : ''}`
      );
      setItems(data.items);
      setSummary(data.summary);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to load candidate application activity.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchData(query, activityFilter);
    }, 200);
    return () => window.clearTimeout(timer);
  }, [query, activityFilter, fetchData]);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="space-y-5">
      {/* KPI Summary */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="mh-card rounded-2xl p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
            <Users className="h-4 w-4 text-[#0E2239] dark:text-slate-300" />
            <span>Total Candidates</span>
          </div>
          <p className="mt-2 font-display text-2xl font-extrabold text-[#0E2239] dark:text-white">
            {summary.totalCandidates}
          </p>
        </div>

        <div className="mh-card rounded-2xl p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
            <UserCheck className="h-4 w-4" />
            <span>Active (Applied)</span>
          </div>
          <p className="mt-2 font-display text-2xl font-extrabold text-emerald-700 dark:text-emerald-300">
            {summary.activeCandidates}
          </p>
        </div>

        <div className="mh-card rounded-2xl p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
            <UserMinus className="h-4 w-4" />
            <span>Inactive (0 Applied)</span>
          </div>
          <p className="mt-2 font-display text-2xl font-extrabold text-[#0E2239] dark:text-white">
            {summary.inactiveCandidates}
          </p>
        </div>

        <div className="mh-card rounded-2xl p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#F25C19]">
            <Briefcase className="h-4 w-4" />
            <span>Total Applications</span>
          </div>
          <p className="mt-2 font-display text-2xl font-extrabold text-[#F25C19]">
            {summary.totalApplications}
          </p>
        </div>
      </div>

      {/* Main List Card */}
      <div className="mh-card rounded-3xl p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-lg font-extrabold text-[#0E2239] dark:text-white">
              Candidate Job Applications
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              See how many and which jobs each candidate has applied for to track active users.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void fetchData(query, activityFilter)}
            disabled={loading}
            className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 self-start rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 text-xs font-semibold text-[#0E2239] transition hover:border-[#F25C19] disabled:opacity-60 sm:self-auto dark:border-[#262e3d] dark:bg-[#0f141c] dark:text-slate-200"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        {/* Search & Filter */}
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search candidate name, email, or city..."
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] py-2 pr-3 pl-9 text-xs text-[#0E2239] outline-none transition focus:border-[#F25C19] dark:border-[#262e3d] dark:bg-[#0f141c] dark:text-white"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'active', label: 'Active (Applied)' },
                { id: 'inactive', label: 'Inactive (0)' },
              ] as const
            ).map((filter) => (
              <button
                key={filter.id}
                type="button"
                onClick={() => setActivityFilter(filter.id)}
                className={`cursor-pointer rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  activityFilter === filter.id
                    ? 'bg-[#0E2239] text-white dark:bg-[#F25C19]'
                    : 'border border-[#E2E8F0] bg-[#F8FAFC] text-slate-600 hover:border-[#F25C19] dark:border-[#262e3d] dark:bg-[#0f141c] dark:text-slate-300'
                }`}
              >
                {filter.label}
              </button>
            ))}
          </div>
        </div>

        {/* Content */}
        <div className="mt-5 space-y-2.5">
          {error ? (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
              {error}
            </div>
          ) : loading && items.length === 0 ? (
            <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-500 dark:text-slate-400">
              <Loader2 className="h-4 w-4 animate-spin text-[#F25C19]" />
              <span>Loading candidate activity...</span>
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-8 text-center dark:border-[#262e3d] dark:bg-[#0f141c]">
              <Users className="mx-auto h-7 w-7 text-slate-300 dark:text-slate-600" />
              <p className="mt-2 font-display text-sm font-bold text-[#0E2239] dark:text-white">
                No matching candidates found
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Try adjusting your search or activity filter.
              </p>
            </div>
          ) : (
            items.map((candidate) => {
              const isExpanded = Boolean(expandedIds[candidate.id]);
              return (
                <div
                  key={candidate.id}
                  className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] dark:border-[#262e3d] dark:bg-[#0f141c]"
                >
                  <button
                    type="button"
                    onClick={() => toggleExpand(candidate.id)}
                    className="flex w-full cursor-pointer flex-col gap-3 p-4 text-left transition hover:bg-slate-100/70 sm:flex-row sm:items-center sm:justify-between dark:hover:bg-[#161d29]"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      {candidate.avatarUrl ? (
                        <img
                          src={candidate.avatarUrl}
                          alt={candidate.name}
                          className="h-10 w-10 shrink-0 rounded-full object-cover"
                        />
                      ) : (
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0E2239] text-xs font-bold text-white dark:bg-[#F25C19]/20 dark:text-[#F25C19]">
                          {getInitials(candidate.name)}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate font-display text-sm font-bold text-[#0E2239] dark:text-white">
                            {candidate.name}
                          </span>
                          {candidate.verified && (
                            <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                          )}
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              candidate.status === 'Active'
                                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                                : 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'
                            }`}
                          >
                            {candidate.status}
                          </span>
                        </div>
                        <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                          {candidate.email}
                          {candidate.city ? ` · ${candidate.city}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${
                          candidate.applicationsCount > 0
                            ? 'bg-[#F25C19]/10 text-[#F25C19]'
                            : 'bg-slate-200/70 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                        }`}
                      >
                        <Briefcase className="h-3 w-3" />
                        {candidate.applicationsCount}{' '}
                        {candidate.applicationsCount === 1 ? 'job applied' : 'jobs applied'}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        Last seen: {formatLastSeen(candidate.lastSeenAt)}
                      </span>
                      {isExpanded ? (
                        <ChevronUp className="h-4 w-4 text-slate-400" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-slate-400" />
                      )}
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="border-t border-[#E2E8F0] bg-white p-4 dark:border-[#262e3d] dark:bg-[#121822]">
                      {candidate.applications.length === 0 ? (
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          This candidate has not applied to any jobs yet.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          <p className="text-[11px] font-bold tracking-wide text-slate-400 uppercase">
                            Applied Jobs ({candidate.applications.length})
                          </p>
                          {candidate.applications.map((app) => (
                            <div
                              key={app.id}
                              className="flex flex-col justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 sm:flex-row sm:items-center dark:border-[#262e3d] dark:bg-[#0f141c]"
                            >
                              <div className="min-w-0">
                                <Link
                                  to={`/jobs/${app.jobId}`}
                                  className="inline-flex items-center gap-1 font-display text-xs font-bold text-[#0E2239] hover:text-[#F25C19] dark:text-white dark:hover:text-[#F25C19]"
                                >
                                  <span className="truncate">{app.jobTitle}</span>
                                  <ExternalLink className="h-3 w-3 shrink-0" />
                                </Link>
                                <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                                    {app.company}
                                  </span>
                                  <span className="inline-flex items-center gap-0.5">
                                    <MapPin className="h-3 w-3" />
                                    {app.location}
                                  </span>
                                  <span>{app.workMode}</span>
                                </p>
                              </div>

                              <div className="flex items-center gap-2 sm:shrink-0">
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${statusBadgeClass(app.status)}`}
                                >
                                  {app.status}
                                </span>
                                <span className="text-[11px] text-slate-400">
                                  {app.appliedDate}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
