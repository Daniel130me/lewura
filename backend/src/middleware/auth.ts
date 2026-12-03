import { NextFunction, Request, Response } from 'express';
import { prisma } from '../lib/prisma.js';
import { SESSION_COOKIE, verifySession } from '../lib/auth.js';
import { ApiError } from './error.js';

/**
 * Session middleware. The JWT lives in an httpOnly cookie (set by the auth
 * routes); here we resolve it to a fresh database user so revoked/deleted
 * accounts stop working immediately and profile changes are reflected.
 *
 * attachUser  — optional: public endpoints that personalise (e.g. wishlist)
 * requireAuth — hard gate: 401 when there is no valid session
 */

export type SessionUser = {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
  ninVerified: boolean;
  hasPassword: boolean;
};

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: SessionUser;
    }
  }
}

async function loadUser(userId: string): Promise<SessionUser | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      phone: true,
      ninVerifiedAt: true,
      passwordHash: true,
    },
  });
  if (!user) return null;
  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    phone: user.phone,
    ninVerified: user.ninVerifiedAt != null,
    hasPassword: user.passwordHash != null,
  };
}

export async function attachUser(req: Request, _res: Response, next: NextFunction): Promise<void> {
  // Cookie session first, then an Authorization: Bearer token (the single-page
  // adapter and API clients send the header; browsers keep the cookie).
  const token = req.cookies?.[SESSION_COOKIE] || bearerToken(req);
  if (token) {
    const payload = verifySession(token);
    if (payload) {
      const user = await loadUser(payload.sub);
      if (user) req.user = user;
    }
  }
  next();
}

function bearerToken(req: Request): string | null {
  const header = req.headers.authorization || '';
  return header.startsWith('Bearer ') ? header.slice(7) : null;
}

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  if (!req.user) {
    next(new ApiError(401, 'UNAUTHENTICATED', 'You need to sign in to do that'));
    return;
  }
  next();
}
