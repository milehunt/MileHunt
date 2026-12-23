import crypto from 'node:crypto';
import type { OAuthProvider, UserRole } from '@prisma/client';
import { Router, type Request, type Response } from 'express';
import {
  hashPassword,
  resolveCookieSameSite,
  setSessionCookie,
  signSessionToken,
} from '../lib/auth.js';
import { getEnv } from '../lib/env.js';
import { prisma } from '../lib/prisma.js';

const OAUTH_STATE_COOKIE = 'milehunt_oauth_state';
const OAUTH_STATE_TTL_MS = 10 * 60 * 1000;
const INDIA_STATES = [
  'Andaman & Nicobar', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh', 'Chhattisgarh',
  'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh',
  'Jammu & Kashmir', 'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh',
  'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Puducherry', 'Punjab',
  'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
];

interface ProviderConfig {
  provider: OAuthProvider;
  clientId: string;
  clientSecret: string;
  callbackUrl: string;
  authUrl: string;
  tokenUrl: string;
  userInfoUrl: string;
  scope: string;
}

function getProviderConfig(provider: OAuthProvider): ProviderConfig | null {
  const env = getEnv();
  if (provider === 'google') {
    if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET || !env.GOOGLE_CALLBACK_URL) {
      return null;
    }
    return {
      provider: 'google',
      clientId: env.GOOGLE_CLIENT_ID,
      clientSecret: env.GOOGLE_CLIENT_SECRET,
      callbackUrl: env.GOOGLE_CALLBACK_URL,
      authUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
      tokenUrl: 'https://oauth2.googleapis.com/token',
      userInfoUrl: 'https://openidconnect.googleapis.com/v1/userinfo',
      scope: 'openid email profile',
    };
  }
  if (!env.LINKEDIN_CLIENT_ID || !env.LINKEDIN_CLIENT_SECRET || !env.LINKEDIN_CALLBACK_URL) {
    return null;
  }
  return {
    provider: 'linkedin',
    clientId: env.LINKEDIN_CLIENT_ID,
    clientSecret: env.LINKEDIN_CLIENT_SECRET,
    callbackUrl: env.LINKEDIN_CALLBACK_URL,
    authUrl: 'https://www.linkedin.com/oauth/v2/authorization',
    tokenUrl: 'https://www.linkedin.com/oauth/v2/accessToken',
    userInfoUrl: 'https://api.linkedin.com/v2/userinfo',
    scope: 'openid profile email',
  };
}

function redirectLoginError(res: Response, message: string): void {
  const env = getEnv();
  const base = env.FRONTEND_ORIGIN.replace(/\/+$/, '');
  res.redirect(`${base}/login?oauth_error=${encodeURIComponent(message)}`);
}

function formatJoinedDate(date = new Date()): string {
  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

function parseRequestedRole(raw: unknown): 'seeker' | 'recruiter' | null {
  if (raw === undefined || raw === '') return 'seeker';
  if (raw === 'seeker' || raw === 'recruiter') return raw;
  return null;
}

function setOAuthStateCookie(res: Response, value: string): void {
  const env = getEnv();
  const sameSite = resolveCookieSameSite();
  res.cookie(OAUTH_STATE_COOKIE, value, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production' || sameSite === 'none',
    sameSite,
    maxAge: OAUTH_STATE_TTL_MS,
    path: '/',
  });
}

function clearOAuthStateCookie(res: Response): void {
  const env = getEnv();
  const sameSite = resolveCookieSameSite();
  res.clearCookie(OAUTH_STATE_COOKIE, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production' || sameSite === 'none',
    sameSite,
    path: '/',
  });
}

async function handleOAuthStart(
  provider: OAuthProvider,
  req: Request,
  res: Response
): Promise<void> {
  const config = getProviderConfig(provider);
  if (!config) {
    redirectLoginError(
      res,
      `${provider === 'google' ? 'Google' : 'LinkedIn'} login is not configured on the server yet.`
    );
    return;
  }

  const role = parseRequestedRole(req.query.role);
  if (!role) {
    redirectLoginError(res, 'Social login only allows seeker or recruiter roles.');
    return;
  }

  const requestedState = typeof req.query.profileState === 'string' ? req.query.profileState : '';
  const profileState = INDIA_STATES.includes(requestedState) ? requestedState : '';

  const state = crypto.randomBytes(24).toString('hex');
  setOAuthStateCookie(res, `${state}.${role}.${encodeURIComponent(profileState)}`);

  const params = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: config.callbackUrl,
    response_type: 'code',
    scope: config.scope,
    state,
  });

  res.redirect(`${config.authUrl}?${params.toString()}`);
}

async function handleOAuthCallback(
  provider: OAuthProvider,
  req: Request,
  res: Response
): Promise<void> {
  const config = getProviderConfig(provider);
  if (!config) {
    redirectLoginError(
      res,
      `${provider === 'google' ? 'Google' : 'LinkedIn'} login is not configured on the server yet.`
    );
    return;
  }

  const stored = req.cookies?.[OAUTH_STATE_COOKIE];
  clearOAuthStateCookie(res);

  if (req.query.error === 'access_denied') {
    redirectLoginError(
      res,
      `${provider === 'google' ? 'Google' : 'LinkedIn'} sign-in was cancelled.`
    );
    return;
  }

  const code = typeof req.query.code === 'string' ? req.query.code : '';
  const state = typeof req.query.state === 'string' ? req.query.state : '';

  if (
    !code ||
    !state ||
    typeof stored !== 'string' ||
    !stored.includes('.')
  ) {
    redirectLoginError(res, 'OAuth login cancelled or invalid state.');
    return;
  }

  const [expectedState, rawRole, encodedProfileState = ''] = stored.split('.');
  let profileState = '';
  try {
    const requestedState = decodeURIComponent(encodedProfileState);
    if (INDIA_STATES.includes(requestedState)) profileState = requestedState;
  } catch { /* Invalid optional state simply remains unset. */ }
  const role: 'seeker' | 'recruiter' =
    rawRole === 'recruiter' ? 'recruiter' : 'seeker';

  if (!expectedState || !safeEqual(state, expectedState)) {
    redirectLoginError(res, 'OAuth state verification failed.');
    return;
  }

  try {
    const tokenBody = new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: config.callbackUrl,
      client_id: config.clientId,
      client_secret: config.clientSecret,
    });

    const tokenRes = await fetch(config.tokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: tokenBody.toString(),
    });

    if (!tokenRes.ok) {
      redirectLoginError(res, 'Failed to exchange OAuth authorization code.');
      return;
    }

    const tokenData = (await tokenRes.json()) as { access_token?: string };
    if (!tokenData.access_token) {
      redirectLoginError(res, 'OAuth provider did not return an access token.');
      return;
    }

    const profileRes = await fetch(config.userInfoUrl, {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    if (!profileRes.ok) {
      redirectLoginError(res, 'Failed to fetch user profile from provider.');
      return;
    }

    const profile = (await profileRes.json()) as {
      sub?: string;
      email?: string;
      email_verified?: boolean;
      name?: string;
    };

    if (!profile.sub || !profile.email) {
      redirectLoginError(res, 'OAuth provider did not return a verified email.');
      return;
    }

    if (profile.email_verified === false) {
      redirectLoginError(res, 'Please verify your email with the provider first.');
      return;
    }

    const email = profile.email.trim().toLowerCase();
    const displayName = (profile.name || email.split('@')[0] || 'MileHunt User')
      .trim()
      .slice(0, 100);

    let user: {
      id: string;
      name: string;
      email: string;
      role: UserRole;
      verified: boolean;
      status: 'Active' | 'Suspended';
      tokenVersion: number;
    } | null = null;

    const existingOAuth = await prisma.oAuthAccount.findUnique({
      where: {
        provider_providerUserId: {
          provider,
          providerUserId: profile.sub,
        },
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            verified: true,
            status: true,
            tokenVersion: true,
          },
        },
      },
    });

    if (existingOAuth) {
      user = existingOAuth.user;
    } else {
      const existingByEmail = await prisma.user.findUnique({
        where: { email },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          verified: true,
          status: true,
          emailVerified: true,
          state: true,
          tokenVersion: true,
        },
      });

      if (existingByEmail) {
        if (existingByEmail.role === 'admin') {
          redirectLoginError(
            res,
            'Admin accounts cannot sign in with social login.'
          );
          return;
        }
        if (existingByEmail.status === 'Suspended') {
          redirectLoginError(res, 'Your account has been suspended.');
          return;
        }
        if (existingByEmail.emailVerified === false) {
          // Reclaim unverified account safely so a pre-registered password cannot access it
          const randomPasswordHash = await hashPassword(
            crypto.randomBytes(32).toString('hex')
          );
          const updated = await prisma.user.update({
            where: { id: existingByEmail.id },
            data: {
              passwordHash: randomPasswordHash,
              emailVerified: true,
              ...(profileState && !existingByEmail.state ? { state: profileState } : {}),
              tokenVersion: { increment: 1 },
            },
            select: {
              id: true,
              name: true,
              email: true,
              role: true,
              verified: true,
              status: true,
              tokenVersion: true,
            },
          });
          await prisma.emailOtp.updateMany({
            where: { userId: existingByEmail.id, usedAt: null },
            data: { usedAt: new Date() },
          });
          user = updated;
        } else {
          user = existingByEmail;
          if (profileState && !existingByEmail.state) {
            await prisma.user.update({ where: { id: existingByEmail.id }, data: { state: profileState } });
          }
        }
        await prisma.oAuthAccount.create({
          data: {
            provider,
            providerUserId: profile.sub,
            userId: existingByEmail.id,
          },
        });
      } else {
        // Never allow social login to create an admin account
        const randomPassword = crypto.randomBytes(32).toString('hex');
        const passwordHash = await hashPassword(randomPassword);
        const created = await prisma.user.create({
          data: {
            name: displayName,
            email,
            passwordHash,
            role,
            state: profileState,
            status: 'Active',
            verified: false,
            emailVerified: true,
            joinedAt: formatJoinedDate(),
          },
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            verified: true,
            status: true,
            tokenVersion: true,
          },
        });
        await prisma.oAuthAccount.create({
          data: {
            provider,
            providerUserId: profile.sub,
            userId: created.id,
          },
        });
        user = created;
      }
    }

    if (!user || user.role === 'admin') {
      redirectLoginError(
        res,
        'Admin accounts cannot sign in with social login.'
      );
      return;
    }
    if (user.status === 'Suspended') {
      redirectLoginError(res, 'Your account has been suspended.');
      return;
    }

    const token = signSessionToken(
      {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        verified: user.verified,
        avatarUrl: 'avatarUrl' in user ? (user.avatarUrl as string | null) : null,
      },
      user.tokenVersion ?? 0
    );
    setSessionCookie(res, token);

    const env = getEnv();
    const base = env.FRONTEND_ORIGIN.replace(/\/+$/, '');
    const dest = user.role === 'recruiter' ? '/recruiter' : '/jobs';
    res.redirect(`${base}${dest}`);
  } catch (err) {
    console.error(`OAuth ${provider} error:`, err);
    redirectLoginError(res, 'Unable to complete social login right now.');
  }
}

export function createOAuthRouter() {
  const router = Router();

  router.get('/oauth/providers', (_req, res) => {
    res.json({
      google: Boolean(getProviderConfig('google')),
      linkedin: Boolean(getProviderConfig('linkedin')),
    });
  });

  router.get('/google', (req, res) => {
    void handleOAuthStart('google', req, res);
  });

  router.get('/google/callback', (req, res) => {
    void handleOAuthCallback('google', req, res);
  });

  router.get('/linkedin', (req, res) => {
    void handleOAuthStart('linkedin', req, res);
  });

  router.get('/linkedin/callback', (req, res) => {
    void handleOAuthCallback('linkedin', req, res);
  });

  return router;
}
