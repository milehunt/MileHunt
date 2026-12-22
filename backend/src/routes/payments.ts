import crypto from 'node:crypto';
import type { PlanCode } from '@prisma/client';
import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { getEnv } from '../lib/env.js';
import { hasActivePaidPlan, PLAN_DURATION_DAYS, PLANS } from '../lib/plans.js';
import { prisma } from '../lib/prisma.js';
import { formatDisplayDate } from '../lib/serializers.js';
import { requireAuth } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';

const createOrderSchema = z.object({
  planCode: z.enum(['seeker_pass', 'recruiter_pass']),
});

const verifyPaymentSchema = z.object({
  razorpay_order_id: z.string().trim().min(1),
  razorpay_payment_id: z.string().trim().min(1),
  razorpay_signature: z.string().trim().min(1),
});

function timingSafeHexEqual(expected: string, received: string): boolean {
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(received, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function verifyRazorpayPaymentSignature(
  orderId: string,
  paymentId: string,
  signature: string,
  secret: string
): boolean {
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
  return timingSafeHexEqual(expected, signature);
}

export function verifyRazorpayWebhookSignature(
  rawBody: Buffer,
  signature: string,
  webhookSecret: string
): boolean {
  const expected = crypto
    .createHmac('sha256', webhookSecret)
    .update(rawBody)
    .digest('hex');
  return timingSafeHexEqual(expected, signature);
}

async function grantPlanForPaidOrder(
  razorpayOrderId: string,
  razorpayPaymentId: string
): Promise<PlanCode | null> {
  const tx = await prisma.transaction.findUnique({
    where: { razorpayOrderId },
  });
  if (!tx) return null;
  if (tx.status === 'Paid') return tx.planCode;

  const expiresAt = new Date(
    Date.now() + PLAN_DURATION_DAYS * 24 * 60 * 60 * 1000
  );

  await prisma.$transaction([
    prisma.transaction.update({
      where: { id: tx.id },
      data: {
        status: 'Paid',
        razorpayPaymentId,
      },
    }),
    ...(tx.userId
      ? [
          prisma.user.update({
            where: { id: tx.userId },
            data: {
              plan: tx.planCode,
              planExpiresAt: expiresAt,
              ...(tx.planCode === 'recruiter_pass' ? { verified: true } : {}),
            },
          }),
        ]
      : []),
  ]);

  return tx.planCode;
}

export function createPaymentsRouter() {
  const router = Router();

  router.get('/plans', (_req, res) => {
    const env = getEnv();
    const configured = Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET);
    res.json({
      plans: Object.values(PLANS),
      configured,
      keyId: configured ? env.RAZORPAY_KEY_ID : null,
    });
  });

  router.get('/my-plan', requireAuth, async (req, res, next) => {
    try {
      const user = await prisma.user.findUnique({
        where: { id: req.user!.id },
        select: { plan: true, planExpiresAt: true },
      });
      const active = hasActivePaidPlan(user?.plan, user?.planExpiresAt);
      res.json({
        plan: active && user ? user.plan : 'free',
        planExpiresAt: active ? user?.planExpiresAt ?? null : null,
        active,
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/create-order', requireAuth, async (req, res, next) => {
    try {
      const env = getEnv();
      if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) {
        throw new AppError(
          503,
          'PAYMENTS_NOT_CONFIGURED',
          'Razorpay payments are not configured on the server yet.'
        );
      }

      const { planCode } = createOrderSchema.parse(req.body);
      const plan = PLANS[planCode];

      if (planCode === 'seeker_pass' && req.user!.role !== 'seeker') {
        throw new AppError(
          403,
          'FORBIDDEN',
          'Seeker Pass is only available for job seeker accounts.'
        );
      }
      if (planCode === 'recruiter_pass' && req.user!.role !== 'recruiter') {
        throw new AppError(
          403,
          'FORBIDDEN',
          'Recruiter Pass is only available for recruiter accounts.'
        );
      }

      const authHeader = Buffer.from(
        `${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`
      ).toString('base64');

      const orderRes = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${authHeader}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: plan.amountPaise,
          currency: 'INR',
          receipt: `mh_${Date.now()}`,
          notes: {
            userId: req.user!.id,
            planCode,
          },
        }),
      });

      if (!orderRes.ok) {
        throw new AppError(
          502,
          'PAYMENT_GATEWAY_ERROR',
          'Unable to create Razorpay order right now.'
        );
      }

      const order = (await orderRes.json()) as {
        id: string;
        amount: number;
        currency: string;
      };

      await prisma.transaction.create({
        data: {
          userId: req.user!.id,
          userName: req.user!.name,
          planCode,
          planName: `${plan.name} (₹${plan.priceInr}${plan.interval})`,
          amount: `₹${plan.priceInr}`,
          amountPaise: plan.amountPaise,
          currency: order.currency || 'INR',
          razorpayOrderId: order.id,
          date: formatDisplayDate(),
          status: 'Pending',
        },
      });

      res.status(201).json({
        orderId: order.id,
        amountPaise: order.amount,
        currency: order.currency || 'INR',
        keyId: env.RAZORPAY_KEY_ID,
        plan,
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/verify', requireAuth, async (req, res, next) => {
    try {
      const env = getEnv();
      if (!env.RAZORPAY_KEY_SECRET) {
        throw new AppError(
          503,
          'PAYMENTS_NOT_CONFIGURED',
          'Razorpay payments are not configured on the server yet.'
        );
      }

      const { razorpay_order_id, razorpay_payment_id, razorpay_signature } =
        verifyPaymentSchema.parse(req.body);

      const tx = await prisma.transaction.findUnique({
        where: { razorpayOrderId: razorpay_order_id },
      });
      if (!tx || tx.userId !== req.user!.id) {
        throw new AppError(404, 'ORDER_NOT_FOUND', 'Payment order not found.');
      }

      const valid = verifyRazorpayPaymentSignature(
        razorpay_order_id,
        razorpay_payment_id,
        razorpay_signature,
        env.RAZORPAY_KEY_SECRET
      );
      if (!valid) {
        throw new AppError(
          400,
          'INVALID_PAYMENT_SIGNATURE',
          'Payment signature verification failed.'
        );
      }

      const planCode = await grantPlanForPaidOrder(
        razorpay_order_id,
        razorpay_payment_id
      );

      res.json({
        verified: true,
        planCode,
        message: 'Payment verified and plan activated.',
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}

export async function handleRazorpayWebhook(
  req: Request,
  res: Response
): Promise<void> {
  const env = getEnv();
  if (!env.RAZORPAY_WEBHOOK_SECRET) {
    res.status(503).json({
      error: {
        code: 'WEBHOOK_NOT_CONFIGURED',
        message: 'Razorpay webhook secret is not configured.',
      },
    });
    return;
  }

  const signature = req.header('x-razorpay-signature') ?? '';
  const rawBody = Buffer.isBuffer(req.body)
    ? req.body
    : Buffer.from(JSON.stringify(req.body ?? {}));

  if (
    !signature ||
    !verifyRazorpayWebhookSignature(
      rawBody,
      signature,
      env.RAZORPAY_WEBHOOK_SECRET
    )
  ) {
    res.status(400).json({
      error: {
        code: 'INVALID_WEBHOOK_SIGNATURE',
        message: 'Invalid webhook signature.',
      },
    });
    return;
  }

  let event: {
    event?: string;
    payload?: {
      payment?: { entity?: { id?: string; order_id?: string } };
      refund?: { entity?: { payment_id?: string } };
    };
  };
  try {
    event = JSON.parse(rawBody.toString('utf8'));
  } catch {
    res.status(400).json({
      error: { code: 'INVALID_JSON', message: 'Invalid webhook payload.' },
    });
    return;
  }

  if (event.event === 'payment.captured') {
    const orderId = event.payload?.payment?.entity?.order_id;
    const paymentId = event.payload?.payment?.entity?.id;
    if (orderId && paymentId) {
      await grantPlanForPaidOrder(orderId, paymentId);
    }
  } else if (event.event === 'refund.processed') {
    const paymentId = event.payload?.refund?.entity?.payment_id;
    if (paymentId) {
      await prisma.transaction.updateMany({
        where: { razorpayPaymentId: paymentId },
        data: { status: 'Refunded' },
      });
    }
  }

  res.status(200).json({ received: true });
}
