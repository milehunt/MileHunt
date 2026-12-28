import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Loader2, RotateCw } from 'lucide-react';
import { ConfettiCanvas } from './components/common/ConfettiCanvas';
import { ToastContainer } from './components/common/ToastContainer';
import { api } from './lib/api';
import { CompareDock } from './components/jobs/CompareDock';
import { CompareModal } from './components/jobs/CompareModal';
import { JobDrawer } from './components/jobs/JobDrawer';
import { Footer } from './components/layout/Footer';
import { MobileBottomNav } from './components/layout/MobileBottomNav';
import { Navbar } from './components/layout/Navbar';
import { NotificationsSheet } from './components/layout/NotificationsPopover';
import { ReportBugFab } from './components/layout/ReportBugFab';
import { ProtectedRoute } from './components/layout/ProtectedRoute';
import { ChooseRoleModal } from './components/modals/ChooseRoleModal';
import { CommandPaletteModal } from './components/modals/CommandPaletteModal';
import { PostJobModal } from './components/modals/PostJobModal';
import { ReportBugModal } from './components/modals/ReportBugModal';
import { StatsModal } from './components/modals/StatsModal';
import { useMileHuntStore } from './store/useMileHuntStore';

const HomePage = lazy(() =>
  import('./pages/HomePage').then((m) => ({ default: m.HomePage }))
);
const JobsPage = lazy(() =>
  import('./pages/JobsPage').then((m) => ({ default: m.JobsPage }))
);
const SavedJobsPage = lazy(() =>
  import('./pages/SavedJobsPage').then((m) => ({ default: m.SavedJobsPage }))
);
const ApplicationsPage = lazy(() =>
  import('./pages/ApplicationsPage').then((m) => ({
    default: m.ApplicationsPage,
  }))
);
const InterviewRoomPage = lazy(() =>
  import('./pages/InterviewRoomPage').then((m) => ({ default: m.InterviewRoomPage }))
);
const MessagesPage = lazy(() =>
  import('./pages/MessagesPage').then((m) => ({ default: m.MessagesPage }))
);
const ProfilePage = lazy(() =>
  import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage }))
);
const PublicMemberProfilePage = lazy(() =>
  import('./pages/PublicMemberProfilePage').then((m) => ({ default: m.PublicMemberProfilePage }))
);
const RecruiterDashboardPage = lazy(() =>
  import('./pages/RecruiterDashboardPage').then((m) => ({
    default: m.RecruiterDashboardPage,
  }))
);
const RecruiterApplicantsPage = lazy(() =>
  import('./pages/RecruiterApplicantsPage').then((m) => ({
    default: m.RecruiterApplicantsPage,
  }))
);
const AdminDashboardPage = lazy(() =>
  import('./pages/AdminDashboardPage').then((m) => ({
    default: m.AdminDashboardPage,
  }))
);
const LoginPage = lazy(() =>
  import('./pages/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const RegisterPage = lazy(() =>
  import('./pages/RegisterPage').then((m) => ({ default: m.RegisterPage }))
);
const ForgotPasswordPage = lazy(() =>
  import('./pages/ForgotPasswordPage').then((m) => ({
    default: m.ForgotPasswordPage,
  }))
);
const ResetPasswordPage = lazy(() =>
  import('./pages/ResetPasswordPage').then((m) => ({
    default: m.ResetPasswordPage,
  }))
);
const AboutPage = lazy(() =>
  import('./pages/AboutPage').then((m) => ({ default: m.AboutPage }))
);
const ContactPage = lazy(() =>
  import('./pages/ContactPage').then((m) => ({ default: m.ContactPage }))
);
const PrivacyPolicyPage = lazy(() =>
  import('./pages/PrivacyPolicyPage').then((m) => ({
    default: m.PrivacyPolicyPage,
  }))
);
const TermsPage = lazy(() =>
  import('./pages/TermsPage').then((m) => ({ default: m.TermsPage }))
);
const RefundPolicyPage = lazy(() =>
  import('./pages/RefundPolicyPage').then((m) => ({
    default: m.RefundPolicyPage,
  }))
);
const NotFoundPage = lazy(() =>
  import('./pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage }))
);

function RouteLoadingFallback() {
  return (
    <div className="flex flex-1 items-center justify-center px-4 py-20">
      <div className="flex flex-col items-center gap-3 text-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#F25C19]" />
        <p className="text-xs font-semibold text-slate-500">
          Loading page...
        </p>
      </div>
    </div>
  );
}

const AUTH_ROUTES = ['/login', '/register', '/forgot-password', '/reset-password'];

function AppShell() {
  const { pathname } = useLocation();
  const isAuthPage = AUTH_ROUTES.includes(pathname);
  const isMessagesPage = pathname === '/messages';
  const isInterviewPage = pathname.startsWith('/interview/');
  const isAdminRoute = pathname === '/admin' || pathname.startsWith('/admin/');
  const [reportBugOpen, setReportBugOpen] = useState(false);
  const openReportBug = useCallback(() => setReportBugOpen(true), []);
  const closeReportBug = useCallback(() => setReportBugOpen(false), []);

  const closeJobDrawer = useMileHuntStore((s) => s.closeJobDrawer);
  const closeStatsModal = useMileHuntStore((s) => s.closeStatsModal);
  const setCompareModalOpen = useMileHuntStore((s) => s.setCompareModalOpen);
  const setCommandPaletteOpen = useMileHuntStore((s) => s.setCommandPaletteOpen);
  const setPostJobModalOpen = useMileHuntStore((s) => s.setPostJobModalOpen);
  const setMobileMenuOpen = useMileHuntStore((s) => s.setMobileMenuOpen);
  const setNotificationsOpen = useMileHuntStore((s) => s.setNotificationsOpen);
  const platformSettings = useMileHuntStore((s) => s.platformSettings);
  const user = useMileHuntStore((s) => s.user);
  const authInitialized = useMileHuntStore((s) => s.authInitialized);
  const authLoading = useMileHuntStore((s) => s.authLoading);
  const authRestoreError = useMileHuntStore((s) => s.authRestoreError);
  const theme = useMileHuntStore((s) => s.theme);
  const restoreSession = useMileHuntStore((s) => s.restoreSession);
  const fetchPublicConfig = useMileHuntStore((s) => s.fetchPublicConfig);
  const fetchLiveStats = useMileHuntStore((s) => s.fetchLiveStats);
  const fetchJobs = useMileHuntStore((s) => s.fetchJobs);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    void restoreSession();
    void fetchPublicConfig();
    void fetchLiveStats();
    if (pathname !== '/jobs') {
      void fetchJobs();
    }
  }, [restoreSession, fetchPublicConfig, fetchLiveStats, fetchJobs]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    try {
      const visitorStorageKey = 'milehunt-visitor-id';
      let visitorId = window.localStorage.getItem(visitorStorageKey);
      if (!visitorId) {
        visitorId = window.crypto.randomUUID();
        window.localStorage.setItem(visitorStorageKey, visitorId);
      }
      void api.post('/api/stats/visitors', { visitorId }).catch(() => undefined);
    } catch {
      // Visitor tracking is optional when browser storage is unavailable.
    }
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setMobileMenuOpen(false);
    setNotificationsOpen(false);
  }, [pathname, setMobileMenuOpen, setNotificationsOpen]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen(true);
        return;
      }
      if (e.key === 'Escape') {
        closeJobDrawer();
        closeStatsModal();
        setCompareModalOpen(false);
        setCommandPaletteOpen(false);
        setPostJobModalOpen(false);
        setMobileMenuOpen(false);
        setNotificationsOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [
    closeJobDrawer,
    closeStatsModal,
    setCompareModalOpen,
    setCommandPaletteOpen,
    setPostJobModalOpen,
    setMobileMenuOpen,
    setNotificationsOpen,
  ]);

  if (!authInitialized) {
    return (
      <main className="flex min-h-screen items-center justify-center px-4">
        <div className="flex max-w-sm flex-col items-center gap-3 text-center">
          {authLoading ? (
            <Loader2 className="h-8 w-8 animate-spin text-[#F25C19]" />
          ) : (
            <RotateCw className="h-8 w-8 text-[#F25C19]" />
          )}
          <p
            role={authRestoreError ? 'alert' : 'status'}
            className="text-sm font-semibold text-slate-600"
          >
            {authRestoreError ?? 'Checking your sign-in status...'}
          </p>
          {authRestoreError && (
            <button
              type="button"
              onClick={() => void restoreSession()}
              disabled={authLoading}
              className="rounded-xl bg-[#F25C19] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              Retry
            </button>
          )}
        </div>
      </main>
    );
  }

  return (
    <div
      className={`flex min-h-screen w-full flex-col ${
        !isAuthPage && !isInterviewPage ? 'pb-24 md:pb-0' : ''
      } ${isMessagesPage ? 'md:h-dvh md:overflow-hidden' : ''}`}
    >
      <ConfettiCanvas />
      {!isAuthPage && platformSettings.announcementBanner && (
        <div className="bg-[#0E2239] px-4 py-2 text-center text-xs font-medium text-white">
          <span className="font-semibold text-[#FF6B1A]">Notice: </span>
          {platformSettings.announcementBanner}
        </div>
      )}
      {!isAuthPage && platformSettings.maintenanceMode && (
        <div className="bg-amber-50 px-4 py-2 text-center text-xs font-semibold text-amber-800 border-b border-amber-200">
          {user?.role === 'admin'
            ? 'Scheduled maintenance mode is currently active (Admin preview).'
            : 'Scheduled maintenance is underway — some actions may be temporarily unavailable.'}
        </div>
      )}
      {!isAuthPage && !isInterviewPage && (
        <Navbar onReportBug={openReportBug} />
      )}

      <Suspense fallback={<RouteLoadingFallback />}>
        <Routes>
          <Route path="/" element={<Navigate to="/home" replace />} />
          <Route path="/home" element={<HomePage />} />
          <Route path="/jobs" element={<JobsPage />} />
          <Route path="/members/:memberId" element={<PublicMemberProfilePage />} />
          <Route path="/interview/:applicationId" element={<ProtectedRoute authToastMessage="Log in with the account connected to this interview to join"><InterviewRoomPage /></ProtectedRoute>} />
          <Route
            path="/saved"
            element={
              <ProtectedRoute
                allowedRoles={['seeker']}
                authToastMessage="Please log in as a job seeker to view your saved jobs"
              >
                <SavedJobsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/applications"
            element={
              <ProtectedRoute
                allowedRoles={['seeker']}
                authToastMessage="Please log in as a job seeker to view your applications"
              >
                <ApplicationsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/messages"
            element={
              <ProtectedRoute authToastMessage="Please log in to access Chat">
                <MessagesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute authToastMessage="Please log in to view your profile">
                <ProfilePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/recruiter"
            element={
              <ProtectedRoute
                allowedRoles={['recruiter']}
                authToastMessage="Please log in as a Recruiter to access Recruiter Mode"
              >
                <RecruiterDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/recruiter/applicants"
            element={
              <ProtectedRoute
                allowedRoles={['recruiter']}
                authToastMessage="Please log in as a Recruiter to review applicants"
              >
                <RecruiterApplicantsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/*"
            element={
              <ProtectedRoute
                allowedRoles={['admin', 'employee']}
                authToastMessage="Admin access required"
              >
                <AdminDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/privacy" element={<PrivacyPolicyPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/refund" element={<RefundPolicyPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>

      {!isAuthPage && !isInterviewPage && (
        <div className={isMessagesPage ? 'md:hidden' : undefined}>
          <Footer />
        </div>
      )}
      {!isAuthPage && !isInterviewPage && <NotificationsSheet />}
      {!isAuthPage && !isInterviewPage && <MobileBottomNav />}
      {!isAdminRoute && (
        <ReportBugFab
          isOpen={reportBugOpen}
          isAuthenticated={Boolean(user)}
          onOpen={openReportBug}
        />
      )}
      {reportBugOpen && user && (
        <ReportBugModal onClose={closeReportBug} />
      )}
      {(pathname === '/jobs' || pathname === '/saved') && <CompareDock />}
      <CompareModal />
      <CommandPaletteModal />
      <PostJobModal />
      <JobDrawer />
      <StatsModal />
      <ChooseRoleModal />
      <ToastContainer />
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AppShell />
    </BrowserRouter>
  );
}

export default App;
