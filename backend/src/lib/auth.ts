import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env, isProd } from '../config/env.js';

/**
 * Auth primitives: password hashing, session JWT, cookies and the small
 * crypto helpers used by verification codes / NIN hashing / booking codes.
 */

const BCRYPT_COST = 12;
export const SESSION_COOKIE = 'lw_session';
const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days

export const hashPassword = (plain: string): Promise<string> => bcrypt.hash(plain, BCRYPT_COST);
export const verifyPassword = (plain: string, hash: string): Promise<boolean> =>
  bcrypt.compare(plain, hash);

export type SessionPayload = { sub: string };

export function signSession(userId: string): string {
  return jwt.sign({ sub: userId }, env.SESSION_SECRET, {
    algorithm: 'HS256',
    expiresIn: SESSION_TTL_SECONDS,
  });
}

export function verifySession(token: string): SessionPayload | null {
  try {
    const decoded = jwt.verify(token, env.SESSION_SECRET, { algorithms: ['HS256'] });
    if (typeof decoded === 'object' && decoded !== null && 'sub' in decoded) {
      return { sub: String((decoded as { sub: unknown }).sub) };
    }
    return null;
  } catch {
    return null;
  }
}

export function sessionCookieOptions() {
  return {
    httpOnly: true, // not readable from JS — mitigates XSS token theft
    sameSite: 'lax' as const, // survives top-level navigation, blocks most CSRF
    secure: isProd, // HTTPS-only in production
    maxAge: SESSION_TTL_SECONDS * 1000,
    path: '/',
  };
}

/** SHA-256 hex digest, optionally mixed with a server-side pepper. */
export function sha256Hex(value: string, pepper = ''): string {
  return crypto.createHash('sha256').update(`${pepper}${value}`).digest('hex');
}

/** Cryptographically random 4-digit code (prototype: "four digit code"). */
export function generateVerificationCode(): string {
  const n = crypto.randomInt(0, 10_000);
  return n.toString().padStart(4, '0');
}

// Booking/payment codes avoid ambiguous characters (0/O, 1/I) for read-back.
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomCode(length: number): string {
  let out = '';
  for (let i = 0; i < length; i++) {
    out += CODE_ALPHABET[crypto.randomInt(0, CODE_ALPHABET.length)];
  }
  return out;
}

/** Public booking reference, e.g. "LW-7KQ2XM" (prototype: Bill ID). */
export function bookingCode(): string {
  return `LW-${randomCode(6)}`;
}

/** Payment reference, e.g. "PAY-9f3c…" (shown on the confirmation page). */
export function paymentReference(): string {
  return `PAY-${crypto.randomBytes(10).toString('hex').toUpperCase()}`;
}
