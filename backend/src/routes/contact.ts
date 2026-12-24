import crypto from 'node:crypto';
import rateLimit from 'express-rate-limit';
import { Router } from 'express';
import { z } from 'zod';
import { sendEmail } from '../lib/email.js';
import { getEnv } from '../lib/env.js';
import { prisma } from '../lib/prisma.js';
import { formatDisplayDate } from '../lib/serializers.js';
import { type AuthRateLimitOptions } from '../middleware/rateLimit.js';

const contactSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Please enter your full name')
    .max(100, 'Name is too long'),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Please enter a valid email address'),
  subject: z
    .string()
    .trim()
    .transform((v) => v.replace(/[\r\n]+/g, ' '))
    .pipe(
      z
        .string()
        .min(3, 'Subject is required')
        .max(160, 'Subject is too long')
    ),
  message: z
    .string()
    .trim()
    .min(10, 'Message must be at least 10 characters')
    .max(4000, 'Message is too long'),
  kind: z.enum(['contact', 'bug_report']).default('contact'),
});

export function createContactRouter(rateLimitOptions?: AuthRateLimitOptions) {
  const router = Router();
  const envDefaults = getEnv();
  const contactLimiter = rateLimit({
    windowMs: rateLimitOptions?.windowMs ?? envDefaults.AUTH_RATE_LIMIT_WINDOW_MS,
    max: rateLimitOptions?.max ?? envDefaults.AUTH_RATE_LIMIT_MAX,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        error: {
          code: 'TOO_MANY_REQUESTS',
          message: 'Too many contact requests. Please try again later.',
        },
      });
    },
  });

  router.post('/', contactLimiter, async (req, res, next) => {
    try {
      const data = contactSchema.parse(req.body);
      const env = getEnv();
      const contactMessage = prisma.contactMessage.create({
        data: {
          name: data.name,
          email: data.email,
          subject: data.subject,
          message: data.message,
        },
        select: {
          id: true,
          createdAt: true,
        },
      });
      const operations =
        data.kind === 'bug_report'
          ? await prisma.$transaction([
              contactMessage,
              prisma.report.create({
                data: {
                  id: `rep-${crypto.randomUUID()}`,
                  targetType: 'Bug',
                  targetTitle: data.subject.replace(/^Bug report:\s*/i, ''),
                  reason: data.message,
                  reportedBy: `${data.name} <${data.email}>`,
                  reporterId: null,
                  createdAt: formatDisplayDate(),
                  status: 'Open',
                },
              }),
            ])
          : [await contactMessage];
      const [saved] = operations;

      let emailSent = true;
      try {
        await sendEmail({
          to: env.SUPPORT_EMAIL,
          replyTo: data.email,
          subject: `[MileHunt Contact] ${data.subject}`,
          text: [
            `New contact message (#${saved.id})`,
            `From: ${data.name} <${data.email}>`,
            `Subject: ${data.subject}`,
            '',
            data.message,
          ].join('\n'),
        });
      } catch (emailErr) {
        emailSent = false;
        console.error('Failed to send contact email notification:', emailErr);
      }

      res.status(201).json({
        ok: true,
        reportCreated: data.kind === 'bug_report',
        emailSent,
        message: emailSent
          ? 'Your message has been sent. Our support team will reply soon.'
          : 'Your message has been saved. Our support team will review it soon.',
        id: saved.id,
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
