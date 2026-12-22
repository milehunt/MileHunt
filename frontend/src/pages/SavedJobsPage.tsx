import { useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { MatchRing } from '../components/common/MatchRing';
import { useMileHuntStore } from '../store/useMileHuntStore';

export function SavedJobsPage() {
  const navigate = useNavigate();
  const savedJobs = useMileHuntStore((s) => s.savedJobs);
  const savedJobsLoading = useMileHuntStore((s) => s.savedJobsLoading);
  const savedJobsError = useMileHuntStore((s) => s.savedJobsError);
  const applications = useMileHuntStore((s) => s.applications);
  const fetchSavedJobs = useMileHuntStore((s) => s.fetchSavedJobs);
  const openJobDrawer = useMileHuntStore((s) => s.openJobDrawer);
  const toggleSaveJob = useMileHuntStore((s) => s.toggleSaveJob);

  useEffect(() => {
    void fetchSavedJobs();
  }, [fetchSavedJobs]);

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 pb-16 sm:px-8 animate-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[#0E2239] sm:text-3xl">
            Saved Jobs
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Bookmarked roles ready for 1-click smart apply
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/jobs')}
          className="font-nav cursor-pointer rounded-full border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-[#0E2239] hover:border-[#0E2239] sm:text-sm"
        >
          ← Back to Jobs
        </button>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
        {savedJobsLoading ? (
          <div className="mh-card col-span-full flex flex-col items-center gap-2 rounded-3xl p-10 text-center">
            <Loader2 className="h-6 w-6 animate-spin text-[#F25C19]" />
            <p className="text-xs font-semibold text-slate-500">
              Loading saved jobs...
            </p>
          </div>
        ) : savedJobsError ? (
          <div className="mh-card col-span-full rounded-3xl border-rose-200 bg-rose-50/70 p-8 text-center">
            <p className="text-sm font-semibold text-rose-700">
              {savedJobsError}
            </p>
            <button
              type="button"
              onClick={() => void fetchSavedJobs()}
              className="btn-orange mt-4 cursor-pointer rounded-full px-5 py-2 text-xs font-semibold"
            >
              Retry
            </button>
          </div>
        ) : savedJobs.length === 0 ? (
          <div className="mh-card col-span-full rounded-3xl p-10 text-center">
            <h2 className="font-display text-lg font-bold text-[#0E2239]">
              No saved jobs yet
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Tap the bookmark button on any job card to save it here.
            </p>
            <button
              type="button"
              onClick={() => navigate('/jobs')}
              className="btn-orange mt-4 cursor-pointer rounded-full px-6 py-2.5 text-sm font-semibold"
            >
              Browse Jobs
            </button>
          </div>
        ) : (
          savedJobs.map((job) => {
            const applied = applications.some((a) => a.jobId === job.id);
            const isLive = (job.moderationStatus ?? 'Live') === 'Live';
            return (
              <div
                key={job.id}
                className="mh-card mh-hover flex flex-col justify-between rounded-3xl p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-display text-base font-bold text-[#0E2239]">
                        {job.title}
                      </h3>
                      <p className="mt-0.5 text-xs font-semibold text-slate-500">
                        {job.company} · {job.location}
                      </p>
                    </div>
                    <MatchRing score={job.match} />
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <p className="font-display text-sm font-extrabold text-[#F25C19]">
                      {job.salary}
                    </p>
                    {!isLive && (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                        {job.moderationStatus}
                      </span>
                    )}
                  </div>
                </div>
                <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3.5">
                  <button
                    type="button"
                    disabled={!isLive && !applied}
                    onClick={() => openJobDrawer(job.id)}
                    className={`flex-1 rounded-xl py-2 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:bg-slate-300 ${
                      applied ? 'cursor-pointer bg-emerald-600' : 'btn-orange cursor-pointer'
                    }`}
                  >
                    {applied
                      ? 'Applied ✓'
                      : !isLive
                        ? 'Listing Closed'
                        : 'View & Apply'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void toggleSaveJob(job.id)}
                    className="cursor-pointer rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 hover:border-rose-300 hover:text-rose-600"
                  >
                    Remove
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </main>
  );
}
