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

interface LinkedInProfile {
  sub?: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
  given_name?: string;
  family_name?: string;
  picture?: string;
}

interface OAuthSessionUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  verified: boolean;
  avatarUrl: string | null;
  status: 'Active' | 'Suspended';
  tokenVersion: number;
  emailVerified?: boolean;
  linkedinId?: string | null;
  state?: string;
}

function hasLinkedInSubject(
  profile: LinkedInProfile
): profile is LinkedInProfile & { sub: string } {
  return typeof profile.sub === 'string' && Boolean(profile.sub.trim());
}

function frontendBaseUrl(): string {
  const env = getEnv();
  return (env.FRONTEND_URL || env.FRONTEND_ORIGIN).replace(/\/+$/, '');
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
  const callbackUrl = env.LINKEDIN_REDIRECT_URI || env.LINKEDIN_CALLBACK_URL;
  if (!env.LINKEDIN_CLIENT_ID || !env.LINKEDIN_CLIENT_SECRET || !callbackUrl) {
    return null;
  }
  return {
    provider: 'linkedin',
    clientId: env.LINKEDIN_CLIENT_ID,
    clientSecret: env.LINKEDIN_CLIENT_SECRET,
    callbackUrl,
    authUrl: 'https://www.linkedin.com/oauth/v2/authorization',
    tokenUrl: 'https://www.linkedin.com/oauth/v2/accessToken',
    userInfoUrl: 'https://api.linkedin.com/v2/userinfo',
    scope: 'openid profile email',
  };
}

function redirectLoginError(res: Response, message: string): void {
  res.redirect(`${frontendBaseUrl()}/login?oauth_error=${encodeURIComponent(message)}`);
}

function redirectLinkedInError(
  res: Response,
  error: 'linkedin_cancelled' | 'linkedin_failed',
  mode: 'login' | 'signup' = 'login'
): void {
  const destination = mode === 'signup' ? 'register' : 'login';
  res.redirect(`${frontendBaseUrl()}/${destination}?error=${error}`);
}

function logOAuth(provider: OAuthProvider, step: string, outcome: string): void {
  console.info(`[oauth] provider=${provider} step=${step} outcome=${outcome}`);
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

function assertLinkedInUserAllowed(user: OAuthSessionUser): void {
  if (user.role === 'admin') {
    throw new Error('Admin accounts cannot sign in with LinkedIn');
  }
  if (user.status === 'Suspended') {
    throw new Error('Suspended accounts cannot sign in with LinkedIn');
  }
}

function getLinkedInProfileName(profile: LinkedInProfile): string {
  return (
    profile.name?.trim().slice(0, 100) ||
    [profile.given_name, profile.family_name]
      .filter(Boolean)
      .join(' ')
      .trim()
      .slice(0, 100)
  );
}

function getLinkedInProfileUpdates(
  user: OAuthSessionUser,
  profile: LinkedInProfile,
  email: string,
  emailVerified: boolean
): {
  name?: string;
  email?: string;
  avatarUrl?: string;
  emailVerified?: boolean;
} {
  const storedEmail = user.email.trim();
  const profileUpdates: {
    name?: string;
    email?: string;
    avatarUrl?: string;
    emailVerified?: boolean;
  } = {};
  const profileName = getLinkedInProfileName(profile);
  const profilePicture = profile.picture?.trim();

  if (!user.name.trim() && profileName) {
    profileUpdates.name = profileName;
  }
  if (!user.avatarUrl?.trim() && profilePicture) {
    profileUpdates.avatarUrl = profilePicture;
  }
  if (!storedEmail && email && emailVerified) {
    profileUpdates.email = email;
  }
  if (
    !user.emailVerified &&
    email &&
    emailVerified &&
    (!storedEmail || storedEmail.toLowerCase() === email)
  ) {
    profileUpdates.emailVerified = true;
  }

  return profileUpdates;
}

function parseRequestedRole(raw: unknown): 'seeker' | 'recruiter' | null {
  if (raw === undefined || raw === '') return 'seeker';
  if (raw === 'seeker' || raw === 'recruiter') return raw;
  return null;
}

function setOAuthStateCookie(
  res: Response,
  value: string,
  provider: OAuthProvider
): void {
  const env = getEnv();
  const sameSite = provider === 'linkedin' ? 'lax' : resolveCookieSameSite();
  res.cookie(OAUTH_STATE_COOKIE, value, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production' || sameSite === 'none',
    sameSite,
    maxAge: OAUTH_STATE_TTL_MS,
    path: '/',
  });
}

function clearOAuthStateCookie(res: Response, provider: OAuthProvider): void {
  const env = getEnv();
  const sameSite = provider === 'linkedin' ? 'lax' : resolveCookieSameSite();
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
  const rawMode = typeof req.query.mode === 'string' ? req.query.mode : 'login';
  if (rawMode !== 'login' && rawMode !== 'signup') {
    if (provider === 'linkedin') {
      redirectLinkedInError(res, 'linkedin_failed');
    } else {
      redirectLoginError(res, 'Invalid social sign-in mode.');
    }
    return;
  }
  const mode = rawMode;
  if (
    provider === 'linkedin' &&
    mode === 'signup' &&
    req.query.termsAccepted !== 'true'
  ) {
    logOAuth(provider, 'terms_consent', 'missing');
    if (provider === 'linkedin') {
      redirectLinkedInError(res, 'linkedin_failed', mode);
    } else {
      res.redirect(`${frontendBaseUrl()}/register?error=google_terms_required`);
    }
    return;
  }

  const config = getProviderConfig(provider);
  if (!config) {
    if (provider === 'linkedin') {
      redirectLinkedInError(res, 'linkedin_failed', mode);
      return;
    }
    const message = 'Google login is not configured on the server yet.';
    if (mode === 'signup') {
      res.redirect(`${frontendBaseUrl()}/register?oauth_error=${encodeURIComponent(message)}`);
    } else {
      redirectLoginError(res, message);
    }
    return;
  }

  const role = parseRequestedRole(req.query.role);
  if (!role) {
    if (provider === 'linkedin') {
      redirectLinkedInError(res, 'linkedin_failed', mode);
      return;
    }
    redirectLoginError(res, 'Social login only allows seeker or recruiter roles.');
    return;
  }

  const requestedState = typeof req.query.profileState === 'string' ? req.query.profileState : '';
  const profileState = INDIA_STATES.includes(requestedState) ? requestedState : '';

  const state = crypto.randomBytes(24).toString('hex');
  setOAuthStateCookie(
    res,
    `${state}.${role}.${encodeURIComponent(profileState)}.${mode}`,
    provider
  );
  logOAuth(provider, 'authorization_start', 'redirecting_to_provider');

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
  logOAuth(provider, 'callback', 'received');
  const config = getProviderConfig(provider);
  if (!config) {
    redirectLoginError(
      res,
      `${provider === 'google' ? 'Google' : 'LinkedIn'} login is not configured on the server yet.`
    );
    return;
  }

  const stored = req.cookies?.[OAUTH_STATE_COOKIE];
  clearOAuthStateCookie(res, provider);
  const [, , , rawMode = 'login'] =
    typeof stored === 'string' ? stored.split('.') : [];
  const mode = rawMode === 'signup' ? 'signup' : 'login';

  if (req.query.error === 'access_denied') {
    logOAuth(provider, 'provider_authorization', 'cancelled');
    if (provider === 'linkedin') {
      redirectLinkedInError(res, 'linkedin_cancelled', mode);
    } else if (mode === 'signup') {
      res.redirect(`${frontendBaseUrl()}/register?error=google_cancelled`);
    } else {
      redirectLoginError(res, 'Google sign-in was cancelled.');
    }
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
      logOAuth(provider, 'token_exchange', `failed_${tokenRes.status}`);
      redirectLoginError(res, 'Failed to exchange OAuth authorization code.');
      return;
    }

    const tokenData = (await tokenRes.json()) as { access_token?: string };
    if (!tokenData.access_token) {
      logOAuth(provider, 'token_exchange', 'missing_access_token');
      redirectLoginError(res, 'OAuth provider did not return an access token.');
      return;
    }
    logOAuth(provider, 'token_exchange', 'succeeded');

    const profileRes = await fetch(config.userInfoUrl, {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    if (!profileRes.ok) {
      logOAuth(provider, 'profile_fetch', `failed_${profileRes.status}`);
      redirectLoginError(res, 'Failed to fetch user profile from provider.');
      return;
    }
    logOAuth(provider, 'profile_fetch', 'succeeded');

    const profile = (await profileRes.json()) as {
      sub?: string;
      email?: string;
      email_verified?: boolean;
      name?: string;
      picture?: string;
    };

    if (!profile.sub || !profile.email) {
      logOAuth(provider, 'profile_validation', 'missing_identity_fields');
      redirectLoginError(res, 'OAuth provider did not return a verified email.');
      return;
    }

    if (profile.email_verified === false) {
      logOAuth(provider, 'profile_validation', 'email_unverified');
      redirectLoginError(res, 'Please verify your email with the provider first.');
      return;
    }
    logOAuth(provider, 'profile_validation', 'verified');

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
      googleId: string | null;
      avatarUrl: string | null;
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
            googleId: true,
            avatarUrl: true,
          },
        },
      },
    });

    if (existingOAuth) {
      logOAuth(provider, 'identity_lookup', 'provider_account_match');
      if (provider === 'google' && existingOAuth.user.googleId !== profile.sub) {
        user = await prisma.user.update({
          where: { id: existingOAuth.user.id },
          data: {
            googleId: profile.sub,
            ...(!existingOAuth.user.avatarUrl && profile.picture
              ? { avatarUrl: profile.picture }
              : {}),
          },
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            verified: true,
            status: true,
            tokenVersion: true,
            googleId: true,
            avatarUrl: true,
          },
        });
      } else {
        user = existingOAuth.user;
      }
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
          googleId: true,
          avatarUrl: true,
        },
      });

      if (existingByEmail) {
        logOAuth(provider, 'identity_lookup', 'email_account_match');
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
              ...(provider === 'google' ? { googleId: profile.sub } : {}),
              ...(!existingByEmail.avatarUrl && profile.picture
                ? { avatarUrl: profile.picture }
                : {}),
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
              googleId: true,
              avatarUrl: true,
            },
          });
          await prisma.emailOtp.updateMany({
            where: { userId: existingByEmail.id, usedAt: null },
            data: { usedAt: new Date() },
          });
          user = updated;
        } else {
          user = await prisma.user.update({
            where: { id: existingByEmail.id },
            data: {
              ...(provider === 'google' ? { googleId: profile.sub } : {}),
              ...(!existingByEmail.avatarUrl && profile.picture
                ? { avatarUrl: profile.picture }
                : {}),
              ...(profileState && !existingByEmail.state ? { state: profileState } : {}),
            },
            select: {
              id: true,
              name: true,
              email: true,
              role: true,
              verified: true,
              status: true,
              tokenVersion: true,
              googleId: true,
              avatarUrl: true,
            },
          });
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
            ...(provider === 'google' ? { googleId: profile.sub, authProvider: 'google' } : {}),
            avatarUrl: profile.picture || null,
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
            googleId: true,
            avatarUrl: true,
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
        logOAuth(provider, 'user_creation', 'created');
      }
    }

    if (!user || user.role === 'admin' || user.role === 'employee') {
      redirectLoginError(
        res,
        'This account cannot sign in with social login.'
      );
      return;
    }
    if (user.status === 'Suspended') {
      redirectLoginError(res, 'Your account has been suspended.');
      return;
    }

    logOAuth(provider, 'identity_persistence', 'complete');
    const token = signSessionToken(
      {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        verified: user.verified,
        avatarUrl: 'avatarUrl' in user ? (user.avatarUrl as string | null) : null,
        permissions: [],
        isActive: true,
      },
      user.tokenVersion ?? 0
    );
    setSessionCookie(res, token);
    logOAuth(provider, 'session_cookie', 'set');

    const env = getEnv();
    const base = env.FRONTEND_ORIGIN.replace(/\/+$/, '');
    const dest = user.role === 'recruiter' ? '/recruiter' : '/jobs';
    logOAuth(provider, 'redirect', 'frontend');
    res.redirect(`${base}${dest}`);
  } catch (err) {
    const errorName = err instanceof Error ? err.name : 'UnknownError';
    console.error(
      `[oauth] provider=${provider} step=callback outcome=failed error=${errorName}`
    );
    redirectLoginError(res, 'Unable to complete social login right now.');
  }
}

async function findOrCreateLinkedInUser(
  profile: LinkedInProfile & { sub: string },
  role: UserRole,
  profileState: string,
  email: string,
  emailVerified: boolean
): Promise<{ user: OAuthSessionUser; created: boolean }> {
  const select = {
    id: true,
    name: true,
    email: true,
    role: true,
    verified: true,
    avatarUrl: true,
    status: true,
    tokenVersion: true,
    emailVerified: true,
    linkedinId: true,
    state: true,
  } as const;

  const existingByLinkedInId = await prisma.user.findUnique({
    where: { linkedinId: profile.sub },
    select,
  });
  if (existingByLinkedInId) {
    assertLinkedInUserAllowed(existingByLinkedInId);
    const profileUpdates = getLinkedInProfileUpdates(
      existingByLinkedInId,
      profile,
      email,
      emailVerified
    );
    if (Object.keys(profileUpdates).length === 0) {
      return { user: existingByLinkedInId, created: false };
    }
    const updated = await prisma.user.update({
      where: { id: existingByLinkedInId.id },
      data: profileUpdates,
      select,
    });
    return { user: updated, created: false };
  }

  const legacyLinkedInAccount = await prisma.oAuthAccount.findUnique({
    where: {
      provider_providerUserId: {
        provider: 'linkedin',
        providerUserId: profile.sub,
      },
    },
    include: { user: { select } },
  });
  if (legacyLinkedInAccount) {
    const user = legacyLinkedInAccount.user;
    assertLinkedInUserAllowed(user);
    if (user.linkedinId && user.linkedinId !== profile.sub) {
      throw new Error('LinkedIn identity is already linked to another account');
    }
    const profileUpdates = getLinkedInProfileUpdates(
      user,
      profile,
      email,
      emailVerified
    );
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        linkedinId: profile.sub,
        ...profileUpdates,
      },
      select,
    });
    return { user: updated, created: false };
  }

  if (!email || !emailVerified) {
    throw new Error('LinkedIn must provide a verified email for account linking');
  }

  const existingByEmail = await prisma.user.findFirst({
    where: { email: { equals: email, mode: 'insensitive' } },
    select,
  });
  if (existingByEmail) {
    assertLinkedInUserAllowed(existingByEmail);
    if (existingByEmail.linkedinId && existingByEmail.linkedinId !== profile.sub) {
      throw new Error('LinkedIn identity is already linked to another account');
    }
    const reclaimUnverifiedAccount = !existingByEmail.emailVerified;
    const profileUpdates = getLinkedInProfileUpdates(
      existingByEmail,
      profile,
      email,
      emailVerified
    );
    const updated = await prisma.user.update({
      where: { id: existingByEmail.id },
      data: {
        linkedinId: profile.sub,
        emailVerified,
        ...(reclaimUnverifiedAccount
          ? { passwordHash: null, tokenVersion: { increment: 1 } }
          : {}),
        ...profileUpdates,
        ...(profileState && !existingByEmail.state ? { state: profileState } : {}),
      },
      select,
    });
    if (reclaimUnverifiedAccount) {
      await prisma.emailOtp.updateMany({
        where: { userId: existingByEmail.id, usedAt: null },
        data: { usedAt: new Date() },
      });
    }
    await prisma.oAuthAccount.create({
      data: {
        provider: 'linkedin',
        providerUserId: profile.sub,
        userId: existingByEmail.id,
      },
    });
    return { user: updated, created: false };
  }

  const displayName =
    getLinkedInProfileName(profile) ||
    email.split('@')[0] ||
    'MileHunt User';
  const created = await prisma.user.create({
    data: {
      name: displayName,
      email,
      avatarUrl: profile.picture || null,
      linkedinId: profile.sub,
      authProvider: 'linkedin',
      passwordHash: null,
      role,
      state: profileState,
      status: 'Active',
      verified: false,
      emailVerified,
      joinedAt: formatJoinedDate(),
    },
    select,
  });
  await prisma.oAuthAccount.create({
    data: {
      provider: 'linkedin',
      providerUserId: profile.sub,
      userId: created.id,
    },
  });
  return { user: created, created: true };
}

async function handleLinkedInCallback(req: Request, res: Response): Promise<void> {
  const stored = req.cookies?.[OAUTH_STATE_COOKIE];
  clearOAuthStateCookie(res, 'linkedin');
  const [, , , rawMode = 'login'] =
    typeof stored === 'string' ? stored.split('.') : [];
  const mode = rawMode === 'signup' ? 'signup' : 'login';
  logOAuth('linkedin', 'callback', 'received');

  if (typeof req.query.error === 'string') {
    logOAuth('linkedin', 'provider_authorization', 'cancelled');
    redirectLinkedInError(res, 'linkedin_cancelled', mode);
    return;
  }

  const config = getProviderConfig('linkedin');
  if (!config) {
    redirectLinkedInError(res, 'linkedin_failed', mode);
    return;
  }

  const code = typeof req.query.code === 'string' ? req.query.code : '';
  const state = typeof req.query.state === 'string' ? req.query.state : '';
  if (!code || !state || typeof stored !== 'string' || !stored.includes('.')) {
    redirectLinkedInError(res, 'linkedin_failed', mode);
    return;
  }

  const [expectedState, rawRole, encodedProfileState = '', storedMode = 'login'] =
    stored.split('.');
  if (storedMode !== 'login' && storedMode !== 'signup') {
    redirectLinkedInError(res, 'linkedin_failed', mode);
    return;
  }
  let profileState = '';
  try {
    const requestedState = decodeURIComponent(encodedProfileState);
    if (INDIA_STATES.includes(requestedState)) profileState = requestedState;
  } catch {
    redirectLinkedInError(res, 'linkedin_failed', mode);
    return;
  }
  const role: UserRole = rawRole === 'recruiter' ? 'recruiter' : 'seeker';
  if (!expectedState || !safeEqual(state, expectedState)) {
    redirectLinkedInError(res, 'linkedin_failed', mode);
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
      logOAuth('linkedin', 'token_exchange', `failed_${tokenRes.status}`);
      redirectLinkedInError(res, 'linkedin_failed', mode);
      return;
    }

    const tokenData = (await tokenRes.json()) as { access_token?: string };
    if (!tokenData.access_token) {
      logOAuth('linkedin', 'token_exchange', 'missing_access_token');
      redirectLinkedInError(res, 'linkedin_failed', mode);
      return;
    }
    logOAuth('linkedin', 'token_exchange', 'succeeded');

    const profileRes = await fetch(config.userInfoUrl, {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    if (!profileRes.ok) {
      logOAuth('linkedin', 'profile_fetch', `failed_${profileRes.status}`);
      redirectLinkedInError(res, 'linkedin_failed', mode);
      return;
    }
    logOAuth('linkedin', 'profile_fetch', 'succeeded');

    const profile = (await profileRes.json()) as LinkedInProfile;
    if (!hasLinkedInSubject(profile)) {
      logOAuth('linkedin', 'profile_validation', 'missing_subject');
      redirectLinkedInError(res, 'linkedin_failed', mode);
      return;
    }

    const emailVerified = Boolean(profile.email_verified ?? true);
    const email =
      typeof profile.email === 'string' ? profile.email.trim().toLowerCase() : '';
    const { user, created } = await findOrCreateLinkedInUser(
      profile,
      role,
      profileState,
      email,
      Boolean(emailVerified)
    );
    logOAuth(
      'linkedin',
      'identity_persistence',
      created ? 'created' : 'existing_account'
    );
    if (user.role === 'employee') {
      redirectLinkedInError(res, 'linkedin_failed', mode);
      return;
    }
    const token = signSessionToken(
      {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        verified: user.verified,
        avatarUrl: user.avatarUrl,
        permissions: [],
        isActive: true,
      },
      user.tokenVersion
    );
    setSessionCookie(res, token);
    logOAuth('linkedin', 'session_cookie', 'set');

    if (created) {
      logOAuth('linkedin', 'redirect', 'frontend_onboarding');
      res.redirect(`${frontendBaseUrl()}/profile?onboarding=linkedin`);
      return;
    }
    logOAuth('linkedin', 'redirect', 'frontend');
    res.redirect(`${frontendBaseUrl()}/`);
  } catch (err) {
    const errorName = err instanceof Error ? err.name : 'UnknownError';
    console.error(
      `[oauth] provider=linkedin step=callback outcome=failed error=${errorName}`
    );
    redirectLinkedInError(res, 'linkedin_failed', mode);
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
    void handleLinkedInCallback(req, res);
  });

  return router;
}
