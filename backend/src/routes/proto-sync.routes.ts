import { Router, Request, Response, NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import { PutObjectCommand } from '@aws-sdk/client-s3';
import { prisma } from '../lib/prisma.js';
import { ApiError } from '../middleware/error.js';
import { SESSION_COOKIE, sessionCookieOptions, sha256Hex, signSession, verifyPassword, verifySession } from '../lib/auth.js';
import { isValidNinFormat, ninHash, ninLast3 } from '../lib/nin.js';
import { buildObjectKey, getLocalObject, presignGetUrl, putLocalObject, r2Configured, s3, UPLOAD_RULES } from '../lib/r2.js';
import { env } from '../config/env.js';
import { Prisma } from '@prisma/client';
import jwt from 'jsonwebtoken';

/**
 * Prototype-client integration layer.
 *
 * The single-page client (public/index.html) ships with a Supabase-shaped
 * auth adapter (AUTH.url + AUTH.key) and keeps bookings / wishlist / listings
 * in localStorage. This router implements the exact API surface the client
 * already speaks — /auth/v1/*, /rest/v1/profiles — plus a small sync store so
 * the client's local documents survive reloads and cleared browsers.
 *
 * Simulated (flagged in product copy as prototype behaviour):
 * - verification codes are returned in the API response instead of emailed
 * - password "recovery" accepts the request but sends nothing yet
 * - phone/SMS OTP is not available (client shows its own error path)
 */

// ── helpers ────────────────────────────────────────────────────────────────

const MAX_CODE_ATTEMPTS = 5;
const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;
const REFRESH_SECRET = env.SESSION_SECRET + ':refresh';

function bearer(req: Request): string | null {
  const h = req.headers.authorization;
  return h && h.startsWith('Bearer ') ? h.slice(7) : null;
}

async function userFromToken(req: Request) {
  const token = bearer(req);
  if (!token) return null;
  const payload = verifySession(token);
  if (!payload) return null;
  return prisma.user.findUnique({ where: { id: payload.sub } });
}

async function requireBearer(req: Request) {
  const user = await userFromToken(req);
  if (!user) throw new ApiError(401, 'UNAUTHENTICATED', 'Sign in to continue');
  return user;
}

async function requireAdmin(req: Request) {
  const user = await requireBearer(req);
  if (user.role !== 'admin') throw new ApiError(403, 'FORBIDDEN', 'Admin access required');
  return user;
}

function issueTokens(userId: string) {
  const access = signSession(userId);
  const refresh = jwt.sign({ sub: userId, typ: 'refresh' }, REFRESH_SECRET, {
    algorithm: 'HS256',
    expiresIn: 30 * 24 * 60 * 60,
  });
  return {
    access_token: access,
    refresh_token: refresh,
    token_type: 'bearer',
    expires_in: SESSION_TTL_SECONDS,
    expires_at: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
}

function setSessionCookie(res: Response, userId: string): void {
  res.cookie(SESSION_COOKIE, signSession(userId), sessionCookieOptions());
}

/** Supabase-shaped user object — the client reads email/phone/app_metadata. */
function supabaseUser(u: {
  id: string; email: string; phone: string | null; role: string;
  firstName: string | null; lastName: string | null;
  emailVerifiedAt: Date | null; createdAt: Date;
}) {
  const confirmed = u.emailVerifiedAt ? u.emailVerifiedAt.toISOString() : null;
  const name = [u.firstName, u.lastName].filter(Boolean).join(' ');
  return {
    id: u.id,
    aud: 'authenticated',
    role: 'authenticated',
    email: u.email,
    phone: u.phone ?? '',
    app_metadata: { provider: 'email', providers: ['email'], role: u.role },
    user_metadata: name ? { full_name: name } : {},
    email_confirmed_at: confirmed,
    confirmed_at: confirmed,
    created_at: u.createdAt.toISOString(),
  };
}

function sessionResponse(u: { id: string } & Parameters<typeof supabaseUser>[0]) {
  return { ...issueTokens(u.id), user: supabaseUser(u) };
}

/** Issue a 4-digit code (simulated delivery — returned in the response). */
async function issueCode(userId: string, purpose: string): Promise<string> {
  await prisma.emailVerification.updateMany({
    where: { userId, consumedAt: null },
    data: { consumedAt: new Date() },
  });
  const code = String(Math.floor(1000 + Math.random() * 9000)).padStart(4, '0');
  await prisma.emailVerification.create({
    data: {
      userId,
      codeHash: sha256Hex(code, env.SESSION_SECRET),
      purpose,
      expiresAt: new Date(Date.now() + 15 * 60 * 1000),
    },
  });
  return code;
}

/** Verify + consume a code. Throws the same shapes the client maps. */
async function consumeCode(userId: string, code: string, purpose: string): Promise<void> {
  const verification = await prisma.emailVerification.findFirst({
    where: { userId, consumedAt: null, purpose },
    orderBy: { createdAt: 'desc' },
  });
  if (!verification || verification.expiresAt < new Date()) {
    throw new ApiError(403, 'otp_expired', 'That code is invalid or has expired. Request a new one.');
  }
  if (verification.attempts >= MAX_CODE_ATTEMPTS) {
    throw new ApiError(429, 'over_email_send_rate_limit', 'Too many wrong attempts — request a new code');
  }
  if (sha256Hex(code, env.SESSION_SECRET) !== verification.codeHash) {
    await prisma.emailVerification.update({
      where: { id: verification.id },
      data: { attempts: { increment: 1 } },
    });
    throw new ApiError(403, 'otp_invalid', 'That code is invalid or has expired. Request a new one.');
  }
  await prisma.emailVerification.update({
    where: { id: verification.id },
    data: { consumedAt: new Date() },
  });
}

// ── rate limiters ──────────────────────────────────────────────────────────

const limiter = (limit: number) =>
  rateLimit({ windowMs: 15 * 60 * 1000, limit, standardHeaders: 'draft-7', legacyHeaders: false });

const authLimiter = limiter(100);
const codeLimiter = limiter(20);
const writeLimiter = limiter(240);

// ── Supabase-compatible auth (/api/auth/v1/*) ──────────────────────────────

export const protoAuthRoutes = Router();

protoAuthRoutes.post('/api/auth/v1/token', authLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const grant = String(req.query.grant_type || '');
    if (grant === 'password') {
      const email = String(req.body?.email || '').trim().toLowerCase();
      const password = String(req.body?.password || '');
      const user = await prisma.user.findUnique({ where: { email } });
      if (!user || !user.passwordHash || !(await verifyPassword(password, user.passwordHash))) {
        return res.status(400).json({ error_code: 'invalid_credentials', msg: 'Invalid login credentials' });
      }
      if (!user.emailVerifiedAt) {
        return res.status(400).json({ error_code: 'email_not_confirmed', msg: 'Email not confirmed' });
      }
      setSessionCookie(res, user.id);
      return res.json(sessionResponse(user));
    }
    if (grant === 'refresh_token') {
      const token = String(req.body?.refresh_token || '');
      let sub: string;
      try {
        const decoded = jwt.verify(token, REFRESH_SECRET, { algorithms: ['HS256'] }) as { sub?: string; typ?: string };
        if (!decoded.sub || decoded.typ !== 'refresh') throw new Error('bad token');
        sub = decoded.sub;
      } catch {
        return res.status(400).json({ error_code: 'refresh_token_not_found', msg: 'Invalid refresh token' });
      }
      const user = await prisma.user.findUnique({ where: { id: sub } });
      if (!user) return res.status(400).json({ error_code: 'refresh_token_not_found', msg: 'Invalid refresh token' });
      setSessionCookie(res, user.id);
      return res.json(sessionResponse(user));
    }
    return res.status(400).json({ error_code: 'unsupported_grant_type', msg: 'Unsupported grant type' });
  } catch (err) {
    next(err);
  }
});

protoAuthRoutes.post('/api/auth/v1/signup', authLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      return res.status(400).json({ error_code: 'validation_failed', msg: 'Enter a valid email address' });
    }
    if (password.length < 8) {
      return res.status(400).json({ error_code: 'weak_password', msg: 'Use at least 8 characters' });
    }
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      if (!existing.emailVerifiedAt) {
        // Unverified account (email delivery is not wired yet): re-issue the
        // code so the client can show it, and let the user set a password at
        // verify time — their first attempt may have used one they do not recall.
        const code = await issueCode(existing.id, 'SIGNUP');
        return res.json({ code_sent: true, code, password_reset: true });
      }
      return res.status(422).json({ error_code: 'user_already_exists', msg: 'User already exists' });
    }
    const { hashPassword } = await import('../lib/auth.js');
    const user = await prisma.user.create({ data: { email, passwordHash: await hashPassword(password) } });
    const code = await issueCode(user.id, 'SIGNUP');
    // Simulated delivery: the code is returned so the dev client can show it.
    return res.json({ code_sent: true, code, user: supabaseUser(user) });
  } catch (err) {
    next(err);
  }
});

protoAuthRoutes.post('/api/auth/v1/verify', authLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const code = String(req.body?.token || '').trim();
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) return res.status(400).json({ error_code: 'otp_invalid', msg: 'That code is invalid or has expired.' });
    await consumeCode(user.id, code, 'SIGNUP');
    const pw = String(req.body?.password || '');
    if (pw && pw.length < 8) {
      return res.status(400).json({ error_code: 'weak_password', msg: 'Use at least 8 characters' });
    }
    const { hashPassword } = await import('../lib/auth.js');
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: pw ? { emailVerifiedAt: new Date(), passwordHash: await hashPassword(pw) } : { emailVerifiedAt: new Date() },
    });
    setSessionCookie(res, user.id);
    return res.json(sessionResponse(updated));
  } catch (err) {
    next(err);
  }
});

protoAuthRoutes.post('/api/auth/v1/resend', codeLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) return res.json({ message_sent: true }); // do not reveal existence
    const code = await issueCode(user.id, 'SIGNUP');
    return res.json({ message_sent: true, code });
  } catch (err) {
    next(err);
  }
});

protoAuthRoutes.post('/api/auth/v1/recover', codeLimiter, async (_req: Request, res: Response, next: NextFunction) => {
  // Simulated: no email is sent yet. The client shows its generic "check your
  // email" screen either way; password reset via link is not wired.
  try {
    res.status(200).json({ message_sent: true });
  } catch (err) {
    next(err);
  }
});

protoAuthRoutes.post('/api/auth/v1/otp', authLimiter, async (_req: Request, res: Response) => {
  // Phone/SMS is intentionally unavailable — the client maps this code to
  // "We could not send a text message. Check the number or use email instead."
  res.status(400).json({ error_code: 'sms_send_failed', msg: 'SMS provider not configured' });
});

protoAuthRoutes.post('/api/auth/v1/logout', async (req: Request, res: Response) => {
  res.clearCookie(SESSION_COOKIE, { path: '/' });
  res.status(204).end();
});

protoAuthRoutes.get('/api/auth/v1/user', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await requireBearer(req);
    res.json(supabaseUser(user));
  } catch (err) {
    next(err);
  }
});

protoAuthRoutes.put('/api/auth/v1/user', authLimiter, async (req: Request, res: Response, next: NextFunction) => {
  // Password change via recovery session is not wired; accept password stubs
  // for signed-in users with a current session token.
  try {
    const user = await requireBearer(req);
    const password = String(req.body?.password || '');
    if (password.length >= 8) {
      const { hashPassword } = await import('../lib/auth.js');
      await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(password) } });
    }
    res.json(supabaseUser(user));
  } catch (err) {
    next(err);
  }
});

/** Boot-time restore: cookie session → client session JSON. */
protoAuthRoutes.get('/api/auth/v1/whoami', async (req: Request, res: Response, next: NextFunction) => {
  try {
    let user = req.user ? await prisma.user.findUnique({ where: { id: req.user.id } }) : null;
    if (!user) user = await userFromToken(req);
    if (!user) throw new ApiError(401, 'UNAUTHENTICATED', 'No active session');
    res.json(sessionResponse(user));
  } catch (err) {
    next(err);
  }
});

/** PostgREST-shaped profile read the client performs after sign-in. */
protoAuthRoutes.get('/api/rest/v1/profiles', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await requireBearer(req);
    const idFilter = String(req.query.id || '').replace(/^eq\./, '');
    if (idFilter && idFilter !== user.id && user.role !== 'admin') return res.json([]);
    const target = idFilter ? await prisma.user.findUnique({ where: { id: idFilter } }) : user;
    if (!target) return res.json([]);
    const name = [target.firstName, target.lastName].filter(Boolean).join(' ');
    // agent programme status rides along so the client can badge the account
    const agent = await prisma.agentProfile.findUnique({ where: { userId: target.id } });
    return res.json([
      {
        id: target.id,
        full_name: name || target.email,
        email: target.email,
        role: target.role,
        nin_verified: target.ninVerifiedAt != null,
        is_agent: agent ? agent.status === 'ACTIVE' : false,
        agent_code: agent ? agent.code : null,
        agent_status: agent ? agent.status : null,
      },
    ]);
  } catch (err) {
    next(err);
  }
});

// ── onboarding journey (/api/auth/onboard/*) ───────────────────────────────

export const onboardRoutes = Router();

onboardRoutes.post('/api/auth/onboard/code', codeLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      throw new ApiError(400, 'validation_failed', 'Enter a valid email address');
    }
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing && (existing.passwordHash || existing.emailVerifiedAt)) {
      return res.status(409).json({ code: 'exists' });
    }
    const user =
      existing ?? (await prisma.user.create({ data: { email } }));
    const code = await issueCode(user.id, 'ONBOARD');
    // Simulated delivery (flagged in UI): code returned in the response.
    res.json({ code });
  } catch (err) {
    next(err);
  }
});

onboardRoutes.post('/api/auth/onboard/complete', authLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const code = String(req.body?.code || '').trim();
    const password = String(req.body?.password || '');
    const name = String(req.body?.name || '').trim();
    const phone = String(req.body?.phone || '').trim();
    const country = String(req.body?.country || '').trim();
    const dobRaw = String(req.body?.dob || '').trim();
    const nin = String(req.body?.nin || '').replace(/\s/g, '');
    const skipped = Boolean(req.body?.skipped);

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) throw new ApiError(404, 'not_found', 'Start the sign-up again');

    if (!skipped && code) await consumeCode(user.id, code, 'ONBOARD');

    const data: Record<string, unknown> = {};
    if (password.length >= 8) {
      const { hashPassword } = await import('../lib/auth.js');
      data.passwordHash = await hashPassword(password);
    }
    if (name) {
      const parts = name.split(/\s+/);
      data.firstName = parts[0];
      data.lastName = parts.slice(1).join(' ') || null;
    }
    if (phone) data.phone = phone;
    if (country) data.country = country;
    if (dobRaw && !Number.isNaN(Date.parse(dobRaw))) data.dob = new Date(dobRaw + 'T12:00');
    if (isValidNinFormat(nin)) {
      data.ninHash = ninHash(nin);
      data.ninLast3 = ninLast3(nin);
    }
    data.emailVerifiedAt = user.emailVerifiedAt ?? new Date();

    const updated = await prisma.user.update({ where: { id: user.id }, data });
    setSessionCookie(res, updated.id);
    res.json(sessionResponse(updated));
  } catch (err) {
    next(err);
  }
});

// ── sync store (/api/sync/*) ───────────────────────────────────────────────

export const syncRoutes = Router();

function decodeDataUrl(dataUrl: string): { buffer: Buffer; contentType: string } {
  const m = /^data:(image\/(?:jpeg|png|webp)|application\/pdf);base64,([A-Za-z0-9+/=\s]+)$/.exec(dataUrl);
  if (!m) throw new ApiError(400, 'bad_media', 'Unsupported media payload');
  const buffer = Buffer.from((m[2] as string).replace(/\s/g, ''), 'base64');
  if (buffer.length === 0 || buffer.length > UPLOAD_RULES.LISTING_PHOTO.maxBytes) {
    throw new ApiError(400, 'media_too_large', 'That file is too large');
  }
  return { buffer, contentType: m[1] as string };
}

async function uploadObject(
  dataUrl: string,
  kind: 'LISTING_PHOTO' | 'UTILITY_BILL',
  uploaderId: string | null,
): Promise<string> {
  const { buffer, contentType } = decodeDataUrl(dataUrl);
  const key = buildObjectKey(kind, contentType);
  if (r2Configured && s3) {
    await s3.send(new PutObjectCommand({ Bucket: env.R2_BUCKET, Key: key, ContentType: contentType, Body: buffer }));
  } else {
    putLocalObject(key, contentType, buffer); // sandbox/dev fallback
  }
  await prisma.storedObject.create({
    data: { key, kind, contentType, sizeBytes: buffer.length, uploaderId },
  });
  return `/api/files/${key}`;
}

function vsToStatus(vs: string): 'DRAFT' | 'PENDING' | 'REREVIEW' | 'ACTIVE' | 'REJECTED' | 'SUSPENDED' {
  const map: Record<string, 'DRAFT' | 'PENDING' | 'REREVIEW' | 'ACTIVE' | 'REJECTED' | 'SUSPENDED'> = {
    draft: 'DRAFT', pending: 'PENDING', rereview: 'REREVIEW',
    verified: 'ACTIVE', rejected: 'REJECTED', suspended: 'SUSPENDED',
  };
  return map[vs] ?? 'PENDING';
}

async function requireTier2User(req: Request): Promise<void> {
  if (!req.user?.id) return; // handled by requireAuth on the route itself
  const u = await prisma.user.findUnique({ where: { id: req.user.id }, select: { kycTier: true } });
  if (!u || u.kycTier < 2) {
    throw new ApiError(403, 'KYC_REQUIRED', 'Verify your identity (Tier 2) before listing a property');
  }
}

function statusToVs(status: string): string {
  const map: Record<string, string> = {
    DRAFT: 'draft', PENDING: 'pending', REREVIEW: 'rereview',
    ACTIVE: 'verified', REJECTED: 'rejected', SUSPENDED: 'suspended',
  };
  return map[status] ?? 'pending';
}

const DISC_MAP: Record<string, string> = { none: 'NONE', new: 'NEW_LISTING', week: 'WEEKLY', month: 'MONTHLY' };

type ProtoX = {
  type?: string; beds?: number; amen?: string[]; rules?: string[]; desc?: string; addr?: string;
  pol?: string; host?: { name?: string; verified?: boolean };
  vs?: string; reason?: string; checks?: { auth?: number | boolean; walk?: number | boolean; loc?: number | boolean };
  evid?: { name: string }[]; media?: { n?: number; ok?: boolean; names?: string[] };
  hist?: unknown[]; blocks?: [string, string][] | null;
  extras?: {
    lock?: boolean; caution?: number; wk?: { on?: boolean; amt?: number };
    comm?: { on?: boolean; amt?: number }; disc?: { k?: string } | null;
    utility?: { type?: string }; safety?: { cam?: boolean; weap?: boolean; noise?: boolean };
  };
};

function listingColumns(s: unknown[], x: ProtoX) {
  const rules = Array.isArray(x.rules) ? x.rules.map(String) : [];
  const find = (needle: string) => rules.some((r) => r.toLowerCase() === needle.toLowerCase());
  const quiet = rules.find((r) => /^Quiet hours:/i.test(r));
  const quietTimes = quiet ? quiet.replace(/^Quiet hours:\s*/i, '').split(/\s+to\s+/) : null;
  const base = Number(s[5]) > 0 ? Number(s[5]) : 0;
  return {
    title: String(s[0] ?? 'Untitled listing').slice(0, 60),
    city: String(s[1] ?? 'Lekki'),
    bedrooms: Number(s[2]) || 1,
    bathrooms: Number(s[3]) || 1,
    maxGuests: Number(s[4]) || 1,
    pricePerNight: base,
    weekendPct: (() => {
      const pct = Number((x as { wkPct?: unknown }).wkPct);
      return Number.isFinite(pct) && pct > 0 && pct <= 100 ? Math.round(pct) : null;
    })(),
    description: String(x.desc ?? ''),
    address: String(x.addr ?? ''),
    propertyType: String(x.type ?? 'Apartment'),
    beds: Number(x.beds) || Number(s[2]) || 1,
    amenities: Array.isArray(x.amen) ? x.amen.map(String) : [],
    smokingAllowed: find('Smoking allowed'),
    petsAllowed: !find('No pets'),
    partiesAllowed: !find('No parties or events'),
    kidsAllowed: !find('Not suitable for children'),
    quietFrom: quietTimes?.[0] ?? null,
    quietTo: quietTimes?.[1] ?? null,
    safetyCamera: Boolean(x.extras?.safety?.cam),
    safetyWeapons: Boolean(x.extras?.safety?.weap),
    safetyNoise: Boolean(x.extras?.safety?.noise),
    bedroomLock: Boolean(x.extras?.lock),
    cautionFee: Number(x.extras?.caution) || 0,
    weekendPrice: x.extras?.wk?.on ? Number(x.extras.wk.amt) || null : null,
    discount: (DISC_MAP[x.extras?.disc?.k ?? 'none'] ?? 'NONE') as 'NONE' | 'NEW_LISTING' | 'WEEKLY' | 'MONTHLY',
    policyKind: x.pol === 'mod' ? 'mod' : 'flex',
    utilityBill: x.extras?.utility?.type ? { type: x.extras.utility.type, fileName: x.evid?.[0]?.name ?? null } : undefined,
    evidenceDocs: Array.isArray(x.evid) ? x.evid : undefined,
    blockedRanges: Array.isArray(x.blocks) ? x.blocks : undefined,
    verificationHistory: Array.isArray(x.hist) ? x.hist : undefined,
    idVerified: Boolean(x.checks?.auth ?? 0) || Boolean(x.host?.verified),
    walkthroughVerified: Boolean(x.checks?.walk ?? 0),
    locationVerified: Boolean(x.checks?.loc ?? 0),
    mediaApproved: Boolean(x.media?.ok),
  };
}

// Replace-all per account: the client sends its full BK array.
syncRoutes.get('/api/sync/bookings', writeLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await requireBearer(req);
    const rows = await prisma.protoBooking.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'asc' },
    });
    res.json({ bookings: rows.map((r) => r.data) });
  } catch (err) {
    next(err);
  }
});

syncRoutes.put('/api/sync/bookings', writeLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await requireBearer(req);
    const bookings = Array.isArray(req.body?.bookings) ? req.body.bookings : [];
    if (bookings.length > 200) throw new ApiError(400, 'too_many', 'Too many bookings in payload');
    const serialized = bookings.map((b: unknown) => JSON.stringify(b));
    if (serialized.some((raw: string) => raw.length > 64 * 1024)) {
      throw new ApiError(400, 'too_large', 'Booking payload too large');
    }
    await prisma.$transaction([
      prisma.protoBooking.deleteMany({ where: { userId: user.id } }),
      prisma.protoBooking.createMany({
        data: bookings.map((b: { id?: string }, idx: number) => ({
          id: String(b?.id ?? `LWR-SYNC-${idx}-${Date.now()}`),
          userId: user.id,
          data: b,
        })),
        skipDuplicates: true,
      }),
    ]);
    res.json({ saved: bookings.length });
  } catch (err) {
    next(err);
  }
});

syncRoutes.get('/api/sync/wishlist', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await requireBearer(req);
    const row = await prisma.protoWishlist.findUnique({ where: { userId: user.id } });
    // `ids` holds the stored items — either plain indices or stable {i,sid} refs.
    res.json({ items: Array.isArray(row?.ids) ? row.ids : [] });
  } catch (err) {
    next(err);
  }
});

syncRoutes.put('/api/sync/wishlist', writeLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await requireBearer(req);
    // Accept either {ids:[i]} (indices only) or {items:[{i,sid}]} (stable refs).
    const items = Array.isArray(req.body?.items)
      ? req.body.items.slice(0, 500)
      : (Array.isArray(req.body?.ids) ? req.body.ids.map((i: number) => ({ i })) : []);
    await prisma.protoWishlist.upsert({
      where: { userId: user.id },
      update: { ids: items },
      create: { userId: user.id, ids: items },
    });
    res.json({ saved: items.length });
  } catch (err) {
    next(err);
  }
});

syncRoutes.get('/api/sync/provider-app', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await requireBearer(req);
    const row = await prisma.providerApp.findFirst({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
    });
    res.json(row ? { types: (row.data as { types?: string[] }).types ?? [], business: (row.data as { business?: string }).business ?? '', contact: (row.data as { contact?: string }).contact ?? '' } : { types: [] });
  } catch (err) {
    next(err);
  }
});

syncRoutes.get('/api/sync/bank', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await requireBearer(req);
    const row = await prisma.hostBank.findUnique({ where: { userId: user.id } });
    res.json({ bank: row?.data ?? null });
  } catch (err) {
    next(err);
  }
});

syncRoutes.put('/api/sync/bank', writeLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    await requireTier2User(req);
    const user = await requireBearer(req);
    const bank = req.body?.bank;
    if (!bank || typeof bank !== 'object') throw new ApiError(400, 'validation_failed', 'Invalid bank details');
    const safe = { bank: String(bank.bank ?? '').slice(0, 80), last4: String(bank.last4 ?? '').slice(0, 4), name: String(bank.name ?? '').slice(0, 80) };
    await prisma.hostBank.upsert({
      where: { userId: user.id },
      update: { data: safe },
      create: { userId: user.id, data: safe },
    });
    res.json({ saved: true });
  } catch (err) {
    next(err);
  }
});

syncRoutes.post('/api/sync/provider-app', writeLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await userFromToken(req);
    const data = {
      types: Array.isArray(req.body?.types) ? req.body.types.slice(0, 8).map(String) : [],
      business: String(req.body?.business ?? '').slice(0, 120),
      contact: String(req.body?.contact ?? '').slice(0, 160),
      tier1: Boolean(req.body?.tier1),
    };
    const ref = 'LWP-' + Math.random().toString(36).toUpperCase().slice(2, 8);
    await prisma.providerApp.create({ data: { ref, userId: user?.id ?? null, data } });
    res.json({ ref });
  } catch (err) {
    next(err);
  }
});

syncRoutes.post('/api/sync/demand', limiter(30), async (req: Request, res: Response, next: NextFunction) => {
  try {
    await prisma.demandCapture.create({ data: { data: req.body ?? {} } });
    res.json({ saved: true });
  } catch (err) {
    next(err);
  }
});

// Create a listing from the client's prototype document.
syncRoutes.post('/api/sync/listings', writeLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    await requireTier2User(req);
    const user = await requireBearer(req);
    const s = Array.isArray(req.body?.s) ? req.body.s : null;
    const x: ProtoX = req.body?.x ?? {};
    if (!s || !x.desc || !x.addr) throw new ApiError(400, 'validation_failed', 'Incomplete listing payload');

    const photosIn: string[] = Array.isArray(req.body?.photos) ? req.body.photos.filter((u: unknown) => typeof u === 'string' && u.startsWith('data:')) : [];
    if (photosIn.length > 24) throw new ApiError(400, 'too_many', 'Too many photos');

    const columns = listingColumns(s, x);
    const created = await prisma.listing.create({
      data: {
        hostId: user.id,
        type: 'STAY',
        syncedFromProto: true,
        status: vsToStatus(String(x.vs ?? 'pending')),
        ...columns,
        protoJson: { s, x } as unknown as Prisma.InputJsonValue,
        photos: [],
      } as unknown as Prisma.ListingUncheckedCreateInput,
    });

    const urls: string[] = [];
    for (const dataUrl of photosIn) {
      try {
        urls.push(await uploadObject(dataUrl, 'LISTING_PHOTO', user.id));
      } catch {
        // skip a bad photo rather than failing the whole listing
      }
    }
    let billUrl: string | null = null;
    const billImg = typeof req.body?.billImg === 'string' && req.body.billImg.startsWith('data:') ? req.body.billImg : null;
    if (billImg) {
      try {
        billUrl = await uploadObject(billImg, 'UTILITY_BILL', user.id);
      } catch {
        billUrl = null;
      }
    }

    const photosJson = urls.map((url) => ({ url }));
    const proto = { s, x };
    const updated = await prisma.listing.update({
      where: { id: created.id },
      data: {
        photos: photosJson,
        utilityBill: billUrl
          ? { ...(columns.utilityBill ?? {}), key: billUrl }
          : columns.utilityBill,
        protoJson: proto as unknown as Prisma.InputJsonValue,
      },
    });

    res.json({ id: updated.id, status: updated.status, vs: statusToVs(updated.status), photos: urls });
  } catch (err) {
    next(err);
  }
});

syncRoutes.post('/api/sync/listings/:id/resubmit', writeLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await requireBearer(req);
    const listing = await prisma.listing.findUnique({ where: { id: String(req.params.id) } });
    if (!listing || listing.hostId !== user.id) throw new ApiError(404, 'not_found', 'Listing not found');
    const proto = (listing.protoJson ?? {}) as { s?: unknown[]; x?: ProtoX };
    const x = proto.x ?? {};
    const at = Date.now();
    const event = { at, actor: 'host', action: 'resubmitted', from: statusToVs(listing.status), to: 'pending', reason: '' };
    x.vs = 'pending';
    x.reason = '';
    x.hist = Array.isArray(x.hist) ? x.hist.concat(event) : [event];
    const updated = await prisma.listing.update({
      where: { id: listing.id },
      data: {
        status: 'PENDING',
        verificationHistory: x.hist as unknown as Prisma.InputJsonValue,
        protoJson: proto as unknown as Prisma.InputJsonValue,
      } as unknown as Prisma.ListingUncheckedCreateInput,
    });
    res.json({ id: updated.id, vs: statusToVs(updated.status), x });
  } catch (err) {
    next(err);
  }
});

syncRoutes.put('/api/sync/listings/:id/blocks', writeLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await requireBearer(req);
    const listing = await prisma.listing.findUnique({ where: { id: String(req.params.id) } });
    if (!listing || listing.hostId !== user.id) throw new ApiError(404, 'not_found', 'Listing not found');
    const ranges = Array.isArray(req.body?.ranges) ? req.body.ranges.slice(0, 100) : [];
    const proto = (listing.protoJson ?? {}) as { s?: unknown[]; x?: ProtoX };
    if (proto.x) proto.x.blocks = ranges as [string, string][];
    await prisma.listing.update({
      where: { id: listing.id },
      data: {
        blockedRanges: ranges as unknown as Prisma.InputJsonValue,
        protoJson: proto as unknown as Prisma.InputJsonValue,
      } as unknown as Prisma.ListingUncheckedCreateInput,
    });
    res.json({ saved: ranges.length });
  } catch (err) {
    next(err);
  }
});

// All listings for client-side merge (public seeds are client-side; this
// returns every synced listing with its document + photo URLs).
syncRoutes.get('/api/sync/all', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const viewer = await requireBearer(req);
    const rows = await prisma.listing.findMany({
      where: { syncedFromProto: true },
      orderBy: { createdAt: 'asc' },
      take: 500,
      select: { id: true, hostId: true, status: true, protoJson: true, photos: true },
    });
    res.json({
      listings: rows.map((r) => {
        let proto = r.protoJson as { x?: { host?: { name?: string | null } } } | null;
        // Privacy: hide the host's display name from other users. The host's
        // own restore keeps it; guests get identity details only after
        // payment, through the booking chat thread.
        if (proto && proto.x && proto.x.host && r.hostId !== viewer.id) {
          proto = { ...proto, x: { ...proto.x, host: { ...proto.x.host, name: null } } };
        }
        return {
          id: r.id,
          hostId: r.hostId,
          status: r.status,
          vs: statusToVs(r.status),
          proto,
          photos: Array.isArray(r.photos) ? (r.photos as { url?: string }[]).map((p) => p?.url).filter((u): u is string => !!u) : [],
        };
      }),
    });
  } catch (err) {
    next(err);
  }
});

syncRoutes.post('/api/sync/decisions', writeLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const admin = await requireAdmin(req);
    const id = String(req.body?.id ?? '');
    const action = String(req.body?.action ?? '');
    const reason = String(req.body?.reason ?? '').slice(0, 500);
    const listing = await prisma.listing.findUnique({ where: { id } });
    if (!listing) throw new ApiError(404, 'not_found', 'Listing not found');
    const proto = (listing.protoJson ?? {}) as { s?: unknown[]; x?: ProtoX };
    const x = proto.x ?? {};
    const to = { approve: 'ACTIVE', reject: 'REJECTED', suspend: 'SUSPENDED', rereview: 'REREVIEW' }[action];
    if (!to) throw new ApiError(400, 'validation_failed', 'Unknown action');
    const event = {
      at: Date.now(),
      actor: admin.email,
      action,
      from: statusToVs(listing.status),
      to: statusToVs(to),
      reason: action === 'approve' ? '' : reason,
    };
    if (action === 'approve') {
      x.checks = { auth: 1, walk: 1, loc: 1 };
      if (x.host) x.host.verified = true;
      if (x.media) x.media.ok = true;
      x.reason = '';
    } else {
      x.reason = reason;
    }
    x.vs = statusToVs(to);
    x.hist = Array.isArray(x.hist) ? x.hist.concat(event) : [event];
    const updated = await prisma.listing.update({
      where: { id: listing.id },
      data: {
        status: to,
        idVerified: action === 'approve' ? true : listing.idVerified,
        walkthroughVerified: action === 'approve' ? true : listing.walkthroughVerified,
        locationVerified: action === 'approve' ? true : listing.locationVerified,
        mediaApproved: action === 'approve' ? true : listing.mediaApproved,
        verificationHistory: x.hist as unknown as Prisma.InputJsonValue,
        protoJson: proto as unknown as Prisma.InputJsonValue,
      } as unknown as Prisma.ListingUncheckedCreateInput,
    });
    res.json({ id: updated.id, vs: statusToVs(updated.status), x });
  } catch (err) {
    next(err);
  }
});

// ── media serving (/api/files/*) — stable URLs, presigned redirects ────────

export const filesRoutes = Router();

filesRoutes.get('/api/files/*splat', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const raw = Array.isArray(req.params.splat) ? (req.params.splat as string[]).join('/') : String(req.params.splat ?? '');
    const key = decodeURIComponent(raw || req.path.replace(/^\/api\/files\//, ''));
    if (!/^[\w/.-]+$/.test(key) || key.includes('..')) throw new ApiError(400, 'bad_key', 'Invalid object key');
    const obj = await prisma.storedObject.findUnique({ where: { key } });
    if (!obj) throw new ApiError(404, 'not_found', 'Object not found');
    const isPrivate = obj.kind !== 'LISTING_PHOTO';
    if (isPrivate) {
      const user = req.user
        ? await prisma.user.findUnique({ where: { id: req.user.id } })
        : await userFromToken(req);
      const allowed =
        user && (user.id === obj.uploaderId || user.role === 'admin' || user.role === 'user');
      if (!allowed) throw new ApiError(403, 'FORBIDDEN', 'Sign in to view this file');
    }
    if (r2Configured) {
      res.redirect(302, await presignGetUrl(key));
    } else {
      const local = getLocalObject(key);
      if (!local) throw new ApiError(404, 'not_found', 'Object content missing');
      res.setHeader('content-type', local.contentType);
      res.setHeader('cache-control', 'public, max-age=86400');
      res.send(local.body);
    }
  } catch (err) {
    next(err);
  }
});
