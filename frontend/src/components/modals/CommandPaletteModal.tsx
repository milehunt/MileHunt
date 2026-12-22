import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bookmark,
  Briefcase,
  Radio,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { useMileHuntStore } from '../../store/useMileHuntStore';

export function CommandPaletteModal() {
  const open = useMileHuntStore((s) => s.commandPaletteOpen);
  if (!open) return null;
  return <CommandPaletteContent />;
}

function CommandPaletteContent() {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');

  const setOpen = useMileHuntStore((s) => s.setCommandPaletteOpen);
  const openToWork = useMileHuntStore((s) => s.openToWork);
  const jobs = useMileHuntStore((s) => s.jobs);
  const user = useMileHuntStore((s) => s.user);
  const isAuthenticated = useMileHuntStore((s) => s.isAuthenticated);
  const setPlansModalOpen = useMileHuntStore((s) => s.setPlansModalOpen);
  const toggleOpenToWork = useMileHuntStore((s) => s.toggleOpenToWork);
  const openJobDrawer = useMileHuntStore((s) => s.openJobDrawer);
  const showToast = useMileHuntStore((s) => s.showToast);

  useEffect(() => {
    const t = setTimeout(() => inputRef.current?.focus(), 40);
    return () => clearTimeout(t);
  }, []);

  const q = query.trim().toLowerCase();

  const isSeeker = isAuthenticated && user?.role === 'seeker';

  const actions = [
    {
      label: 'Go to Browse Jobs Feed',
      icon: Briefcase,
      run: () => navigate('/jobs'),
    },
    ...(isSeeker
      ? [
          {
            label: 'Go to Saved Jobs',
            icon: Bookmark,
            run: () => navigate('/saved'),
          },
          {
            label: 'Go to My Applications',
            icon: Send,
            run: () => navigate('/applications'),
          },
          {
            label: `Toggle Open to Work (Currently ${openToWork ? 'Active' : 'Paused'})`,
            icon: Radio,
            run: () => void toggleOpenToWork(),
          },
        ]
      : []),
    ...(!isAuthenticated
      ? [
          {
            label: 'Log in to MileHunt',
            icon: ShieldCheck,
            run: () => {
              showToast('Please log in to access saved jobs and applications', 'error');
              navigate('/login');
            },
          },
        ]
      : []),
    ...(isAuthenticated && user?.role === 'recruiter'
      ? [
          {
            label: 'Go to Recruiter Command Center',
            icon: ShieldCheck,
            run: () => navigate('/recruiter'),
          },
        ]
      : []),
    ...(isAuthenticated && user?.role === 'admin'
      ? [
          {
            label: 'Go to Admin Dashboard',
            icon: ShieldCheck,
            run: () => navigate('/admin'),
          },
        ]
      : []),
    {
      label: 'Open Plans & Pricing',
      icon: Sparkles,
      run: () => setPlansModalOpen(true),
    },
  ].filter((a) => !q || a.label.toLowerCase().includes(q));

  const matchingJobs = jobs
    .filter(
      (j) =>
        !q ||
        `${j.title} ${j.company} ${j.location} ${j.skills.join(' ')}`
          .toLowerCase()
          .includes(q)
    )
    .slice(0, 4);

  return (
    <div
      onClick={() => setOpen(false)}
      className="fixed inset-0 z-[60] flex items-start justify-center bg-[#0E2239]/45 px-4 pt-20 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="mh-card w-full max-w-xl overflow-hidden rounded-3xl shadow-2xl animate-fade-up"
      >
        <div className="flex items-center gap-3 border-b border-[#E2E8F0] px-5 py-3.5">
          <Search className="h-5 w-5 text-[#F25C19]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search jobs, jump to a page, or toggle Open to Work..."
            className="w-full bg-transparent text-sm font-medium text-[#0E2239] placeholder:text-slate-400 focus:outline-none sm:text-base"
          />
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close search"
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-slate-100 text-slate-500 transition hover:bg-slate-200 hover:text-[#0E2239] dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-80 space-y-1 overflow-y-auto p-2.5">
          {actions.length > 0 && (
            <p className="px-3 pt-1 pb-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
              Quick Actions
            </p>
          )}
          {actions.map((action) => {
            const Icon = action.icon;
            return (
              <button
                key={action.label}
                type="button"
                onClick={() => {
                  setOpen(false);
                  action.run();
                }}
                className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-[#0E2239] hover:bg-[#F8FAFC] hover:text-[#F25C19]"
              >
                <Icon className="h-4 w-4 text-slate-400" />
                <span>{action.label}</span>
              </button>
            );
          })}

          {matchingJobs.length > 0 && (
            <p className="px-3 pt-2 pb-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
              Matching Jobs
            </p>
          )}
          {matchingJobs.map((job) => (
            <button
              key={job.id}
              type="button"
              onClick={() => {
                setOpen(false);
                navigate('/jobs');
                openJobDrawer(job.id);
              }}
              className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-[#F8FAFC]"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-[#0E2239]">
                  {job.title}
                </p>
                <p className="truncate text-xs text-slate-500">
                  {job.company} · {job.location}
                </p>
              </div>
              <span className="shrink-0 font-display text-xs font-extrabold text-[#F25C19]">
                {job.salary}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
