import { useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { ConfettiCanvas } from './components/common/ConfettiCanvas';
import { ToastContainer } from './components/common/ToastContainer';
import { CompareDock } from './components/jobs/CompareDock';
import { CompareModal } from './components/jobs/CompareModal';
import { JobDrawer } from './components/jobs/JobDrawer';
import { Footer } from './components/layout/Footer';
import { Navbar } from './components/layout/Navbar';
import { ProtectedRoute } from './components/layout/ProtectedRoute';
import { CommandPaletteModal } from './components/modals/CommandPaletteModal';
import { PlansModal } from './components/modals/PlansModal';
import { PostJobModal } from './components/modals/PostJobModal';
import { StatsModal } from './components/modals/StatsModal';
import { AboutPage } from './pages/AboutPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { ApplicationsPage } from './pages/ApplicationsPage';
import { ContactPage } from './pages/ContactPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { HomePage } from './pages/HomePage';
import { JobsPage } from './pages/JobsPage';
import { LoginPage } from './pages/LoginPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { PrivacyPolicyPage } from './pages/PrivacyPolicyPage';
import { ProfilePage } from './pages/ProfilePage';
import { RecruiterDashboardPage } from './pages/RecruiterDashboardPage';
import { RefundPolicyPage } from './pages/RefundPolicyPage';
import { RegisterPage } from './pages/RegisterPage';
import { SavedJobsPage } from './pages/SavedJobsPage';
import { TermsPage } from './pages/TermsPage';
import { useMileHuntStore } from './store/useMileHuntStore';

const AUTH_ROUTES = ['/login', '/register', '/forgot-password'];

function AppShell() {
  const { pathname } = useLocation();
  const isAuthPage = AUTH_ROUTES.includes(pathname);

  const closeJobDrawer = useMileHuntStore((s) => s.closeJobDrawer);
  const closeStatsModal = useMileHuntStore((s) => s.closeStatsModal);
  const setPlansModalOpen = useMileHuntStore((s) => s.setPlansModalOpen);
  const setCompareModalOpen = useMileHuntStore((s) => s.setCompareModalOpen);
  const setCommandPaletteOpen = useMileHuntStore((s) => s.setCommandPaletteOpen);
  const setPostJobModalOpen = useMileHuntStore((s) => s.setPostJobModalOpen);
  const platformSettings = useMileHuntStore((s) => s.platformSettings);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [pathname]);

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
        setPlansModalOpen(false);
        setCompareModalOpen(false);
        setCommandPaletteOpen(false);
        setPostJobModalOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [
    closeJobDrawer,
    closeStatsModal,
    setPlansModalOpen,
    setCompareModalOpen,
    setCommandPaletteOpen,
    setPostJobModalOpen,
  ]);

  return (
    <div className="flex min-h-screen w-full flex-col">
      <ConfettiCanvas />
      {!isAuthPage && platformSettings.announcementBanner && (
        <div className="bg-[#0E2239] px-4 py-2 text-center text-xs font-medium text-white">
          <span className="font-semibold text-[#FF6B1A]">Notice: </span>
          {platformSettings.announcementBanner}
        </div>
      )}
      {!isAuthPage && platformSettings.maintenanceMode && (
        <div className="bg-amber-50 px-4 py-2 text-center text-xs font-semibold text-amber-800 border-b border-amber-200">
          Scheduled maintenance mode is currently active (Admin preview).
        </div>
      )}
      {!isAuthPage && <Navbar />}

      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/jobs" element={<JobsPage />} />
        <Route
          path="/saved"
          element={
            <ProtectedRoute authToastMessage="Please log in to view your saved jobs">
              <SavedJobsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/applications"
          element={
            <ProtectedRoute authToastMessage="Please log in to view your applications">
              <ApplicationsPage />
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
          path="/admin"
          element={
            <ProtectedRoute
              allowedRoles={['admin']}
              authToastMessage="Admin access required"
            >
              <AdminDashboardPage />
            </ProtectedRoute>
          }
        />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/privacy" element={<PrivacyPolicyPage />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route path="/refund" element={<RefundPolicyPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>

      {!isAuthPage && <Footer />}
      {!isAuthPage && <CompareDock />}
      <CompareModal />
      <CommandPaletteModal />
      <PostJobModal />
      <JobDrawer />
      <StatsModal />
      <PlansModal />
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
