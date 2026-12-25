import { useEffect } from 'react';
import { CalendarClock, Loader2, Video } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useMileHuntStore } from '../store/useMileHuntStore';

const STEPS = ['Applied', 'Under Review', 'Shortlisted', 'Interview Scheduled'];

export function ApplicationsPage() {
  const navigate = useNavigate();
  const jobs = useMileHuntStore((s) => s.jobs);
  const applications = useMileHuntStore((s) => s.applications);
  const applicationsLoading = useMileHuntStore((s) => s.applicationsLoading);
  const applicationsError = useMileHuntStore((s) => s.applicationsError);
  const fetchApplications = useMileHuntStore((s) => s.fetchApplications);
  const withdrawApplication = useMileHuntStore((s) => s.withdrawApplication);

  useEffect(() => {
    void fetchApplications();
  }, [fetchApplications]);

  const visibleApplications = applications
    .map((app) => ({
      app,
      job: app.job ?? jobs.find((j) => j.id === app.jobId) ?? null,
    }))
    .filter((x): x is { app: typeof x.app; job: NonNullable<typeof x.job> } =>
      Boolean(x.job)
    );

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 pb-16 sm:px-8 animate-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[#0E2239] sm:text-3xl">
            My Applications
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Track live hiring group progress in real time
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/jobs')}
          className="font-nav cursor-pointer rounded-full border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-[#0E2239] hover:border-[#0E2239] sm:text-sm"
        >
          Browse More Jobs
        </button>
      </div>

      <div className="mt-6 space-y-4">
        {applicationsLoading ? (
          <div className="mh-card flex flex-col items-center gap-2 rounded-3xl p-10 text-center">
            <Loader2 className="h-6 w-6 animate-spin text-[#F25C19]" />
            <p className="text-xs font-semibold text-slate-500">
              Loading applications...
            </p>
          </div>
        ) : applicationsError ? (
          <div className="mh-card rounded-3xl border-rose-200 bg-rose-50/70 p-8 text-center">
            <p className="text-sm font-semibold text-rose-700">
              {applicationsError}
            </p>
            <button
              type="button"
              onClick={() => void fetchApplications()}
              className="btn-orange mt-4 cursor-pointer rounded-full px-5 py-2 text-xs font-semibold"
            >
              Retry
            </button>
          </div>
        ) : visibleApplications.length === 0 ? (
          <div className="mh-card rounded-3xl p-10 text-center">
            <h2 className="font-display text-lg font-bold text-[#0E2239]">
              No applications yet
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Apply to verified jobs to track live recruiter updates here.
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
          visibleApplications.map(({ app, job }) => {
            const isHired = app.status === 'Hired';
            const isRejected = app.status === 'Rejected';
            const isJobClosed =
              job.moderationStatus === 'Paused' ||
              job.moderationStatus === 'Rejected';
            return (
              <div key={app.jobId} className="mh-card rounded-3xl p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#0E2239]">
                      {job.title}
                    </h3>
                    <p className="text-xs font-semibold text-slate-500">
                      {job.company} · {job.location} · Applied {app.appliedDate}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {isJobClosed && (
                      <span className="rounded-full border border-slate-300 bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">
                        Job Closed
                      </span>
                    )}
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-bold ${
                        isHired
                          ? 'bg-emerald-50 text-emerald-700'
                          : isRejected
                            ? 'bg-rose-50 text-rose-700'
                            : 'bg-[#DCE8F2]/80 text-[#0E2239]'
                      }`}
                    >
                      {app.status}
                    </span>
                  </div>
                </div>

                {isJobClosed && (
                  <div className="mt-3 rounded-2xl border border-slate-200 bg-slate-100/80 px-4 py-2.5 text-xs font-semibold text-slate-700">
                    This job has been closed by the recruiter and is no longer accepting applications.
                  </div>
                )}

                {isRejected ? (
                  <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50/70 px-4 py-2.5 text-xs font-semibold text-rose-700">
                    This application was not selected to move forward.
                  </div>
                ) : (
                  <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {STEPS.map((step, i) => (
                      <div key={step}>
                        <div
                          className={`h-1.5 rounded-full ${
                            isHired
                              ? 'bg-emerald-500'
                              : i <= app.stepIndex
                                ? 'bg-[#F25C19]'
                                : 'bg-slate-200'
                          }`}
                        />
                        <p
                          className={`mt-1 text-[11px] font-semibold ${
                            isHired
                              ? 'text-emerald-700'
                              : i <= app.stepIndex
                                ? 'text-[#0E2239]'
                                : 'text-slate-400'
                          }`}
                        >
                          {step}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {app.interviewAt && (
                  <section className="mt-4 rounded-2xl border border-orange-200 bg-orange-50/70 p-4" aria-label="Interview details">
                    <h4 className="flex items-center gap-2 text-sm font-bold text-[#0E2239]"><CalendarClock className="h-4 w-4 text-[#F25C19]" />Interview details</h4>
                    <p className="mt-2 text-sm font-semibold text-[#0E2239]">{new Date(app.interviewAt).toLocaleString([], { dateStyle: 'full', timeStyle: 'short' })}</p>
                    {app.interviewNote && <p className="mt-1 whitespace-pre-wrap text-xs text-slate-600">{app.interviewNote}</p>}
                    {app.id && <button type="button" onClick={() => navigate(`/interview/${encodeURIComponent(app.id!)}`)} className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#F25C19] px-3 py-2 text-xs font-bold text-white hover:bg-orange-600"><Video className="h-3.5 w-3.5" />Join interview</button>}
                  </section>
                )}

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <p className="text-xs font-medium text-slate-600">{app.note}</p>
                  {!isHired && !isRejected && (
                    <button
                      type="button"
                      onClick={() => void withdrawApplication(app.jobId)}
                      className="cursor-pointer rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                    >
                      Withdraw
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </main>
  );
}
