import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  Bookmark,
  Briefcase,
  ChevronRight,
  CreditCard,
  Home,
  Info,
  LogOut,
  Mail,
  MessageCircle,
  Moon,
  Send,
  ShieldCheck,
  Sun,
  User,
  X,
} from 'lucide-react';
import { resolveApiUrl } from '../../lib/api';
import { useMileHuntStore } from '../../store/useMileHuntStore';
import type { UserRole } from '../../types';
import { useNotificationsData } from '../../hooks/useNotificationsData';

const PROTECTED_PATHS = [
  '/recruiter',
  '/saved',
  '/applications',
  '/messages',
  '/profile',
  '/admin',
];

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'MH';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

function getRoleLabel(role: UserRole) {
  if (role === 'admin') return 'Admin';
  if (role === 'recruiter') return 'Recruiter';
  return 'Seeker';
}

function getRoleBadgeClasses(role: UserRole) {
  if (role === 'admin') {
    return 'bg-emerald-600 text-white';
  }
  if (role === 'recruiter') {
    return 'bg-[#F25C19] text-white';
  }
  return 'bg-[#0E2239] text-white dark:bg-slate-700';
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
  const isMobileMenuOpen = useMileHuntStore((s) => s.isMobileMenuOpen);
  const setMobileMenuOpen = useMileHuntStore((s) => s.setMobileMenuOpen);
  const isNotificationsOpen = useMileHuntStore((s) => s.isNotificationsOpen);
  const toggleNotifications = useMileHuntStore((s) => s.toggleNotifications);
  const setNotificationsOpen = useMileHuntStore((s) => s.setNotificationsOpen);
  const setPlansModalOpen = useMileHuntStore((s) => s.setPlansModalOpen);
  const logout = useMileHuntStore((s) => s.logout);
  const showToast = useMileHuntStore((s) => s.showToast);
  const liveStats = useMileHuntStore((s) => s.liveStats);
  const chatLiveCount = useMileHuntStore((s) => s.chatLiveCount);
  const { unreadCount } = useNotificationsData();

  const livePeopleCount =
    isAuthenticated && chatLiveCount !== null
      ? chatLiveCount
      : (liveStats?.counts.liveProfiles ?? 0);

  const isDark = theme === 'dark';
  const resolvedPhoto = photoUrl ? resolveApiUrl(photoUrl) : '';
  const showPhoto = Boolean(
    isAuthenticated && resolvedPhoto && failedPhotoUrl !== resolvedPhoto
  );
  const isSeeker = isAuthenticated && user?.role === 'seeker';
  const isRecruiter = isAuthenticated && user?.role === 'recruiter';
  const isAdmin = isAuthenticated && user?.role === 'admin';

  // Lock background scroll while bottom sheet is open (phone view only)
  useEffect(() => {
    if (!isMobileMenuOpen) return;
    const isPhone =
      typeof window !== 'undefined' ? window.innerWidth < 768 : true;
    if (!isPhone) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isMobileMenuOpen]);

  const anySheetOpen = isMobileMenuOpen || isNotificationsOpen;
  const isHomeActive = location.pathname === '/' && !anySheetOpen;
  const isApplyActive =
    ((isRecruiter && location.pathname === '/recruiter') ||
      (isAdmin && location.pathname === '/admin') ||
      location.pathname === '/applications' ||
      location.pathname === '/jobs') &&
    !anySheetOpen;
  const isProfileActive = location.pathname === '/profile' && !anySheetOpen;
  const isChatActive = location.pathname === '/messages' && !anySheetOpen;

  const closeSheetsAndNavigate = (path: string) => {
    setMobileMenuOpen(false);
    setNotificationsOpen(false);
    navigate(path);
  };

  const handleApply = () => {
    setMobileMenuOpen(false);
    setNotificationsOpen(false);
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

  const handleProfile = () => {
    setMobileMenuOpen(false);
    setNotificationsOpen(false);
    if (!isAuthenticated || !user) {
      navigate('/login');
      return;
    }
    navigate('/profile');
  };

  const handleChat = () => {
    setMobileMenuOpen(false);
    setNotificationsOpen(false);
    if (!isAuthenticated || !user) {
      showToast('Please log in to access Chat', 'error');
      navigate('/login');
      return;
    }
    navigate('/messages');
  };

  const handleLogout = async () => {
    const wasProtected = PROTECTED_PATHS.includes(location.pathname);
    await logout();
    setMobileMenuOpen(false);
    setNotificationsOpen(false);
    navigate(wasProtected ? '/login' : '/');
  };

  const baseTabClass =
    'flex min-h-[56px] w-full cursor-pointer flex-col items-center justify-center gap-1 px-0.5 py-1.5 text-[10px] sm:text-[11px] leading-tight transition focus:outline-none select-none active:scale-[0.96]';

  const labelClass = (active: boolean) =>
    active
      ? 'max-w-full truncate whitespace-nowrap font-bold text-[#0E2239] dark:text-white'
      : 'max-w-full truncate whitespace-nowrap font-medium text-slate-500 dark:text-slate-400';

  const iconClass = (active: boolean) =>
    active
      ? 'h-5 w-5 shrink-0 text-[#F25C19]'
      : 'h-5 w-5 shrink-0 text-slate-500 dark:text-slate-400';

  const sheetLinkClass = (path: string) =>
    `flex min-h-[44px] w-full cursor-pointer items-center justify-between rounded-2xl px-3.5 py-2.5 text-sm font-medium transition ${
      location.pathname === path
        ? 'bg-[#F25C19]/10 font-semibold text-[#F25C19]'
        : 'text-[#0E2239] hover:bg-[#F8FAFC] dark:text-slate-100 dark:hover:bg-[#1f2736]'
    }`;

  const renderThemeToggleRow = () => (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      aria-pressed={isDark}
      className="flex min-h-[44px] w-full cursor-pointer items-center justify-between rounded-2xl px-3.5 py-2.5 text-sm font-medium text-[#0E2239] transition hover:bg-[#F8FAFC] dark:text-slate-100 dark:hover:bg-[#1f2736]"
    >
      <span className="flex items-center gap-3">
        {isDark ? (
          <Sun className="h-4 w-4 text-amber-400" />
        ) : (
          <Moon className="h-4 w-4 text-slate-500 dark:text-slate-400" />
        )}
        <span>{isDark ? 'Light Mode' : 'Dark Mode'}</span>
      </span>
      <span
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
          isDark ? 'bg-[#F25C19]' : 'bg-slate-200 dark:bg-slate-700'
        }`}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
            isDark ? 'translate-x-6' : 'translate-x-1'
          }`}
        />
      </span>
    </button>
  );

  return (
    <>
      {/* Backdrop + Slide-Up Mobile Menu Sheet */}
      {isMobileMenuOpen && (
        <div className="md:hidden">
          <div
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
            className="animate-backdrop-in fixed inset-0 z-[38] bg-[#0E2239]/45 backdrop-blur-xs dark:bg-black/60"
          />

          <section
            role="dialog"
            aria-modal="true"
            aria-label="Mobile menu"
            className="animate-sheet-up fixed inset-x-0 bottom-[calc(56px+env(safe-area-inset-bottom))] z-[39] max-h-[calc(85dvh-56px)] overflow-y-auto rounded-t-3xl border-t border-x border-[#E2E8F0] bg-white shadow-2xl dark:border-[#262e3d] dark:bg-[#161b26]"
          >
            {/* Drag handle indicator */}
            <div className="flex justify-center pt-2.5">
              <span className="h-1 w-10 rounded-full bg-slate-200 dark:bg-slate-700" />
            </div>

            {/* Sheet Header */}
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-3 dark:border-[#262e3d]">
              <h2 className="font-display text-base font-extrabold text-[#0E2239] dark:text-slate-100">
                Menu
              </h2>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-slate-100 text-slate-600 transition hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 px-4 py-4">
              {/* Role-Aware Navigation Links */}
              <div className="space-y-1">
                <p className="px-3 pb-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase dark:text-slate-500">
                  Explore
                </p>
                <button
                  type="button"
                  onClick={() => closeSheetsAndNavigate('/jobs')}
                  className={sheetLinkClass('/jobs')}
                >
                  <span className="flex items-center gap-3">
                    <Briefcase className="h-4 w-4 text-[#F25C19]" />
                    <span>Browse Jobs</span>
                  </span>
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setPlansModalOpen(true);
                  }}
                  className="flex min-h-[44px] w-full cursor-pointer items-center justify-between rounded-2xl px-3.5 py-2.5 text-sm font-medium text-[#0E2239] transition hover:bg-[#F8FAFC] dark:text-slate-100 dark:hover:bg-[#1f2736]"
                >
                  <span className="flex items-center gap-3">
                    <CreditCard className="h-4 w-4 text-[#F25C19]" />
                    <span>Plans</span>
                  </span>
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                </button>
                <button
                  type="button"
                  onClick={() => closeSheetsAndNavigate('/about')}
                  className={sheetLinkClass('/about')}
                >
                  <span className="flex items-center gap-3">
                    <Info className="h-4 w-4 text-slate-500 dark:text-slate-400" />
                    <span>About</span>
                  </span>
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                </button>
                <button
                  type="button"
                  onClick={() => closeSheetsAndNavigate('/contact')}
                  className={sheetLinkClass('/contact')}
                >
                  <span className="flex items-center gap-3">
                    <Mail className="h-4 w-4 text-slate-500 dark:text-slate-400" />
                    <span>Contact</span>
                  </span>
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                </button>
              </div>

              {/* Logged-in User Section (Dark / Light mode moved directly below Profile) */}
              {isAuthenticated && user ? (
                <div className="space-y-1 border-t border-[#E2E8F0] pt-3 dark:border-[#262e3d]">
                  <p className="px-3 pb-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase dark:text-slate-500">
                    Your Account
                  </p>
                  {isSeeker && (
                    <>
                      <button
                        type="button"
                        onClick={() => closeSheetsAndNavigate('/saved')}
                        className={sheetLinkClass('/saved')}
                      >
                        <span className="flex items-center gap-3">
                          <Bookmark className="h-4 w-4 text-[#F25C19]" />
                          <span>Saved Jobs</span>
                        </span>
                        <ChevronRight className="h-4 w-4 text-slate-400" />
                      </button>
                      <button
                        type="button"
                        onClick={() => closeSheetsAndNavigate('/applications')}
                        className={sheetLinkClass('/applications')}
                      >
                        <span className="flex items-center gap-3">
                          <Send className="h-4 w-4 text-[#F25C19]" />
                          <span>Applications</span>
                        </span>
                        <ChevronRight className="h-4 w-4 text-slate-400" />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => closeSheetsAndNavigate('/profile')}
                    className={sheetLinkClass('/profile')}
                  >
                    <span className="flex items-center gap-3">
                      <User className="h-4 w-4 text-slate-500 dark:text-slate-400" />
                      <span>Profile</span>
                    </span>
                    <ChevronRight className="h-4 w-4 text-slate-400" />
                  </button>
                  {renderThemeToggleRow()}
                  {isRecruiter && (
                    <button
                      type="button"
                      onClick={() => closeSheetsAndNavigate('/recruiter')}
                      className={sheetLinkClass('/recruiter')}
                    >
                      <span className="flex items-center gap-3">
                        <ShieldCheck className="h-4 w-4 text-[#F25C19]" />
                        <span>Recruiter Dashboard</span>
                      </span>
                      <ChevronRight className="h-4 w-4 text-slate-400" />
                    </button>
                  )}
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => closeSheetsAndNavigate('/admin')}
                      className={sheetLinkClass('/admin')}
                    >
                      <span className="flex items-center gap-3">
                        <ShieldCheck className="h-4 w-4 text-emerald-500" />
                        <span>Admin Panel</span>
                      </span>
                      <ChevronRight className="h-4 w-4 text-slate-400" />
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-1 border-t border-[#E2E8F0] pt-3 dark:border-[#262e3d]">
                  <p className="px-3 pb-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase dark:text-slate-500">
                    Appearance
                  </p>
                  {renderThemeToggleRow()}
                </div>
              )}

              {/* Account Footer Card */}
              <div className="border-t border-[#E2E8F0] pt-4 dark:border-[#262e3d]">
                {isAuthenticated && user ? (
                  <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 dark:border-[#262e3d] dark:bg-[#1b2230]">
                    <div className="flex min-w-0 items-center gap-2.5">
                      {showPhoto ? (
                        <img
                          src={resolvedPhoto}
                          alt={user.name}
                          onError={() => setFailedPhotoUrl(resolvedPhoto)}
                          className="h-9 w-9 shrink-0 rounded-full object-cover ring-1 ring-slate-300 dark:ring-slate-600"
                        />
                      ) : (
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0E2239] font-display text-xs font-extrabold text-white dark:bg-[#F25C19]">
                          {getInitials(user.name)}
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-[#0E2239] dark:text-slate-100">
                          {user.name}
                        </p>
                        <span
                          className={`mt-0.5 inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${getRoleBadgeClasses(
                            user.role
                          )}`}
                        >
                          {getRoleLabel(user.role)}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleLogout()}
                      className="inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>Log out</span>
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => closeSheetsAndNavigate('/login')}
                      className="font-nav min-h-[44px] cursor-pointer rounded-xl border border-[#E2E8F0] bg-white px-4 text-sm font-semibold text-[#0E2239] transition hover:border-[#0E2239] dark:border-[#262e3d] dark:bg-[#1b2230] dark:text-slate-100"
                    >
                      Log in
                    </button>
                    <button
                      type="button"
                      onClick={() => closeSheetsAndNavigate('/register')}
                      className="btn-orange font-nav min-h-[44px] cursor-pointer rounded-xl px-4 text-sm font-semibold shadow-sm"
                    >
                      Sign up
                    </button>
                  </div>
                )}
              </div>
            </div>
          </section>
        </div>
      )}

      {/* Fixed 5-Item Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile Bottom Navigation"
        className="fixed inset-x-0 bottom-0 z-40 rounded-t-2xl border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_-8px_rgba(14,34,57,0.12)] backdrop-blur md:hidden dark:border-[#262e3d] dark:bg-[#161b26]/95 dark:shadow-[0_-6px_24px_-8px_rgba(0,0,0,0.55)]"
      >
        <div className="mx-auto grid max-w-lg grid-cols-5 items-stretch px-1">
          {/* 1. Home */}
          <button
            type="button"
            onClick={() => closeSheetsAndNavigate('/')}
            aria-current={isHomeActive ? 'page' : undefined}
            className={baseTabClass}
          >
            <Home
              className={iconClass(isHomeActive)}
              strokeWidth={isHomeActive ? 2.4 : 1.9}
            />
            <span className={labelClass(isHomeActive)}>Home</span>
          </button>

          {/* 2. Apply */}
          <button
            type="button"
            onClick={handleApply}
            aria-current={isApplyActive ? 'page' : undefined}
            className={baseTabClass}
          >
            <Send
              className={iconClass(isApplyActive)}
              strokeWidth={isApplyActive ? 2.4 : 1.9}
            />
            <span className={labelClass(isApplyActive)}>Apply</span>
          </button>

          {/* 3. Profile (middle tab) */}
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
                  isProfileActive
                    ? 'ring-2 ring-[#F25C19] ring-offset-1 dark:ring-white dark:ring-offset-[#161b26]'
                    : ''
                }`}
              >
                {getInitials(user.name)}
              </span>
            ) : (
              <User
                className={iconClass(isProfileActive)}
                strokeWidth={isProfileActive ? 2.4 : 1.9}
              />
            )}
            <span className={labelClass(isProfileActive)}>Profile</span>
          </button>

          {/* 4. Chat */}
          <button
            type="button"
            onClick={handleChat}
            aria-label={
              livePeopleCount > 0
                ? `Chat (${livePeopleCount} live)`
                : 'Chat'
            }
            aria-current={isChatActive ? 'page' : undefined}
            className={baseTabClass}
          >
            <span className="relative flex h-6 w-6 items-center justify-center">
              <MessageCircle
                className={iconClass(isChatActive)}
                strokeWidth={isChatActive ? 2.4 : 1.9}
              />
              {livePeopleCount > 0 && (
                <span className="absolute -top-1 -right-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-emerald-500 px-1 text-[9px] leading-none font-bold text-white ring-2 ring-white dark:ring-[#161b26]">
                  {livePeopleCount > 99 ? '99+' : livePeopleCount}
                </span>
              )}
            </span>
            <span className={labelClass(isChatActive)}>Chat</span>
          </button>

          {/* 5. Alerts (Notification Bell) */}
          <button
            type="button"
            onClick={toggleNotifications}
            aria-label={
              unreadCount > 0
                ? `Alerts (${unreadCount} unread)`
                : 'Alerts'
            }
            aria-expanded={isNotificationsOpen}
            className={baseTabClass}
          >
            <span className="relative flex h-6 w-6 items-center justify-center">
              <Bell
                className={iconClass(isNotificationsOpen)}
                strokeWidth={isNotificationsOpen ? 2.4 : 1.9}
              />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#F25C19] px-1 text-[9px] leading-none font-bold text-white ring-2 ring-white dark:ring-[#161b26]">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </span>
            <span className={labelClass(isNotificationsOpen)}>Alerts</span>
          </button>
        </div>
      </nav>
    </>
  );
}
