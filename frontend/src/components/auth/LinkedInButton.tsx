import type { UserRole } from '../../types';
import { resolveApiUrl } from '../../lib/api';

interface LinkedInButtonProps {
  mode: 'login' | 'signup';
  role?: Extract<UserRole, 'seeker' | 'recruiter'>;
  profileState?: string;
  termsAccepted?: boolean;
  onTermsRequired?: () => void;
  onStateRequired?: () => void;
  disabled?: boolean;
}

export function LinkedInButton({
  mode,
  role,
  profileState,
  termsAccepted = false,
  onTermsRequired,
  onStateRequired,
  disabled = false,
}: LinkedInButtonProps) {
  const startLinkedInAuth = () => {
    if (mode === 'signup' && !termsAccepted) {
      onTermsRequired?.();
      return;
    }
    if (mode === 'signup' && !profileState) {
      onStateRequired?.();
      return;
    }
    const params = new URLSearchParams({ mode });
    if (role) params.set('role', role);
    if (profileState) params.set('profileState', profileState);
    if (mode === 'signup') params.set('termsAccepted', 'true');
    window.location.assign(
      resolveApiUrl(`/api/auth/linkedin?${params.toString()}`)
    );
  };

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={startLinkedInAuth}
      aria-label="Continue with LinkedIn"
      className="flex min-h-[42px] min-w-0 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-2 text-[11px] font-semibold text-[#0E2239] transition hover:border-[#0E2239]/30 hover:bg-[#F8FAFC] disabled:cursor-not-allowed disabled:opacity-60 sm:gap-2 sm:px-3 sm:text-xs dark:border-[#262e3d] dark:bg-[#1b2230] dark:text-slate-100"
    >
      <span
        aria-hidden="true"
        className="flex h-4 w-4 items-center justify-center rounded-[2px] bg-[#0A66C2] text-[10px] leading-none font-extrabold text-white"
      >
        in
      </span>
      <span className="sm:hidden">LinkedIn</span>
      <span className="hidden sm:inline">Continue with LinkedIn</span>
    </button>
  );
}
