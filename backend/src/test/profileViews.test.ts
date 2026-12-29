import { beforeEach, describe, expect, it, vi } from 'vitest';

const upsert = vi.fn(async (_args: unknown) => ({ id: 'pv-1' }));

vi.mock('../lib/prisma.js', () => ({
  prisma: {
    profileView: {
      upsert: (args: unknown) => upsert(args),
    },
  },
}));

import { recordRecruiterProfileView } from '../lib/profileViews.js';

describe('recordRecruiterProfileView', () => {
  beforeEach(() => {
    upsert.mockClear();
  });

  it('records a view when a recruiter views a seeker profile', async () => {
    const recorded = await recordRecruiterProfileView({
      viewer: { id: 'rec-1', role: 'recruiter' },
      target: { id: 'seek-1', role: 'seeker' },
    });

    expect(recorded).toBe(true);
    expect(upsert).toHaveBeenCalledOnce();
    expect(upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          recruiterId_candidateId: {
            recruiterId: 'rec-1',
            candidateId: 'seek-1',
          },
        },
        create: {
          recruiterId: 'rec-1',
          candidateId: 'seek-1',
        },
      })
    );
  });

  it('does not record for unauthenticated visitors, seekers, or self-views', async () => {
    expect(
      await recordRecruiterProfileView({
        viewer: null,
        target: { id: 'seek-1', role: 'seeker' },
      })
    ).toBe(false);
    expect(
      await recordRecruiterProfileView({
        viewer: { id: 'seek-2', role: 'seeker' },
        target: { id: 'seek-1', role: 'seeker' },
      })
    ).toBe(false);
    expect(
      await recordRecruiterProfileView({
        viewer: { id: 'rec-1', role: 'recruiter' },
        target: { id: 'rec-2', role: 'recruiter' },
      })
    ).toBe(false);
    expect(
      await recordRecruiterProfileView({
        viewer: { id: 'rec-1', role: 'recruiter' },
        target: { id: 'rec-1', role: 'seeker' },
      })
    ).toBe(false);
    expect(upsert).not.toHaveBeenCalled();
  });
});
