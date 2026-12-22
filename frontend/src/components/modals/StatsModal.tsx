import { X } from 'lucide-react';
import { STATS_POPUP_DATA } from '../../data/stats';
import { useMileHuntStore } from '../../store/useMileHuntStore';

export function StatsModal() {
  const statsModalKey = useMileHuntStore((s) => s.statsModalKey);
  const closeStatsModal = useMileHuntStore((s) => s.closeStatsModal);

  if (!statsModalKey) return null;
  const data = STATS_POPUP_DATA[statsModalKey];
  if (!data) return null;

  return (
    <div
      onClick={closeStatsModal}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E2239]/45 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="mh-card flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl animate-fade-up"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#E2E8F0] px-5 py-4">
          <div>
            <h2 className="font-display text-lg font-extrabold text-[#0E2239]">
              {data.title}
            </h2>
            <p className="text-xs text-slate-500">{data.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={closeStatsModal}
            aria-label="Close stats modal"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-2.5 overflow-y-auto p-5">
          {data.items.map((item) => (
            <div
              key={`${item.primary}-${item.secondary}`}
              className="flex items-center justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-[#0E2239]">
                  {item.primary}
                </p>
                <p className="truncate text-xs text-slate-500">
                  {item.secondary}
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-[#DCE8F2]/80 px-2.5 py-1 text-xs font-semibold text-[#0E2239]">
                {item.badge}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
