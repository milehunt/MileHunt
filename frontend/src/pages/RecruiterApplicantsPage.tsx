import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Download, FileText, Loader2, Search, UserRound } from 'lucide-react';
import { api, resolveApiUrl } from '../lib/api';
import { useMileHuntStore } from '../store/useMileHuntStore';
import type { Job, RecruiterApplicant } from '../types';

const STATUSES = ['Applied', 'Under Review', 'Shortlisted', 'Interview Scheduled', 'Hired', 'Rejected'];
type ApplicantRow = RecruiterApplicant & { jobTitle: string; company: string };

export function RecruiterApplicantsPage() {
  const [searchParams] = useSearchParams();
  const jobs = useMileHuntStore((s) => s.recruiterJobs);
  const jobsLoading = useMileHuntStore((s) => s.recruiterJobsLoading);
  const jobsError = useMileHuntStore((s) => s.recruiterJobsError);
  const fetchJobs = useMileHuntStore((s) => s.fetchRecruiterJobs);
  const updateStatus = useMileHuntStore((s) => s.updateApplicationStatus);
  const [rows, setRows] = useState<ApplicantRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [jobFilter, setJobFilter] = useState(searchParams.get('jobId') ?? 'all');

  useEffect(() => { void fetchJobs(); }, [fetchJobs]);

  useEffect(() => {
    if (jobsLoading) return;
    let cancelled = false;
    setLoading(true);
    setError('');
    Promise.all(jobs.map(async (job: Job) => {
      const response = await api.get<{ items: RecruiterApplicant[] }>(`/api/recruiter/jobs/${job.id}/applicants`);
      return response.items.map((item) => ({ ...item, jobTitle: job.title, company: job.company }));
    }))
      .then((results) => {
        if (!cancelled) setRows(results.flat().sort((a, b) => new Date(b.appliedDate).getTime() - new Date(a.appliedDate).getTime()));
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Unable to load applicants.');
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [jobs, jobsLoading]);

  const filteredRows = useMemo(() => rows.filter((item) => {
    if (statusFilter !== 'all' && item.status !== statusFilter) return false;
    if (jobFilter !== 'all' && String(item.jobId) !== jobFilter) return false;
    const needle = query.trim().toLowerCase();
    return !needle || [item.applicant.name, item.applicant.email, item.applicant.headline, item.applicant.location, item.jobTitle, item.company, ...item.applicant.skills].join(' ').toLowerCase().includes(needle);
  }), [rows, query, statusFilter, jobFilter]);

  const handleStatusChange = async (item: ApplicantRow, status: string) => {
    const ok = await updateStatus(item.id, status);
    if (ok) setRows((current) => current.map((row) => row.id === item.id ? { ...row, status } : row));
  };

  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 pb-16 sm:px-8">
      <Link to="/recruiter" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-[#F25C19]"><ArrowLeft className="h-4 w-4" />Recruiter dashboard</Link>
      <header className="mt-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-[#F25C19]">Recruiter workspace</p>
          <h1 className="mt-1 font-display text-2xl font-extrabold text-[#0E2239] sm:text-3xl">Applicants</h1>
          <p className="mt-1 text-sm text-slate-500">Review candidates across your jobs, filter applications, and open their resumes.</p>
        </div>
        <span className="rounded-full bg-[#EAF1F7] px-3 py-1.5 text-sm font-bold text-[#0E2239]">{filteredRows.length} shown · {rows.length} total</span>
      </header>

      <section className="mt-6 grid gap-3 rounded-3xl border border-[#E2E8F0] bg-white p-4 sm:grid-cols-[minmax(220px,1fr)_220px_220px] sm:p-5">
        <label className="flex items-center gap-2 rounded-xl border border-[#E2E8F0] px-3"><Search className="h-4 w-4 shrink-0 text-slate-400" /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, skill, email, or job" className="min-w-0 flex-1 py-2.5 text-sm text-[#0E2239] outline-none" /></label>
        <select aria-label="Filter by application status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2.5 text-sm text-[#0E2239]"><option value="all">All statuses</option>{STATUSES.map((status) => <option key={status}>{status}</option>)}</select>
        <select aria-label="Filter by job" value={jobFilter} onChange={(e) => setJobFilter(e.target.value)} className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2.5 text-sm text-[#0E2239]"><option value="all">All jobs</option>{jobs.map((job) => <option key={job.id} value={String(job.id)}>{job.title}</option>)}</select>
      </section>

      {loading || jobsLoading ? <div className="mt-8 flex justify-center rounded-3xl border border-[#E2E8F0] bg-white p-12"><Loader2 className="h-7 w-7 animate-spin text-[#F25C19]" /></div>
        : error || jobsError ? <div className="mt-8 rounded-3xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">{error || jobsError}</div>
        : filteredRows.length === 0 ? <div className="mt-8 rounded-3xl border border-dashed border-[#CBD5E1] bg-white p-12 text-center"><UserRound className="mx-auto h-8 w-8 text-slate-400" /><h2 className="mt-3 font-display text-lg font-bold text-[#0E2239]">No applicants match these filters</h2><p className="mt-1 text-sm text-slate-500">Try changing the job, status, or search filters.</p></div>
        : <div className="mt-5 grid gap-4 lg:grid-cols-2">{filteredRows.map((item) => <article key={item.id} className="rounded-3xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <Link to={`/members/${encodeURIComponent(item.applicant.id)}`} className="font-display text-lg font-bold text-[#0E2239] hover:text-[#F25C19]">{item.applicant.name}</Link>
              <p className="mt-0.5 break-all text-sm text-slate-500">{item.applicant.email}</p>
            </div>
            <select aria-label={`Status for ${item.applicant.name}`} value={item.status} onChange={(e) => void handleStatusChange(item, e.target.value)} className="max-w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-[#0E2239]">{STATUSES.map((status) => <option key={status}>{status}</option>)}</select>
          </div>
          <div className="mt-4 rounded-2xl bg-[#F8FAFC] p-3.5 text-sm">
            <p className="font-semibold text-[#0E2239]">{item.jobTitle} <span className="font-normal text-slate-500">at {item.company}</span></p>
            <p className="mt-1 text-xs text-slate-500">Applied {item.appliedDate} · {item.applicant.location || item.applicant.city || 'Location not added'}</p>
            {(item.applicant.currentRole || item.applicant.headline) && <p className="mt-2 text-sm font-semibold text-[#0E2239]">{item.applicant.currentRole || item.applicant.headline}{item.applicant.currentCompany ? ` · ${item.applicant.currentCompany}` : ''}</p>}
            {item.applicant.summary && <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-slate-600">{item.applicant.summary}</p>}
            <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
              <p><span className="block text-slate-500">Experience</span><span className="mt-0.5 block font-semibold text-[#0E2239]">{item.applicant.totalExperience || 'Not added'}</span></p>
              <p><span className="block text-slate-500">Notice period</span><span className="mt-0.5 block font-semibold text-[#0E2239]">{item.applicant.noticePeriod || 'Not added'}</span></p>
              <p><span className="block text-slate-500">Preferred role</span><span className="mt-0.5 block font-semibold text-[#0E2239]">{item.applicant.preferredRole || 'Not added'}</span></p>
              <p><span className="block text-slate-500">Preferred locations</span><span className="mt-0.5 block font-semibold text-[#0E2239]">{item.applicant.preferredLocations?.join(', ') || 'Not added'}</span></p>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">{item.applicant.skills.length ? item.applicant.skills.map((skill) => <span key={skill} className="rounded-full border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600">{skill}</span>) : <span className="text-xs text-slate-400">No skills listed</span>}</div>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {item.applicant.hasResume ? <><a href={resolveApiUrl(item.applicant.resumeUrl)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs font-semibold text-[#0E2239] hover:border-[#F25C19]"><FileText className="h-4 w-4 text-[#F25C19]" />View resume</a><a href={resolveApiUrl(item.applicant.resumeUrl)} download={item.applicant.resumeName || true} className="inline-flex items-center gap-2 rounded-xl bg-[#F25C19] px-3 py-2 text-xs font-bold text-white"><Download className="h-4 w-4" />Download CV</a></> : <span className="text-xs text-slate-500">No resume uploaded</span>}
            <Link to={`/members/${encodeURIComponent(item.applicant.id)}`} className="ml-auto text-xs font-semibold text-[#F25C19] hover:underline">View full profile</Link>
          </div>
        </article>)}</div>}
    </main>
  );
}
