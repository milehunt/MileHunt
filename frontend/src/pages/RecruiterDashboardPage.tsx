import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarClock, Download, Loader2, Plus, Search, Users, Video } from 'lucide-react';
import { resolveApiUrl } from '../lib/api';
import { useMileHuntStore } from '../store/useMileHuntStore';

const APP_STATUSES = [
  'Applied',
  'Under Review',
  'Shortlisted',
  'Interview Scheduled',
  'Hired',
  'Rejected',
];

export function RecruiterDashboardPage() {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [activeJobId, setActiveJobId] = useState<number | null>(null);
  const [interviewDrafts, setInterviewDrafts] = useState<Record<string, { at: string; url: string; note: string }>>({});
  const [editingInterviewId, setEditingInterviewId] = useState<string | null>(null);

  const recruiterJobs = useMileHuntStore((s) => s.recruiterJobs);
  const recruiterJobsLoading = useMileHuntStore((s) => s.recruiterJobsLoading);
  const recruiterJobsError = useMileHuntStore((s) => s.recruiterJobsError);
  const fetchRecruiterJobs = useMileHuntStore((s) => s.fetchRecruiterJobs);
  const closeJob = useMileHuntStore((s) => s.closeJob);

  const selectedJobApplicants = useMileHuntStore(
    (s) => s.selectedJobApplicants
  );
  const applicantsLoading = useMileHuntStore((s) => s.applicantsLoading);
  const applicantsError = useMileHuntStore((s) => s.applicantsError);
  const fetchJobApplicants = useMileHuntStore((s) => s.fetchJobApplicants);
  const updateApplicationStatus = useMileHuntStore(
    (s) => s.updateApplicationStatus
  );
  const scheduleInterview = useMileHuntStore((s) => s.scheduleInterview);

  const candidates = useMileHuntStore((s) => s.candidates);
  const candidatesLoading = useMileHuntStore((s) => s.candidatesLoading);
  const candidatesError = useMileHuntStore((s) => s.candidatesError);
  const fetchCandidates = useMileHuntStore((s) => s.fetchCandidates);

  const shortlistedCandidateIds = useMileHuntStore(
    (s) => s.shortlistedCandidateIds
  );
  const toggleShortlistCandidate = useMileHuntStore(
    (s) => s.toggleShortlistCandidate
  );
  const setPostJobModalOpen = useMileHuntStore((s) => s.setPostJobModalOpen);
  const setMode = useMileHuntStore((s) => s.setMode);

  useEffect(() => {
    void fetchRecruiterJobs();
  }, [fetchRecruiterJobs]);

  useEffect(() => {
    const delay = query ? 200 : 0;
    const timer = setTimeout(() => {
      void fetchCandidates(query);
    }, delay);
    return () => clearTimeout(timer);
  }, [query, fetchCandidates]);

  const handleSelectJob = (jobId: number) => {
    setActiveJobId(jobId);
    void fetchJobApplicants(jobId);
  };

  const liveJobsCount = recruiterJobs.filter(
    (j) => (j.moderationStatus ?? 'Live') === 'Live'
  ).length;
  const totalApplicants = recruiterJobs.reduce(
    (sum, j) => sum + (j.applicantsCount ?? 0),
    0
  );

  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 pb-16 sm:px-8 animate-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0E2239] px-3 py-1 text-xs font-semibold text-white">
            <span className="h-2 w-2 rounded-full bg-[#F25C19]" />
            Recruiter Mode
          </span>
          <h1 className="mt-2 font-display text-2xl font-extrabold text-[#0E2239] sm:text-3xl">
            Recruiter Command Center
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Publish live jobs, review applicants, and manage your shortlist
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setPostJobModalOpen(true)}
            className="btn-orange font-nav inline-flex cursor-pointer items-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-semibold shadow-md shadow-[#F25C19]/20 transition active:scale-95 sm:text-sm"
          >
            <Plus className="h-4 w-4" />
            <span>Post a Job</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('seeker');
              navigate('/jobs');
            }}
            className="font-nav cursor-pointer rounded-full border border-[#E2E8F0] bg-white px-4 py-2.5 text-xs font-semibold text-[#0E2239] hover:border-[#0E2239] sm:text-sm"
          >
            Seeker Feed
          </button>
        </div>
      </div>

      {/* Recruiter KPI Cards */}
      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="mh-card rounded-2xl p-4">
          <p className="text-xs font-semibold text-slate-500">My Live Jobs</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-[#0E2239]">
            {liveJobsCount}
          </p>
        </div>
        <div className="mh-card rounded-2xl p-4">
          <p className="text-xs font-semibold text-slate-500">
            Total Applicants
          </p>
          <p className="mt-1 font-display text-2xl font-extrabold text-[#0E2239]">
            {totalApplicants}
          </p>
        </div>
        <div className="mh-card rounded-2xl p-4">
          <p className="text-xs font-semibold text-slate-500">Shortlisted</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-[#F25C19]">
            {shortlistedCandidateIds.length}
          </p>
        </div>
        <div className="mh-card rounded-2xl p-4">
          <p className="text-xs font-semibold text-slate-500">Posted Jobs</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-emerald-600">
            {recruiterJobs.length}
          </p>
        </div>
      </div>

      {/* My Posted Jobs & Applicants */}
      <section className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="mh-card rounded-3xl p-5 lg:col-span-5">
          <h2 className="font-display text-lg font-extrabold text-[#0E2239]">
            My Posted Jobs
          </h2>
          {recruiterJobsLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-[#F25C19]" />
            </div>
          ) : recruiterJobsError ? (
            <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700">
              <p className="font-semibold">{recruiterJobsError}</p>
              <button
                type="button"
                onClick={() => void fetchRecruiterJobs()}
                className="mt-2 cursor-pointer rounded-lg border border-rose-200 bg-white px-3 py-1 font-semibold text-[#0E2239]"
              >
                Retry
              </button>
            </div>
          ) : recruiterJobs.length === 0 ? (
            <div className="mt-4 rounded-2xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-6 text-center">
              <p className="text-sm font-bold text-[#0E2239]">No jobs posted yet</p>
              <p className="mt-1 text-xs text-slate-500">
                Click &quot;Post a Job&quot; to publish your first listing.
              </p>
            </div>
          ) : (
            <div className="mt-4 space-y-2.5">
              {recruiterJobs.map((job) => {
                const selected = activeJobId === job.id;
                return (
                  <div
                    key={job.id}
                    className={`rounded-2xl border p-3.5 transition ${
                      selected
                        ? 'border-[#F25C19] bg-[#F25C19]/[0.04]'
                        : 'border-[#E2E8F0] bg-[#F8FAFC]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-display text-sm font-bold text-[#0E2239]">
                          {job.title}
                        </p>
                        <p className="truncate text-xs text-slate-500">
                          {job.company} · {job.moderationStatus ?? 'Live'}
                        </p>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#DCE8F2]/80 px-2.5 py-0.5 text-[11px] font-bold text-[#0E2239]">
                        <Users className="h-3 w-3" />
                        {job.applicantsCount ?? 0}
                      </span>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleSelectJob(job.id)}
                        className="cursor-pointer rounded-xl bg-[#0E2239] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#13294B]"
                      >
                        View Applicants
                      </button>
                      {(job.moderationStatus ?? 'Live') === 'Live' && (
                        <button
                          type="button"
                          onClick={() => void closeJob(job.id)}
                          className="cursor-pointer rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:border-rose-300 hover:text-rose-600"
                        >
                          Close Job
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="mh-card rounded-3xl p-5 lg:col-span-7">
          <h2 className="font-display text-lg font-extrabold text-[#0E2239]">
            Applicants
          </h2>
          {activeJobId === null ? (
            <div className="mt-4 rounded-2xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-8 text-center">
              <p className="text-xs font-medium text-slate-500">
                Select a posted job on the left to inspect its applicants.
              </p>
            </div>
          ) : applicantsLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-[#F25C19]" />
            </div>
          ) : applicantsError ? (
            <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700">
              {applicantsError}
            </div>
          ) : selectedJobApplicants.length === 0 ? (
            <div className="mt-4 rounded-2xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-8 text-center">
              <p className="text-sm font-bold text-[#0E2239]">No applicants yet</p>
              <p className="mt-1 text-xs text-slate-500">
                Candidates who apply to this role will appear here.
              </p>
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {selectedJobApplicants.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-display text-sm font-bold text-[#0E2239]">
                        {item.applicant.name}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {item.applicant.headline || item.applicant.email} · Applied{' '}
                        {item.appliedDate}
                      </p>
                    </div>
                    <select
                      aria-label={`Status for ${item.applicant.name}`}
                      value={item.status}
                      onChange={(e) =>
                        void updateApplicationStatus(item.id, e.target.value)
                      }
                      className="cursor-pointer rounded-xl border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0E2239]"
                    >
                      {APP_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                  {item.applicant.hasResume && (
                    <a
                      href={resolveApiUrl(item.applicant.resumeUrl)}
                      className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#F25C19] hover:underline"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>
                        Download {item.applicant.resumeName || 'Resume'}
                      </span>
                    </a>
                  )}
                  {item.interviewAt && editingInterviewId !== item.id && (
                    <div className="mt-3 rounded-xl border border-orange-200 bg-orange-50/70 p-3 text-xs text-[#0E2239]">
                      <p className="font-bold">Interview scheduled</p>
                      <p className="mt-1">{new Date(item.interviewAt).toLocaleString()}</p>
                      {item.interviewUrl && <a href={item.interviewUrl} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 font-semibold text-[#F25C19] hover:underline"><Video className="h-3.5 w-3.5" />Open meeting link</a>}
                      {item.interviewNote && <p className="mt-1 text-slate-600">{item.interviewNote}</p>}
                    </div>
                  )}
                  {item.status !== 'Rejected' && item.status !== 'Hired' && (
                    <div className="mt-3">
                      {editingInterviewId === item.id ? (() => {
                        const draft = interviewDrafts[item.id] ?? { at: '', url: '', note: '' };
                        const setDraft = (field: 'at' | 'url' | 'note', value: string) => setInterviewDrafts((current) => ({ ...current, [item.id]: { ...draft, [field]: value } }));
                        return <form className="rounded-xl border border-[#E2E8F0] bg-white p-3" onSubmit={(event) => {
                          event.preventDefault();
                          if (!draft.at) return;
                          void scheduleInterview(item.id, {
                            interviewAt: new Date(draft.at).toISOString(),
                            interviewUrl: draft.url.trim(),
                            interviewNote: draft.note.trim(),
                          }).then((ok) => { if (ok) setEditingInterviewId(null); });
                        }}>
                          <p className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#0E2239]"><CalendarClock className="h-4 w-4 text-[#F25C19]" />Interview meeting details</p>
                          <div className="grid gap-2 sm:grid-cols-2">
                            <label className="text-[11px] font-semibold text-slate-600">Date and time
                              <input required type="datetime-local" min={new Date().toISOString().slice(0, 16)} value={draft.at} onChange={(event) => setDraft('at', event.target.value)} className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-2.5 py-2 text-xs text-[#0E2239]" />
                            </label>
                            <label className="text-[11px] font-semibold text-slate-600">Meeting link (optional)
                              <input type="url" placeholder="https://meet.google.com/..." value={draft.url} onChange={(event) => setDraft('url', event.target.value)} className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-2.5 py-2 text-xs text-[#0E2239]" />
                            </label>
                          </div>
                          <label className="mt-2 block text-[11px] font-semibold text-slate-600">Note for candidate (optional)
                            <textarea rows={2} maxLength={1000} value={draft.note} onChange={(event) => setDraft('note', event.target.value)} placeholder="Interview format, preparation details..." className="mt-1 w-full resize-y rounded-lg border border-[#E2E8F0] px-2.5 py-2 text-xs text-[#0E2239]" />
                          </label>
                          <div className="mt-2 flex gap-2">
                            <button type="submit" className="cursor-pointer rounded-lg bg-[#F25C19] px-3 py-2 text-xs font-bold text-white">Save interview</button>
                            <button type="button" onClick={() => setEditingInterviewId(null)} className="cursor-pointer rounded-lg border border-[#E2E8F0] px-3 py-2 text-xs font-semibold text-slate-600">Cancel</button>
                          </div>
                        </form>;
                      })() : (
                        <button type="button" onClick={() => {
                          const date = item.interviewAt ? new Date(item.interviewAt) : null;
                          const at = date ? new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '';
                          setInterviewDrafts((current) => ({ ...current, [item.id]: { at, url: item.interviewUrl ?? '', note: item.interviewNote ?? '' } }));
                          setEditingInterviewId(item.id);
                        }} className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-[#0E2239] hover:border-[#F25C19]"><CalendarClock className="h-3.5 w-3.5 text-[#F25C19]" />{item.interviewAt ? 'Reschedule interview' : 'Schedule interview'}</button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Searchable Candidates */}
      <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="font-display text-lg font-extrabold text-[#0E2239]">
          Verified Candidate Discovery
        </h2>
        <label className="flex items-center gap-2 rounded-full border border-[#E2E8F0] bg-white px-4 py-2 sm:w-80">
          <Search className="h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search skill, role, or city..."
            className="w-full bg-transparent text-xs font-medium text-[#0E2239] placeholder:text-slate-400 focus:outline-none sm:text-sm"
          />
        </label>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 lg:gap-5">
        {candidatesLoading ? (
          <div className="mh-card col-span-full flex flex-col items-center gap-2 rounded-3xl p-10 text-center">
            <Loader2 className="h-6 w-6 animate-spin text-[#F25C19]" />
            <p className="text-xs font-semibold text-slate-500">
              Loading candidates...
            </p>
          </div>
        ) : candidatesError ? (
          <div className="mh-card col-span-full rounded-3xl border-rose-200 bg-rose-50/70 p-8 text-center">
            <p className="text-sm font-semibold text-rose-700">
              {candidatesError}
            </p>
            <button
              type="button"
              onClick={() => void fetchCandidates(query)}
              className="btn-orange mt-4 cursor-pointer rounded-full px-5 py-2 text-xs font-semibold"
            >
              Retry
            </button>
          </div>
        ) : candidates.length === 0 ? (
          <div className="mh-card col-span-full rounded-3xl p-10 text-center">
            <h3 className="font-display text-lg font-bold text-[#0E2239]">
              No matching candidates found
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Try a different skill, role, or city keyword.
            </p>
            <button
              type="button"
              onClick={() => setQuery('')}
              className="btn-orange mt-4 cursor-pointer rounded-full px-6 py-2.5 text-sm font-semibold"
            >
              Clear Search
            </button>
          </div>
        ) : (
          candidates.map((c) => {
            const shortlisted = shortlistedCandidateIds.includes(c.id);
            return (
              <div
                key={c.id}
                className="mh-card mh-hover flex h-full flex-col justify-between rounded-3xl p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="min-w-0">
                      <h3 className="truncate font-display text-base font-bold text-[#0E2239]">
                        {c.name}
                      </h3>
                      <p className="mt-0.5 line-clamp-2 text-xs font-medium text-slate-500">
                        {c.role}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap text-emerald-700">
                      {c.priority ? 'Priority' : c.verified ? 'Verified' : 'Open'}
                    </span>
                  </div>
                  <p className="mt-2.5 text-xs text-slate-600">{c.city}</p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {c.skills.length === 0 ? (
                      <span className="text-[11px] text-slate-400">
                        No skills listed yet
                      </span>
                    ) : (
                      c.skills.map((s) => (
                        <span
                          key={s}
                          className="rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-0.5 text-[11px] font-medium text-slate-700"
                        >
                          {s}
                        </span>
                      ))
                    )}
                  </div>
                </div>
                <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3.5">
                  <button
                    type="button"
                    onClick={() => void toggleShortlistCandidate(c.id, c.name)}
                    className={`min-h-[38px] flex-1 cursor-pointer rounded-xl px-3 py-2 text-xs font-semibold text-white transition ${
                      shortlisted
                        ? 'bg-emerald-600 hover:bg-emerald-700'
                        : 'bg-[#0E2239] hover:bg-[#13294B]'
                    }`}
                  >
                    {shortlisted ? 'Shortlisted ✓' : 'Shortlist Candidate'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      navigate(`/messages?peer=${encodeURIComponent(c.id)}`)
                    }
                    className="inline-flex min-h-[38px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-semibold text-[#0E2239] hover:bg-[#F8FAFC] dark:border-[#262e3d] dark:bg-[#161b26] dark:text-slate-100"
                  >
                    <span>Contact</span>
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
