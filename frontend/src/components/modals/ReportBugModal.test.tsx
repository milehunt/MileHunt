import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useMileHuntStore } from '../../store/useMileHuntStore';
import { ReportBugModal } from './ReportBugModal';

describe('ReportBugModal', () => {
  const submitContactMessage = vi.fn();
  const onClose = vi.fn();

  beforeEach(() => {
    window.history.replaceState({}, '', '/jobs?search=frontend');
    submitContactMessage.mockReset().mockResolvedValue('Report sent');
    onClose.mockReset();
    useMileHuntStore.setState({
      user: {
        id: 'seeker-1',
        name: 'Aarav Sharma',
        email: 'aarav@example.com',
        role: 'seeker',
      },
      submitContactMessage,
    });
  });

  afterEach(() => {
    cleanup();
  });

  it('submits the report with the current page URL and closes the shared modal', async () => {
    render(<ReportBugModal onClose={onClose} />);

    expect(screen.getByLabelText('Your name')).toHaveValue('Aarav Sharma');
    expect(screen.getByLabelText('Email address')).toHaveValue(
      'aarav@example.com'
    );
    expect(
      screen.getByText('http://localhost:3000/jobs?search=frontend')
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Short title'), {
      target: { value: 'Search results do not update' },
    });
    fireEvent.change(screen.getByLabelText('What happened?'), {
      target: { value: 'Changing the search term leaves the same results.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send report' }));

    await waitFor(() => {
      expect(submitContactMessage).toHaveBeenCalledWith({
        name: 'Aarav Sharma',
        email: 'aarav@example.com',
        subject: 'Bug report: Search results do not update',
        message:
          'Changing the search term leaves the same results.\n\nPage URL: http://localhost:3000/jobs?search=frontend',
        kind: 'bug_report',
      });
      expect(onClose).toHaveBeenCalledOnce();
    });
  });

  it('shows API errors and keeps the modal open for correction or retry', async () => {
    submitContactMessage.mockRejectedValueOnce(new Error('Support is unavailable'));
    render(<ReportBugModal onClose={onClose} />);

    fireEvent.change(screen.getByLabelText('Short title'), {
      target: { value: 'Search results do not update' },
    });
    fireEvent.change(screen.getByLabelText('What happened?'), {
      target: { value: 'Changing the search term leaves the same results.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send report' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Support is unavailable'
    );
    expect(onClose).not.toHaveBeenCalled();
  });
});
