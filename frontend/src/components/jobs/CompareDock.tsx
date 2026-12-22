import { Columns3 } from 'lucide-react';
import { useMileHuntStore } from '../../store/useMileHuntStore';

export function CompareDock() {
  const compareJobIds = useMileHuntStore((s) => s.compareJobIds);
  const jobs = useMileHuntStore((s) => s.jobs);
  const savedJobs = useMileHuntStore((s) => s.savedJobs);
  const toggleCompareJob = useMileHuntStore((s) => s.toggleCompareJob);
  const clearCompare = useMileHuntStore((s) => s.clearCompare);
  const setCompareModalOpen = useMileHuntStore((s) => s.setCompareModalOpen);

  const selectedJobs = compareJobIds
    .map((id) => jobs.find((j) => j.id === id) ?? savedJobs.find((j) => j.id === id))
    .filter((j): j is NonNullable<typeof j> => Boolean(j));

  if (selectedJobs.length === 0) return null;

  return (
    <div className="fixed bottom-20 left-1/2 z-40 w-full max-w-2xl -translate-x-1/2 px-3 md:bottom-4 animate-fade-up">
      <div className="mh-card flex flex-wrap items-center justify-between gap-3 rounded-2xl border-[#0E2239]/20 px-4 py-3 shadow-2xl">
        <div className="flex flex-wrap items-center gap-2">
          {selectedJobs.map((job) => (
              <span
                key={job.id}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#CBD5E1] bg-[#DCE8F2]/70 px-3 py-1 text-xs font-bold text-[#0E2239]"
              >
                <span>{job.company}</span>
                <button
                  type="button"
                  onClick={() => toggleCompareJob(job.id)}
                  className="cursor-pointer hover:text-[#F25C19]"
                  aria-label={`Remove ${job.company} from compare`}
                >
                  ✕
                </button>
              </span>
            ))}
        </div>
        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            onClick={clearCompare}
            className="cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-500 hover:bg-slate-100"
          >
            Clear
          </button>
          <button
            type="button"
            onClick={() => setCompareModalOpen(true)}
            className="btn-orange font-nav inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold shadow-sm"
          >
            <Columns3 className="h-3.5 w-3.5" />
            <span>Compare Now</span>
          </button>
        </div>
      </div>
    </div>
  );
}
