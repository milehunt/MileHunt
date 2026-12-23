import { useState } from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../../lib/api';
import { CompanyLogoPicker } from './CompanyLogoPicker';

vi.mock('../../lib/api', () => ({
  api: { post: vi.fn() },
  resolveApiUrl: (path: string) => `https://api.milehunt.test${path}`,
}));

const createObjectURL = vi.fn(() => 'blob:company-logo-preview');
const revokeObjectURL = vi.fn();

class TestURL extends URL {
  static override createObjectURL(_object: Blob) {
    return createObjectURL();
  }

  static override revokeObjectURL(url: string) {
    revokeObjectURL(url);
  }
}

function ControlledPicker({ initialValue = '' }: { initialValue?: string }) {
  const [value, setValue] = useState(initialValue);
  return (
    <>
      <CompanyLogoPicker value={value} onChange={setValue} />
      <output>{value}</output>
    </>
  );
}

describe('CompanyLogoPicker', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('URL', TestURL);
    vi.mocked(api.post).mockResolvedValue({
      url: '/api/jobs/company-logo/logo-id',
    } as never);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('previews a selected image, uploads it as logo FormData, and saves the returned URL', async () => {
    const { container } = render(<ControlledPicker />);
    const input = container.querySelector<HTMLInputElement>('input[type="file"]')!;
    const clickSpy = vi.spyOn(input, 'click');
    const file = new File(['logo'], 'company.png', { type: 'image/png' });

    fireEvent.click(screen.getByRole('button', { name: 'Add image' }));
    expect(clickSpy).toHaveBeenCalled();
    fireEvent.change(input, { target: { files: [file] } });

    expect(screen.getByAltText('Company logo preview')).toHaveAttribute(
      'src',
      'blob:company-logo-preview'
    );
    await waitFor(() =>
      expect(screen.getByText('/api/jobs/company-logo/logo-id')).toBeInTheDocument()
    );

    expect(api.post).toHaveBeenCalledWith(
      '/api/jobs/company-logo',
      expect.any(FormData)
    );
    const body = vi.mocked(api.post).mock.calls[0][1] as FormData;
    expect(body.get('logo')).toBe(file);
    expect(screen.getByAltText('Company logo preview')).toHaveAttribute(
      'src',
      'https://api.milehunt.test/api/jobs/company-logo/logo-id'
    );
  });

  it('shows a placeholder when the saved logo cannot load and clears the saved URL on removal', () => {
    const { container } = render(
      <ControlledPicker initialValue="/api/jobs/company-logo/missing" />
    );

    fireEvent.error(screen.getByAltText('Company logo preview'));
    expect(screen.queryByAltText('Company logo preview')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    expect(screen.getByRole('status')).toHaveTextContent('');
    expect(container.querySelector('svg')).toBeInTheDocument();
  });

  it('shows format and size validation errors without uploading invalid files', () => {
    const { container } = render(<ControlledPicker />);
    const input = container.querySelector<HTMLInputElement>('input[type="file"]')!;

    fireEvent.change(input, {
      target: { files: [new File(['not image'], 'logo.gif', { type: 'image/gif' })] },
    });
    expect(screen.getByRole('alert')).toHaveTextContent('Choose a JPG, PNG, or WebP image.');

    fireEvent.change(input, {
      target: {
        files: [
          new File([new Uint8Array(2 * 1024 * 1024 + 1)], 'large.png', {
            type: 'image/png',
          }),
        ],
      },
    });
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Company logo must be 2 MB or smaller.'
    );
    expect(api.post).not.toHaveBeenCalled();
  });

  it('shows API upload failures and restores the saved logo preview', async () => {
    vi.mocked(api.post).mockRejectedValue(new Error('Storage unavailable'));
    render(<ControlledPicker initialValue="/api/jobs/company-logo/current" />);

    const input = document.querySelector<HTMLInputElement>('input[type="file"]')!;
    fireEvent.change(input, {
      target: { files: [new File(['logo'], 'company.png', { type: 'image/png' })] },
    });

    expect(screen.getByAltText('Company logo preview')).toHaveAttribute(
      'src',
      'blob:company-logo-preview'
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('Storage unavailable');
    expect(screen.getByAltText('Company logo preview')).toHaveAttribute(
      'src',
      'https://api.milehunt.test/api/jobs/company-logo/current'
    );
  });
});
