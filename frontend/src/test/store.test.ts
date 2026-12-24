import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useMileHuntStore } from '../store/useMileHuntStore';
import type { Job } from '../types';

const SAMPLE_JOB: Job = {
  id: 1,
  title: 'Software Engineer',
  company: 'KiteStack',
  monogram: 'KS',
  location: 'Mumbai',
  workMode: 'Hybrid',
  salary: '₹8–14 LPA',
  minSalary: 8,
  maxSalary: 14,
  experience: '0–2 yrs',
  match: 95,
  skills: ['React', 'Node.js'],
  postedAgo: '2h ago',
  hiringGroup: 'Mumbai Developers Direct',
  description: 'Build fast SaaS web applications.',
  moderationStatus: 'Live',
  featured: false,
};

function mockJsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('MileHunt Store - API Client Integration', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useMileHuntStore.setState({
      user: null,
      isAuthenticated: false,
      authInitialized: true,
      authLoading: false,
      authRestoreError: null,
      mode: 'seeker',
      jobs: [SAMPLE_JOB],
      savedJobIds: [],
      savedJobs: [],
      applications: [],
      shortlistedCandidateIds: [],
      toast: null,
    });
  });

  it('logs in via /api/auth/login with credentials: include and rejects invalid credentials', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        mockJsonResponse(
          { error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' } },
          401
        )
      )
      .mockResolvedValueOnce(
        mockJsonResponse({
          user: {
            id: 'u1',
            name: 'Aarav Sharma',
            email: 'seeker@milehunt.in',
            role: 'seeker',
          },
        })
      )
      .mockResolvedValue(mockJsonResponse({ items: [], savedJobIds: [], profile: {} }));

    await expect(
      useMileHuntStore.getState().login({
        email: 'seeker@milehunt.in',
        password: 'wrong',
      })
    ).rejects.toThrow('Invalid email or password');

    const user = await useMileHuntStore.getState().login({
      email: 'seeker@milehunt.in',
      password: 'ValidPassword@123',
    });

    expect(user.email).toBe('seeker@milehunt.in');
    expect(useMileHuntStore.getState().isAuthenticated).toBe(true);
    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/auth/login',
      expect.objectContaining({ method: 'POST', credentials: 'include' })
    );
  });

  it('registers unverified via /api/auth/register, verifies OTP, supports resend, and never writes tokens/passwords to localStorage', async () => {
    const spy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        mockJsonResponse(
          {
            requiresVerification: true,
            email: 'priya@example.com',
            resendCooldownSeconds: 60,
            message: 'We sent a 6-digit verification code to your email.',
          },
          201
        )
      )
      .mockResolvedValueOnce(
        mockJsonResponse({
          ok: true,
          resendCooldownSeconds: 60,
          message: 'A new 6-digit verification code has been sent.',
        })
      )
      .mockResolvedValueOnce(
        mockJsonResponse({
          user: {
            id: 'u2',
            name: 'Priya Nair',
            email: 'priya@example.com',
            role: 'seeker',
          },
        })
      )
      .mockResolvedValue(mockJsonResponse({ items: [], savedJobIds: [], profile: {} }));

    const result = await useMileHuntStore.getState().register({
      name: 'Priya Nair',
      email: 'priya@example.com',
      password: 'Password@123',
      role: 'seeker',
    });

    expect(result).toEqual({
      requiresVerification: true,
      email: 'priya@example.com',
      resendCooldownSeconds: 60,
      message: 'We sent a 6-digit verification code to your email.',
    });
    expect(useMileHuntStore.getState().isAuthenticated).toBe(false);
    expect(useMileHuntStore.getState().user).toBeNull();
    expect(localStorage.length).toBe(0);

    const resendRes = await useMileHuntStore.getState().resendOtp('priya@example.com');
    expect(resendRes.resendCooldownSeconds).toBe(60);
    expect(spy).toHaveBeenCalledWith(
      '/api/auth/resend-otp',
      expect.objectContaining({ method: 'POST', credentials: 'include' })
    );

    const { user } = await useMileHuntStore.getState().verifyOtp('priya@example.com', '123456');
    expect(user?.name).toBe('Priya Nair');
    expect(useMileHuntStore.getState().isAuthenticated).toBe(true);
    expect(localStorage.length).toBe(0);
  });

  it('restores session via /api/auth/me and clears session on 401 from protected endpoints', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        mockJsonResponse({
          user: {
            id: 'u1',
            name: 'Aarav Sharma',
            email: 'seeker@milehunt.in',
            role: 'seeker',
          },
        })
      )
      .mockResolvedValueOnce(mockJsonResponse({ profile: { name: 'Aarav Sharma', skills: [] } }))
      .mockResolvedValueOnce(mockJsonResponse({ liveCount: 2, totalUnread: 0, people: [] }))
      .mockResolvedValueOnce(mockJsonResponse({ items: [], savedJobIds: [] }))
      .mockResolvedValueOnce(mockJsonResponse({ items: [] }));

    await useMileHuntStore.getState().restoreSession();
    expect(useMileHuntStore.getState().authInitialized).toBe(true);
    expect(useMileHuntStore.getState().isAuthenticated).toBe(true);

    // Simulate 401 on a protected endpoint
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      mockJsonResponse(
        { error: { code: 'UNAUTHORIZED', message: 'Session expired' } },
        401
      )
    );
    await useMileHuntStore.getState().toggleSaveJob(1);
    expect(useMileHuntStore.getState().isAuthenticated).toBe(false);
    expect(useMileHuntStore.getState().user).toBeNull();
  });

  it('retries a transient session check failure before restoring the user', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(mockJsonResponse({ error: { message: 'Unavailable' } }, 503))
      .mockResolvedValue(mockJsonResponse({
        user: {
          id: 'u1',
          name: 'Aarav Sharma',
          email: 'seeker@milehunt.in',
          role: 'seeker',
        },
      }));

    await useMileHuntStore.getState().restoreSession();

    expect(fetchSpy.mock.calls.filter(([url]) => url === '/api/auth/me')).toHaveLength(2);
    expect(useMileHuntStore.getState().isAuthenticated).toBe(true);
    expect(useMileHuntStore.getState().authRestoreError).toBeNull();
  });

  it('keeps auth status unknown and exposes a retry error after repeated server failures', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(mockJsonResponse({ error: { message: 'Unavailable' } }, 503));

    await useMileHuntStore.getState().restoreSession();

    expect(fetchSpy.mock.calls.filter(([url]) => url === '/api/auth/me')).toHaveLength(3);
    expect(useMileHuntStore.getState().authInitialized).toBe(false);
    expect(useMileHuntStore.getState().authRestoreError).toContain('retry');
    expect(useMileHuntStore.getState().isAuthenticated).toBe(false);
  });

  it('saves, unsaves, applies, and withdraws through the API', async () => {
    useMileHuntStore.setState({
      isAuthenticated: true,
      user: {
        id: 'u1',
        name: 'Aarav',
        email: 'a@example.com',
        role: 'seeker',
      },
    });

    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(mockJsonResponse({ saved: true, jobId: 1 }, 201))
      .mockResolvedValueOnce(mockJsonResponse({ saved: false, jobId: 1 }))
      .mockResolvedValueOnce(
        mockJsonResponse(
          {
            application: {
              id: 'app-1',
              jobId: 1,
              status: 'Applied',
              stepIndex: 0,
              appliedDate: '22 Dec 2026',
              note: 'Application sent',
            },
          },
          201
        )
      )
      .mockResolvedValueOnce(mockJsonResponse({ withdrawn: true, jobId: 1 }));

    await useMileHuntStore.getState().toggleSaveJob(1);
    expect(useMileHuntStore.getState().savedJobIds).toEqual([1]);

    await useMileHuntStore.getState().toggleSaveJob(1);
    expect(useMileHuntStore.getState().savedJobIds).toEqual([]);

    await useMileHuntStore.getState().applyToJob(1);
    expect(useMileHuntStore.getState().applications).toHaveLength(1);

    await useMileHuntStore.getState().withdrawApplication(1);
    expect(useMileHuntStore.getState().applications).toHaveLength(0);
  });

  it('calls real password reset and contact endpoints and clears session after reset', async () => {
    useMileHuntStore.setState({
      isAuthenticated: true,
      user: {
        id: 'u1',
        name: 'Aarav',
        email: 'a@example.com',
        role: 'seeker',
      },
    });

    const spy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        mockJsonResponse({ ok: true, message: 'If an account exists, a link was sent.' })
      )
      .mockResolvedValueOnce(
        mockJsonResponse({ ok: true, message: 'Password updated.' })
      )
      .mockResolvedValueOnce(
        mockJsonResponse({ ok: true, message: 'Message sent.' }, 201)
      );

    await useMileHuntStore.getState().resetPassword('a@example.com');
    expect(spy).toHaveBeenCalledWith(
      '/api/auth/forgot-password',
      expect.objectContaining({ method: 'POST', credentials: 'include' })
    );

    await useMileHuntStore.getState().resetPasswordConfirm('tok'.repeat(10), 'NewPass@123');
    expect(useMileHuntStore.getState().isAuthenticated).toBe(false);
    expect(useMileHuntStore.getState().user).toBeNull();

    await useMileHuntStore.getState().submitContactMessage({
      name: 'Priya',
      email: 'priya@example.com',
      subject: 'Support query',
      message: 'Need help with my account please.',
    });
    expect(spy).toHaveBeenCalledWith(
      '/api/contact',
      expect.objectContaining({ method: 'POST', credentials: 'include' })
    );
  });

  it('toggles light/dark theme, updates documentElement, and persists preference in localStorage', () => {
    localStorage.clear();
    document.documentElement.classList.remove('dark');
    useMileHuntStore.setState({ theme: 'light' });

    useMileHuntStore.getState().toggleTheme();
    expect(useMileHuntStore.getState().theme).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(localStorage.getItem('milehunt-theme')).toBe('dark');

    useMileHuntStore.getState().toggleTheme();
    expect(useMileHuntStore.getState().theme).toBe('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(localStorage.getItem('milehunt-theme')).toBe('light');
  });
});
