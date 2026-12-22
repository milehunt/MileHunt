import { useEffect, useState } from 'react';
import { LIVE_TICKER_ITEMS } from '../../data/stats';

export function LiveTicker() {
  const [index, setIndex] = useState(0);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const interval = setInterval(() => {
      setFading(true);
      setTimeout(() => {
        setIndex((prev) => (prev + 1) % LIVE_TICKER_ITEMS.length);
        setFading(false);
      }, 300);
    }, 3600);
    return () => clearInterval(interval);
  }, []);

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
          {LIVE_TICKER_ITEMS[index]}
        </span>
      </div>
    </div>
  );
}
