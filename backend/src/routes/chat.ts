import type { UserRole } from '@prisma/client';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import {
  getContactWarningMessage,
  stripContactInfo,
} from '../lib/contactFilter.js';
import { prisma } from '../lib/prisma.js';
import { recordRecruiterProfileView } from '../lib/profileViews.js';
import { formatRelativeTime } from '../lib/serializers.js';
import { requireAuth } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';

const ONLINE_WINDOW_MS = 5 * 60 * 1000;
const MAX_MESSAGE_LENGTH = 1000;

function toPublicPhotoUrl(photoUrl: string | null | undefined): string {
  return photoUrl ? `/api/profile/photo/${encodeURIComponent(photoUrl)}` : '';
}

function getAvatarUrl(avatarUrl: string | null | undefined, legacyPhotoUrl?: string | null): string {
  return avatarUrl || toPublicPhotoUrl(legacyPhotoUrl);
}

const sendMessageSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, 'Message cannot be empty')
    .max(MAX_MESSAGE_LENGTH, `Message must be ${MAX_MESSAGE_LENGTH} characters or less`),
});

const respondConnectionSchema = z.object({
  action: z.enum(['accept', 'reject']),
});

export type ConnectionRelationStatus =
  | 'none'
  | 'pending_sent'
  | 'pending_received'
  | 'accepted'
  | 'rejected';

const PUBLIC_PERSON_SELECT = {
  id: true,
  name: true,
  role: true,
  avatarUrl: true,
  city: true,
  verified: true,
  lastSeenAt: true,
  createdAt: true,
  profile: {
    select: {
      headline: true,
      photoUrl: true,
    },
  },
} as const;

interface PublicPersonRow {
  id: string;
  name: string;
  role: UserRole;
  city: string;
  verified: boolean;
  lastSeenAt: Date | null;
  createdAt: Date;
  profile: {
    headline: string;
    photoUrl: string;
  } | null;
  avatarUrl: string | null;
}

interface ConnectionRow {
  id: string;
  requesterId: string;
  recipientId: string;
  status: 'pending' | 'accepted' | 'rejected';
}

function isUserOnline(lastSeenAt: Date | null | undefined, nowMs: number): boolean {
  if (!lastSeenAt) return false;
  return nowMs - lastSeenAt.getTime() <= ONLINE_WINDOW_MS;
}

function getConnectionRelation(
  meId: string,
  conn: ConnectionRow | null | undefined
): { connectionStatus: ConnectionRelationStatus; connectionId: string | null } {
  if (!conn) return { connectionStatus: 'none', connectionId: null };
  if (conn.status === 'accepted') {
    return { connectionStatus: 'accepted', connectionId: conn.id };
  }
  if (conn.status === 'pending') {
    return {
      connectionStatus:
        conn.requesterId === meId ? 'pending_sent' : 'pending_received',
      connectionId: conn.id,
    };
  }
  return { connectionStatus: 'rejected', connectionId: conn.id };
}

function safeStringArray(val: unknown): string[] {
  if (!Array.isArray(val)) return [];
  return val.filter((x): x is string => typeof x === 'string');
}

function safeObjectArray(val: unknown): Array<Record<string, unknown>> {
  if (!Array.isArray(val)) return [];
  return val.filter(
    (x): x is Record<string, unknown> =>
      typeof x === 'object' && x !== null && !Array.isArray(x)
  );
}

async function touchLastSeen(userId: string): Promise<void> {
  try {
    await prisma.user.update({
      where: { id: userId },
      data: { lastSeenAt: new Date() },
      select: { id: true },
    });
  } catch {
    // Non-blocking presence update
  }
}

async function findConnectionBetween(
  userA: string,
  userB: string
): Promise<ConnectionRow | null> {
  const rows = await prisma.connection.findMany({
    where: {
      OR: [
        { requesterId: userA, recipientId: userB },
        { requesterId: userB, recipientId: userA },
      ],
    },
    orderBy: { updatedAt: 'desc' },
    take: 2,
    select: {
      id: true,
      requesterId: true,
      recipientId: true,
      status: true,
    },
  });
  if (rows.length === 0) return null;
  // Prefer an accepted connection if multiple rows exist for any reason
  const accepted = rows.find((r) => r.status === 'accepted');
  if (accepted) return accepted;
  const pending = rows.find((r) => r.status === 'pending');
  if (pending) return pending;
  return rows[0];
}

export function createChatRouter() {
  const router = Router();

  const messageLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        error: {
          code: 'TOO_MANY_REQUESTS',
          message: 'Too many messages sent. Please wait a moment.',
        },
      });
    },
  });

  const connectionLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 25,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        error: {
          code: 'TOO_MANY_REQUESTS',
          message: 'Too many connection requests. Please wait a moment.',
        },
      });
    },
  });

  router.use(requireAuth);

  // List live verified members (seeker + recruiter, matching GET /api/stats liveProfiles)
  // plus any active verified user who has a message thread or connection with the caller.
  router.get('/people', async (req, res, next) => {
    try {
      const meId = req.user!.id;
      const nowMs = Date.now();
      void touchLastSeen(meId);

      const [liveUsers, recentMessages, myConnections, allAcceptedConnections] =
        await Promise.all([
          prisma.user.findMany({
            where: {
              role: { in: ['seeker', 'recruiter'] },
              status: 'Active',
              emailVerified: true,
            },
            orderBy: { createdAt: 'desc' },
            select: PUBLIC_PERSON_SELECT,
          }),
          prisma.message.findMany({
            where: {
              OR: [{ senderId: meId }, { recipientId: meId }],
            },
            orderBy: { createdAt: 'desc' },
            take: 500,
            select: {
              senderId: true,
              recipientId: true,
              body: true,
              readAt: true,
              createdAt: true,
            },
          }),
          prisma.connection.findMany({
            where: {
              OR: [{ requesterId: meId }, { recipientId: meId }],
            },
            orderBy: { updatedAt: 'desc' },
            select: {
              id: true,
              requesterId: true,
              recipientId: true,
              status: true,
            },
          }),
          prisma.connection.findMany({
            where: { status: 'accepted' },
            select: {
              requesterId: true,
              recipientId: true,
            },
          }),
        ]);

      const connectionByPeer = new Map<string, ConnectionRow>();
      for (const conn of myConnections) {
        const peerId = conn.requesterId === meId ? conn.recipientId : conn.requesterId;
        const existing = connectionByPeer.get(peerId);
        if (
          !existing ||
          (existing.status !== 'accepted' && conn.status === 'accepted') ||
          (existing.status === 'rejected' && conn.status === 'pending')
        ) {
          connectionByPeer.set(peerId, conn);
        }
      }

      const connectionsCountByUser = new Map<string, number>();
      for (const conn of allAcceptedConnections) {
        connectionsCountByUser.set(
          conn.requesterId,
          (connectionsCountByUser.get(conn.requesterId) ?? 0) + 1
        );
        connectionsCountByUser.set(
          conn.recipientId,
          (connectionsCountByUser.get(conn.recipientId) ?? 0) + 1
        );
      }

      const lastByPeer = new Map<
        string,
        { body: string; createdAt: Date; fromMe: boolean }
      >();
      const unreadByPeer = new Map<string, number>();

      for (const msg of recentMessages) {
        const peerId = msg.senderId === meId ? msg.recipientId : msg.senderId;
        if (!lastByPeer.has(peerId)) {
          lastByPeer.set(peerId, {
            body: msg.body,
            createdAt: msg.createdAt,
            fromMe: msg.senderId === meId,
          });
        }
        if (msg.recipientId === meId && msg.readAt === null) {
          unreadByPeer.set(peerId, (unreadByPeer.get(peerId) ?? 0) + 1);
        }
      }

      const liveIds = new Set(liveUsers.map((u) => u.id));
      const extraPeerIds = Array.from(
        new Set([...lastByPeer.keys(), ...connectionByPeer.keys()])
      ).filter((id) => id !== meId && !liveIds.has(id));

      const extraUsers: PublicPersonRow[] =
        extraPeerIds.length > 0
          ? await prisma.user.findMany({
              where: {
                id: { in: extraPeerIds },
                status: 'Active',
                emailVerified: true,
              },
              select: PUBLIC_PERSON_SELECT,
            })
          : [];

      const formatPerson = (u: PublicPersonRow, isLiveProfile: boolean) => {
        const isSelf = u.id === meId;
        const last = lastByPeer.get(u.id);
        const rel = isSelf
          ? { connectionStatus: 'none' as ConnectionRelationStatus, connectionId: null }
          : getConnectionRelation(meId, connectionByPeer.get(u.id));
        return {
          id: u.id,
          name: u.name,
          role: u.role,
          city: u.city,
          headline: u.profile?.headline ?? '',
          photoUrl: getAvatarUrl(u.avatarUrl, u.profile?.photoUrl),
          avatarUrl: getAvatarUrl(u.avatarUrl, u.profile?.photoUrl),
          verified: u.verified,
          isSelf,
          isLiveProfile,
          isOnline: isSelf || isUserOnline(u.lastSeenAt, nowMs),
          unreadCount: isSelf ? 0 : (unreadByPeer.get(u.id) ?? 0),
          lastMessage: last ? last.body : null,
          lastMessageFromMe: last ? last.fromMe : false,
          lastMessageAt: last ? last.createdAt.toISOString() : null,
          connectionStatus: rel.connectionStatus,
          connectionId: rel.connectionId,
          connectionsCount: connectionsCountByUser.get(u.id) ?? 0,
        };
      };

      const people = [
        ...liveUsers.map((u) => formatPerson(u, true)),
        ...extraUsers.map((u) => formatPerson(u, false)),
      ].sort((a, b) => {
        if (a.isSelf !== b.isSelf) return a.isSelf ? 1 : -1;
        const aIncoming = a.connectionStatus === 'pending_received';
        const bIncoming = b.connectionStatus === 'pending_received';
        if (aIncoming !== bIncoming) return aIncoming ? -1 : 1;
        if (a.unreadCount !== b.unreadCount) return b.unreadCount - a.unreadCount;
        const aConnected = a.connectionStatus === 'accepted';
        const bConnected = b.connectionStatus === 'accepted';
        if (aConnected !== bConnected) return aConnected ? -1 : 1;
        if (a.isOnline !== b.isOnline) return a.isOnline ? -1 : 1;
        const aTime = a.lastMessageAt ? new Date(a.lastMessageAt).getTime() : 0;
        const bTime = b.lastMessageAt ? new Date(b.lastMessageAt).getTime() : 0;
        if (aTime !== bTime) return bTime - aTime;
        return a.name.localeCompare(b.name);
      });

      let totalUnread = 0;
      let pendingIncomingCount = 0;
      const acceptedPeerIds: string[] = [];
      for (const p of people) {
        totalUnread += p.unreadCount;
        if (p.connectionStatus === 'pending_received') pendingIncomingCount += 1;
        if (p.connectionStatus === 'accepted') acceptedPeerIds.push(p.id);
      }

      const connectionAlertsRaw =
        acceptedPeerIds.length > 0
          ? await prisma.job.findMany({
              where: {
                recruiterId: { in: acceptedPeerIds },
                moderationStatus: 'Live',
              },
              orderBy: { createdAt: 'desc' },
              take: 15,
              select: {
                id: true,
                title: true,
                company: true,
                location: true,
                workMode: true,
                salary: true,
                postedAgo: true,
                recruiterId: true,
                createdAt: true,
              },
            })
          : [];

      const peopleById = new Map(people.map((p) => [p.id, p]));
      const connectionAlerts = connectionAlertsRaw
        .filter((j) => Boolean(j.recruiterId && peopleById.has(j.recruiterId)))
        .map((j) => {
          const author = peopleById.get(j.recruiterId!)!;
          return {
            id: `conn-job:${j.id}`,
            jobId: j.id,
            authorId: author.id,
            authorName: author.name,
            authorRole: author.role,
            title: j.title,
            company: j.company,
            location: j.location,
            workMode: j.workMode === 'OnSite' ? 'On-site' : j.workMode,
            salary: j.salary,
            postedAgo: formatRelativeTime(j.createdAt),
            createdAt: j.createdAt.toISOString(),
          };
        });

      res.json({
        liveCount: liveUsers.length,
        totalUnread,
        pendingIncomingCount,
        people,
        connectionAlerts,
      });
    } catch (err) {
      next(err);
    }
  });

  // Public member profile & accepted connections (NO email/phone/password/resumes/salary)
  router.get('/members/:memberId/profile', async (req, res, next) => {
    try {
      const meId = req.user!.id;
      const memberId = String(req.params.memberId ?? '').trim();
      if (!memberId) {
        throw new AppError(400, 'INVALID_MEMBER', 'Invalid member ID');
      }

      const member = await prisma.user.findUnique({
        where: { id: memberId },
        select: {
          id: true,
          name: true,
          avatarUrl: true,
          role: true,
          city: true,
          verified: true,
          status: true,
          emailVerified: true,
          companyName: true,
          companyWebsite: true,
          joinedAt: true,
          lastSeenAt: true,
          createdAt: true,
          profile: {
            select: {
              headline: true,
              bio: true,
              location: true,
              currentRole: true,
              currentCompany: true,
              companyLegalName: true,
              companyLogoUrl: true,
              companyIndustry: true,
              companySize: true,
              companyType: true,
              companyAddress: true,
              companyState: true,
              companyPinCode: true,
              companyAbout: true,
              summary: true,
              totalExperience: true,
              currentSalary: true,
              noticePeriod: true,
              preferredLocations: true,
              preferredRole: true,
              preferredSalary: true,
              preferredShift: true,
              jobType: true,
              employmentType: true,
              skills: true,
              experience: true,
              education: true,
              photoUrl: true,
              openToWork: true,
              githubUrl: true,
              linkedinUrl: true,
              portfolioUrl: true,
              resumeUrl: true,
              resumeName: true,
              resumeSize: true,
            },
          },
          resumes: {
            orderBy: { createdAt: 'desc' },
            select: {
              id: true,
              displayName: true,
              fileSize: true,
              createdAt: true,
            },
          },
        },
      });

      if (!member || member.status !== 'Active' || member.emailVerified === false) {
        throw new AppError(404, 'NOT_FOUND', 'Member profile not found');
      }

      await recordRecruiterProfileView({ viewer: req.user, target: member });

      const isSelf = member.id === meId;
      const [relConn, acceptedConnections] = await Promise.all([
        isSelf ? Promise.resolve(null) : findConnectionBetween(meId, member.id),
        prisma.connection.findMany({
          where: {
            status: 'accepted',
            OR: [{ requesterId: member.id }, { recipientId: member.id }],
          },
          orderBy: { updatedAt: 'desc' },
          select: {
            requesterId: true,
            recipientId: true,
          },
        }),
      ]);

      const peerIds = Array.from(
        new Set(
          acceptedConnections.map((c) =>
            c.requesterId === member.id ? c.recipientId : c.requesterId
          )
        )
      );

      const connectionUsers =
        peerIds.length > 0
          ? await prisma.user.findMany({
              where: {
                id: { in: peerIds },
                status: 'Active',
                emailVerified: true,
              },
              select: PUBLIC_PERSON_SELECT,
            })
          : [];

      const rel = isSelf
        ? { connectionStatus: 'none' as ConnectionRelationStatus, connectionId: null }
        : getConnectionRelation(meId, relConn);

      const nowMs = Date.now();
      res.json({
        profile: {
          id: member.id,
          name: member.name,
          role: member.role,
          city: member.profile?.location || member.city || '',
          verified: member.verified,
          isSelf,
          isOnline: isSelf || isUserOnline(member.lastSeenAt, nowMs),
          joinedAt: member.joinedAt || '',
          companyName: member.companyName || member.profile?.currentCompany || '',
          companyWebsite: member.companyWebsite || member.profile?.portfolioUrl || '',
          companyLegalName: member.profile?.companyLegalName ?? '',
          companyLogoUrl: member.profile?.companyLogoUrl ?? '',
          companyIndustry: member.profile?.companyIndustry ?? '',
          companySize: member.profile?.companySize ?? '',
          companyType: member.profile?.companyType ?? '',
          companyAddress: member.profile?.companyAddress ?? '',
          companyState: member.profile?.companyState ?? '',
          companyPinCode: member.profile?.companyPinCode ?? '',
          companyAbout: member.profile?.companyAbout ?? '',
          headline: member.profile?.headline ?? '',
          currentRole: member.profile?.currentRole ?? '',
          currentCompany: member.profile?.currentCompany ?? '',
          summary: member.profile?.summary ?? '',
          bio: member.profile?.bio ?? '',
          totalExperience: member.profile?.totalExperience ?? '',
          currentSalary: member.profile?.currentSalary ?? '',
          noticePeriod: member.profile?.noticePeriod ?? '',
          preferredLocations: member.profile?.preferredLocations ?? [],
          preferredRole: member.profile?.preferredRole ?? '',
          preferredSalary: member.profile?.preferredSalary ?? '',
          preferredShift: member.profile?.preferredShift ?? '',
          jobType: member.profile?.jobType ?? '',
          employmentType: member.profile?.employmentType ?? '',
          resumes: member.resumes.length > 0
            ? member.resumes.map((resume) => ({
            id: resume.id,
            displayName: resume.displayName,
            fileSize: resume.fileSize,
            createdAt: resume.createdAt.toISOString(),
            downloadUrl: `/api/profile/resumes/${member.id}/${resume.id}`,
          }))
            : member.profile?.resumeUrl
              ? [{
                  id: 'primary',
                  displayName: member.profile.resumeName || 'Resume',
                  fileSize: member.profile.resumeSize || '',
                  createdAt: '',
                  downloadUrl: `/api/profile/resumes/${member.id}`,
                }]
              : [],
          skills: safeStringArray(member.profile?.skills),
          experience: safeObjectArray(member.profile?.experience),
          education: safeObjectArray(member.profile?.education),
          photoUrl: getAvatarUrl(member.avatarUrl, member.profile?.photoUrl),
          avatarUrl: getAvatarUrl(member.avatarUrl, member.profile?.photoUrl),
          openToWork: Boolean(member.profile?.openToWork),
          links: {
            github: member.profile?.githubUrl ?? '',
            linkedin: member.profile?.linkedinUrl ?? '',
            portfolio: member.profile?.portfolioUrl ?? '',
          },
          connectionStatus: rel.connectionStatus,
          connectionId: rel.connectionId,
          connectionsCount: peerIds.length,
          connections: connectionUsers.map((u) => ({
            id: u.id,
            name: u.name,
            role: u.role,
            city: u.city,
            headline: u.profile?.headline ?? '',
            photoUrl: getAvatarUrl(u.avatarUrl, u.profile?.photoUrl),
            avatarUrl: getAvatarUrl(u.avatarUrl, u.profile?.photoUrl),
            verified: u.verified,
            isOnline: u.id === meId || isUserOnline(u.lastSeenAt, nowMs),
          })),
        },
      });
    } catch (err) {
      next(err);
    }
  });

  // Send a connection request to another member
  router.post('/connections/:peerId/request', connectionLimiter, async (req, res, next) => {
    try {
      const meId = req.user!.id;
      const peerId = String(req.params.peerId ?? '').trim();
      if (!peerId) {
        throw new AppError(400, 'INVALID_PEER', 'Invalid member ID');
      }
      if (peerId === meId) {
        throw new AppError(
          400,
          'CANNOT_CONNECT_SELF',
          'You cannot send a connection request to yourself'
        );
      }

      const peer = await prisma.user.findUnique({
        where: { id: peerId },
        select: { id: true, status: true, emailVerified: true },
      });
      if (!peer || peer.status !== 'Active' || peer.emailVerified === false) {
        throw new AppError(404, 'NOT_FOUND', 'Member not found or unavailable');
      }

      const existing = await findConnectionBetween(meId, peerId);
      if (existing) {
        if (existing.status === 'accepted') {
          res.json({
            connectionId: existing.id,
            connectionStatus: 'accepted' as ConnectionRelationStatus,
          });
          return;
        }
        if (existing.status === 'pending') {
          // If the other person already sent us a request, accept it automatically
          if (existing.recipientId === meId) {
            const accepted = await prisma.connection.update({
              where: { id: existing.id },
              data: { status: 'accepted' },
              select: { id: true },
            });
            res.json({
              connectionId: accepted.id,
              connectionStatus: 'accepted' as ConnectionRelationStatus,
            });
            return;
          }
          res.json({
            connectionId: existing.id,
            connectionStatus: 'pending_sent' as ConnectionRelationStatus,
          });
          return;
        }
        // Previously rejected — re-open request with caller as requester
        const reopened = await prisma.connection.update({
          where: { id: existing.id },
          data: {
            requesterId: meId,
            recipientId: peerId,
            status: 'pending',
          },
          select: { id: true },
        });
        res.status(201).json({
          connectionId: reopened.id,
          connectionStatus: 'pending_sent' as ConnectionRelationStatus,
        });
        return;
      }

      const created = await prisma.connection.create({
        data: {
          requesterId: meId,
          recipientId: peerId,
          status: 'pending',
        },
        select: { id: true },
      });

      res.status(201).json({
        connectionId: created.id,
        connectionStatus: 'pending_sent' as ConnectionRelationStatus,
      });
    } catch (err) {
      next(err);
    }
  });

  // Accept or reject an incoming connection request
  router.post(
    '/connections/:connectionId/respond',
    connectionLimiter,
    async (req, res, next) => {
      try {
        const meId = req.user!.id;
        const connectionId = String(req.params.connectionId ?? '').trim();
        const parsed = respondConnectionSchema.safeParse(req.body);
        if (!parsed.success) {
          throw new AppError(400, 'VALIDATION_ERROR', 'Invalid action');
        }

        const conn = await prisma.connection.findUnique({
          where: { id: connectionId },
          select: {
            id: true,
            requesterId: true,
            recipientId: true,
            status: true,
          },
        });
        if (!conn) {
          throw new AppError(404, 'NOT_FOUND', 'Connection request not found');
        }
        if (conn.recipientId !== meId) {
          throw new AppError(
            403,
            'FORBIDDEN',
            'Only the recipient can respond to this request'
          );
        }
        if (conn.status !== 'pending') {
          throw new AppError(
            409,
            'ALREADY_HANDLED',
            'This connection request has already been handled'
          );
        }

        const nextStatus = parsed.data.action === 'accept' ? 'accepted' : 'rejected';
        const updated = await prisma.connection.update({
          where: { id: conn.id },
          data: { status: nextStatus },
          select: { id: true, status: true },
        });

        res.json({
          connectionId: updated.id,
          connectionStatus: updated.status as ConnectionRelationStatus,
        });
      } catch (err) {
        next(err);
      }
    }
  );

  // Cancel a sent request or remove an accepted connection
  router.delete('/connections/:connectionId', async (req, res, next) => {
    try {
      const meId = req.user!.id;
      const connectionId = String(req.params.connectionId ?? '').trim();

      const conn = await prisma.connection.findUnique({
        where: { id: connectionId },
        select: {
          id: true,
          requesterId: true,
          recipientId: true,
          status: true,
        },
      });
      if (!conn) {
        throw new AppError(404, 'NOT_FOUND', 'Connection not found');
      }
      if (conn.requesterId !== meId && conn.recipientId !== meId) {
        throw new AppError(403, 'FORBIDDEN', 'Not allowed to remove this connection');
      }
      if (conn.status === 'pending' && conn.requesterId !== meId) {
        throw new AppError(
          403,
          'FORBIDDEN',
          'Use respond to decline an incoming request'
        );
      }

      await prisma.connection.delete({ where: { id: conn.id } });
      res.json({ connectionStatus: 'none' as ConnectionRelationStatus });
    } catch (err) {
      next(err);
    }
  });

  router.get('/conversations/:peerId', async (req, res, next) => {
    try {
      const meId = req.user!.id;
      const peerId = String(req.params.peerId ?? '').trim();
      if (!peerId) {
        throw new AppError(400, 'INVALID_PEER', 'Invalid recipient ID');
      }
      if (peerId === meId) {
        throw new AppError(
          400,
          'CANNOT_MESSAGE_SELF',
          'You cannot open a chat with yourself'
        );
      }

      const peer = await prisma.user.findUnique({
        where: { id: peerId },
        select: {
          ...PUBLIC_PERSON_SELECT,
          status: true,
          emailVerified: true,
        },
      });

      if (!peer || peer.status !== 'Active' || peer.emailVerified === false) {
        throw new AppError(404, 'NOT_FOUND', 'User not found or unavailable');
      }

      void touchLastSeen(meId);

      const [latestMessages, relConn, peerConnectionsCount] = await Promise.all([
        prisma.message.findMany({
          where: {
            OR: [
              { senderId: meId, recipientId: peerId },
              { senderId: peerId, recipientId: meId },
            ],
          },
          orderBy: { createdAt: 'desc' },
          take: 100,
          select: {
            id: true,
            senderId: true,
            recipientId: true,
            body: true,
            readAt: true,
            createdAt: true,
            sender: {
              select: { id: true, name: true, role: true, avatarUrl: true },
            },
          },
        }),
        findConnectionBetween(meId, peerId),
        prisma.connection.count({
          where: {
            status: 'accepted',
            OR: [{ requesterId: peerId }, { recipientId: peerId }],
          },
        }),
        prisma.message.updateMany({
          where: {
            senderId: peerId,
            recipientId: meId,
            readAt: null,
          },
          data: { readAt: new Date() },
        }),
      ]);

      const rel = getConnectionRelation(meId, relConn);
      const nowMs = Date.now();
      const messages = latestMessages.reverse().map((m) => ({
        id: m.id,
        senderId: m.senderId,
        recipientId: m.recipientId,
        body: m.body,
        readAt: m.readAt ? m.readAt.toISOString() : null,
        createdAt: m.createdAt.toISOString(),
        sender: {
          id: m.sender.id,
          name: m.sender.name,
          role: m.sender.role,
          avatarUrl: m.sender.avatarUrl,
        },
      }));

      res.json({
        peer: {
          id: peer.id,
          name: peer.name,
          role: peer.role,
          city: peer.city,
          headline: peer.profile?.headline ?? '',
          photoUrl: getAvatarUrl(peer.avatarUrl, peer.profile?.photoUrl),
          avatarUrl: getAvatarUrl(peer.avatarUrl, peer.profile?.photoUrl),
          verified: peer.verified,
          isOnline: isUserOnline(peer.lastSeenAt, nowMs),
          connectionStatus: rel.connectionStatus,
          connectionId: rel.connectionId,
          connectionsCount: peerConnectionsCount,
        },
        messages,
      });
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/conversations/:peerId/messages',
    messageLimiter,
    async (req, res, next) => {
      try {
        const meId = req.user!.id;
        const peerId = String(req.params.peerId ?? '').trim();
        if (!peerId) {
          throw new AppError(400, 'INVALID_PEER', 'Invalid recipient ID');
        }
        if (peerId === meId) {
          throw new AppError(
            400,
            'CANNOT_MESSAGE_SELF',
            'You cannot send a message to yourself'
          );
        }

        const parsed = sendMessageSchema.safeParse(req.body);
        if (!parsed.success) {
          throw new AppError(
            400,
            'VALIDATION_ERROR',
            parsed.error.issues[0]?.message ?? 'Invalid message',
            parsed.error.issues
          );
        }

        const peer = await prisma.user.findUnique({
          where: { id: peerId },
          select: {
            id: true,
            status: true,
            emailVerified: true,
          },
        });

        if (!peer) {
          throw new AppError(404, 'NOT_FOUND', 'Recipient not found');
        }
        if (peer.status !== 'Active' || peer.emailVerified === false) {
          throw new AppError(
            403,
            'RECIPIENT_UNAVAILABLE',
            'This user is currently unavailable for messaging'
          );
        }

        const conn = await findConnectionBetween(meId, peerId);
        if (!conn || conn.status !== 'accepted') {
          throw new AppError(
            403,
            'CONNECTION_REQUIRED',
            'Send a connection request and wait for them to accept before chatting.'
          );
        }

        const filtered = stripContactInfo(parsed.data.body);
        const finalBody = filtered.sanitized.trim();
        if (!finalBody) {
          const isContactOnly =
            (filtered.removedPhone || filtered.removedEmail) &&
            !filtered.removedNumberWord &&
            !filtered.removedRestrictedWord;
          throw new AppError(
            400,
            isContactOnly ? 'CONTACT_INFO_BLOCKED' : 'CONTENT_RESTRICTED',
            getContactWarningMessage(
              filtered.removedPhone,
              filtered.removedEmail,
              filtered.removedNumberWord,
              filtered.removedRestrictedWord
            )
          );
        }

        const created = await prisma.message.create({
          data: {
            senderId: meId,
            recipientId: peerId,
            body: finalBody,
          },
          select: {
            id: true,
            senderId: true,
            recipientId: true,
            body: true,
            readAt: true,
            createdAt: true,
            sender: {
              select: { id: true, name: true, role: true, avatarUrl: true },
            },
          },
        });

        void touchLastSeen(meId);

        res.status(201).json({
          redacted: filtered.changed,
          removedPhone: filtered.removedPhone,
          removedEmail: filtered.removedEmail,
          removedNumberWord: filtered.removedNumberWord,
          removedRestrictedWord: filtered.removedRestrictedWord,
          message: {
            id: created.id,
            senderId: created.senderId,
            recipientId: created.recipientId,
            body: created.body,
            readAt: created.readAt ? created.readAt.toISOString() : null,
            createdAt: created.createdAt.toISOString(),
            sender: {
              id: created.sender.id,
              name: created.sender.name,
              role: created.sender.role,
              avatarUrl: created.sender.avatarUrl,
            },
          },
        });
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
