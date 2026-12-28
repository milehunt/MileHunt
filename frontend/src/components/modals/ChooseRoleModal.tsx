import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Briefcase, Check, Loader2, UserCheck } from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import { useMileHuntStore } from '../../store/useMileHuntStore';
import type { AuthUser } from '../../types';

export function ChooseRoleModal() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const isAuthenticated = useMileHuntStore((s) => s.isAuthenticated);
  const user = useMileHuntStore((s) => s.user);
  const restoreSession = useMileHuntStore((s) => s.restoreSession);
  const showToast = useMileHuntStore((s) => s.showToast);

  const [selected, setSelected] = useState<'seeker' | 'recruiter'>('seeker');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const shouldOpen =
    searchParams.get('choose_role') === '1' &&
    isAuthenticated &&
    Boolean(user && (user.role === 'seeker' || user.role === 'recruiter'));

  if (!shouldOpen) return null;

  const handleContinue = async () => {
    if (saving) return;
    setError(null);
    setSaving(true);
    try {
      const res = await api.post<{ user: AuthUser }>('/api/auth/choose-role', {
        role: selected,
      });
      await restoreSession();
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete('choose_role');
      setSearchParams(nextParams, { replace: true });

      if (res.user.role === 'recruiter') {
        showToast(
          'Welcome! You can complete your Company Details in Profile.',
          'success'
        );
        navigate('/recruiter', { replace: true });
      } else {
        showToast('Welcome to MileHunt! Start exploring jobs.', 'success');
        navigate('/jobs', { replace: true });
      }
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Could not save your role. Please try again.'
      );
    } finally {
      setSaving(false);
    }
  };

  const modal = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Choose your account role"
      className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl sm:p-7 dark:border-[#262e3d] dark:bg-[#161b26]">
        <div className="text-center">
          <span className="inline-flex items-center rounded-full bg-[#F25C19]/10 px-3 py-1 text-[11px] font-bold text-[#F25C19]">
            First-Time Sign In
          </span>
          <h2 className="mt-3 font-display text-2xl font-extrabold text-[#0E2239] dark:text-white">
            Welcome to MileHunt!
          </h2>
          <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
            Choose how you would like to continue
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
          >
            {error}
          </div>
        )}

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setSelected('seeker')}
            className={`relative flex cursor-pointer flex-col items-start rounded-2xl border p-4 text-left transition ${
              selected === 'seeker'
                ? 'border-[#F25C19] bg-[#F25C19]/5 ring-2 ring-[#F25C19]/20'
                : 'border-slate-200 bg-slate-50 hover:border-slate-300 dark:border-[#262e3d] dark:bg-[#0f141c]'
            }`}
          >
            {selected === 'seeker' && (
              <span className="absolute top-3 right-3 flex h-5 w-5 items-center justify-center rounded-full bg-[#F25C19] text-white">
                <Check className="h-3 w-3" />
              </span>
            )}
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#F25C19] ring-1 ring-slate-200 dark:bg-[#161b26] dark:ring-[#262e3d]">
              <UserCheck className="h-5 w-5" />
            </span>
            <span className="mt-3 font-display text-sm font-extrabold text-[#0E2239] dark:text-white">
              Job Seeker
            </span>
            <span className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              Find jobs, save roles, and apply with your CV.
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSelected('recruiter')}
            className={`relative flex cursor-pointer flex-col items-start rounded-2xl border p-4 text-left transition ${
              selected === 'recruiter'
                ? 'border-[#F25C19] bg-[#F25C19]/5 ring-2 ring-[#F25C19]/20'
                : 'border-slate-200 bg-slate-50 hover:border-slate-300 dark:border-[#262e3d] dark:bg-[#0f141c]'
            }`}
          >
            {selected === 'recruiter' && (
              <span className="absolute top-3 right-3 flex h-5 w-5 items-center justify-center rounded-full bg-[#F25C19] text-white">
                <Check className="h-3 w-3" />
              </span>
            )}
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#F25C19] ring-1 ring-slate-200 dark:bg-[#161b26] dark:ring-[#262e3d]">
              <Briefcase className="h-5 w-5" />
            </span>
            <span className="mt-3 font-display text-sm font-extrabold text-[#0E2239] dark:text-white">
              Recruiter
            </span>
            <span className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              Post jobs, review applicants, and hire talent.
            </span>
          </button>
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={() => void handleContinue()}
          className="btn-orange font-nav mt-6 flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-5 text-sm font-bold shadow-sm disabled:opacity-60"
        >
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>
            Continue as {selected === 'recruiter' ? 'Recruiter' : 'Job Seeker'}
          </span>
        </button>
      </div>
    </div>
  );

  return typeof document !== 'undefined'
    ? createPortal(modal, document.body)
    : modal;
}
