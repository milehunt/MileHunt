import { useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowUpDown,
  Bookmark,
  Loader2,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { QUICK_FILTERS } from '../data/suggestions';
import { AdSidebar } from '../components/jobs/AdSidebar';
import { JobCard } from '../components/jobs/JobCard';
import { useMileHuntStore } from '../store/useMileHuntStore';
import type { SortOption } from '../types';

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

export function JobsPage() {
  const navigate = useNavigate();

  const isAuthenticated = useMileHuntStore((s) => s.isAuthenticated);
  const user = useMileHuntStore((s) => s.user);
  const jobs = useMileHuntStore((s) => s.jobs);
  const jobsLoading = useMileHuntStore((s) => s.jobsLoading);
  const jobsError = useMileHuntStore((s) => s.jobsError);
  const fetchJobs = useMileHuntStore((s) => s.fetchJobs);
  const keyword = useMileHuntStore((s) => s.keyword);
  const location = useMileHuntStore((s) => s.location);
  const activeFilter = useMileHuntStore((s) => s.activeFilter);
  const sortBy = useMileHuntStore((s) => s.sortBy);
  const savedOnly = useMileHuntStore((s) => s.savedOnly);
  const openToWork = useMileHuntStore((s) => s.openToWork);
  const savedJobIds = useMileHuntStore((s) => s.savedJobIds);
  const applications = useMileHuntStore((s) => s.applications);

  const setKeyword = useMileHuntStore((s) => s.setKeyword);
  const setActiveFilter = useMileHuntStore((s) => s.setActiveFilter);
  const setSortBy = useMileHuntStore((s) => s.setSortBy);
  const toggleSavedOnly = useMileHuntStore((s) => s.toggleSavedOnly);
  const resetFeedFilters = useMileHuntStore((s) => s.resetFeedFilters);
  const toggleOpenToWork = useMileHuntStore((s) => s.toggleOpenToWork);
  const showToast = useMileHuntStore((s) => s.showToast);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchJobs();
    }, 150);
    return () => clearTimeout(timer);
  }, [fetchJobs, keyword, location, activeFilter, sortBy]);

  const handleSavedOnlyClick = () => {
    if (!isAuthenticated) {
      showToast('Please log in to filter saved jobs', 'error');
      navigate('/login');
      return;
    }
    toggleSavedOnly();
  };

  const handleProtectedCounter = (
    path: '/applications' | '/saved',
    message: string
  ) => {
    if (!isAuthenticated) {
      showToast(message, 'error');
      navigate('/login');
      return;
    }
    navigate(path);
  };

  const filteredJobs = useMemo(() => {
    const kw = keyword.trim().toLowerCase();
    const loc = location.trim().toLowerCase();

    let list = jobs.filter((job) => {
      if (job.moderationStatus && job.moderationStatus !== 'Live') {
        return false;
      }
      if (isAuthenticated && savedOnly && !savedJobIds.includes(job.id)) {
        return false;
      }
      const mKw =
        !kw ||
        `${job.title} ${job.company} ${job.skills.join(' ')} ${job.description}`
          .toLowerCase()
          .includes(kw);
      const mLoc =
        !loc || `${job.location} ${job.workMode}`.toLowerCase().includes(loc);

      let mFilter = true;
      if (['Remote', 'Hybrid', 'On-site'].includes(activeFilter)) {
        mFilter = job.workMode === activeFilter;
      } else if (activeFilter.startsWith('Fresher')) {
        mFilter = job.experience.includes('0–1');
      } else if (activeFilter === 'Voice / BPO') {
        mFilter = job.category === 'Voice / BPO';
      }
      return mKw && mLoc && mFilter;
    });

    if (sortBy === 'salary-desc') {
      list = [...list].sort((a, b) => b.maxSalary - a.maxSalary);
    } else if (sortBy === 'match-desc') {
      list = [...list].sort((a, b) => b.match - a.match);
    } else {
      list = [...list].sort(
        (a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured))
      );
    }
    return list;
  }, [
    jobs,
    keyword,
    location,
    activeFilter,
    sortBy,
    savedOnly,
    savedJobIds,
    isAuthenticated,
  ]);

  const profileName = user?.name ?? 'Aarav Sharma';
  const profileInitials = getInitials(profileName);

  return (
    <main className="mx-auto w-full max-w-[1380px] flex-1 px-4 py-6 pb-24 sm:px-8 animate-fade-up">
      {/* Top Filter & Controls Bar */}
      <div className="mb-6 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-xl font-extrabold text-[#0E2239] sm:text-2xl">
              {keyword
                ? `Results for "${keyword}" (${filteredJobs.length})`
                : `Showing ${filteredJobs.length} ${
                    filteredJobs.length === 1 ? 'Job' : 'Jobs'
                  }`}
            </h1>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#DCE8F2]/70 px-3 py-0.5 text-xs font-semibold text-[#0E2239]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#F25C19]" />
              <span>Verified Feed</span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 rounded-full border border-[#E2E8F0] bg-white px-3.5 py-1.5 shadow-2xs">
              <Search className="h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="Filter role or skill..."
                className="w-36 bg-transparent text-xs font-medium text-[#0E2239] placeholder:text-slate-400 focus:outline-none sm:w-48"
              />
            </label>

            <button
              type="button"
              onClick={handleSavedOnlyClick}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                isAuthenticated && savedOnly
                  ? 'border-[#F25C19] bg-[#F25C19] text-white'
                  : 'border-[#E2E8F0] bg-white text-[#0E2239] hover:border-[#F25C19]'
              }`}
            >
              <Bookmark className="h-3.5 w-3.5" />
              <span>Saved Only</span>
            </button>

            <label className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#0E2239]">
              <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="cursor-pointer bg-transparent text-xs font-semibold text-[#0E2239] focus:outline-none"
              >
                <option value="newest">Newest First</option>
                <option value="salary-desc">Salary: High to Low</option>
                <option value="match-desc">Best Match %</option>
              </select>
            </label>
          </div>
        </div>

        {/* Quick Filter Pills */}
        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1 whitespace-nowrap">
          {QUICK_FILTERS.map((filter) => {
            const active = activeFilter === filter;
            return (
              <button
                key={filter}
                type="button"
                onClick={() => setActiveFilter(filter)}
                className={`font-nav min-h-[36px] shrink-0 cursor-pointer rounded-full px-4 py-1.5 text-xs font-medium transition sm:text-sm ${
                  active
                    ? 'bg-[#0E2239] text-white shadow-xs'
                    : 'border border-[#E2E8F0] bg-white text-[#0E2239] hover:border-[#F25C19] hover:text-[#F25C19]'
                }`}
              >
                {filter}
              </button>
            );
          })}
        </div>
      </div>

      {/* 3-Column Bento Layout: Sticky Profile Sidebar | Center Job Cards | Right Sticky Ad Sidebar */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[270px_1fr_270px]">
        {/* Left Sticky Profile Sidebar Card */}
        <aside className="w-full shrink-0 lg:sticky lg:top-24">
          <div className="mh-card rounded-3xl p-5 text-center">
            <div className="relative mx-auto flex h-24 w-24 items-center justify-center">
              <svg
                className="absolute inset-0 h-24 w-24 -rotate-90"
                viewBox="0 0 96 96"
                aria-hidden="true"
              >
                <circle
                  cx="48"
                  cy="48"
                  r="44"
                  fill="none"
                  stroke="#E2E8F0"
                  strokeWidth="4.5"
                />
                <circle
                  cx="48"
                  cy="48"
                  r="44"
                  fill="none"
                  stroke="#F25C19"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  strokeDasharray="276.46"
                  strokeDashoffset="33.17"
                />
              </svg>
              <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[#0E2239] font-display text-xl font-extrabold text-white">
                {profileInitials}
              </div>
            </div>

            <span className="relative z-10 -mt-3 inline-block rounded-full border border-[#F25C19]/25 bg-white px-2.5 py-0.5 text-xs font-bold text-[#F25C19] shadow-xs">
              88% Complete
            </span>

            <h2 className="mt-3 font-display text-lg font-extrabold text-[#0E2239]">
              {profileName}
            </h2>
            <p className="mt-0.5 text-xs font-medium text-slate-500">
              {user?.role === 'recruiter'
                ? 'Verified Recruiter · India'
                : 'Full Stack Developer · Mumbai'}
            </p>

            {/* Interactive Open to Work Toggle */}
            <button
              type="button"
              onClick={toggleOpenToWork}
              className={`mt-3 inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold transition ${
                openToWork
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : 'border-slate-200 bg-slate-100 text-slate-500'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  openToWork ? 'bg-emerald-500' : 'bg-slate-400'
                }`}
              />
              <span>
                {openToWork ? 'Open to Work · Active' : 'Paused Job Alerts'}
              </span>
            </button>

            {/* Applied / Saved Counters */}
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() =>
                  handleProtectedCounter(
                    '/applications',
                    'Please log in to view your applications'
                  )
                }
                className="cursor-pointer rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-center transition hover:border-[#0E2239]/30 hover:bg-white"
              >
                <p className="font-display text-xl font-extrabold text-[#0E2239]">
                  {isAuthenticated ? applications.length : '—'}
                </p>
                <p className="text-xs font-semibold text-slate-500">Applied</p>
              </button>
              <button
                type="button"
                onClick={() =>
                  handleProtectedCounter(
                    '/saved',
                    'Please log in to view your saved jobs'
                  )
                }
                className="cursor-pointer rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-center transition hover:border-[#F25C19]/40 hover:bg-white"
              >
                <p className="font-display text-xl font-extrabold text-[#F25C19]">
                  {isAuthenticated ? savedJobIds.length : '—'}
                </p>
                <p className="text-xs font-semibold text-slate-500">Saved</p>
              </button>
            </div>
          </div>
        </aside>

        {/* Center 2-Column Job Cards Grid */}
        <div className="w-full min-w-0">
          {jobsLoading ? (
            <div className="mh-card flex flex-col items-center gap-2 rounded-3xl p-10 text-center">
              <Loader2 className="h-6 w-6 animate-spin text-[#F25C19]" />
              <p className="text-xs font-semibold text-slate-500">
                Loading live jobs...
              </p>
            </div>
          ) : jobsError ? (
            <div className="mh-card rounded-3xl border-rose-200 bg-rose-50/70 p-8 text-center">
              <h3 className="font-display text-base font-bold text-rose-800">
                Could not load jobs
              </h3>
              <p className="mt-1 text-xs text-rose-700">{jobsError}</p>
              <button
                type="button"
                onClick={() => void fetchJobs()}
                className="btn-orange mt-4 cursor-pointer rounded-full px-6 py-2 text-xs font-semibold"
              >
                Retry
              </button>
            </div>
          ) : filteredJobs.length === 0 ? (
            <div className="mh-card rounded-3xl p-10 text-center">
              <h3 className="font-display text-lg font-bold text-[#0E2239]">
                No matching jobs found
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                Try clearing your search or switching work mode filters.
              </p>
              <button
                type="button"
                onClick={resetFeedFilters}
                className="btn-orange mt-4 cursor-pointer rounded-full px-6 py-2.5 text-sm font-semibold"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {filteredJobs.map((job, idx) => (
                <JobCard key={job.id} job={job} index={idx} />
              ))}
            </div>
          )}
        </div>

        {/* Right Sticky Ad Space Sidebar */}
        <AdSidebar />
      </div>
    </main>
  );
}
