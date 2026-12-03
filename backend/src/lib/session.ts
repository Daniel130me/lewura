import { NextFunction, Request, Response } from 'express';
import { prisma } from './prisma.js';
import { verifySession } from './auth.js';
import { ApiError } from '../middleware/error.js';

/**
 * Bearer-token admin gate for the admin console routes.
 *
 * Express middleware (calls next) — unlike proto-sync.routes.ts's local
 * copies, which are plain functions awaited inside handlers.
 */
export async function requireAdmin(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    const payload = token ? verifySession(token) : null;
    const user = payload ? await prisma.user.findUnique({ where: { id: payload.sub } }) : null;
    if (!user) throw new ApiError(401, 'UNAUTHENTICATED', 'Sign in to continue');
    if (user.role !== 'admin') throw new ApiError(403, 'FORBIDDEN', 'Admin access required');
    next();
  } catch (err) {
    next(err);
  }
}
