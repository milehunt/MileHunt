import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { formatRelativeTime } from '../lib/serializers.js';
import { prisma } from '../lib/prisma.js';

export function createStatsRouter() {
  const router = Router();
  const visitorSchema = z.object({
    visitorId: z.string().uuid(),
  });
  const visitorLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
  });

  router.post('/visitors', visitorLimiter, async (req, res, next) => {
    try {
      const { visitorId } = visitorSchema.parse(req.body);
      await prisma.siteVisitor.upsert({
        where: { id: visitorId },
        create: { id: visitorId },
        update: {},
      });
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  });

  router.get('/', async (_req, res, next) => {
    try {
      const [
        profilesRegistered,
        liveProfiles,
        candidatesHired,
        livePosts,
        totalVisitors,
        recentUsers,
        activeUsers,
        recentHires,
        recentJobs,
      ] = await Promise.all([
        prisma.user.count({
          where: {
            role: { in: ['seeker', 'recruiter'] },
            status: 'Active',
            emailVerified: true,
          },
        }),
        prisma.user.count({
          where: {
            role: { in: ['seeker', 'recruiter'] },
            status: 'Active',
            emailVerified: true,
          },
        }),
        prisma.application.count({
          where: { status: { equals: 'Hired', mode: 'insensitive' } },
        }),
        prisma.job.count({
          where: { moderationStatus: 'Live' },
        }),
        prisma.siteVisitor.count(),
        prisma.user.findMany({
          where: {
            role: { in: ['seeker', 'recruiter'] },
            status: 'Active',
            emailVerified: true,
          },
          orderBy: { createdAt: 'desc' },
          take: 6,
          select: {
            name: true,
            role: true,
            city: true,
            joinedAt: true,
          },
        }),
        prisma.user.findMany({
          where: {
            role: { in: ['seeker', 'recruiter'] },
            status: 'Active',
            emailVerified: true,
          },
          orderBy: { createdAt: 'desc' },
          take: 6,
          select: {
            id: true,
            name: true,
            role: true,
            city: true,
            verified: true,
          },
        }),
        prisma.application.findMany({
          where: { status: { equals: 'Hired', mode: 'insensitive' } },
          orderBy: { updatedAt: 'desc' },
          take: 6,
          select: {
            job: {
              select: {
                title: true,
                company: true,
                location: true,
                salary: true,
              },
            },
          },
        }),
        prisma.job.findMany({
          where: { moderationStatus: 'Live' },
          orderBy: { createdAt: 'desc' },
          take: 6,
          select: {
            title: true,
            company: true,
            location: true,
            postedAgo: true,
            createdAt: true,
          },
        }),
      ]);

      const ticker: string[] = [
        ...recentJobs
          .slice(0, 4)
          .map(
            (j) =>
              `${j.title} at ${j.company} (${j.location}) · ${formatRelativeTime(j.createdAt)}`
          ),
        ...recentHires
          .slice(0, 2)
          .map((h) => `Candidate hired for ${h.job.title} at ${h.job.company}`),
      ];

      res.json({
        counts: {
          profilesRegistered,
          liveProfiles,
          candidatesHired,
          livePosts,
          totalVisitors,
        },
        popups: {
          'profile-registered': {
            title: 'Recently Registered Profiles',
            subtitle: 'Latest members registered on MileHunt',
            items: recentUsers.map((u) => ({
              primary: u.name,
              secondary: `${u.role === 'recruiter' ? 'Recruiter' : 'Job Seeker'} · ${u.city || 'India'}`,
              badge: u.joinedAt || 'Member',
            })),
          },
          'live-profiles': {
            title: 'Active Profiles',
            subtitle: 'Active members currently on MileHunt',
            items: activeUsers.map((u) => ({
              userId: u.id,
              primary: u.name,
              secondary: `${u.role === 'recruiter' ? 'Recruiter' : 'Job Seeker'} · ${u.city || 'India'}`,
              badge: u.verified ? 'Verified' : 'Active',
            })),
          },
          hired: {
            title: 'Recent Hires via MileHunt',
            subtitle: 'Applications marked as Hired',
            items: recentHires.map((h) => ({
              primary: `${h.job.title} · ${h.job.company}`,
              secondary: `${h.job.location} · ${h.job.salary}`,
              badge: 'Hired',
            })),
          },
          'post-feed': {
            title: 'Latest Live Hiring Posts',
            subtitle: 'Live job listings currently open on MileHunt',
            items: recentJobs.map((j) => ({
              primary: j.title,
              secondary: `${j.company} · ${j.location}`,
              badge: j.postedAgo,
            })),
          },
          visitors: {
            title: 'Total Visitors',
            subtitle: 'Unique browsers that have visited MileHunt',
            items: [
              {
                primary: totalVisitors.toLocaleString('en-IN'),
                secondary: 'Unique browsers recorded',
                badge: 'All time',
              },
            ],
          },
        },
        ticker,
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/community-map', async (_req, res, next) => {
    try {
      const rows = await prisma.user.groupBy({
        by: ['state'],
        where: {
          state: { not: '' },
          role: { in: ['seeker', 'recruiter'] },
          status: 'Active',
          emailVerified: true,
        },
        _count: { _all: true },
      });
      res.json({ items: rows.map((row) => ({ state: row.state, members: row._count._all })) });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
