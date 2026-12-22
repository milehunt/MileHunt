import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search } from 'lucide-react';
import { CANDIDATES_DATA } from '../data/candidates';
import { useMileHuntStore } from '../store/useMileHuntStore';

export function RecruiterDashboardPage() {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');

  const jobsCount = useMileHuntStore(
    (s) =>
      s.jobs.filter((j) => (j.moderationStatus ?? 'Live') === 'Live').length
  );
  const shortlistedCandidateIds = useMileHuntStore(
    (s) => s.shortlistedCandidateIds
  );
  const toggleShortlistCandidate = useMileHuntStore(
    (s) => s.toggleShortlistCandidate
  );
  const setPostJobModalOpen = useMileHuntStore((s) => s.setPostJobModalOpen);
  const setMode = useMileHuntStore((s) => s.setMode);
  const showToast = useMileHuntStore((s) => s.showToast);

  const q = query.trim().toLowerCase();
  const filteredCandidates = CANDIDATES_DATA.filter(
    (c) =>
      !q ||
      `${c.name} ${c.role} ${c.city} ${c.skills.join(' ')}`
        .toLowerCase()
        .includes(q)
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
            Publish live jobs to the Seeker feed, search candidates, and
            shortlist in one click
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
          <p className="text-xs font-semibold text-slate-500">Live Jobs</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-[#0E2239]">
            {jobsCount}
          </p>
        </div>
        <div className="mh-card rounded-2xl p-4">
          <p className="text-xs font-semibold text-slate-500">
            Total Applicants
          </p>
          <p className="mt-1 font-display text-2xl font-extrabold text-[#0E2239]">
            248
          </p>
        </div>
        <div className="mh-card rounded-2xl p-4">
          <p className="text-xs font-semibold text-slate-500">Shortlisted</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-[#F25C19]">
            {shortlistedCandidateIds.length}
          </p>
        </div>
        <div className="mh-card rounded-2xl p-4">
          <p className="text-xs font-semibold text-slate-500">
            Hired via MileHunt
          </p>
          <p className="mt-1 font-display text-2xl font-extrabold text-emerald-600">
            14
          </p>
        </div>
      </div>

      {/* Searchable Candidates */}
      <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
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
        {filteredCandidates.length === 0 ? (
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
          filteredCandidates.map((c) => {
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
                    {c.notice}
                  </span>
                </div>
                <p className="mt-2.5 text-xs text-slate-600">
                  {c.city} · {c.exp} ·{' '}
                  <strong className="text-[#0E2239]">{c.ctc}</strong>
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {c.skills.map((s) => (
                    <span
                      key={s}
                      className="rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-0.5 text-[11px] font-medium text-slate-700"
                    >
                      {s}
                    </span>
                  ))}
                </div>
              </div>
              <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3.5">
                <button
                  type="button"
                  onClick={() => toggleShortlistCandidate(c.id, c.name)}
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
                  onClick={() => showToast(`Contact copied for ${c.name}`)}
                  className="min-h-[38px] shrink-0 cursor-pointer rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-semibold text-[#0E2239] hover:bg-[#F8FAFC]"
                >
                  Contact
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
