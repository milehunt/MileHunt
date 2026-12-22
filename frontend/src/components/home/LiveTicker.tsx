import { useEffect, useMemo, useState } from 'react';
import { useMileHuntStore } from '../../store/useMileHuntStore';

export function LiveTicker() {
  const liveStats = useMileHuntStore((s) => s.liveStats);
  const jobs = useMileHuntStore((s) => s.jobs);
  const applications = useMileHuntStore((s) => s.applications);
  const getLiveStats = useMileHuntStore((s) => s.getLiveStats);

  const items = useMemo(() => {
    void liveStats;
    void jobs;
    void applications;
    return getLiveStats().ticker;
  }, [liveStats, jobs, applications, getLiveStats]);

  const [index, setIndex] = useState(0);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    if (items.length <= 1) return;
    const interval = setInterval(() => {
      setFading(true);
      setTimeout(() => {
        setIndex((prev) => (prev + 1) % items.length);
        setFading(false);
      }, 300);
    }, 3600);
    return () => clearInterval(interval);
  }, [items.length]);

  const activeText =
    items.length > 0 ? items[index % items.length] : 'No live activity yet';

  return (
    <div className="mt-3 flex justify-center">
      <div className="inline-flex max-w-full items-center gap-2 rounded-full border border-[#DCE8F2] bg-[#F8FAFC] px-3.5 py-1 text-xs font-medium text-[#13294B]">
        <span className="relative flex h-2 w-2 shrink-0">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#F25C19] opacity-75" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-[#F25C19]" />
        </span>
        <span
          className="ticker-text truncate"
          style={{
            opacity: fading ? 0 : 1,
            transform: fading ? 'translateY(-4px)' : 'translateY(0)',
          }}
        >
          {activeText}
        </span>
      </div>
    </div>
  );
}
