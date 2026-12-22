import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Bookmark,
  Briefcase,
  ChevronRight,
  CreditCard,
  Home,
  Info,
  LogOut,
  Mail,
  Menu,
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
  const unreadMessagesCount = useMileHuntStore((s) => s.unreadMessagesCount);
  const isMobileMenuOpen = useMileHuntStore((s) => s.isMobileMenuOpen);
  const setMobileMenuOpen = useMileHuntStore((s) => s.setMobileMenuOpen);
  const toggleMobileMenu = useMileHuntStore((s) => s.toggleMobileMenu);
  const setPlansModalOpen = useMileHuntStore((s) => s.setPlansModalOpen);
  const logout = useMileHuntStore((s) => s.logout);
  const showToast = useMileHuntStore((s) => s.showToast);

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

  const isHomeActive = location.pathname === '/';
  const isApplyActive =
    (isRecruiter && location.pathname === '/recruiter') ||
    (isAdmin && location.pathname === '/admin') ||
    location.pathname === '/applications' ||
    location.pathname === '/jobs';
  const isChatActive = location.pathname === '/messages';
  const isProfileActive = location.pathname === '/profile';

  const closeAndNavigate = (path: string) => {
    setMobileMenuOpen(false);
    navigate(path);
  };

  const handleApply = () => {
    setMobileMenuOpen(false);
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
    setMobileMenuOpen(false);
    if (!isAuthenticated || !user) {
      showToast('Please log in to access Chat', 'error');
      navigate('/login');
      return;
    }
    navigate('/messages');
  };

  const handleProfile = () => {
    setMobileMenuOpen(false);
    if (!isAuthenticated || !user) {
      navigate('/login');
      return;
    }
    navigate('/profile');
  };

  const handleLogout = async () => {
    const wasProtected = PROTECTED_PATHS.includes(location.pathname);
    await logout();
    setMobileMenuOpen(false);
    navigate(wasProtected ? '/login' : '/');
  };

  const baseTabClass =
    'flex min-h-[56px] w-full cursor-pointer flex-col items-center justify-center gap-1 px-0.5 py-1.5 text-[10px] leading-tight transition focus:outline-none select-none active:scale-[0.96]';

  const labelClass = (active: boolean) =>
    active
      ? 'max-w-full truncate whitespace-nowrap font-bold text-[#0E2239] dark:text-white'
      : 'max-w-full truncate whitespace-nowrap font-medium text-slate-500 dark:text-slate-400';

  const iconClass = (active: boolean) =>
    active
      ? 'h-[19px] w-[19px] shrink-0 text-[#F25C19]'
      : 'h-[19px] w-[19px] shrink-0 text-slate-500 dark:text-slate-400';

  const sheetLinkClass = (path: string) =>
    `flex min-h-[44px] w-full cursor-pointer items-center justify-between rounded-2xl px-3.5 py-2.5 text-sm font-medium transition ${
      location.pathname === path
        ? 'bg-[#F25C19]/10 font-semibold text-[#F25C19]'
        : 'text-[#0E2239] hover:bg-[#F8FAFC] dark:text-slate-100 dark:hover:bg-[#1f2736]'
    }`;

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
                  onClick={() => closeAndNavigate('/jobs')}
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
                  onClick={() => closeAndNavigate('/about')}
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
                  onClick={() => closeAndNavigate('/contact')}
                  className={sheetLinkClass('/contact')}
                >
                  <span className="flex items-center gap-3">
                    <Mail className="h-4 w-4 text-slate-500 dark:text-slate-400" />
                    <span>Contact</span>
                  </span>
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                </button>
              </div>

              {/* Logged-in User Section */}
              {isAuthenticated && user && (
                <div className="space-y-1 border-t border-[#E2E8F0] pt-3 dark:border-[#262e3d]">
                  <p className="px-3 pb-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase dark:text-slate-500">
                    Your Account
                  </p>
                  {isSeeker && (
                    <>
                      <button
                        type="button"
                        onClick={() => closeAndNavigate('/saved')}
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
                        onClick={() => closeAndNavigate('/applications')}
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
                    onClick={() => closeAndNavigate('/messages')}
                    className={sheetLinkClass('/messages')}
                  >
                    <span className="flex items-center gap-3">
                      <MessageCircle className="h-4 w-4 text-[#F25C19]" />
                      <span>Messages</span>
                    </span>
                    <ChevronRight className="h-4 w-4 text-slate-400" />
                  </button>
                  <button
                    type="button"
                    onClick={() => closeAndNavigate('/profile')}
                    className={sheetLinkClass('/profile')}
                  >
                    <span className="flex items-center gap-3">
                      <User className="h-4 w-4 text-slate-500 dark:text-slate-400" />
                      <span>Profile</span>
                    </span>
                    <ChevronRight className="h-4 w-4 text-slate-400" />
                  </button>
                  {isRecruiter && (
                    <button
                      type="button"
                      onClick={() => closeAndNavigate('/recruiter')}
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
                      onClick={() => closeAndNavigate('/admin')}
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
                      onClick={() => closeAndNavigate('/login')}
                      className="font-nav min-h-[44px] cursor-pointer rounded-xl border border-[#E2E8F0] bg-white px-4 text-sm font-semibold text-[#0E2239] transition hover:border-[#0E2239] dark:border-[#262e3d] dark:bg-[#1b2230] dark:text-slate-100"
                    >
                      Log in
                    </button>
                    <button
                      type="button"
                      onClick={() => closeAndNavigate('/register')}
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

      {/* Fixed 6-Item Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile Bottom Navigation"
        className="fixed inset-x-0 bottom-0 z-40 rounded-t-2xl border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_-8px_rgba(14,34,57,0.12)] backdrop-blur md:hidden dark:border-[#262e3d] dark:bg-[#161b26]/95 dark:shadow-[0_-6px_24px_-8px_rgba(0,0,0,0.55)]"
      >
        <div className="mx-auto grid max-w-lg grid-cols-6 items-stretch px-0.5">
          {/* 1. Home */}
          <button
            type="button"
            onClick={() => closeAndNavigate('/')}
            aria-current={isHomeActive ? 'page' : undefined}
            className={baseTabClass}
          >
            <Home
              className={iconClass(isHomeActive && !isMobileMenuOpen)}
              strokeWidth={isHomeActive && !isMobileMenuOpen ? 2.4 : 1.9}
            />
            <span className={labelClass(isHomeActive && !isMobileMenuOpen)}>
              Home
            </span>
          </button>

          {/* 2. Apply */}
          <button
            type="button"
            onClick={handleApply}
            aria-current={isApplyActive ? 'page' : undefined}
            className={baseTabClass}
          >
            <Send
              className={iconClass(isApplyActive && !isMobileMenuOpen)}
              strokeWidth={isApplyActive && !isMobileMenuOpen ? 2.4 : 1.9}
            />
            <span className={labelClass(isApplyActive && !isMobileMenuOpen)}>
              Apply
            </span>
          </button>

          {/* 3. Chat */}
          <button
            type="button"
            onClick={handleChat}
            aria-current={isChatActive ? 'page' : undefined}
            className={baseTabClass}
          >
            <span
              className={`relative flex h-7 w-10 items-center justify-center rounded-xl transition ${
                isChatActive && !isMobileMenuOpen
                  ? 'bg-[#0E2239] text-white shadow-xs dark:bg-[#F25C19] dark:text-white'
                  : 'bg-[#DCE8F2]/60 text-[#0E2239] dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              <MessageCircle
                className="h-[18px] w-[18px]"
                strokeWidth={isChatActive && !isMobileMenuOpen ? 2.3 : 1.9}
              />
              {isAuthenticated && unreadMessagesCount > 0 && (
                <span
                  aria-label={`${unreadMessagesCount} unread messages`}
                  className="absolute top-1 right-1 h-2 w-2 rounded-full bg-[#F25C19] ring-2 ring-white dark:ring-[#161b26]"
                />
              )}
            </span>
            <span className={labelClass(isChatActive && !isMobileMenuOpen)}>
              Chat
            </span>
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
                className={`h-5 w-5 rounded-full object-cover ${
                  isProfileActive && !isMobileMenuOpen
                    ? 'ring-2 ring-[#F25C19]'
                    : 'ring-1 ring-slate-300 dark:ring-slate-600'
                }`}
              />
            ) : isAuthenticated && user ? (
              <span
                className={`flex h-5 w-5 items-center justify-center rounded-full bg-[#0E2239] font-display text-[9px] font-extrabold text-white dark:bg-[#F25C19] ${
                  isProfileActive && !isMobileMenuOpen
                    ? 'ring-2 ring-[#F25C19] ring-offset-1 dark:ring-white dark:ring-offset-[#161b26]'
                    : ''
                }`}
              >
                {getInitials(user.name)}
              </span>
            ) : (
              <User
                className={iconClass(isProfileActive && !isMobileMenuOpen)}
                strokeWidth={isProfileActive && !isMobileMenuOpen ? 2.4 : 1.9}
              />
            )}
            <span className={labelClass(isProfileActive && !isMobileMenuOpen)}>
              Profile
            </span>
          </button>

          {/* 5. Dark / Light */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-pressed={isDark}
            className={baseTabClass}
          >
            {isDark ? (
              <Sun className="h-[19px] w-[19px] shrink-0 text-amber-400" strokeWidth={2} />
            ) : (
              <Moon className="h-[19px] w-[19px] shrink-0 text-slate-500" strokeWidth={1.9} />
            )}
            <span className="max-w-full truncate whitespace-nowrap font-medium text-slate-500 dark:text-slate-300">
              {isDark ? 'Light' : 'Dark'}
            </span>
          </button>

          {/* 6. Menu (toggles slide-up drawer) */}
          <button
            type="button"
            onClick={toggleMobileMenu}
            aria-label={isMobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={isMobileMenuOpen}
            className={baseTabClass}
          >
            {isMobileMenuOpen ? (
              <X className="h-[19px] w-[19px] shrink-0 text-[#F25C19]" strokeWidth={2.4} />
            ) : (
              <Menu
                className="h-[19px] w-[19px] shrink-0 text-slate-500 dark:text-slate-400"
                strokeWidth={1.9}
              />
            )}
            <span className={labelClass(isMobileMenuOpen)}>Menu</span>
          </button>
        </div>
      </nav>
    </>
  );
}
