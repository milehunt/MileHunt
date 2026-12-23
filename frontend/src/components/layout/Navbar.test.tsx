import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Navbar } from './Navbar';
import { useMileHuntStore } from '../../store/useMileHuntStore';

function renderNavbar(initialPath = '/', onReportBug = vi.fn()) {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <NavbarWithPath onReportBug={onReportBug} />
    </MemoryRouter>
  );
}

function NavbarWithPath({ onReportBug }: { onReportBug: () => void }) {
  const { pathname } = useLocation();
  return (
    <>
      <Navbar onReportBug={onReportBug} />
      <output data-testid="current-path">{pathname}</output>
    </>
  );
}

describe('Navbar profile menu', () => {
  beforeEach(() => {
    useMileHuntStore.setState({
      user: {
        id: 'admin-1',
        name: 'MileHunt Admin',
        email: 'admin@milehunt.in',
        role: 'admin',
        verified: true,
      },
      isAuthenticated: true,
      theme: 'light',
      fetchChatPeople: vi.fn().mockResolvedValue(undefined),
      logout: vi.fn().mockResolvedValue(undefined),
    });
  });

  afterEach(() => {
    cleanup();
  });

  it('opens the profile menu in the requested order and toggles dark mode', () => {
    renderNavbar();

    fireEvent.click(screen.getByRole('button', { name: 'Open profile menu' }));
    const menu = screen.getByRole('group', { name: 'Profile options' });
    const labels = Array.from(menu.querySelectorAll('button')).map((button) =>
      button.textContent?.trim().replace(/\s+/g, ' ')
    );
    expect(labels).toEqual([
      'View profile',
      'Dark mode',
      'Report a bug',
      'Log out',
    ]);

    const darkModeButton = screen.getByRole('button', { name: 'Dark mode' });
    fireEvent.click(darkModeButton);
    expect(useMileHuntStore.getState().theme).toBe('dark');
    expect(darkModeButton).toHaveAttribute('aria-pressed', 'true');
  });

  it('closes the profile menu and opens the bug report modal', () => {
    const onReportBug = vi.fn();
    renderNavbar('/', onReportBug);

    fireEvent.click(screen.getByRole('button', { name: 'Open profile menu' }));
    fireEvent.click(screen.getByRole('button', { name: 'Report a bug' }));

    expect(onReportBug).toHaveBeenCalledOnce();
    expect(
      screen.queryByRole('group', { name: 'Profile options' })
    ).not.toBeInTheDocument();
  });

  it('navigates to profile and logs out from the dropdown', async () => {
    renderNavbar('/admin');
    fireEvent.click(screen.getByRole('button', { name: 'Open profile menu' }));
    fireEvent.click(screen.getByRole('button', { name: 'View profile' }));
    expect(screen.getByTestId('current-path')).toHaveTextContent('/profile');

    fireEvent.click(screen.getByRole('button', { name: 'Open profile menu' }));
    fireEvent.click(screen.getByRole('button', { name: 'Log out' }));
    await waitFor(() => {
      expect(useMileHuntStore.getState().logout).toHaveBeenCalled();
      expect(screen.getByTestId('current-path')).toHaveTextContent('/login');
    });
  });

  it('does not show a Seeker role badge', () => {
    useMileHuntStore.setState({
      user: {
        id: 'seeker-1',
        name: 'Arth Jadav',
        email: 'arth@milehunt.in',
        role: 'seeker',
        verified: false,
      },
    });

    renderNavbar();

    expect(screen.queryByText('Seeker', { exact: true })).not.toBeInTheDocument();
  });
});
