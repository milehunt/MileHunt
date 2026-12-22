import { useNavigate } from 'react-router-dom';
import { ArrowRight, BarChart3, Briefcase, Code2 } from 'lucide-react';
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

      <section className="relative mx-auto max-w-5xl px-4 py-10 text-center sm:px-6 sm:py-14">
        {/* Rebrand Pill Badge: FORMERLY JobDekho -> MileHunt */}
        <div className="inline-flex flex-wrap items-center justify-center gap-2 rounded-full border border-[#CBD5E1] bg-white px-4 py-1.5 text-xs font-medium text-[#0E2239] shadow-xs">
          <span className="font-nav tracking-wider text-slate-500 uppercase">
            Formerly
          </span>
          <span className="font-display font-bold text-[#0E2239] line-through decoration-[#F25C19] decoration-2">
            JobDekho
          </span>
          <ArrowRight className="h-3.5 w-3.5 text-[#0E2239]" />
          <span className="font-display font-extrabold text-[#0E2239]">
            Mile<span className="text-[#F25C19]">Hunt</span>
          </span>
        </div>

        {/* Live Cycling Activity Ticker */}
        <LiveTicker />

        {/* Hero Display Headline */}
        <div className="mt-6">
          <h1 className="font-display text-3xl leading-[1.08] font-extrabold tracking-tight text-[#0E2239] sm:text-5xl md:text-6xl">
            A NEW CHAPTER IN CAREER HUNTING
          </h1>
          <div className="mt-3 flex items-center justify-center gap-3">
            <span className="h-1 w-10 rounded-full bg-[#F25C19]" />
            <span className="font-display text-2xl font-black tracking-wide text-[#F25C19] sm:text-4xl">
              MILEHUNT
            </span>
            <span className="h-1 w-10 rounded-full bg-[#F25C19]" />
          </div>
          <p className="mx-auto mt-3 max-w-xl text-sm font-medium text-slate-600 sm:text-base">
            Same Team. Bigger Vision. Direct access to verified hiring groups
            &amp; curated tech roles across India.
          </p>
        </div>

        {/* Pill-Shaped Command Search Bar */}
        <HomeSearchBar />

        {/* Top 3 Recommendations */}
        <div className="mt-7">
          <p className="font-nav text-xs font-semibold tracking-widest text-slate-400 uppercase">
            Top 3 Recommendations
          </p>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2.5">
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
          </div>
        </div>

        {/* 4 Animated Count-Up Platform Stats KPI Cards */}
        <PlatformStats />
      </section>
    </main>
  );
}
