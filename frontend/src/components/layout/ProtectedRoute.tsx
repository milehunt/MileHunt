import { useEffect, type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import { Navigate, useLocation } from 'react-router-dom';
import { useMileHuntStore } from '../../store/useMileHuntStore';
import type { UserRole } from '../../types';

interface ProtectedRouteProps {
  children: ReactNode;
  requiredRole?: UserRole;
  allowedRoles?: UserRole[];
  authToastMessage?: string;
}

export function ProtectedRoute({
  children,
  requiredRole,
  allowedRoles,
  authToastMessage = 'Please log in to access this page.',
}: ProtectedRouteProps) {
  const location = useLocation();
  const isAuthenticated = useMileHuntStore((s) => s.isAuthenticated);
  const authInitialized = useMileHuntStore((s) => s.authInitialized);
  const user = useMileHuntStore((s) => s.user);
  const showToast = useMileHuntStore((s) => s.showToast);

  const roles = allowedRoles ?? (requiredRole ? [requiredRole] : undefined);
  const waitingForSession = !authInitialized;
  const needsAuth = !waitingForSession && (!isAuthenticated || !user);
  const wrongRole = Boolean(
    !waitingForSession && !needsAuth && roles && user && !roles.includes(user.role)
  );

  const roleErrorMessage =
    roles?.length === 1 && roles[0] === 'admin'
      ? 'Admin access required'
      : roles?.length === 1 && roles[0] === 'seeker'
        ? 'Job seeker access required'
        : 'Recruiter access required';

  useEffect(() => {
    if (needsAuth) {
      showToast(authToastMessage, 'error');
    } else if (wrongRole) {
      showToast(roleErrorMessage, 'error');
    }
  }, [needsAuth, wrongRole, authToastMessage, roleErrorMessage, showToast]);

  if (waitingForSession) {
    return (
      <div className="flex flex-1 items-center justify-center px-4 py-20">
        <div className="flex flex-col items-center gap-3 text-center">
          <Loader2 className="h-8 w-8 animate-spin text-[#F25C19]" />
          <p className="text-xs font-semibold text-slate-500">
            Checking session...
          </p>
        </div>
      </div>
    );
  }

  if (needsAuth) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (wrongRole) {
    return <Navigate to={roles?.includes('admin') ? '/' : '/jobs'} replace />;
  }

  return <>{children}</>;
}
