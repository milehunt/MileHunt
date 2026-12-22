import { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  CheckCircle2,
  FileText,
  Radio,
  UserPlus,
} from 'lucide-react';
import { useMileHuntStore } from '../../store/useMileHuntStore';
import type { StatsModalKey } from '../../types';

interface StatCardDef {
  key: StatsModalKey;
  target: number;
  label: string;
}

export function PlatformStats() {
  const openStatsModal = useMileHuntStore((s) => s.openStatsModal);
  const fetchLiveStats = useMileHuntStore((s) => s.fetchLiveStats);
  const liveStats = useMileHuntStore((s) => s.liveStats);
  const liveStatsLoading = useMileHuntStore((s) => s.liveStatsLoading);
  const liveStatsError = useMileHuntStore((s) => s.liveStatsError);

  useEffect(() => {
    void fetchLiveStats();
  }, [fetchLiveStats]);

  const cards: StatCardDef[] = useMemo(() => {
    const counts = liveStats?.counts ?? {
      profilesRegistered: 0,
      liveProfiles: 0,
      candidatesHired: 0,
      livePosts: 0,
    };
    return [
      {
        key: 'profile-registered',
        target: counts.profilesRegistered,
        label: 'Profiles Registered',
      },
      {
        key: 'live-profiles',
        target: counts.liveProfiles,
        label: 'Live Profiles',
      },
      {
        key: 'hired',
        target: counts.candidatesHired,
        label: 'Candidates Hired',
      },
      {
        key: 'post-feed',
        target: counts.livePosts,
        label: 'Live Posts',
      },
    ];
  }, [liveStats]);

  const [counts, setCounts] = useState<number[]>(() => cards.map(() => 0));

  useEffect(() => {
    const duration = 650;
    const start = performance.now();
    let rafId = 0;

    function step(now: number) {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setCounts(
        cards.map((card) =>
          progress < 1 ? Math.floor(eased * card.target) : card.target
        )
      );
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      }
    }

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [cards]);

  const renderIcon = (key: StatsModalKey) => {
    switch (key) {
      case 'profile-registered':
        return (
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#DCE8F2]/60 text-[#0E2239]">
            <UserPlus className="h-5 w-5" />
          </div>
        );
      case 'live-profiles':
        return (
          <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#F25C19]/10 text-[#F25C19]">
            <Radio className="h-5 w-5" />
            <span className="absolute -top-0.5 -right-0.5 flex h-3 w-3">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-3 w-3 rounded-full border-2 border-white bg-emerald-500" />
            </span>
          </div>
        );
      case 'hired':
        return (
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="h-5 w-5" />
          </div>
        );
      case 'post-feed':
        return (
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#0E2239] text-white">
            <FileText className="h-5 w-5" />
          </div>
        );
    }
  };

  const subtitleText = liveStatsLoading
    ? 'Loading live data...'
    : liveStatsError
      ? 'Unable to load live stats'
      : 'Click any card to inspect live data';

  return (
    <div className="mx-auto mt-12 w-full max-w-5xl">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
        <h2 className="font-nav text-xs font-semibold tracking-widest text-slate-500 uppercase">
          Platform Stats
        </h2>
        <span className="text-xs font-medium text-slate-400">
          {subtitleText}
        </span>
      </div>

      {liveStatsError ? (
        <div className="mh-card flex flex-wrap items-center justify-between gap-3 rounded-2xl border-rose-200 bg-rose-50/70 px-5 py-4 text-left">
          <p className="text-xs font-semibold text-rose-700">
            {liveStatsError}
          </p>
          <button
            type="button"
            onClick={() => void fetchLiveStats()}
            className="cursor-pointer rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-[#0E2239] border border-rose-200 hover:bg-rose-50"
          >
            Retry
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {cards.map((card, idx) => (
            <button
              key={card.key}
              type="button"
              onClick={() => openStatsModal(card.key)}
              className="mh-card mh-hover group flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl p-5 text-left"
            >
              <div className="flex items-center gap-3.5">
                {renderIcon(card.key)}
                <div>
                  <p className="font-display text-2xl font-extrabold text-[#0E2239]">
                    {liveStatsLoading
                      ? '—'
                      : (counts[idx] ?? 0).toLocaleString('en-IN')}
                  </p>
                  <p className="text-xs font-medium text-slate-500">
                    {card.label}
                  </p>
                </div>
              </div>
              <ArrowUpRight className="h-4 w-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#F25C19]" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
