import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, ShieldCheck, Users, Zap } from 'lucide-react';
import { useMileHuntStore } from '../store/useMileHuntStore';

export function AboutPage() {
  const liveStats = useMileHuntStore((s) => s.liveStats);
  const fetchLiveStats = useMileHuntStore((s) => s.fetchLiveStats);

  useEffect(() => {
    void fetchLiveStats();
  }, [fetchLiveStats]);

  const counts = liveStats?.counts;

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 pb-16 sm:px-8 animate-fade-up">
      {/* Hero Banner */}
      <section className="mh-card rounded-3xl p-6 sm:p-10">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCE8F2] px-3 py-1 text-xs font-semibold text-[#0E2239]">
          <ShieldCheck className="h-3.5 w-3.5 text-[#F25C19]" />
          <span>Formerly JobDekho → MileHunt</span>
        </span>
        <h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-[#0E2239] sm:text-4xl">
          Built to make career hunting transparent across India.
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
          MileHunt connects job seekers directly with verified hiring groups,
          founders, and engineering leaders across Mumbai, Bengaluru, Pune,
          Hyderabad, and Remote India — without spam, ghost listings, or opaque
          application black holes.
        </p>

        {/* Live Database Stats */}
        <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
            <p className="font-display text-2xl font-extrabold text-[#0E2239]">
              {counts ? counts.profilesRegistered.toLocaleString('en-IN') : '—'}
            </p>
            <p className="mt-0.5 text-xs font-medium text-slate-500">
              Profiles Registered
            </p>
          </div>
          <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
            <p className="font-display text-2xl font-extrabold text-[#F25C19]">
              {counts ? counts.livePosts.toLocaleString('en-IN') : '—'}
            </p>
            <p className="mt-0.5 text-xs font-medium text-slate-500">
              Live Posts
            </p>
          </div>
          <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
            <p className="font-display text-2xl font-extrabold text-emerald-600">
              {counts ? counts.candidatesHired.toLocaleString('en-IN') : '—'}
            </p>
            <p className="mt-0.5 text-xs font-medium text-slate-500">
              Candidates Hired
            </p>
          </div>
          <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
            <p className="font-display text-2xl font-extrabold text-[#0E2239]">
              {counts ? counts.liveProfiles.toLocaleString('en-IN') : '—'}
            </p>
            <p className="mt-0.5 text-xs font-medium text-slate-500">
              Active Profiles
            </p>
          </div>
        </div>
      </section>

      {/* What Makes MileHunt Different */}
      <section className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
        <div className="mh-card rounded-3xl p-6">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#DCE8F2]/70 text-[#0E2239]">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <h2 className="mt-4 font-display text-lg font-bold text-[#0E2239]">
            Verified Hiring Groups
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Every role is tied to an active, vetted hiring circle so your
            application reaches real decision-makers fast.
          </p>
        </div>

        <div className="mh-card rounded-3xl p-6">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#F25C19]/10 text-[#F25C19]">
            <Zap className="h-5 w-5" />
          </div>
          <h2 className="mt-4 font-display text-lg font-bold text-[#0E2239]">
            Salary &amp; Match Clarity
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            See transparent LPA ranges, estimated monthly in-hand pay, and skill
            overlap before you click apply.
          </p>
        </div>

        <div className="mh-card rounded-3xl p-6">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#0E2239] text-white">
            <Users className="h-5 w-5" />
          </div>
          <h2 className="mt-4 font-display text-lg font-bold text-[#0E2239]">
            Built for Seekers &amp; Hirers
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            From freshers to senior product leaders, MileHunt keeps hiring
            direct, respectful, and fast.
          </p>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="mt-8 flex flex-col items-start justify-between gap-4 rounded-3xl bg-[#0E2239] p-6 text-white sm:flex-row sm:items-center sm:p-8">
        <div>
          <h2 className="font-display text-xl font-extrabold">
            Ready to start your next chapter?
          </h2>
          <p className="mt-1 text-sm text-slate-300">
            Browse verified openings across India in seconds.
          </p>
        </div>
        <Link
          to="/jobs"
          className="btn-orange font-nav inline-flex shrink-0 items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold shadow-md"
        >
          <span>Browse Jobs</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </section>
    </main>
  );
}
