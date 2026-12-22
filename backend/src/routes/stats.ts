import { Router } from 'express';
import { prisma } from '../lib/prisma.js';

export function createStatsRouter() {
  const router = Router();

  router.get('/', async (_req, res, next) => {
    try {
      const [
        profilesRegistered,
        liveProfiles,
        candidatesHired,
        livePosts,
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
          },
        }),
      ]);

      const ticker: string[] = [
        ...recentJobs
          .slice(0, 4)
          .map(
            (j) =>
              `${j.title} at ${j.company} (${j.location}) · ${j.postedAgo}`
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
        },
        ticker,
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
