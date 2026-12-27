import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowUpDown,
  Bookmark,
  Loader2,
  MapPin,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { QUICK_FILTERS } from '../data/suggestions';
import { AdSidebar } from '../components/jobs/AdSidebar';
import { JobCard } from '../components/jobs/JobCard';
import { useMileHuntStore } from '../store/useMileHuntStore';
import type { SortOption } from '../types';

export function JobsPage() {
  const navigate = useNavigate();

  const isAuthenticated = useMileHuntStore((s) => s.isAuthenticated);
  const user = useMileHuntStore((s) => s.user);
  const jobs = useMileHuntStore((s) => s.jobs);
  const jobsLoading = useMileHuntStore((s) => s.jobsLoading);
  const jobsError = useMileHuntStore((s) => s.jobsError);
  const jobsPagination = useMileHuntStore((s) => s.jobsPagination);
  const fetchJobs = useMileHuntStore((s) => s.fetchJobs);
  const keyword = useMileHuntStore((s) => s.keyword);
  const location = useMileHuntStore((s) => s.location);
  const activeFilter = useMileHuntStore((s) => s.activeFilter);
  const sortBy = useMileHuntStore((s) => s.sortBy);
  const savedOnly = useMileHuntStore((s) => s.savedOnly);
  const savedJobs = useMileHuntStore((s) => s.savedJobs);

  const setKeyword = useMileHuntStore((s) => s.setKeyword);
  const setLocation = useMileHuntStore((s) => s.setLocation);
  const setActiveFilter = useMileHuntStore((s) => s.setActiveFilter);
  const setSortBy = useMileHuntStore((s) => s.setSortBy);
  const toggleSavedOnly = useMileHuntStore((s) => s.toggleSavedOnly);
  const resetFeedFilters = useMileHuntStore((s) => s.resetFeedFilters);
  const showToast = useMileHuntStore((s) => s.showToast);

  const filterKey = `${keyword}|${location}|${activeFilter}|${sortBy}`;
  const [pageState, setPageState] = useState<{ key: string; page: number }>({
    key: filterKey,
    page: 1,
  });
  const page = pageState.key === filterKey ? pageState.page : 1;
  const setPage = (next: number | ((p: number) => number)) => {
    setPageState((prev) => {
      const current = prev.key === filterKey ? prev.page : 1;
      return {
        key: filterKey,
        page: typeof next === 'function' ? next(current) : next,
      };
    });
  };
  const isSeeker = isAuthenticated && user?.role === 'seeker';

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchJobs({ page });
    }, 150);
    return () => clearTimeout(timer);
  }, [fetchJobs, keyword, location, activeFilter, sortBy, page, isSeeker, user?.id]);

  const handleSavedOnlyClick = () => {
    if (!isAuthenticated) {
      showToast('Please log in to filter saved jobs', 'error');
      navigate('/login');
      return;
    }
    if (!isSeeker) {
      showToast('Saved jobs filter is available for job seekers.', 'error');
      return;
    }
    toggleSavedOnly();
  };

  const filteredJobs = useMemo(() => {
    const kw = keyword.trim().toLowerCase();
    const loc = location.trim().toLowerCase();

    const sourceList = isSeeker && savedOnly ? savedJobs : jobs;

    let list = sourceList.filter((job) => {
      if (job.moderationStatus && job.moderationStatus !== 'Live') {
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
        mFilter = /0[–-]1|0[–-]2|fresher|entry/i.test(job.experience);
      } else if (activeFilter === 'Voice / BPO') {
        mFilter = job.category === 'Voice / BPO';
      }
      return mKw && mLoc && mFilter;
    });

    if (sortBy === 'salary-desc') {
      list = [...list].sort((a, b) => b.maxSalary - a.maxSalary);
    } else {
      list = [...list].sort(
        (a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured))
      );
    }
    return list;
  }, [
    jobs,
    savedJobs,
    keyword,
    location,
    activeFilter,
    sortBy,
    savedOnly,
    isSeeker,
  ]);

  return (
    <main className="mx-auto w-full max-w-[1380px] flex-1 px-4 py-6 pb-24 sm:px-8 animate-fade-up">
      {/* Top Filter & Controls Bar */}
      <div className="mb-6 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            {(() => {
              const displayTotal =
                !(isSeeker && savedOnly) && jobsPagination
                  ? jobsPagination.total
                  : filteredJobs.length;
              return (
                <h1 className="font-display text-xl font-extrabold text-[#0E2239] sm:text-2xl">
                  {keyword
                    ? `Results for "${keyword}" (${displayTotal})`
                    : `Showing ${displayTotal} ${
                        displayTotal === 1 ? 'Job' : 'Jobs'
                      }`}
                </h1>
              );
            })()}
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
                className="w-36 bg-transparent text-xs font-medium text-[#0E2239] placeholder:text-slate-400 focus:outline-none sm:w-44"
              />
            </label>

            <label className="flex items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-white px-3 py-1.5 shadow-2xs">
              <MapPin className="h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="City / Remote"
                className="w-24 bg-transparent text-xs font-medium text-[#0E2239] placeholder:text-slate-400 focus:outline-none sm:w-28"
              />
              {location && (
                <button
                  type="button"
                  onClick={() => setLocation('')}
                  aria-label="Clear location filter"
                  className="cursor-pointer text-slate-400 hover:text-[#F25C19]"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </label>

            {(!isAuthenticated || isSeeker) && (
              <button
                type="button"
                onClick={handleSavedOnlyClick}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                  isSeeker && savedOnly
                    ? 'border-[#F25C19] bg-[#F25C19] text-white'
                    : 'border-[#E2E8F0] bg-white text-[#0E2239] hover:border-[#F25C19]'
                }`}
              >
                <Bookmark className="h-3.5 w-3.5" />
                <span>Saved Only</span>
              </button>
            )}

            <label className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#0E2239]">
              <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="cursor-pointer bg-transparent text-xs font-semibold text-[#0E2239] focus:outline-none"
              >
                <option value="newest">Newest First</option>
                <option value="salary-desc">Salary: High to Low</option>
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

      {/* 2-Column Bento Layout: Center Job Cards | Right Sticky Ad Sidebar */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_270px]">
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
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {filteredJobs.map((job, idx) => (
                  <JobCard key={job.id} job={job} index={idx} />
                ))}
              </div>
              {!(isSeeker && savedOnly) &&
                jobsPagination &&
                jobsPagination.totalPages > 1 && (
                  <div className="mt-6 flex items-center justify-center gap-3">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="cursor-pointer rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-[#0E2239] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Previous
                    </button>
                    <span className="text-xs font-semibold text-slate-500">
                      Page {jobsPagination.page} of {jobsPagination.totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={page >= jobsPagination.totalPages}
                      onClick={() =>
                        setPage((p) =>
                          Math.min(jobsPagination.totalPages, p + 1)
                        )
                      }
                      className="cursor-pointer rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-[#0E2239] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Next
                    </button>
                  </div>
                )}
            </>
          )}
        </div>

        {/* Right Sticky Ad Space Sidebar */}
        <AdSidebar />
      </div>
    </main>
  );
}
