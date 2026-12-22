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
    localStorage.clear();
    useMileHuntStore.getState().logout();
  });

  it('redirects unauthenticated users to /login', () => {
    renderWithRoutes('/saved');
    expect(screen.getByText('Login Page')).toBeInTheDocument();
  });

  it('renders protected content for authenticated seekers', async () => {
    await useMileHuntStore.getState().login({
      email: 'seeker@milehunt.in',
      password: 'Demo@1234',
    });

    renderWithRoutes('/saved');
    expect(screen.getByText('Saved Jobs Content')).toBeInTheDocument();
  });

  it('blocks seekers from recruiter-only routes and redirects to /jobs', async () => {
    await useMileHuntStore.getState().login({
      email: 'seeker@milehunt.in',
      password: 'Demo@1234',
    });

    renderWithRoutes('/recruiter');
    expect(screen.getByText('Jobs Page')).toBeInTheDocument();
  });

  it('blocks non-admin users from admin-only routes and redirects to /', async () => {
    await useMileHuntStore.getState().login({
      email: 'recruiter@milehunt.in',
      password: 'Demo@1234',
    });

    renderWithRoutes('/admin');
    expect(screen.getByText('Home Page')).toBeInTheDocument();
  });

  it('allows recruiters and admins to access their respective routes', async () => {
    await useMileHuntStore.getState().login({
      email: 'recruiter@milehunt.in',
      password: 'Demo@1234',
    });
    const { unmount } = renderWithRoutes('/recruiter');
    expect(screen.getByText('Recruiter Dashboard Content')).toBeInTheDocument();
    unmount();

    await useMileHuntStore.getState().login({
      email: 'admin@milehunt.in',
      password: 'Demo@1234',
    });
    renderWithRoutes('/admin');
    expect(screen.getByText('Admin Dashboard Content')).toBeInTheDocument();
  });
});
