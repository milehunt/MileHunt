import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Home,
  MessageCircle,
  Moon,
  Send,
  Sun,
  User,
} from 'lucide-react';
import { resolveApiUrl } from '../../lib/api';
import { useMileHuntStore } from '../../store/useMileHuntStore';

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'MH';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

export function MobileBottomNav() {
  const location = useLocation();
  const navigate = useNavigate();
  const [failedPhotoUrl, setFailedPhotoUrl] = useState<string | null>(null);

  const user = useMileHuntStore((s) => s.user);
  const isAuthenticated = useMileHuntStore((s) => s.isAuthenticated);
  const photoUrl = useMileHuntStore((s) => s.profile.photoUrl);
  const theme = useMileHuntStore((s) => s.theme);
  const toggleTheme = useMileHuntStore((s) => s.toggleTheme);
  const unreadMessagesCount = useMileHuntStore((s) => s.unreadMessagesCount);
  const showToast = useMileHuntStore((s) => s.showToast);

  const isDark = theme === 'dark';
  const resolvedPhoto = photoUrl ? resolveApiUrl(photoUrl) : '';
  const showPhoto = Boolean(
    isAuthenticated && resolvedPhoto && failedPhotoUrl !== resolvedPhoto
  );

  const isHomeActive = location.pathname === '/';
  const isApplyActive =
    (user?.role === 'recruiter' && location.pathname === '/recruiter') ||
    (user?.role === 'admin' && location.pathname === '/admin') ||
    location.pathname === '/applications' ||
    location.pathname === '/jobs';
  const isChatActive = location.pathname === '/messages';
  const isProfileActive = location.pathname === '/profile';

  const handleApply = () => {
    if (!isAuthenticated || !user) {
      showToast('Please log in to view your applications', 'error');
      navigate('/login');
      return;
    }
    if (user.role === 'recruiter') {
      navigate('/recruiter');
      return;
    }
    if (user.role === 'admin') {
      navigate('/admin');
      return;
    }
    navigate('/applications');
  };

  const handleChat = () => {
    if (!isAuthenticated || !user) {
      showToast('Please log in to access Chat', 'error');
      navigate('/login');
      return;
    }
    navigate('/messages');
  };

  const handleProfile = () => {
    if (!isAuthenticated || !user) {
      navigate('/login');
      return;
    }
    navigate('/profile');
  };

  const baseTabClass =
    'flex min-h-[56px] flex-1 cursor-pointer flex-col items-center justify-center gap-1 px-1 py-1.5 text-[11px] leading-none transition focus:outline-none select-none active:scale-[0.97]';

  const labelClass = (active: boolean) =>
    active
      ? 'whitespace-nowrap font-bold text-[#0E2239] dark:text-white'
      : 'whitespace-nowrap font-medium text-slate-500 dark:text-slate-400';

  const iconClass = (active: boolean) =>
    active
      ? 'h-5 w-5 text-[#F25C19]'
      : 'h-5 w-5 text-slate-500 dark:text-slate-400';

  return (
    <nav
      aria-label="Mobile Bottom Navigation"
      className="fixed inset-x-0 bottom-0 z-40 rounded-t-2xl border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_-8px_rgba(14,34,57,0.12)] backdrop-blur md:hidden dark:border-slate-800 dark:bg-[#161b26]/95 dark:shadow-[0_-6px_24px_-8px_rgba(0,0,0,0.55)]"
    >
      <div className="mx-auto flex max-w-lg items-stretch justify-between px-1">
        {/* 1. Home */}
        <button
          type="button"
          onClick={() => navigate('/')}
          aria-current={isHomeActive ? 'page' : undefined}
          className={baseTabClass}
        >
          <Home className={iconClass(isHomeActive)} strokeWidth={isHomeActive ? 2.4 : 1.9} />
          <span className={labelClass(isHomeActive)}>Home</span>
        </button>

        {/* 2. Apply */}
        <button
          type="button"
          onClick={handleApply}
          aria-current={isApplyActive ? 'page' : undefined}
          className={baseTabClass}
        >
          <Send className={iconClass(isApplyActive)} strokeWidth={isApplyActive ? 2.4 : 1.9} />
          <span className={labelClass(isApplyActive)}>Apply</span>
        </button>

        {/* 3. Chat (highlighted rounded-square pill when active) */}
        <button
          type="button"
          onClick={handleChat}
          aria-current={isChatActive ? 'page' : undefined}
          className={baseTabClass}
        >
          <span
            className={`relative flex h-8 w-11 items-center justify-center rounded-xl transition ${
              isChatActive
                ? 'bg-[#0E2239] text-white shadow-sm dark:bg-[#F25C19] dark:text-white'
                : 'bg-[#DCE8F2]/60 text-[#0E2239] dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            <MessageCircle
              className="h-5 w-5"
              strokeWidth={isChatActive ? 2.3 : 1.9}
            />
            {isAuthenticated && unreadMessagesCount > 0 && (
              <span
                aria-label={`${unreadMessagesCount} unread messages`}
                className="absolute top-1 right-1.5 h-2 w-2 rounded-full bg-[#F25C19] ring-2 ring-white dark:ring-[#161b26]"
              />
            )}
          </span>
          <span className={labelClass(isChatActive)}>Chat</span>
        </button>

        {/* 4. Profile */}
        <button
          type="button"
          onClick={handleProfile}
          aria-current={isProfileActive ? 'page' : undefined}
          className={baseTabClass}
        >
          {showPhoto ? (
            <img
              src={resolvedPhoto}
              alt={user?.name ?? 'Profile'}
              onError={() => setFailedPhotoUrl(resolvedPhoto)}
              className={`h-6 w-6 rounded-full object-cover ${
                isProfileActive
                  ? 'ring-2 ring-[#F25C19]'
                  : 'ring-1 ring-slate-300 dark:ring-slate-600'
              }`}
            />
          ) : isAuthenticated && user ? (
            <span
              className={`flex h-6 w-6 items-center justify-center rounded-full bg-[#0E2239] font-display text-[10px] font-extrabold text-white dark:bg-[#F25C19] ${
                isProfileActive ? 'ring-2 ring-[#F25C19] ring-offset-1 dark:ring-white dark:ring-offset-[#161b26]' : ''
              }`}
            >
              {getInitials(user.name)}
            </span>
          ) : (
            <User className={iconClass(isProfileActive)} strokeWidth={isProfileActive ? 2.4 : 1.9} />
          )}
          <span className={labelClass(isProfileActive)}>Profile</span>
        </button>

        {/* 5. Dark / Light Theme Toggle */}
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          aria-pressed={isDark}
          className={baseTabClass}
        >
          {isDark ? (
            <Sun className="h-5 w-5 text-amber-400" strokeWidth={2} />
          ) : (
            <Moon className="h-5 w-5 text-slate-500" strokeWidth={1.9} />
          )}
          <span className="whitespace-nowrap font-medium text-slate-500 dark:text-slate-300">
            {isDark ? 'Light' : 'Dark'}
          </span>
        </button>
      </div>
    </nav>
  );
}
