import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AdminPostJobModal } from './AdminPostJobModal';

describe('AdminPostJobModal', () => {
  afterEach(() => {
    cleanup();
  });

  it('defaults Source / Group to Milehunt and allows a custom value', () => {
    render(<AdminPostJobModal open onClose={vi.fn()} onCreated={vi.fn()} />);
    const input = screen.getByDisplayValue('Milehunt');
    fireEvent.change(input, { target: { value: 'Community' } });
    expect(input).toHaveValue('Community');
  });

  it('only closes from the close button, not the backdrop or Escape', () => {
    const onClose = vi.fn();
    render(
      <AdminPostJobModal
        open
        onClose={onClose}
        onCreated={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('dialog', { name: 'Post curated job' }));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Close modal' }));
    expect(onClose).toHaveBeenCalledOnce();
  });
});
