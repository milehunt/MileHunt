import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowUpDown,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Loader2,
  MapPin,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { QUICK_FILTERS } from '../data/suggestions';
import { AdSidebar } from '../components/jobs/AdSidebar';
import { JobCard } from '../components/jobs/JobCard';
import { UserAvatar } from '../components/common/UserAvatar';
import { useMileHuntStore } from '../store/useMileHuntStore';
import type { Job, SortOption } from '../types';

const JOBS_PER_SLIDE = 3;

export function JobsPage() {
  const navigate = useNavigate();

  const isAuthenticated = useMileHuntStore((s) => s.isAuthenticated);
  const user = useMileHuntStore((s) => s.user);
  const profile = useMileHuntStore((s) => s.profile);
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
  const openToWork = useMileHuntStore((s) => s.openToWork);
  const savedJobIds = useMileHuntStore((s) => s.savedJobIds);
  const savedJobs = useMileHuntStore((s) => s.savedJobs);
  const applications = useMileHuntStore((s) => s.applications);

  const setKeyword = useMileHuntStore((s) => s.setKeyword);
  const setLocation = useMileHuntStore((s) => s.setLocation);
  const setActiveFilter = useMileHuntStore((s) => s.setActiveFilter);
  const setSortBy = useMileHuntStore((s) => s.setSortBy);
  const toggleSavedOnly = useMileHuntStore((s) => s.toggleSavedOnly);
  const resetFeedFilters = useMileHuntStore((s) => s.resetFeedFilters);
  const toggleOpenToWork = useMileHuntStore((s) => s.toggleOpenToWork);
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
  const slideKey = `${filterKey}|${savedOnly ? 'saved' : 'all'}|${page}`;
  const [slideState, setSlideState] = useState<{ key: string; index: number }>({
    key: slideKey,
    index: 0,
  });
  const activeSlide = slideState.key === slideKey ? slideState.index : 0;
  const setActiveSlide = (next: number) => {
    setSlideState({ key: slideKey, index: next });
  };
  const carouselRef = useRef<HTMLDivElement | null>(null);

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

  const handleProtectedCounter = (
    path: '/applications' | '/saved',
    message: string
  ) => {
    if (!isAuthenticated) {
      showToast(message, 'error');
      navigate('/login');
      return;
    }
    if (!isSeeker) {
      showToast('This page is available for job seekers.', 'error');
      return;
    }
    navigate(path);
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

  const jobSlides = useMemo(() => {
    const slides: Job[][] = [];
    for (let i = 0; i < filteredJobs.length; i += JOBS_PER_SLIDE) {
      slides.push(filteredJobs.slice(i, i + JOBS_PER_SLIDE));
    }
    return slides;
  }, [filteredJobs]);

  const safeSlide = Math.min(activeSlide, Math.max(0, jobSlides.length - 1));
  const slideStart = filteredJobs.length ? safeSlide * JOBS_PER_SLIDE + 1 : 0;
  const slideEnd = Math.min(
    (safeSlide + 1) * JOBS_PER_SLIDE,
    filteredJobs.length
  );

  useEffect(() => {
    if (carouselRef.current) {
      carouselRef.current.scrollLeft = 0;
    }
  }, [slideKey]);

  const goToSlide = (targetIndex: number) => {
    const clamped = Math.max(0, Math.min(jobSlides.length - 1, targetIndex));
    setActiveSlide(clamped);
    const el = carouselRef.current;
    if (el && typeof el.scrollTo === 'function') {
      el.scrollTo({
        left: clamped * el.clientWidth,
        behavior: 'smooth',
      });
    } else if (el) {
      el.scrollLeft = clamped * el.clientWidth;
    }
  };

  const handleCarouselScroll = () => {
    const el = carouselRef.current;
    if (!el || el.clientWidth <= 0) return;
    const next = Math.round(el.scrollLeft / el.clientWidth);
    if (next !== safeSlide && next >= 0 && next < jobSlides.length) {
      setActiveSlide(next);
    }
  };

  const profileCompletion = useMemo(() => {
    const checks = [
      Boolean((profile.name || user?.name || '').trim()),
      Boolean(profile.headline.trim()),
      Boolean(profile.location.trim()),
      Boolean(profile.phone.trim()),
      Boolean(profile.bio.trim()),
      profile.skills.length >= 3,
      profile.experience.length >= 1,
      profile.education.length >= 1,
      Boolean(profile.resumeName),
      Boolean(
        profile.links.linkedin || profile.links.github || profile.links.portfolio
      ),
    ];
    return Math.round((checks.filter(Boolean).length / checks.length) * 100);
  }, [profile, user?.name]);
  const ringCircumference = 276.46;
  const ringOffset = ringCircumference * (1 - profileCompletion / 100);
  const profileName = user?.name ?? '';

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

      {/* 3-Column Bento Layout: Sticky Profile Sidebar | Center Job Cards | Right Sticky Ad Sidebar */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[270px_1fr_270px]">
        {/* Left Sticky Profile Sidebar Card */}
        <aside className="w-full shrink-0 lg:sticky lg:top-24">
          {!isAuthenticated || !user ? (
            <div className="mh-card rounded-3xl p-5 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#DCE8F2]/60 font-display text-xl font-extrabold text-[#0E2239]">
                MH
              </div>
              <h2 className="mt-3 font-display text-lg font-extrabold text-[#0E2239]">
                Welcome to MileHunt
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                Sign in or create a free account to save jobs, track applications, and get noticed by verified recruiters.
              </p>
              <div className="mt-4 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => navigate('/register')}
                  className="btn-orange font-nav cursor-pointer rounded-xl py-2.5 text-xs font-semibold"
                >
                  Create Free Account
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/login')}
                  className="cursor-pointer rounded-xl border border-[#E2E8F0] bg-white py-2.5 text-xs font-semibold text-[#0E2239] hover:border-[#0E2239]"
                >
                  Log in
                </button>
              </div>
            </div>
          ) : (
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
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                  />
                </svg>
                <UserAvatar
                  user={{ id: user?.id, name: profileName, avatarUrl: profile.avatarUrl ?? profile.photoUrl }}
                  size="xl"
                />
              </div>

              <span className="relative z-10 -mt-3 inline-block rounded-full border border-[#F25C19]/25 bg-white px-2.5 py-0.5 text-xs font-bold text-[#F25C19] shadow-xs">
                {profileCompletion}% Complete
              </span>

              <h2 className="mt-3 font-display text-lg font-extrabold text-[#0E2239]">
                {profileName}
              </h2>
              <p className="mt-0.5 text-xs font-medium text-slate-500">
                {user.role === 'recruiter'
                  ? 'Recruiter Account'
                  : user.role === 'admin'
                    ? 'Administrator'
                  : user.role === 'employee'
                    ? 'Employee Account'
                    : [profile.headline, profile.location].filter(Boolean).join(' · ') ||
                      'Complete your profile to stand out'}
              </p>

              {/* Interactive Open to Work Toggle (seekers only) */}
              {isSeeker && (
                <>
                  <button
                    type="button"
                    onClick={() => void toggleOpenToWork()}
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
                        {applications.length}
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
                        {savedJobIds.length}
                      </p>
                      <p className="text-xs font-semibold text-slate-500">Saved</p>
                    </button>
                  </div>
                </>
              )}
              <button
                type="button"
                onClick={() => navigate('/profile')}
                className="mt-3 w-full cursor-pointer rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] py-2 text-xs font-semibold text-[#0E2239] hover:border-[#F25C19] hover:bg-white"
              >
                Edit Profile
              </button>
            </div>
          )}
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
            <>
              {jobSlides.length > 1 && (
                <div className="mb-3 flex items-center justify-between gap-2 rounded-2xl border border-[#E2E8F0] bg-white px-3.5 py-2 shadow-2xs dark:border-[#262e3d] dark:bg-[#161b26]">
                  <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Jobs {slideStart}–{slideEnd} of {filteredJobs.length}
                    <span className="ml-1.5 text-[11px] font-medium text-slate-400">
                      · Swipe left / right
                    </span>
                  </p>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      aria-label="Previous jobs slide"
                      disabled={safeSlide <= 0}
                      onClick={() => goToSlide(safeSlide - 1)}
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[#0E2239] transition hover:border-[#F25C19] hover:text-[#F25C19] disabled:cursor-not-allowed disabled:opacity-40 dark:border-[#262e3d] dark:bg-[#0f141c] dark:text-slate-200"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <span className="min-w-[40px] text-center text-xs font-bold tabular-nums text-[#0E2239] dark:text-white">
                      {safeSlide + 1} / {jobSlides.length}
                    </span>
                    <button
                      type="button"
                      aria-label="Next jobs slide"
                      disabled={safeSlide >= jobSlides.length - 1}
                      onClick={() => goToSlide(safeSlide + 1)}
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[#0E2239] transition hover:border-[#F25C19] hover:text-[#F25C19] disabled:cursor-not-allowed disabled:opacity-40 dark:border-[#262e3d] dark:bg-[#0f141c] dark:text-slate-200"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )}

              <div
                ref={carouselRef}
                onScroll={handleCarouselScroll}
                aria-label="Jobs carousel"
                className="no-scrollbar flex snap-x snap-mandatory items-start overflow-x-auto scroll-smooth"
              >
                {jobSlides.map((slide, slideIdx) => (
                  <div
                    key={slideIdx}
                    data-testid={`job-slide-${slideIdx}`}
                    className="grid w-full shrink-0 snap-start grid-cols-1 content-start gap-4 px-0.5 py-0.5"
                  >
                    {slide.map((job, idx) => (
                      <JobCard
                        key={job.id}
                        job={job}
                        index={slideIdx * JOBS_PER_SLIDE + idx}
                      />
                    ))}
                  </div>
                ))}
              </div>

              {jobSlides.length > 1 && (
                <div className="mt-4 flex items-center justify-center gap-1.5">
                  {jobSlides.map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      aria-label={`Go to jobs slide ${idx + 1}`}
                      aria-current={idx === safeSlide ? 'true' : undefined}
                      onClick={() => goToSlide(idx)}
                      className={`h-2 cursor-pointer rounded-full transition-all ${
                        idx === safeSlide
                          ? 'w-6 bg-[#F25C19]'
                          : 'w-2 bg-slate-300 hover:bg-slate-400 dark:bg-slate-600'
                      }`}
                    />
                  ))}
                </div>
              )}

              {!(isSeeker && savedOnly) &&
                jobsPagination &&
                jobsPagination.totalPages > 1 && (
                  <div className="mt-5 flex items-center justify-center gap-3">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="cursor-pointer rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-[#0E2239] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Previous page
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
                      Next page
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
