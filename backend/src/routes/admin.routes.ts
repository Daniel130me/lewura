import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { ApiError } from '../middleware/error.js';
import { requireAdmin } from '../lib/session.js';
import { getSettings } from '../lib/settings.js';

/**
 * Admin console routes: platform commission settings and agent management.
 * The two percentages drive every commission split platform-wide; the agent
 * percentage must stay ≤ the platform percentage (the agent is paid from the
 * platform share, never on top of it).
 */
export const adminRoutes = Router();
// NOTE: no router-level requireAuth — a router-level gate would swallow every
// path passing through this router (including /api/files mounted later).
// Each route below is gated individually with requireAdmin.

const settingsSchema = z.object({
  platformCommissionPct: z.coerce.number().int().min(0).max(60),
  agentCommissionPct: z.coerce.number().int().min(0).max(60),
});

adminRoutes.get('/api/admin/settings', requireAdmin, async (_req, res, next) => {
  console.log('DBG settings handler entered, role=', (_req as never as { user?: { role?: string } }).user?.role);
  try {
    res.json(await getSettings());
  } catch (err) {
    next(err);
  }
});

adminRoutes.put('/api/admin/settings', requireAdmin, async (req, res, next) => {
  try {
    const { platformCommissionPct, agentCommissionPct } = settingsSchema.parse(req.body);
    if (agentCommissionPct > platformCommissionPct) {
      throw new ApiError(400, 'INVALID_SPLIT', 'Agent commission cannot exceed the platform commission');
    }
    const row = await prisma.platformSettings.upsert({
      where: { id: 'global' },
      update: { platformCommissionPct, agentCommissionPct },
      create: { id: 'global', platformCommissionPct, agentCommissionPct },
    });
    res.json({ platformCommissionPct: row.platformCommissionPct, agentCommissionPct: row.agentCommissionPct });
  } catch (err) {
    next(err);
  }
});

adminRoutes.get('/api/admin/agents', requireAdmin, async (_req, res, next) => {
  try {
    const profiles = await prisma.agentProfile.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { firstName: true, lastName: true, email: true } },
        _count: { select: { listings: true } },
      },
    });
    const items = [];
    for (const p of profiles) {
      const earnings = await prisma.agentEarning.aggregate({
        where: { agentId: p.id },
        _sum: { amountKobo: true },
        _count: true,
      });
      const clicks = await prisma.agentListing.aggregate({ where: { agentId: p.id }, _sum: { clicks: true } });
      items.push({
        id: p.id,
        code: p.code,
        status: p.status,
        name: `${p.user.firstName} ${p.user.lastName}`.trim(),
        email: p.user.email,
        listings: p._count.listings,
        clicks: clicks._sum.clicks ?? 0,
        bookingsDriven: earnings._count,
        lifetimeKobo: earnings._sum.amountKobo ?? 0,
        createdAt: p.createdAt.toISOString(),
      });
    }
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

const idSchema = z.string().min(10).max(40);

adminRoutes.post('/api/admin/agents/:id/suspend', requireAdmin, async (req, res, next) => {
  try {
    const id = idSchema.parse(req.params.id);
    const row = await prisma.agentProfile.update({ where: { id }, data: { status: 'SUSPENDED' } });
    res.json({ ok: true, status: row.status });
  } catch (err) {
    next(err);
  }
});

adminRoutes.post('/api/admin/agents/:id/activate', requireAdmin, async (req, res, next) => {
  try {
    const id = idSchema.parse(req.params.id);
    const row = await prisma.agentProfile.update({ where: { id }, data: { status: 'ACTIVE' } });
    res.json({ ok: true, status: row.status });
  } catch (err) {
    next(err);
  }
});

// Manual payout recording (flagged: no payment engine yet — an admin marks a
// batch of earnings as paid outside the system, then records it here).
adminRoutes.post('/api/admin/agents/:id/pay-all', requireAdmin, async (req, res, next) => {
  try {
    const id = idSchema.parse(req.params.id);
    const out = await prisma.agentEarning.updateMany({
      where: { agentId: id, status: 'EARNED' },
      data: { status: 'PAID_OUT', paidAt: new Date() },
    });
    res.json({ ok: true, marked: out.count });
  } catch (err) {
    next(err);
  }
});

adminRoutes.post('/api/admin/earnings/:id/pay', requireAdmin, async (req, res, next) => {
  try {
    const id = idSchema.parse(req.params.id);
    const row = await prisma.agentEarning.update({
      where: { id },
      data: { status: 'PAID_OUT', paidAt: new Date() },
    });
    res.json({ ok: true, status: row.status, paidAt: row.paidAt?.toISOString() });
  } catch (err) {
    next(err);
  }
});
