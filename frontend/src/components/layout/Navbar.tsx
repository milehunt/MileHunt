import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  Bug,
  LogOut,
  Menu,
  MessageCircle,
  Moon,
  Search,
  ShieldCheck,
  Sun,
  User,
  X,
} from 'lucide-react';
import { Logo } from '../common/Logo';
import { UserAvatar } from '../common/UserAvatar';
import { useMileHuntStore } from '../../store/useMileHuntStore';
import type { UserRole } from '../../types';
import { useNotificationsData } from '../../hooks/useNotificationsData';
import { NotificationsDropdown } from './NotificationsPopover';

const PROTECTED_PATHS = ['/recruiter', '/saved', '/applications', '/messages', '/profile', '/admin'];

function getRoleLabel(role: UserRole) {
  if (role === 'admin') return 'Admin';
  if (role === 'employee') return 'Employee';
  if (role === 'recruiter') return 'Recruiter';
  return 'Seeker';
}

function getRolePillClasses(role: UserRole) {
  if (role === 'admin') return 'bg-emerald-600 text-white';
  if (role === 'employee') return 'bg-sky-700 text-white';
  if (role === 'recruiter') return 'bg-[#F25C19] text-white';
  return 'bg-[#0E2239] text-white';
}

interface NavbarProps {
  onReportBug?: () => void;
}

export function Navbar({ onReportBug }: NavbarProps) {
  const [showVerificationInfo, setShowVerificationInfo] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const profileMenuRef = useRef<HTMLDivElement>(null);

  const user = useMileHuntStore((s) => s.user);
  const isAuthenticated = useMileHuntStore((s) => s.isAuthenticated);
  const logout = useMileHuntStore((s) => s.logout);
  const showToast = useMileHuntStore((s) => s.showToast);
  const mobileMenuOpen = useMileHuntStore((s) => s.isMobileMenuOpen);
  const setMobileMenuOpen = useMileHuntStore((s) => s.setMobileMenuOpen);
  const toggleMobileMenu = useMileHuntStore((s) => s.toggleMobileMenu);
  const isNotificationsOpen = useMileHuntStore((s) => s.isNotificationsOpen);
  const toggleNotifications = useMileHuntStore((s) => s.toggleNotifications);
  const theme = useMileHuntStore((s) => s.theme);
  const toggleTheme = useMileHuntStore((s) => s.toggleTheme);
  const liveStats = useMileHuntStore((s) => s.liveStats);
  const chatLiveCount = useMileHuntStore((s) => s.chatLiveCount);
  const isDark = theme === 'dark';
  const livePeopleCount =
    isAuthenticated && chatLiveCount !== null
      ? chatLiveCount
      : (liveStats?.counts.liveProfiles ?? 0);
  const { unreadCount } = useNotificationsData();

  const savedCount = useMileHuntStore((s) => s.savedJobIds.length);
  const appsCount = useMileHuntStore((s) => s.applications.length);
  const appsBadgePopKey = useMileHuntStore((s) => s.appsBadgePopKey);
  const setCommandPaletteOpen = useMileHuntStore((s) => s.setCommandPaletteOpen);
  const isVerified = Boolean(user?.verified);
  const profile = useMileHuntStore((s) => s.profile);
  const profileCompletion = useMemo(() => {
    const checks = [
      Boolean((profile.name || user?.name || '').trim()),
      Boolean(profile.currentRole || profile.headline),
      Boolean(profile.summary || profile.bio),
      Boolean(profile.location),
      Boolean(profile.phone),
      profile.skills.length >= 3,
      profile.experience.length >= 1,
      profile.education.length >= 1,
      Boolean(profile.preferredRole || profile.preferredLocations.length > 0),
      Boolean(profile.resumes?.length || profile.resumeName),
      Boolean(profile.links.linkedin || profile.links.github || profile.links.portfolio),
    ];
    return Math.round((checks.filter(Boolean).length / checks.length) * 100);
  }, [profile, user?.name]);

  const isSeeker = !isAuthenticated || user?.role === 'seeker';
  const isRecruiter = isAuthenticated && user?.role === 'recruiter';
  const isAdmin = isAuthenticated && (user?.role === 'admin' || user?.role === 'employee');
  const isActive = (path: string) =>
    path === '/'
      ? location.pathname === '/' || location.pathname === '/home'
      : path === '/admin'
        ? location.pathname.startsWith('/admin')
        : location.pathname === path;

  const handleProtectedNav = (path: '/saved' | '/applications', message: string) => {
    setMobileMenuOpen(false);
    if (!isAuthenticated || !user) {
      showToast(message, 'error');
      navigate('/login');
      return;
    }
    if (user.role !== 'seeker') {
      showToast('This page is available for job seeker accounts only.', 'error');
      return;
    }
    navigate(path);
  };

  const handleChatNav = () => {
    setMobileMenuOpen(false);
    if (!isAuthenticated || !user) {
      showToast('Please log in to access Chat', 'error');
      navigate('/login');
      return;
    }
    navigate('/messages');
  };

  const handleLogout = async () => {
    const wasProtected =
      PROTECTED_PATHS.includes(location.pathname) ||
      location.pathname.startsWith('/admin/');
    setProfileMenuOpen(false);
    await logout();
    setMobileMenuOpen(false);
    navigate(wasProtected ? '/login' : '/');
  };

  useEffect(() => {
    if (!profileMenuOpen) return;

    const closeOnOutsideClick = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !profileMenuRef.current?.contains(event.target)
      ) {
        setProfileMenuOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setProfileMenuOpen(false);
    };

    document.addEventListener('pointerdown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [profileMenuOpen]);

  const navLinkClass = (path: string) =>
    `font-nav cursor-pointer text-[15px] transition hover:text-[#F25C19] ${
      isActive(path)
        ? 'font-semibold text-[#F25C19]'
        : 'font-normal text-[#0E2239]'
    }`;

  return (
    <header className="sticky top-0 z-40 w-full border-b border-[#E2E8F0] bg-white/95 backdrop-blur-md">
      <nav
        aria-label="Primary Navigation"
        className="mx-auto flex max-w-[1600px] items-center justify-between gap-3 px-3 py-3.5 sm:px-5 lg:px-6"
      >
        {/* Left: Custom MileHunt Binoculars SVG Logo + Wordmark */}
        <button
          type="button"
          onClick={() => {
            navigate('/');
            setMobileMenuOpen(false);
          }}
          className="shrink-0 cursor-pointer transition hover:opacity-90 focus:outline-none"
        >
          <Logo />
        </button>

        {/* Center: Minimalist Space Grotesk Nav Links */}
        <div className="hidden shrink-0 items-center gap-4 xl:gap-6 lg:flex">
          <button
            type="button"
            onClick={() => navigate('/')}
            className={`${navLinkClass('/')} whitespace-nowrap`}
          >
            Home
          </button>

          <button
            type="button"
            onClick={() => navigate('/jobs')}
            className={`${navLinkClass('/jobs')} whitespace-nowrap`}
          >
            Browse Jobs
          </button>

          {isSeeker && (
            <>
              <button
                type="button"
                onClick={() =>
                  handleProtectedNav(
                    '/saved',
                    'Please log in to view your saved jobs'
                  )
                }
                className={`${navLinkClass('/saved')} inline-flex items-center gap-1.5 whitespace-nowrap`}
              >
                <span>Saved Jobs</span>
                {isAuthenticated && (
                  <span className="rounded-full bg-[#DCE8F2] px-1.5 py-0.5 text-[11px] font-semibold text-[#0E2239]">
                    {savedCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() =>
                  handleProtectedNav(
                    '/applications',
                    'Please log in to view your applications'
                  )
                }
                className={`${navLinkClass('/applications')} inline-flex items-center gap-1.5 whitespace-nowrap`}
              >
                <span>Applications</span>
                {isAuthenticated && (
                  <span
                    key={appsBadgePopKey}
                    className={`rounded-full bg-[#F25C19]/15 px-1.5 py-0.5 text-[11px] font-semibold text-[#F25C19] ${
                      appsBadgePopKey > 0 ? 'badge-pop' : ''
                    }`}
                  >
                    {appsCount}
                  </span>
                )}
              </button>
            </>
          )}

          {isRecruiter && (
            <button
              type="button"
              onClick={() => navigate('/recruiter')}
              className={`${navLinkClass('/recruiter')} whitespace-nowrap`}
            >
              Recruiter
            </button>
          )}

          {isAdmin && (
            <button
              type="button"
              onClick={() => navigate('/admin')}
              className={`${navLinkClass('/admin')} whitespace-nowrap`}
            >
              Admin
            </button>
          )}
        </div>

        {/* Right: Verify + ⌘K Search + Theme + Chat + Bell + Auth Controls */}
        <div className="flex shrink-0 items-center gap-1.5 md:gap-2">
          {isAuthenticated && (
            <>
              {/* Profile completion verification — Desktop */}
              <button
                type="button"
                disabled={isVerified}
                onClick={() => setShowVerificationInfo(true)}
                className={`hidden shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-semibold shadow-sm transition md:inline-flex ${
                  isVerified
                    ? 'cursor-default bg-green-600 text-white'
                    : 'cursor-pointer border border-indigo-200 bg-indigo-50 text-[#4F46E5] hover:bg-indigo-100 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300'
                }`}
              >
                {isVerified ? (
                  <span>✓ Verified</span>
                ) : (
                  <>
                    <ShieldCheck className="h-3.5 w-3.5" />
                    <span>Get Verified</span>
                  </>
                )}
              </button>

              {/* Profile completion verification — Mobile */}
              <button
                type="button"
                disabled={isVerified}
                onClick={() => {
                  setShowVerificationInfo(true);
                  setMobileMenuOpen(false);
                }}
                aria-label={isVerified ? 'Profile verified' : 'Get verified'}
                className={`inline-flex min-h-[32px] shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold shadow-sm transition md:hidden ${
                  isVerified
                    ? 'cursor-default bg-green-600 text-white'
                    : 'cursor-pointer border border-indigo-200 bg-indigo-50 text-[#4F46E5] hover:bg-indigo-100 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300'
                }`}
              >
                {isVerified ? (
                  <span>✓ Verified</span>
                ) : (
                  <>
                    <ShieldCheck className="h-3 w-3" />
                    <span>Get Verified</span>
                  </>
                )}
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setCommandPaletteOpen(true)}
            aria-label="Search jobs"
            className="font-nav inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] p-2 text-xs font-medium text-[#0E2239] transition hover:border-[#0E2239]/30 hover:bg-white md:px-3 md:py-1.5"
            title="Command Palette (⌘K)"
          >
            <Search className="h-4 w-4 text-[#F25C19] md:h-3.5 md:w-3.5" />
            <span className="hidden md:inline">Search</span>
            <kbd className="hidden rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 md:inline">
              ⌘K
            </kbd>
          </button>

          {/* Chat Button with Live Count Badge (PC/tablet — phone uses the bottom bar Chat tab) */}
          <button
            type="button"
            onClick={handleChatNav}
            aria-label={
              livePeopleCount > 0
                ? `Chat (${livePeopleCount} live)`
                : 'Chat'
            }
            title={
              livePeopleCount > 0
                ? `Live Chat (${livePeopleCount} live)`
                : 'Live Chat'
            }
            className={`relative hidden h-9 w-9 cursor-pointer items-center justify-center rounded-full border transition md:flex ${
              isActive('/messages')
                ? 'border-[#F25C19] bg-[#F25C19]/10 text-[#F25C19]'
                : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#0E2239] hover:border-[#0E2239]/30 hover:bg-white dark:border-[#262e3d] dark:bg-[#1b2230] dark:text-slate-100'
            }`}
          >
            <MessageCircle className="h-4 w-4" />
            {livePeopleCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-emerald-500 px-1 text-[10px] leading-none font-bold text-white ring-2 ring-white dark:ring-[#161b26]">
                {livePeopleCount > 99 ? '99+' : livePeopleCount}
              </span>
            )}
          </button>

          {/* Notification Bell Icon + Popover (PC/tablet — phone uses the bottom bar bell) */}
          <div className="relative hidden md:block">
            <button
              type="button"
              data-notif-trigger="true"
              onClick={toggleNotifications}
              aria-label={
                unreadCount > 0
                  ? `Notifications (${unreadCount} unread)`
                  : 'Notifications'
              }
              aria-expanded={isNotificationsOpen}
              title="Status & Updates"
              className={`relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border transition ${
                isNotificationsOpen
                  ? 'border-[#F25C19] bg-[#F25C19]/10 text-[#F25C19]'
                  : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#0E2239] hover:border-[#0E2239]/30 hover:bg-white'
              }`}
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#F25C19] px-1 text-[10px] leading-none font-bold text-white ring-2 ring-white dark:ring-[#161b26]">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>
            <NotificationsDropdown />
          </div>

          {/* Locked Role Pill + User Profile + Logout (when logged in, tablet/desktop only) */}
          {isAuthenticated && user ? (
            <div className="hidden items-center gap-2 md:flex">
              {user.role !== 'seeker' && (
                <span
                  className={`font-nav hidden rounded-full px-3 py-1 text-xs font-semibold xl:inline-flex ${getRolePillClasses(
                    user.role
                  )}`}
                  title="Role is locked to your signed-in account"
                >
                  {getRoleLabel(user.role)}
                </span>
              )}

              <div className="relative" ref={profileMenuRef}>
                <button
                  type="button"
                  onClick={() => setProfileMenuOpen((open) => !open)}
                  aria-label={profileMenuOpen ? 'Close profile menu' : 'Open profile menu'}
                  aria-expanded={profileMenuOpen}
                  aria-controls="profile-menu"
                  title="Profile options"
                  className="flex cursor-pointer items-center gap-2 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] py-1 pr-2.5 pl-1 transition hover:border-[#F25C19]"
                >
                  <UserAvatar
                    user={{ id: user.id, name: user.name, avatarUrl: user.avatarUrl || profile.avatarUrl || profile.photoUrl }}
                    size="sm"
                    className="ring-1 ring-slate-200"
                    alt={user.name}
                  />
                  <div className="hidden text-left md:block">
                    <p className="max-w-[110px] truncate text-xs font-bold text-[#0E2239]">
                      {user.name}
                    </p>
                  </div>
                  {user.role !== 'seeker' && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold xl:hidden ${getRolePillClasses(
                        user.role
                      )}`}
                    >
                      {getRoleLabel(user.role)}
                    </span>
                  )}
                </button>

                {profileMenuOpen && (
                  <div
                    id="profile-menu"
                    role="group"
                    aria-label="Profile options"
                    className="absolute right-0 top-full z-[60] mt-2 w-56 rounded-2xl border border-[#E2E8F0] bg-white p-2 shadow-xl dark:border-[#262e3d] dark:bg-[#161b26]"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        navigate('/profile');
                      }}
                      className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-left text-sm font-medium text-[#0E2239] transition hover:bg-[#F8FAFC] dark:text-slate-100 dark:hover:bg-[#1f2736]"
                    >
                      <User className="h-4 w-4 text-slate-500 dark:text-slate-400" />
                      <span>View profile</span>
                    </button>
                    <button
                      type="button"
                      onClick={toggleTheme}
                      aria-pressed={isDark}
                      className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-left text-sm font-medium text-[#0E2239] transition hover:bg-[#F8FAFC] dark:text-slate-100 dark:hover:bg-[#1f2736]"
                    >
                      {isDark ? (
                        <Sun className="h-4 w-4 text-amber-400" />
                      ) : (
                        <Moon className="h-4 w-4 text-slate-500 dark:text-slate-400" />
                      )}
                      <span>Dark mode</span>
                      <span
                        className={`ml-auto inline-flex h-5 w-9 items-center rounded-full p-0.5 transition-colors ${
                          isDark ? 'bg-[#F25C19]' : 'bg-slate-200 dark:bg-slate-700'
                        }`}
                      >
                        <span
                          className={`h-4 w-4 rounded-full bg-white shadow transition-transform ${
                            isDark ? 'translate-x-4' : ''
                          }`}
                        />
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        onReportBug?.();
                      }}
                      className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-left text-sm font-medium text-[#0E2239] transition hover:bg-[#F8FAFC] dark:text-slate-100 dark:hover:bg-[#1f2736]"
                    >
                      <Bug className="h-4 w-4 text-slate-500 dark:text-slate-400" />
                      <span>Report a bug</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleLogout()}
                      className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-left text-sm font-medium text-rose-700 transition hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-500/10"
                    >
                      <LogOut className="h-4 w-4" />
                      <span>Log out</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="hidden items-center gap-2 md:flex">
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="font-nav cursor-pointer rounded-full border border-[#E2E8F0] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#0E2239] transition hover:border-[#0E2239]"
              >
                Log in
              </button>
              <button
                type="button"
                onClick={() => navigate('/register')}
                className="btn-orange font-nav cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold shadow-xs transition active:scale-[0.98]"
              >
                Sign up
              </button>
            </div>
          )}

          {/* Mobile & Tablet Menu Button (right of Search; hidden on desktop >=1024px) */}
          <button
            type="button"
            onClick={toggleMobileMenu}
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileMenuOpen}
            className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border transition lg:hidden ${
              mobileMenuOpen
                ? 'border-[#F25C19] bg-[#F25C19]/10 text-[#F25C19]'
                : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#0E2239] hover:border-[#0E2239]/30 hover:bg-white'
            }`}
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </button>
        </div>
      </nav>

      {/* Tablet Dropdown Menu (phones use the slide-up sheet in MobileBottomNav) */}
      {mobileMenuOpen && (
        <div className="hidden border-t border-[#E2E8F0] bg-white px-4 py-3 md:block lg:hidden animate-fade-up">
          {isAuthenticated && user && (
            <div className="mb-3 flex items-center justify-between rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5">
              <button
                type="button"
                onClick={() => {
                  navigate('/profile');
                  setMobileMenuOpen(false);
                }}
                className="flex cursor-pointer items-center gap-2.5 text-left"
              >
                <UserAvatar
                  user={{ id: user.id, name: user.name, avatarUrl: user.avatarUrl || profile.avatarUrl || profile.photoUrl }}
                  size="sm"
                  className="ring-1 ring-slate-200"
                  alt={user.name}
                />
                <div>
                  <p className="text-xs font-bold text-[#0E2239]">{user.name}</p>
                  {user.role !== 'seeker' && (
                    <span
                      className={`mt-0.5 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${getRolePillClasses(
                        user.role
                      )}`}
                    >
                      {getRoleLabel(user.role)}
                    </span>
                  )}
                </div>
              </button>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Log out</span>
              </button>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                navigate('/');
                setMobileMenuOpen(false);
              }}
              className="font-nav rounded-xl bg-[#F8FAFC] px-3.5 py-2.5 text-left text-sm text-[#0E2239]"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => {
                navigate('/jobs');
                setMobileMenuOpen(false);
              }}
              className="font-nav rounded-xl bg-[#F8FAFC] px-3.5 py-2.5 text-left text-sm text-[#0E2239]"
            >
              Browse Jobs
            </button>
            {isSeeker && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    handleProtectedNav(
                      '/saved',
                      'Please log in to view your saved jobs'
                    )
                  }
                  className="font-nav rounded-xl bg-[#F8FAFC] px-3.5 py-2.5 text-left text-sm text-[#0E2239]"
                >
                  Saved Jobs
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleProtectedNav(
                      '/applications',
                      'Please log in to view your applications'
                    )
                  }
                  className="font-nav rounded-xl bg-[#F8FAFC] px-3.5 py-2.5 text-left text-sm text-[#0E2239]"
                >
                  Applications
                </button>
              </>
            )}
            {isRecruiter && (
              <button
                type="button"
                onClick={() => {
                  navigate('/recruiter');
                  setMobileMenuOpen(false);
                }}
                className="font-nav rounded-xl bg-[#0E2239] px-3.5 py-2.5 text-left text-sm font-semibold text-white"
              >
                Recruiter Dashboard
              </button>
            )}
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  navigate('/admin');
                  setMobileMenuOpen(false);
                }}
                className="font-nav rounded-xl bg-emerald-600 px-3.5 py-2.5 text-left text-sm font-semibold text-white"
              >
                Admin Panel
              </button>
            )}
            <button
              type="button"
              onClick={handleChatNav}
              className="font-nav flex items-center justify-between rounded-xl bg-[#F8FAFC] px-3.5 py-2.5 text-left text-sm text-[#0E2239]"
            >
              <span>Live Chat</span>
              {livePeopleCount > 0 && (
                <span className="rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] font-bold text-white">
                  {livePeopleCount} live
                </span>
              )}
            </button>
          </div>

          {!isAuthenticated && (
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  navigate('/login');
                  setMobileMenuOpen(false);
                }}
                className="font-nav rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-center text-sm font-semibold text-[#0E2239]"
              >
                Log in
              </button>
              <button
                type="button"
                onClick={() => {
                  navigate('/register');
                  setMobileMenuOpen(false);
                }}
                className="btn-orange font-nav rounded-xl px-3.5 py-2.5 text-center text-sm font-semibold"
              >
                Sign up
              </button>
            </div>
          )}
        </div>
      )}

      {showVerificationInfo && createPortal(
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-[#0E2239]/45 px-4 py-6 backdrop-blur-sm"
          onClick={() => setShowVerificationInfo(false)}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="verification-info-title"
            className="my-auto max-h-[calc(100dvh-3rem)] w-full max-w-md overflow-y-auto rounded-3xl border border-[#E2E8F0] bg-white p-6 shadow-2xl sm:p-7"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <h2 id="verification-info-title" className="text-xl font-bold text-[#0E2239]">
                  Get your profile verified
                </h2>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  Complete at least 95% of your profile and verification will happen automatically.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close verification details"
                onClick={() => setShowVerificationInfo(false)}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-6 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <div className="flex items-center justify-between text-sm font-semibold text-[#0E2239]">
                <span>Profile completion</span>
                <span>{profileCompletion}%</span>
              </div>
              <div
                role="progressbar"
                aria-label="Profile completion"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={profileCompletion}
                className="mt-3 h-2.5 overflow-hidden rounded-full bg-slate-200"
              >
                <div
                  className="h-full rounded-full bg-[#F25C19] transition-all"
                  style={{ width: `${profileCompletion}%` }}
                />
              </div>
              <p className="mt-2 text-xs text-slate-500">
                {profileCompletion >= 95
                  ? 'You have reached the 95% requirement. Your verification will update automatically.'
                  : `${95 - profileCompletion}% more to reach the verification requirement.`}
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setShowVerificationInfo(false);
                navigate('/profile');
              }}
              className="mt-5 inline-flex w-full items-center justify-center rounded-full bg-[#F25C19] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#E84F12]"
            >
              Complete profile to reach 95%
            </button>
          </section>
        </div>,
        document.body
      )}

    </header>
  );
}
