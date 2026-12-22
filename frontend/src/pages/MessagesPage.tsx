import { useNavigate } from 'react-router-dom';
import { Briefcase, MessageCircle, Send } from 'lucide-react';
import { useMileHuntStore } from '../store/useMileHuntStore';

export function MessagesPage() {
  const navigate = useNavigate();
  const user = useMileHuntStore((s) => s.user);

  const secondaryLabel =
    user?.role === 'recruiter'
      ? 'Recruiter Dashboard'
      : user?.role === 'admin'
        ? 'Admin Panel'
        : 'My Applications';
  const secondaryPath =
    user?.role === 'recruiter'
      ? '/recruiter'
      : user?.role === 'admin'
        ? '/admin'
        : '/applications';

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 pb-16 sm:px-8 animate-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[#0E2239] sm:text-3xl">
            Messages
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Direct recruiter conversations and interview updates
          </p>
        </div>
      </div>

      <section className="mh-card mt-6 flex flex-col items-center rounded-3xl px-6 py-12 text-center sm:py-16">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#DCE8F2]/70 text-[#0E2239] dark:bg-slate-800 dark:text-[#F25C19]">
          <MessageCircle className="h-8 w-8" />
        </div>
        <h2 className="mt-5 font-display text-lg font-extrabold text-[#0E2239] sm:text-xl">
          No messages yet
        </h2>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-500">
          Real-time recruiter chat is not connected yet. Once messaging is
          enabled, replies from verified hiring teams and interview scheduling
          updates will appear here.
        </p>

        <div className="mt-6 flex w-full max-w-sm flex-col gap-2.5 sm:flex-row sm:justify-center">
          <button
            type="button"
            onClick={() => navigate('/jobs')}
            className="btn-orange font-nav inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold shadow-sm"
          >
            <Briefcase className="h-4 w-4" />
            <span>Browse Jobs</span>
          </button>
          <button
            type="button"
            onClick={() => navigate(secondaryPath)}
            className="font-nav inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-5 py-2.5 text-sm font-semibold text-[#0E2239] hover:border-[#0E2239]"
          >
            <Send className="h-4 w-4 text-[#F25C19]" />
            <span>{secondaryLabel}</span>
          </button>
        </div>
      </section>
    </main>
  );
}
