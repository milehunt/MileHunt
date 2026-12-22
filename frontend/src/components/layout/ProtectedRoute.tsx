import { useEffect, type ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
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
  const isAuthenticated = useMileHuntStore((s) => s.isAuthenticated);
  const user = useMileHuntStore((s) => s.user);
  const showToast = useMileHuntStore((s) => s.showToast);

  const roles = allowedRoles ?? (requiredRole ? [requiredRole] : undefined);
  const needsAuth = !isAuthenticated || !user;
  const wrongRole = Boolean(
    !needsAuth && roles && user && !roles.includes(user.role)
  );

  const roleErrorMessage =
    roles?.length === 1 && roles[0] === 'admin'
      ? 'Admin access required'
      : 'Recruiter access required';

  useEffect(() => {
    if (needsAuth) {
      showToast(authToastMessage, 'error');
    } else if (wrongRole) {
      showToast(roleErrorMessage, 'error');
    }
  }, [needsAuth, wrongRole, authToastMessage, roleErrorMessage, showToast]);

  if (needsAuth) {
    return <Navigate to="/login" replace />;
  }

  if (wrongRole) {
    return <Navigate to={roles?.includes('admin') ? '/' : '/jobs'} replace />;
  }

  return <>{children}</>;
}
