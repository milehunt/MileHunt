import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { ProtectedRoute } from '../components/layout/ProtectedRoute';
import { useMileHuntStore } from '../store/useMileHuntStore';

function renderWithRoutes(initialPath: string) {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <Routes>
        <Route path="/" element={<div>Home Page</div>} />
        <Route path="/jobs" element={<div>Jobs Page</div>} />
        <Route path="/login" element={<div>Login Page</div>} />
        <Route
          path="/saved"
          element={
            <ProtectedRoute>
              <div>Saved Jobs Content</div>
            </ProtectedRoute>
          }
        />
        <Route
          path="/recruiter"
          element={
            <ProtectedRoute allowedRoles={['recruiter']}>
              <div>Recruiter Dashboard Content</div>
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin"
          element={
            <ProtectedRoute allowedRoles={['admin']}>
              <div>Admin Dashboard Content</div>
            </ProtectedRoute>
          }
        />
      </Routes>
    </MemoryRouter>
  );
}

describe('ProtectedRoute', () => {
  beforeEach(() => {
    useMileHuntStore.setState({
      user: null,
      isAuthenticated: false,
      authInitialized: true,
      authLoading: false,
      toast: null,
    });
  });

  it('waits while session restore is pending instead of redirecting early', () => {
    useMileHuntStore.setState({ authInitialized: false, authLoading: true });
    renderWithRoutes('/saved');
    expect(screen.getByText('Checking session...')).toBeInTheDocument();
    expect(screen.queryByText('Login Page')).not.toBeInTheDocument();
  });

  it('redirects unauthenticated users to /login after session check completes', () => {
    renderWithRoutes('/saved');
    expect(screen.getByText('Login Page')).toBeInTheDocument();
  });

  it('renders protected content for authenticated seekers', () => {
    useMileHuntStore.setState({
      isAuthenticated: true,
      user: {
        id: 'u1',
        name: 'Seeker',
        email: 'seeker@milehunt.in',
        role: 'seeker',
      },
    });
    renderWithRoutes('/saved');
    expect(screen.getByText('Saved Jobs Content')).toBeInTheDocument();
  });

  it('blocks seekers from recruiter-only routes and redirects to /jobs', () => {
    useMileHuntStore.setState({
      isAuthenticated: true,
      user: {
        id: 'u1',
        name: 'Seeker',
        email: 'seeker@milehunt.in',
        role: 'seeker',
      },
    });
    renderWithRoutes('/recruiter');
    expect(screen.getByText('Jobs Page')).toBeInTheDocument();
  });

  it('blocks non-admin users from admin-only routes and redirects to /', () => {
    useMileHuntStore.setState({
      isAuthenticated: true,
      user: {
        id: 'u2',
        name: 'Recruiter',
        email: 'recruiter@milehunt.in',
        role: 'recruiter',
      },
    });
    renderWithRoutes('/admin');
    expect(screen.getByText('Home Page')).toBeInTheDocument();
  });

  it('allows recruiters and admins to access their respective routes', () => {
    useMileHuntStore.setState({
      isAuthenticated: true,
      user: {
        id: 'u2',
        name: 'Recruiter',
        email: 'recruiter@milehunt.in',
        role: 'recruiter',
      },
    });
    const { unmount } = renderWithRoutes('/recruiter');
    expect(screen.getByText('Recruiter Dashboard Content')).toBeInTheDocument();
    unmount();

    useMileHuntStore.setState({
      isAuthenticated: true,
      user: {
        id: 'a1',
        name: 'Admin',
        email: 'admin@milehunt.in',
        role: 'admin',
      },
    });
    renderWithRoutes('/admin');
    expect(screen.getByText('Admin Dashboard Content')).toBeInTheDocument();
  });
});
