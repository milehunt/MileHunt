import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../lib/prisma.js', () => ({
  prisma: {
    user: {
      count: vi
        .fn()
        .mockResolvedValueOnce(6) // profilesRegistered
        .mockResolvedValueOnce(5), // liveProfiles
      findMany: vi
        .fn()
        .mockResolvedValueOnce([
          {
            name: 'Aarav Sharma',
            role: 'seeker',
            city: 'Mumbai',
            joinedAt: '12 Dec 2026',
          },
        ])
        .mockResolvedValueOnce([
          {
            name: 'Vikram Mehta',
            role: 'recruiter',
            city: 'Bengaluru',
            verified: true,
          },
        ]),
    },
    application: {
      count: vi.fn().mockResolvedValueOnce(1),
      findMany: vi.fn().mockResolvedValueOnce([
        {
          appliedDate: '20 Dec 2026',
          job: {
            title: 'Software Engineer',
            company: 'KiteStack Technologies',
            location: 'Mumbai',
            salary: '₹8–14 LPA',
          },
        },
      ]),
    },
    job: {
      count: vi.fn().mockResolvedValueOnce(9),
      findMany: vi.fn().mockResolvedValueOnce([
        {
          title: 'Software Engineer',
          company: 'KiteStack Technologies',
          location: 'Mumbai',
          postedAgo: '2h ago',
        },
      ]),
    },
  },
}));

import { createApp } from '../app.js';

describe('GET /api/stats', () => {
  it('returns real aggregated counts, popups, and ticker without exposing PII', async () => {
    const app = createApp();
    const res = await request(app).get('/api/stats');

    expect(res.status).toBe(200);
    expect(res.body.counts).toEqual({
      profilesRegistered: 6,
      liveProfiles: 5,
      candidatesHired: 1,
      livePosts: 9,
    });
    expect(res.body.popups['profile-registered'].items).toHaveLength(1);
    expect(res.body.popups['live-profiles'].items[0].badge).toBe('Verified');
    expect(res.body.popups.hired.items[0].badge).toBe('Hired');
    expect(res.body.popups['post-feed'].items[0].primary).toBe(
      'Software Engineer'
    );
    expect(res.body.ticker.length).toBeGreaterThan(0);

    const serialized = JSON.stringify(res.body);
    expect(serialized).not.toContain('passwordHash');
    expect(serialized).not.toContain('email');
  });
});
