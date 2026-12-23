import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, resolveApiUrl } from '../lib/api';

describe('API client multipart requests', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('uses the configured API base and lets fetch set the multipart content type', async () => {
    const body = new FormData();
    body.append('logo', new File(['logo'], 'company.png', { type: 'image/png' }));
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ url: '/api/jobs/company-logo/logo-id' }), {
        headers: { 'Content-Type': 'application/json' },
      })
    );

    await api.post('/api/jobs/company-logo', body);

    const [url, options] = fetchSpy.mock.calls[0];
    expect(url).toBe(resolveApiUrl('/api/jobs/company-logo'));
    expect(options?.body).toBe(body);
    expect(new Headers(options?.headers).has('Content-Type')).toBe(false);
  });
});
