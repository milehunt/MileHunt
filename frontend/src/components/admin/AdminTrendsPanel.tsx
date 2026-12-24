import { useCallback, useEffect, useState } from 'react';
import { Activity, Loader2, TrendingUp, Users } from 'lucide-react';
import { apiRequest } from '../../lib/api';

type TrendRange = '1d' | '7d' | '1y';
type UserRoleFilter = 'all' | 'seeker' | 'recruiter';

interface TrendBucket {
  label: string;
  count: number;
}

interface TrendSeries {
  total: number;
  allTimeTotal: number;
  buckets: TrendBucket[];
}

interface TrendsResponse {
  range: TrendRange;
  role: UserRoleFilter;
  traffic: TrendSeries;
  users: TrendSeries;
}

const RANGE_OPTIONS: { id: TrendRange; label: string }[] = [
  { id: '1d', label: '1 Day' },
  { id: '7d', label: '1 Week' },
  { id: '1y', label: '1 Year' },
];

const ROLE_OPTIONS: { id: UserRoleFilter; label: string }[] = [
  { id: 'all', label: 'All Users' },
  { id: 'seeker', label: 'Candidates' },
  { id: 'recruiter', label: 'Recruiters' },
];

function TrendBarChart({
  buckets,
  color,
  unitLabel,
}: {
  buckets: TrendBucket[];
  color: string;
  unitLabel: string;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const maxValue = Math.max(...buckets.map((b) => b.count), 1);
  const showEveryNth = buckets.length > 14 ? 4 : buckets.length > 8 ? 2 : 1;

  return (
    <div className="relative mt-4">
      {/* Hover tooltip */}
      <div className="mb-2 flex h-5 items-center justify-between text-[11px]">
        {hoveredIdx !== null && buckets[hoveredIdx] ? (
          <span className="font-semibold text-[#0E2239] dark:text-white">
            {buckets[hoveredIdx].label}:{' '}
            <span style={{ color }} className="font-bold">
              {buckets[hoveredIdx].count} {unitLabel}
            </span>
          </span>
        ) : (
          <span className="text-slate-400">Hover any bar to inspect</span>
        )}
        <span className="text-slate-400">Peak: {Math.max(...buckets.map((b) => b.count), 0)}</span>
      </div>

      {/* Bars */}
      <div className="flex h-40 items-end gap-1 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 pt-4 pb-2 dark:border-[#262e3d] dark:bg-[#0f141c]">
        {buckets.map((bucket, idx) => {
          const pct = bucket.count === 0 ? 4 : Math.max(8, Math.round((bucket.count / maxValue) * 100));
          const isHovered = hoveredIdx === idx;
          return (
            <div
              key={`${bucket.label}-${idx}`}
              className="group flex h-full flex-1 flex-col items-center justify-end"
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
            >
              <div
                className="w-full rounded-t-md transition-all duration-150"
                style={{
                  height: `${pct}%`,
                  backgroundColor: bucket.count === 0 ? 'rgba(148,163,184,0.28)' : color,
                  opacity: hoveredIdx === null || isHovered ? 1 : 0.45,
                }}
                title={`${bucket.label}: ${bucket.count} ${unitLabel}`}
              />
            </div>
          );
        })}
      </div>

      {/* X-axis labels */}
      <div className="mt-1.5 flex items-center gap-1 px-3">
        {buckets.map((bucket, idx) => (
          <div
            key={`lbl-${bucket.label}-${idx}`}
            className="flex-1 truncate text-center text-[9px] font-medium text-slate-400"
          >
            {idx % showEveryNth === 0 || idx === buckets.length - 1
              ? bucket.label
              : ''}
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminTrendsPanel() {
  const [range, setRange] = useState<TrendRange>('7d');
  const [role, setRole] = useState<UserRoleFilter>('all');
  const [data, setData] = useState<TrendsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchTrends = useCallback(async (nextRange: TrendRange, nextRole: UserRoleFilter) => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<TrendsResponse>(
        `/api/admin/overview/trends?range=${nextRange}&role=${nextRole}`
      );
      setData(res);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load trend analytics.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchTrends(range, role);
  }, [range, role, fetchTrends]);

  const userColor = role === 'recruiter' ? '#3B82F6' : '#10B981';
  const roleLabel =
    role === 'seeker'
      ? 'candidates'
      : role === 'recruiter'
        ? 'recruiters'
        : 'users';
  const rangeText =
    range === '1d'
      ? 'last 24 hours'
      : range === '7d'
        ? 'last 7 days'
        : 'last 12 months';

  return (
    <div className="space-y-4">
      {/* Shared Range Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-[#F25C19]" />
          <h3 className="font-display text-sm font-extrabold text-[#0E2239] dark:text-white">
            Traffic & User Growth Trends
          </h3>
          {loading && <Loader2 className="h-3.5 w-3.5 animate-spin text-[#F25C19]" />}
        </div>

        <div className="flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] p-1 dark:border-[#262e3d] dark:bg-[#0f141c]">
          {RANGE_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setRange(opt.id)}
              className={`cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition ${
                range === opt.id
                  ? 'bg-[#0E2239] text-white dark:bg-[#F25C19]'
                  : 'text-slate-600 hover:text-[#0E2239] dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Traffic Trend Card */}
        <div className="mh-card rounded-3xl p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <Activity className="h-3.5 w-3.5 text-[#F25C19]" />
                <span>Site Traffic Trend</span>
              </div>
              <p className="mt-1 font-display text-2xl font-extrabold text-[#0E2239] dark:text-white">
                {data?.traffic.total ?? 0}{' '}
                <span className="text-xs font-semibold text-slate-400">
                  visitors ({rangeText})
                </span>
              </p>
            </div>
            <span className="rounded-full bg-[#F25C19]/10 px-2.5 py-1 text-[11px] font-bold text-[#F25C19]">
              All-time: {data?.traffic.allTimeTotal ?? 0}
            </span>
          </div>

          {data ? (
            <TrendBarChart
              buckets={data.traffic.buckets}
              color="#F25C19"
              unitLabel="visitors"
            />
          ) : (
            <div className="mt-4 flex h-48 items-center justify-center rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] dark:border-[#262e3d] dark:bg-[#0f141c]">
              <Loader2 className="h-5 w-5 animate-spin text-[#F25C19]" />
            </div>
          )}
        </div>

        {/* User Signups Trend Card */}
        <div className="mh-card rounded-3xl p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <Users className="h-3.5 w-3.5" style={{ color: userColor }} />
                <span>User Signups Trend</span>
              </div>
              <p className="mt-1 font-display text-2xl font-extrabold text-[#0E2239] dark:text-white">
                {data?.users.total ?? 0}{' '}
                <span className="text-xs font-semibold text-slate-400">
                  {roleLabel} ({rangeText})
                </span>
              </p>
            </div>

            <div className="flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] p-0.5 dark:border-[#262e3d] dark:bg-[#0f141c]">
              {ROLE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setRole(opt.id)}
                  className={`cursor-pointer rounded-full px-2.5 py-1 text-[10px] font-bold transition ${
                    role === opt.id
                      ? opt.id === 'recruiter'
                        ? 'bg-blue-600 text-white'
                        : 'bg-emerald-600 text-white'
                      : 'text-slate-500 hover:text-[#0E2239] dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <p className="mt-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            All-time {roleLabel}: <span className="font-bold text-[#0E2239] dark:text-white">{data?.users.allTimeTotal ?? 0}</span>
          </p>

          {data ? (
            <TrendBarChart
              buckets={data.users.buckets}
              color={userColor}
              unitLabel={roleLabel}
            />
          ) : (
            <div className="mt-4 flex h-48 items-center justify-center rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] dark:border-[#262e3d] dark:bg-[#0f141c]">
              <Loader2 className="h-5 w-5 animate-spin text-[#F25C19]" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
