import { beforeEach, describe, expect, it } from 'vitest';
import { useMileHuntStore } from '../store/useMileHuntStore';

describe('MileHunt Store - Auth, Save, Apply & Withdraw', () => {
  beforeEach(() => {
    localStorage.clear();
    useMileHuntStore.getState().logout();
  });

  it('allows demo accounts to log in with Demo@1234 and rejects wrong password', async () => {
    await expect(
      useMileHuntStore.getState().login({
        email: 'seeker@milehunt.in',
        password: 'wrong-password',
      })
    ).rejects.toThrow('Incorrect password');

    const user = await useMileHuntStore.getState().login({
      email: 'seeker@milehunt.in',
      password: 'Demo@1234',
    });

    expect(user.email).toBe('seeker@milehunt.in');
    expect(user.role).toBe('seeker');
    expect(useMileHuntStore.getState().isAuthenticated).toBe(true);
  });

  it('rejects unregistered non-demo emails', async () => {
    await expect(
      useMileHuntStore.getState().login({
        email: 'stranger@example.com',
        password: 'Password123',
      })
    ).rejects.toThrow('No account found with this email');
  });

  it('registers a new user, persists them, and prevents duplicate email registration', async () => {
    const user = await useMileHuntStore.getState().register({
      name: 'Priya Nair',
      email: 'priya@example.com',
      password: 'Password@123',
      role: 'seeker',
    });

    expect(user.name).toBe('Priya Nair');
    expect(user.role).toBe('seeker');
    expect(useMileHuntStore.getState().isAuthenticated).toBe(true);

    await expect(
      useMileHuntStore.getState().register({
        name: 'Priya Duplicate',
        email: 'priya@example.com',
        password: 'Password@123',
        role: 'seeker',
      })
    ).rejects.toThrow('An account with this email already exists');

    useMileHuntStore.getState().logout();
    const loggedIn = await useMileHuntStore.getState().login({
      email: 'priya@example.com',
      password: 'Password@123',
    });
    expect(loggedIn.id).toBe(user.id);
  });

  it('saves and unsaves a job per user and persists in localStorage', async () => {
    await useMileHuntStore.getState().register({
      name: 'Rohan Das',
      email: 'rohan@example.com',
      password: 'Password@123',
      role: 'seeker',
    });

    const jobId = useMileHuntStore.getState().jobs[0].id;
    expect(useMileHuntStore.getState().savedJobIds).not.toContain(jobId);

    useMileHuntStore.getState().toggleSaveJob(jobId);
    expect(useMileHuntStore.getState().savedJobIds).toContain(jobId);

    // Switching to another user isolates their saved jobs
    await useMileHuntStore.getState().register({
      name: 'Ananya Sen',
      email: 'ananya@example.com',
      password: 'Password@123',
      role: 'seeker',
    });
    expect(useMileHuntStore.getState().savedJobIds).not.toContain(jobId);

    // Switching back restores Rohan's saved jobs
    await useMileHuntStore.getState().login({
      email: 'rohan@example.com',
      password: 'Password@123',
    });
    expect(useMileHuntStore.getState().savedJobIds).toContain(jobId);

    useMileHuntStore.getState().toggleSaveJob(jobId);
    expect(useMileHuntStore.getState().savedJobIds).not.toContain(jobId);
  });

  it('applies to a job and withdraws the application', async () => {
    await useMileHuntStore.getState().register({
      name: 'Kabir Mehta',
      email: 'kabir@example.com',
      password: 'Password@123',
      role: 'seeker',
    });

    const jobId = useMileHuntStore.getState().jobs[0].id;
    expect(useMileHuntStore.getState().applications).toHaveLength(0);

    useMileHuntStore.getState().applyToJob(jobId);
    expect(useMileHuntStore.getState().applications).toHaveLength(1);
    expect(useMileHuntStore.getState().applications[0].jobId).toBe(jobId);

    // Duplicate apply is ignored
    useMileHuntStore.getState().applyToJob(jobId);
    expect(useMileHuntStore.getState().applications).toHaveLength(1);

    useMileHuntStore.getState().withdrawApplication(jobId);
    expect(useMileHuntStore.getState().applications).toHaveLength(0);
  });

  it('computes real live platform stats without hardcoded placeholder numbers', async () => {
    const before = useMileHuntStore.getState().getLiveStats();
    expect(before.counts.profilesRegistered).toBe(
      useMileHuntStore.getState().adminUsers.length
    );
    expect(before.counts.livePosts).toBe(
      useMileHuntStore
        .getState()
        .jobs.filter((j) => (j.moderationStatus ?? 'Live') === 'Live').length
    );
    expect(before.counts.candidatesHired).toBe(0);
    expect(before.counts.profilesRegistered).not.toBe(12480);

    await useMileHuntStore.getState().register({
      name: 'Live Count User',
      email: 'livecount@example.com',
      password: 'Password@123',
      role: 'seeker',
    });

    const after = useMileHuntStore.getState().getLiveStats();
    expect(after.counts.profilesRegistered).toBe(
      before.counts.profilesRegistered + 1
    );
    expect(after.counts.liveProfiles).toBe(before.counts.liveProfiles + 1);
  });
});
