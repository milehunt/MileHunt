import type { UserRole } from '../../types';
import { resolveApiUrl } from '../../lib/api';

interface LinkedInButtonProps {
  mode: 'login' | 'signup';
  role?: Extract<UserRole, 'seeker' | 'recruiter'>;
  profileState?: string;
  disabled?: boolean;
}

export function LinkedInButton({
  mode,
  role,
  profileState,
  disabled = false,
}: LinkedInButtonProps) {
  const startLinkedInAuth = () => {
    const params = new URLSearchParams({ mode });
    if (role) params.set('role', role);
    if (profileState) params.set('profileState', profileState);
    window.location.assign(
      resolveApiUrl(`/api/auth/linkedin?${params.toString()}`)
    );
  };

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={startLinkedInAuth}
      className="flex min-h-[42px] w-full max-w-[220px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#0E2239] transition hover:border-[#0E2239]/30 hover:bg-[#F8FAFC] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto sm:max-w-none sm:flex-1 dark:border-[#262e3d] dark:bg-[#1b2230] dark:text-slate-100"
    >
      <span
        aria-hidden="true"
        className="flex h-4 w-4 items-center justify-center rounded-[2px] bg-[#0A66C2] text-[10px] leading-none font-extrabold text-white"
      >
        in
      </span>
      <span>Continue with LinkedIn</span>
    </button>
  );
}
