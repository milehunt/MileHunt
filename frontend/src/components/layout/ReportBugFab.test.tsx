import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { ReportBugFab } from './ReportBugFab';

function renderFab(
  pathname: string,
  isOpen = false,
  onOpen = vi.fn(),
  isAuthenticated = true
) {
  return render(
    <MemoryRouter initialEntries={[pathname]}>
      <ReportBugFab
        isOpen={isOpen}
        isAuthenticated={isAuthenticated}
        onOpen={onOpen}
      />
    </MemoryRouter>
  );
}

describe('ReportBugFab', () => {
  afterEach(() => {
    cleanup();
  });

  it('opens the shared report modal from a compact mobile-only button', () => {
    const onOpen = vi.fn();
    renderFab('/jobs', false, onOpen);

    const button = screen.getByRole('button', { name: 'Report a bug' });
    expect(button).toHaveClass(
      'fixed',
      'right-4',
      'bottom-20',
      'z-40',
      'md:hidden'
    );
    fireEvent.click(button);
    expect(onOpen).toHaveBeenCalledOnce();
  });

  it('is hidden on admin routes', () => {
    renderFab('/admin/settings');
    expect(
      screen.queryByRole('button', { name: 'Report a bug' })
    ).not.toBeInTheDocument();
  });

  it('is hidden for users who are not signed in', () => {
    renderFab('/jobs', false, vi.fn(), false);
    expect(
      screen.queryByRole('button', { name: 'Report a bug' })
    ).not.toBeInTheDocument();
  });

  it('is hidden while the modal is open', () => {
    renderFab('/jobs', true);
    expect(
      screen.queryByRole('button', { name: 'Report a bug' })
    ).not.toBeInTheDocument();
  });
});
