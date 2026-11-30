import { PrismaClient } from '@prisma/client';
import { isProd } from '../config/env.js';

/**
 * One PrismaClient per process, reused across hot reloads in development.
 *
 * Performance note: we deliberately run through the pooled DATABASE_URL
 * (Neon PgBouncer) so connection counts stay low, and we keep queries
 * minimal per route (single round trips with `include`/aggregates instead
 * of N+1 patterns).
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({ log: isProd ? ['error'] : ['error', 'warn'] });

if (!isProd) globalForPrisma.prisma = prisma;
