import { Link } from 'react-router-dom';
import { ArrowLeft, Briefcase, SearchX } from 'lucide-react';

export function NotFoundPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 items-center justify-center px-4 py-16 sm:px-8 animate-fade-up">
      <div className="mh-card w-full rounded-3xl p-8 text-center sm:p-12">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#DCE8F2]/70 text-[#0E2239]">
          <SearchX className="h-8 w-8 text-[#F25C19]" />
        </div>

        <p className="mt-5 font-nav text-xs font-bold tracking-widest text-[#F25C19] uppercase">
          Error 404
        </p>
        <h1 className="mt-2 font-display text-3xl font-extrabold text-[#0E2239] sm:text-4xl">
          Page not found
        </h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
          The page you&apos;re looking for may have moved or doesn&apos;t exist.
          Let&apos;s get you back to verified jobs.
        </p>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <Link
            to="/"
            className="font-nav inline-flex items-center gap-2 rounded-full border border-[#E2E8F0] bg-white px-5 py-2.5 text-sm font-semibold text-[#0E2239] transition hover:border-[#0E2239]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Home</span>
          </Link>
          <Link
            to="/jobs"
            className="btn-orange font-nav inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold shadow-md shadow-[#F25C19]/20"
          >
            <Briefcase className="h-4 w-4" />
            <span>Browse Jobs</span>
          </Link>
        </div>
      </div>
    </main>
  );
}
