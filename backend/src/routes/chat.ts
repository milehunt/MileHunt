import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import {
  getContactWarningMessage,
  stripContactInfo,
} from '../lib/contactFilter.js';
import { prisma } from '../lib/prisma.js';
import { requireAuth } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';

const ONLINE_WINDOW_MS = 5 * 60 * 1000;
const MAX_MESSAGE_LENGTH = 1000;

const sendMessageSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, 'Message cannot be empty')
    .max(MAX_MESSAGE_LENGTH, `Message must be ${MAX_MESSAGE_LENGTH} characters or less`),
});

const PUBLIC_PERSON_SELECT = {
  id: true,
  name: true,
  role: true,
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
  role: 'seeker' | 'recruiter' | 'admin';
  city: string;
  verified: boolean;
  lastSeenAt: Date | null;
  createdAt: Date;
  profile: {
    headline: string;
    photoUrl: string;
  } | null;
}

function isUserOnline(lastSeenAt: Date | null | undefined, nowMs: number): boolean {
  if (!lastSeenAt) return false;
  return nowMs - lastSeenAt.getTime() <= ONLINE_WINDOW_MS;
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

  router.use(requireAuth);

  // List live verified members (seeker + recruiter, matching GET /api/stats liveProfiles)
  // plus any active verified user who already has a message thread with the caller.
  router.get('/people', async (req, res, next) => {
    try {
      const meId = req.user!.id;
      const nowMs = Date.now();
      void touchLastSeen(meId);

      const [liveUsers, recentMessages] = await Promise.all([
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
      ]);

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
      const extraPeerIds = Array.from(lastByPeer.keys()).filter(
        (id) => id !== meId && !liveIds.has(id)
      );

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
        return {
          id: u.id,
          name: u.name,
          role: u.role,
          city: u.city,
          headline: u.profile?.headline ?? '',
          photoUrl: u.profile?.photoUrl ?? '',
          verified: u.verified,
          isSelf,
          isLiveProfile,
          isOnline: isSelf || isUserOnline(u.lastSeenAt, nowMs),
          unreadCount: isSelf ? 0 : (unreadByPeer.get(u.id) ?? 0),
          lastMessage: last ? last.body : null,
          lastMessageFromMe: last ? last.fromMe : false,
          lastMessageAt: last ? last.createdAt.toISOString() : null,
        };
      };

      const people = [
        ...liveUsers.map((u) => formatPerson(u, true)),
        ...extraUsers.map((u) => formatPerson(u, false)),
      ].sort((a, b) => {
        if (a.isSelf !== b.isSelf) return a.isSelf ? 1 : -1;
        if (a.unreadCount !== b.unreadCount) return b.unreadCount - a.unreadCount;
        if (a.isOnline !== b.isOnline) return a.isOnline ? -1 : 1;
        const aTime = a.lastMessageAt ? new Date(a.lastMessageAt).getTime() : 0;
        const bTime = b.lastMessageAt ? new Date(b.lastMessageAt).getTime() : 0;
        if (aTime !== bTime) return bTime - aTime;
        return a.name.localeCompare(b.name);
      });

      let totalUnread = 0;
      for (const p of people) {
        totalUnread += p.unreadCount;
      }

      res.json({
        liveCount: liveUsers.length,
        totalUnread,
        people,
      });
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

      const [latestMessages] = await Promise.all([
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

      const nowMs = Date.now();
      const messages = latestMessages.reverse().map((m) => ({
        id: m.id,
        senderId: m.senderId,
        recipientId: m.recipientId,
        body: m.body,
        readAt: m.readAt ? m.readAt.toISOString() : null,
        createdAt: m.createdAt.toISOString(),
      }));

      res.json({
        peer: {
          id: peer.id,
          name: peer.name,
          role: peer.role,
          city: peer.city,
          headline: peer.profile?.headline ?? '',
          photoUrl: peer.profile?.photoUrl ?? '',
          verified: peer.verified,
          isOnline: isUserOnline(peer.lastSeenAt, nowMs),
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
          },
        });
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
