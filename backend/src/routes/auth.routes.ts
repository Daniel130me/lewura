import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { prisma } from '../lib/prisma.js';
import { ApiError } from '../middleware/error.js';
import { requireAuth } from '../middleware/auth.js';
import { env, isProd } from '../config/env.js';
import {
  SESSION_COOKIE,
  sessionCookieOptions,
  signSession,
  sha256Hex,
  generateVerificationCode,
  hashPassword,
  verifyPassword,
} from '../lib/auth.js';
import { isValidNinFormat, ninHash, ninLast3 } from '../lib/nin.js';
import { startSignupSchema, verifyCodeSchema, credentialsSchema, profilePatchSchema } from '../validators/auth.js';

/**
 * Auth routes — the 4-step prototype signup, login, logout, profile.
 *
 * Flow (mirrors the prototype onboarding):
 *   1. POST /email     — start signup: create user, issue 6-digit code
 *   2. POST /verify    — confirm the code
 *   3. POST /password  — set a password → session established
 *   4. PATCH /me       — complete account (names, country, phone, DOB, NIN)
 *
 * SIMULATED IMPLEMENTATIONS (flagged):
 * - Email delivery: no email provider is connected. The code is logged to
 *   the server console and returned as `devCode` outside production. A
 *   separately gated production fallback can expose it temporarily.
 * - NIN verification: accepted after format check (see lib/nin.ts).
 */

const VERIFICATION_TTL_MS = 10 * 60 * 1000;
const MAX_CODE_ATTEMPTS = 5;

// Stricter than the global limiter — applied ONLY to the credential
// endpoints that brute-force targets care about. Reads like /auth/me are
// covered by the global limiter and must not eat the credential budget.
// 100/15min keeps automated test suites runnable against a dev deployment;
// production should tune this down (and add per-account + CAPTCHA backoff).
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'RATE_LIMITED', message: 'Too many attempts — try again in a few minutes' },
});

export const authRoutes = Router();

function setSession(res: import('express').Response, userId: string): void {
  res.cookie(SESSION_COOKIE, signSession(userId), sessionCookieOptions());
}

function publicUser(user: {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  country: string | null;
  phone: string | null;
  dob: Date | null;
  ninLast3: string | null;
  ninVerifiedAt: Date | null;
  emailVerifiedAt: Date | null;
  passwordHash: string | null;
  createdAt: Date;
}) {
  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    country: user.country,
    phone: user.phone,
    dob: user.dob?.toISOString().slice(0, 10) ?? null,
    ninLast3: user.ninLast3,
    ninVerified: user.ninVerifiedAt != null,
    emailVerified: user.emailVerifiedAt != null,
    hasPassword: user.passwordHash != null,
    createdAt: user.createdAt.toISOString(),
  };
}

// ── Step 1: start signup ──────────────────────────────────────────────────
authRoutes.post('/api/auth/email', authLimiter, async (req, res) => {
  const { email } = startSignupSchema.parse(req.body);

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing?.passwordHash) {
    // FLAG (user enumeration): we return 409 so the UI can route the person
    // to login. Production would respond 200 either way and notify by email.
    throw new ApiError(409, 'ACCOUNT_EXISTS', 'An account with this email already exists — log in instead');
  }

  // Verified but abandoned before setting a password → jump to password step.
  if (existing?.emailVerifiedAt) {
    res.json({ ok: true, next: 'password' as const });
    return;
  }

  const user =
    existing ??
    (await prisma.user.create({ data: { email } }));

  // One active code at a time: consume older ones, then issue the new code.
  await prisma.emailVerification.updateMany({
    where: { userId: user.id, consumedAt: null },
    data: { consumedAt: new Date() },
  });
  const code = generateVerificationCode();
  await prisma.emailVerification.create({
    data: {
      userId: user.id,
      codeHash: sha256Hex(code, env.SESSION_SECRET),
      purpose: 'SIGNUP',
      expiresAt: new Date(Date.now() + VERIFICATION_TTL_MS),
    },
  });

  // SIMULATED email delivery — no provider connected (see header note).
  console.log(`[simulated-email] verification code for ${email}: ${code}`);

  res.json({
    ok: true,
    next: 'verify' as const,
    ...(!isProd || env.ALLOW_INSECURE_VERIFICATION_CODE_DISPLAY
      ? { devCode: code }
      : {}),
  });
});

// ── Step 2: verify the code ───────────────────────────────────────────────
authRoutes.post('/api/auth/verify', authLimiter, async (req, res) => {
  const { email, code } = verifyCodeSchema.parse(req.body);

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) throw new ApiError(400, 'NO_PENDING_VERIFICATION', 'Start again with your email address');

  const verification = await prisma.emailVerification.findFirst({
    where: { userId: user.id, consumedAt: null },
    orderBy: { createdAt: 'desc' },
  });
  if (!verification) throw new ApiError(400, 'NO_PENDING_VERIFICATION', 'Request a new code');
  if (verification.expiresAt.getTime() < Date.now()) {
    throw new ApiError(410, 'CODE_EXPIRED', 'That code has expired — request a new one');
  }
  if (verification.attempts >= MAX_CODE_ATTEMPTS) {
    throw new ApiError(429, 'TOO_MANY_ATTEMPTS', 'Too many wrong attempts — request a new code');
  }

  if (sha256Hex(code, env.SESSION_SECRET) !== verification.codeHash) {
    await prisma.emailVerification.update({
      where: { id: verification.id },
      data: { attempts: { increment: 1 } },
    });
    throw new ApiError(400, 'CODE_INVALID', 'That code is not correct — check and try again');
  }

  await prisma.$transaction([
    prisma.emailVerification.update({
      where: { id: verification.id },
      data: { consumedAt: new Date() },
    }),
    prisma.user.update({
      where: { id: user.id },
      data: { emailVerifiedAt: user.emailVerifiedAt ?? new Date() },
    }),
  ]);

  res.json({ ok: true, next: 'password' as const });
});

// ── Step 3: set the password (session established) ────────────────────────
authRoutes.post('/api/auth/password', authLimiter, async (req, res) => {
  const { email, password } = credentialsSchema.parse(req.body);

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user?.emailVerifiedAt) {
    throw new ApiError(400, 'NOT_VERIFIED', 'Verify your email first');
  }
  if (user.passwordHash) {
    throw new ApiError(409, 'ACCOUNT_EXISTS', 'This account already has a password — log in instead');
  }

  const passwordHash = await hashPassword(password);
  const updated = await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash },
  });

  setSession(res, user.id);
  res.status(201).json({ ok: true, user: publicUser(updated) });
});

// ── Login / logout ────────────────────────────────────────────────────────
authRoutes.post('/api/auth/login', authLimiter, async (req, res) => {
  const { email, password } = credentialsSchema.parse(req.body);

  const user = await prisma.user.findUnique({ where: { email } });
  // Generic message: do not reveal whether the email exists.
  if (!user?.passwordHash || !(await verifyPassword(password, user.passwordHash))) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  setSession(res, user.id);
  res.json({ ok: true, user: publicUser(user) });
});

authRoutes.post('/api/auth/logout', (req, res) => {
  res.clearCookie(SESSION_COOKIE, { path: '/' });
  res.json({ ok: true });
});

// ── Session + profile ─────────────────────────────────────────────────────
// Full session profile (public fields only) — used by the profile page and
// the signup flow to decide what still needs completing.
authRoutes.get('/api/auth/me', requireAuth, async (req, res) => {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: req.user!.id },
    select: {
      id: true, email: true, firstName: true, lastName: true, country: true,
      phone: true, dob: true, ninLast3: true, ninVerifiedAt: true,
      emailVerifiedAt: true, passwordHash: true, createdAt: true,
    },
  });
  res.json({ user: publicUser(user) });
});

// Step 4 (signup) and later profile edits share one endpoint. The payload is
// partial: only provided fields are written, and the NIN hash is recomputed
// ONLY when a new number is submitted (never from placeholder data).
authRoutes.patch('/api/auth/me', requireAuth, async (req, res) => {
  const patch = profilePatchSchema.parse(req.body);
  const currentUser = await prisma.user.findUniqueOrThrow({
    where: { id: req.user!.id },
    select: { ninVerifiedAt: true },
  });

  const data: Record<string, unknown> = {};
  if (patch.firstName !== undefined) data.firstName = patch.firstName;
  if (patch.lastName !== undefined) data.lastName = patch.lastName;
  if (patch.country !== undefined) data.country = patch.country;
  if (patch.phone !== undefined) data.phone = patch.phone;
  if (patch.dob !== undefined) data.dob = patch.dob;
  if (patch.nin !== undefined) {
    // SIMULATED NIN verification — format check only (see lib/nin.ts).
    data.ninHash = ninHash(patch.nin);
    data.ninLast3 = ninLast3(patch.nin);
    if (!currentUser.ninVerifiedAt) data.ninVerifiedAt = new Date();
  }

  const updated = await prisma.user.update({ where: { id: req.user!.id }, data });

  res.json({ ok: true, user: publicUser(updated) });
});
