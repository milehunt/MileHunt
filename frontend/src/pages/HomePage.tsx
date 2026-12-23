import { useNavigate } from 'react-router-dom';
import { BarChart3, Briefcase, Code2 } from 'lucide-react';
import { HeroDecorations } from '../components/home/HeroDecorations';
import { HomeSearchBar } from '../components/home/HomeSearchBar';
import { LiveTicker } from '../components/home/LiveTicker';
import { PlatformStats } from '../components/home/PlatformStats';
import { useMileHuntStore } from '../store/useMileHuntStore';

export function HomePage() {
  const navigate = useNavigate();
  const setKeyword = useMileHuntStore((s) => s.setKeyword);
  const setLocation = useMileHuntStore((s) => s.setLocation);
  const setActiveFilter = useMileHuntStore((s) => s.setActiveFilter);
  const jobs = useMileHuntStore((s) => s.jobs);
  const user = useMileHuntStore((s) => s.user);
  const isAuthenticated = useMileHuntStore((s) => s.isAuthenticated);
  const jobsPersonalized = useMileHuntStore((s) => s.jobsPersonalized);
  const savedOnly = useMileHuntStore((s) => s.savedOnly);
  const toggleSavedOnly = useMileHuntStore((s) => s.toggleSavedOnly);

  const quickPickRole = (role: string) => {
    setKeyword(role);
    setLocation('');
    setActiveFilter('All');
    if (savedOnly) toggleSavedOnly();
    navigate('/jobs');
  };

  return (
    <main className="relative flex-1 overflow-hidden bg-white animate-fade-up">
      <HeroDecorations />

      <section className="relative mx-auto max-w-5xl px-4 pt-4 pb-10 text-center sm:px-6 sm:pt-7 sm:pb-12">
        {/* Live Cycling Activity Ticker */}
        <LiveTicker />

        {/* Hero Display Headline */}
        <div className="mt-4 sm:mt-5">
          <h1 className="font-display text-3xl leading-[1.08] font-extrabold tracking-tight text-[#0E2239] sm:text-5xl md:text-6xl">
            A NEW CHAPTER IN CAREER HUNTING
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-base font-medium text-slate-600 sm:mt-4 sm:text-lg">
            Connect • Apply • Thrive
          </p>
        </div>

        {/* Pill-Shaped Command Search Bar */}
        <HomeSearchBar />

        {/* Top 3 Recommendations */}
        <div className="mt-5 sm:mt-6">
          <p className="font-nav text-xs font-semibold tracking-widest text-slate-400 uppercase">
            {isAuthenticated && user?.role === 'seeker' && jobsPersonalized
              ? 'Top matches for you'
              : 'Latest job suggestions'}
          </p>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2.5">
            {jobs.length > 0 ? (
              jobs.slice(0, 3).map((job) => (
                <button
                  key={job.id}
                  type="button"
                  onClick={() => quickPickRole(job.title)}
                  className="mh-hover font-nav flex max-w-full cursor-pointer items-center gap-2 rounded-full border border-[#E2E8F0] bg-white px-4 py-2 text-left text-sm font-medium text-[#0E2239] hover:border-[#F25C19]"
                >
                  <Briefcase className="h-4 w-4 shrink-0 text-[#F25C19]" />
                  <span className="min-w-0">
                    <span className="block truncate">{job.title}</span>
                    <span className="block truncate text-[11px] text-slate-500">
                      {job.company}
                    </span>
                  </span>
                </button>
              ))
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => quickPickRole('Software Engineer')}
                  className="mh-hover font-nav flex cursor-pointer items-center gap-2 rounded-full border border-[#E2E8F0] bg-white px-4 py-2 text-sm font-medium text-[#0E2239] hover:border-[#F25C19]"
                >
                  <Code2 className="h-4 w-4 text-[#F25C19]" />
                  <span>Software Engineer</span>
                </button>
                <button
                  type="button"
                  onClick={() => quickPickRole('Data Analyst')}
                  className="mh-hover font-nav flex cursor-pointer items-center gap-2 rounded-full border border-[#E2E8F0] bg-white px-4 py-2 text-sm font-medium text-[#0E2239] hover:border-[#F25C19]"
                >
                  <BarChart3 className="h-4 w-4 text-[#F25C19]" />
                  <span>Data Analyst</span>
                </button>
                <button
                  type="button"
                  onClick={() => quickPickRole('Product Manager')}
                  className="mh-hover font-nav flex cursor-pointer items-center gap-2 rounded-full border border-[#E2E8F0] bg-white px-4 py-2 text-sm font-medium text-[#0E2239] hover:border-[#F25C19]"
                >
                  <Briefcase className="h-4 w-4 text-[#F25C19]" />
                  <span>Product Manager</span>
                </button>
              </>
            )}
          </div>
          {(!isAuthenticated || user?.role === 'seeker') &&
            !jobsPersonalized && (
              <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs text-slate-500">
                <span>
                  Complete your profile to get personalized job matches.
                </span>
                <button
                  type="button"
                  onClick={() => navigate(isAuthenticated ? '/profile' : '/login')}
                  className="cursor-pointer font-bold text-[#F25C19] hover:underline"
                >
                  {isAuthenticated ? 'Complete profile' : 'Log in'}
                </button>
              </div>
            )}
        </div>

        {/* 4 Animated Count-Up Platform Stats KPI Cards */}
        <PlatformStats />
      </section>
    </main>
  );
}
