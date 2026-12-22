import { X } from 'lucide-react';
import { useMileHuntStore } from '../../store/useMileHuntStore';
import { MatchRing } from '../common/MatchRing';

export function CompareModal() {
  const compareModalOpen = useMileHuntStore((s) => s.compareModalOpen);
  const compareJobIds = useMileHuntStore((s) => s.compareJobIds);
  const jobs = useMileHuntStore((s) => s.jobs);
  const savedJobs = useMileHuntStore((s) => s.savedJobs);
  const userSkills = useMileHuntStore((s) => s.profile.skills);
  const setCompareModalOpen = useMileHuntStore((s) => s.setCompareModalOpen);
  const openJobDrawer = useMileHuntStore((s) => s.openJobDrawer);

  if (!compareModalOpen) return null;

  const selectedJobs = compareJobIds
    .map((id) => jobs.find((j) => j.id === id) ?? savedJobs.find((j) => j.id === id))
    .filter((j): j is NonNullable<typeof j> => Boolean(j));

  if (selectedJobs.length === 0) return null;

  const colClass =
    selectedJobs.length === 3
      ? 'md:grid-cols-3'
      : selectedJobs.length === 2
      ? 'md:grid-cols-2'
      : 'md:grid-cols-1';

  return (
    <div
      onClick={() => setCompareModalOpen(false)}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E2239]/45 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="mh-card flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl animate-fade-up"
      >
        <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-4 sm:px-6">
          <div>
            <h2 className="font-display text-xl font-extrabold text-[#0E2239]">
              Side-by-Side Job Comparison
            </h2>
            <p className="text-xs text-slate-500">
              Compare compensation, work mode, match score, and skill overlap
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCompareModalOpen(false)}
            aria-label="Close comparison"
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-auto p-5 sm:p-6">
          <div className={`grid grid-cols-1 gap-4 ${colClass}`}>
            {selectedJobs.map((job) => {
              const matched = job.skills.filter((s) =>
                userSkills.some((u) => u.toLowerCase() === s.toLowerCase())
              );
              return (
                <div
                  key={job.id}
                  className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="font-display text-sm font-extrabold text-[#0E2239]">
                        {job.title}
                      </p>
                      <p className="text-xs font-semibold text-slate-500">
                        {job.company}
                      </p>
                    </div>
                    <MatchRing score={job.match} />
                  </div>

                  <div className="space-y-2 border-t border-[#E2E8F0] pt-3 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Salary</span>
                      <span className="font-display font-extrabold text-[#0E2239]">
                        {job.salary}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Work Mode</span>
                      <span className="font-semibold text-[#F25C19]">
                        {job.workMode}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Experience</span>
                      <span className="font-semibold text-[#0E2239]">
                        {job.experience}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Location</span>
                      <span className="font-semibold text-[#0E2239]">
                        {job.location}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Skill Overlap</span>
                      <span className="font-bold text-emerald-600">
                        {matched.length}/{job.skills.length} matched
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1 pt-1">
                    {job.skills.map((s) => {
                      const isMatch = userSkills.some(
                        (u) => u.toLowerCase() === s.toLowerCase()
                      );
                      return (
                        <span
                          key={s}
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            isMatch
                              ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                              : 'border border-amber-200 bg-amber-50 text-amber-800'
                          }`}
                        >
                          {s}
                        </span>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setCompareModalOpen(false);
                      openJobDrawer(job.id);
                    }}
                    className="btn-orange w-full cursor-pointer rounded-xl py-2 text-xs font-semibold"
                  >
                    Inspect &amp; Apply
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
