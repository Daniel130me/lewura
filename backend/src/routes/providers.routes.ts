import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { SERVICE_CATEGORIES, CITIES } from '../validators/limits.js';

/**
 * Service providers (prototype: PRV sample data, seeded). A service booking
 * is a request until the provider confirms; providers with autoConfirm
 * confirm instantly. Providers with price = null are quote-only.
 *
 * Availability rules (prototype parity):
 * - the day of week must be one of provider.days (0 = Sunday)
 * - the requested time must fall inside [opens, closes]
 */

export const providersRoutes = Router();

const querySchema = z.object({
  cat: z.coerce.number().int().min(0).max(SERVICE_CATEGORIES.length - 1).optional(),
  area: z.enum(CITIES).optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  time: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  max: z.coerce.number().int().min(0).optional(),
  q: z.string().trim().max(80).optional(),
});

providersRoutes.get('/api/providers', async (req, res) => {
  const q = querySchema.parse(req.query);

  // One DB query; date/time availability is computed in memory — the seeded
  // provider table is small and schedule logic is pure (easy to test).
  const rows = await prisma.provider.findMany({
    where: {
      active: true,
      ...(q.cat !== undefined ? { category: q.cat } : {}),
      ...(q.area ? { areas: { has: q.area } } : {}),
      ...(q.max ? { price: { lte: q.max } } : {}),
      ...(q.q ? { name: { contains: q.q, mode: 'insensitive' as const } } : {}),
    },
    orderBy: [{ price: 'asc' }, { name: 'asc' }],
  });

  const dayOfWeek = q.date ? new Date(`${q.date}T00:00:00Z`).getUTCDay() : null;
  const matchesSchedule = (opens: string, closes: string, days: number[]): boolean => {
    if (dayOfWeek !== null && !days.includes(dayOfWeek)) return false;
    if (q.time) {
      const t = q.time;
      if (t < opens || t > closes) return false; // "HH:mm" sorts lexicographically
    }
    return true;
  };

  const items = rows
    .filter((p) => (dayOfWeek !== null || q.time ? matchesSchedule(p.opens, p.closes, p.days) : true))
    .map((p) => ({
      id: p.id,
      name: p.name,
      category: p.category,
      categoryName: SERVICE_CATEGORIES[p.category]?.name ?? 'Services',
      categoryEmoji: SERVICE_CATEGORIES[p.category]?.emoji ?? '',
      areas: p.areas,
      price: p.price,
      unit: p.unit,
      autoConfirm: p.autoConfirm,
      opens: p.opens,
      closes: p.closes,
    }));

  res.json({ items, total: items.length });
});
