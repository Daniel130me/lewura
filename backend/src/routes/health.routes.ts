import { Router } from 'express';
import { prisma } from '../lib/prisma.js';

/**
 * Health probe. Performs a trivial round trip to the database so load
 * balancers / the smoke test can verify the full stack is alive.
 */
export const healthRoutes = Router();

healthRoutes.get('/api/health', async (_req, res) => {
  await prisma.$queryRaw`SELECT 1`;
  res.json({ ok: true, service: 'lewura-api', time: new Date().toISOString() });
});
