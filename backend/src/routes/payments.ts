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
  razorpayPaymentId: string,
  paidCheck?: { amount?: number; currency?: string }
): Promise<{ status: 'activated' | 'already_paid' | 'not_found' | 'refunded' | 'amount_mismatch'; planCode: PlanCode | null }> {
  const tx = await prisma.transaction.findUnique({
    where: { razorpayOrderId },
  });
  if (!tx) return { status: 'not_found', planCode: null };
  if (tx.status === 'Refunded') return { status: 'refunded', planCode: null };
  if (tx.status === 'Paid') return { status: 'already_paid', planCode: tx.planCode };
  if (
    paidCheck &&
    ((paidCheck.amount !== undefined && paidCheck.amount !== tx.amountPaise) ||
      (paidCheck.currency !== undefined &&
        paidCheck.currency.toUpperCase() !== tx.currency.toUpperCase()))
  ) {
    return { status: 'amount_mismatch', planCode: null };
  }

  let expiresAt = new Date(
    Date.now() + PLAN_DURATION_DAYS * 24 * 60 * 60 * 1000
  );
  if (tx.userId) {
    const existingUser = await prisma.user.findUnique({
      where: { id: tx.userId },
      select: { plan: true, planExpiresAt: true },
    });
    if (
      existingUser &&
      existingUser.plan === tx.planCode &&
      existingUser.planExpiresAt &&
      existingUser.planExpiresAt.getTime() > Date.now()
    ) {
      expiresAt = new Date(
        existingUser.planExpiresAt.getTime() +
          PLAN_DURATION_DAYS * 24 * 60 * 60 * 1000
      );
    }
  }

  const transition = await prisma.transaction.updateMany({
    where: { id: tx.id, status: 'Pending' },
    data: {
      status: 'Paid',
      razorpayPaymentId,
    },
  });

  if (transition.count === 0) {
    const latest = await prisma.transaction.findUnique({
      where: { razorpayOrderId },
      select: { status: true, planCode: true },
    });
    if (latest?.status === 'Refunded') return { status: 'refunded', planCode: null };
    return { status: 'already_paid', planCode: latest?.planCode ?? tx.planCode };
  }

  if (tx.userId) {
    await prisma.user
      .update({
        where: { id: tx.userId },
        data: {
          plan: tx.planCode,
          planExpiresAt: expiresAt,
          ...(tx.planCode === 'recruiter_pass' ? { verified: true } : {}),
        },
      })
      .catch((err: unknown) => {
        if (
          !(
            err &&
            typeof err === 'object' &&
            'code' in err &&
            (err as { code?: string }).code === 'P2025'
          )
        ) {
          throw err;
        }
      });
  }

  return { status: 'activated', planCode: tx.planCode };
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
        signal: AbortSignal.timeout(10_000),
        body: JSON.stringify({
          amount: plan.amountPaise,
          currency: 'INR',
          receipt: `mh_${crypto.randomUUID().replace(/-/g, '').slice(0, 24)}`,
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
        id?: string;
        amount?: number;
        currency?: string;
      };
      if (!order?.id || typeof order.amount !== 'number') {
        throw new AppError(
          502,
          'PAYMENT_GATEWAY_ERROR',
          'Payment gateway returned an invalid order response.'
        );
      }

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

      let result;
      try {
        result = await grantPlanForPaidOrder(
          razorpay_order_id,
          razorpay_payment_id
        );
      } catch (err: unknown) {
        if (
          err &&
          typeof err === 'object' &&
          'code' in err &&
          (err as { code?: string }).code === 'P2002'
        ) {
          throw new AppError(
            409,
            'PAYMENT_CONFLICT',
            'This payment ID is already associated with another order.'
          );
        }
        throw err;
      }

      if (result.status === 'refunded') {
        throw new AppError(
          400,
          'ORDER_REFUNDED',
          'This payment has already been refunded and cannot activate a plan.'
        );
      }
      if (!result.planCode) {
        throw new AppError(
          404,
          'ORDER_NOT_FOUND',
          'Payment order not found.'
        );
      }

      res.json({
        verified: true,
        planCode: result.planCode,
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
  if (!Buffer.isBuffer(req.body)) {
    res.status(400).json({
      error: {
        code: 'INVALID_BODY',
        message: 'Expected raw JSON webhook body.',
      },
    });
    return;
  }
  const rawBody = req.body;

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
      payment?: {
        entity?: {
          id?: string;
          order_id?: string;
          amount?: number;
          currency?: string;
        };
      };
      refund?: { entity?: { payment_id?: string; amount?: number } };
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

  try {
    if (event.event === 'payment.captured') {
      const entity = event.payload?.payment?.entity;
      if (entity?.order_id && entity?.id) {
        const result = await grantPlanForPaidOrder(entity.order_id, entity.id, {
          amount: entity.amount,
          currency: entity.currency,
        });
        if (result.status === 'amount_mismatch') {
          console.error(
            'Razorpay webhook amount/currency mismatch for order:',
            entity.order_id
          );
        }
      }
    } else if (event.event === 'refund.processed') {
      const paymentId = event.payload?.refund?.entity?.payment_id;
      const refundAmount = event.payload?.refund?.entity?.amount;
      if (paymentId) {
        const tx = await prisma.transaction.findFirst({
          where: { razorpayPaymentId: paymentId },
          select: { id: true, userId: true, amountPaise: true, planCode: true },
        });
        const isFullRefund =
          !tx || refundAmount === undefined || refundAmount >= tx.amountPaise;
        if (isFullRefund) {
          await prisma.transaction.updateMany({
            where: { razorpayPaymentId: paymentId },
            data: { status: 'Refunded' },
          });
          if (tx?.userId) {
            const otherActivePaid = await prisma.transaction.findFirst({
              where: {
                userId: tx.userId,
                status: 'Paid',
                id: { not: tx.id },
                planCode: tx.planCode,
              },
              select: { id: true },
            });
            if (!otherActivePaid) {
              await prisma.user
                .update({
                  where: { id: tx.userId },
                  data: { plan: 'free', planExpiresAt: null },
                })
                .catch(() => {});
            }
          }
        }
      }
    }

    res.status(200).json({ received: true });
  } catch (err) {
    console.error('Razorpay webhook processing error:', err);
    res.status(500).json({
      error: {
        code: 'WEBHOOK_PROCESSING_ERROR',
        message: 'Failed to process webhook event.',
      },
    });
  }
}
