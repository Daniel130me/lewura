import { Router, Request, Response, NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import crypto from 'node:crypto';
import { prisma } from '../lib/prisma.js';
import { ApiError } from '../middleware/error.js';
import { requireAuth } from '../middleware/auth.js';
import { toCoverUrl } from '../lib/photos.js';

/**
 * Agent programme routes.
 *
 * Agents onboard on the site, choose verified listings to promote and share
 * a per-listing referral link (`#/stay/<ref>?agent=CODE`). When a guest pays
 * for a promoted listing through that link, the booking route credits the
 * agent with PlatformSettings.agentCommissionPct — taken out of the platform
 * share, never added to the guest price (see lib/settings.ts).
 */

export const agentsRoutes = Router();

// ── helpers ────────────────────────────────────────────────────────────────

/** Unambiguous alphabet — no 0/O/1/I/L — for shareable codes. */
const CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

function agentCode(): string {
  let out = '';
  for (const b of crypto.randomBytes(4)) out += CODE_ALPHABET.charAt(b % CODE_ALPHABET.length);
  return `LW-A-${out}`;
}

async function myProfile(userId: string) {
  return prisma.agentProfile.findUnique({
    where: { userId },
    include: {
      user: { select: { firstName: true, lastName: true, email: true } },
    },
  });
}

/** Tier-2 gate: promoting requires an approved identity document. */
async function requireTier2(userId: string) {
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { kycTier: true } });
  if (!u || u.kycTier < 2) {
    throw new ApiError(403, 'KYC_REQUIRED', 'Verify your identity (Tier 2) before promoting properties');
  }
}

/** Aggregate stats used by the dashboard, the admin console and me(). */
async function agentStats(agentId: string) {
  const [listings, clicks, earnings] = await Promise.all([
    prisma.agentListing.count({ where: { agentId } }),
    prisma.agentListing.aggregate({ where: { agentId }, _sum: { clicks: true } }),
    prisma.agentEarning.aggregate({
      where: { agentId, status: 'EARNED' },
      _sum: { amountKobo: true },
      _count: true,
    }),
  ]);
  const paid = await prisma.agentEarning.aggregate({
    where: { agentId, status: 'PAID_OUT' },
    _sum: { amountKobo: true },
  });
  return {
    listings,
    clicks: clicks._sum.clicks ?? 0,
    bookingsDriven: earnings._count,
    earnedKobo: earnings._sum.amountKobo ?? 0, // awaiting payout
    paidOutKobo: paid._sum.amountKobo ?? 0,
    lifetimeKobo: (earnings._sum.amountKobo ?? 0) + (paid._sum.amountKobo ?? 0),
  };
}

// ── onboarding ─────────────────────────────────────────────────────────────

// Any signed-in user can become an agent; the profile carries the public code.
agentsRoutes.post('/api/agents/activate', requireAuth, async (req, res, next) => {
  try {
    const existing = await prisma.agentProfile.findUnique({ where: { userId: req.user!.id } });
    if (existing) {
      res.json({ profile: { code: existing.code, status: existing.status }, created: false });
      return;
    }
    let profile: { code: string; status: 'ACTIVE' | 'SUSPENDED' } | null = null;
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        profile = await prisma.agentProfile.create({
          data: { userId: req.user!.id, code: agentCode() },
        });
        break;
      } catch (err) {
        const isCollision =
          typeof err === 'object' && err !== null && (err as { code?: string }).code === 'P2002';
        if (!isCollision || attempt === 4) throw err;
      }
    }
    if (!profile) throw new ApiError(500, 'CODE_GEN', 'Could not generate a unique agent code');
    res.status(201).json({ profile: { code: profile!.code, status: profile!.status }, created: true });
  } catch (err) {
    next(err);
  }
});

agentsRoutes.get('/api/agents/me', requireAuth, async (req, res, next) => {
  try {
    const profile = await myProfile(req.user!.id);
    if (!profile) {
      res.json({ profile: null });
      return;
    }
    res.json({ profile: { code: profile.code, status: profile.status, name: `${profile.user.firstName} ${profile.user.lastName}`.trim() }, stats: await agentStats(profile.id) });
  } catch (err) {
    next(err);
  }
});

// ── promoted listings ──────────────────────────────────────────────────────

const addSchema = z.object({ listingId: z.string().min(1).max(40) });



// Browsable catalogue of live listings an agent can pick to promote —
// platform-wide, minus what this agent already promotes.
agentsRoutes.get('/api/agents/catalog', requireAuth, async (req, res, next) => {
  try {
    const profile = await myProfile(req.user!.id);
    if (!profile) throw new ApiError(404, 'NOT_AGENT', 'Activate the agent account first');
    await requireTier2(req.user!.id);
    const promoted = await prisma.agentListing.findMany({
      where: { agentId: profile.id },
      select: { listingId: true },
    });
    const rows = await prisma.listing.findMany({
      where: { status: 'ACTIVE', id: { notIn: promoted.map((p) => p.listingId) } },
      orderBy: [{ featured: 'desc' }, { createdAt: 'desc' }],
      take: 60,
      select: {
        id: true, title: true, city: true, pricePerNight: true,
        propertyType: true, bedrooms: true, maxGuests: true, rating: true, photos: true,
      },
    });
    const items = await Promise.all(rows.map(async (r) => ({
      id: r.id,
      title: r.title,
      city: r.city,
      pricePerNight: r.pricePerNight,
      propertyType: r.propertyType,
      bedrooms: r.bedrooms,
      maxGuests: r.maxGuests,
      rating: r.rating,
      cover: await toCoverUrl(r.photos),
    })));
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

agentsRoutes.get('/api/agents/listings', requireAuth, async (req, res, next) => {
  try {
    const profile = await myProfile(req.user!.id);
    if (!profile) throw new ApiError(404, 'NOT_AGENT', 'Activate the agent account first');
    const rows = await prisma.agentListing.findMany({
      where: { agentId: profile.id },
      orderBy: { createdAt: 'desc' },
      include: { listing: { select: { id: true, title: true, city: true, pricePerNight: true, photos: true, status: true } } },
    });
    const items = [];
    for (const row of rows) {
      const paid = await prisma.agentEarning.aggregate({
        where: { agentId: profile.id, status: { in: ['EARNED', 'PAID_OUT'] }, booking: { listingId: row.listingId } },
        _sum: { amountKobo: true },
        _count: true,
      });
      items.push({
        id: row.id,
        listingId: row.listingId,
        title: row.listing.title,
        city: row.listing.city,
        pricePerNight: row.listing.pricePerNight,
        cover: await toCoverUrl(row.listing.photos),
        listingStatus: row.listing.status,
        clicks: row.clicks,
        bookings: paid._count,
        earnedKobo: paid._sum.amountKobo ?? 0,
      });
    }
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

agentsRoutes.post('/api/agents/listings', requireAuth, async (req, res, next) => {
  try {
    await requireTier2(req.user!.id);
    const { listingId } = addSchema.parse(req.body);
    const profile = await myProfile(req.user!.id);
    if (!profile) throw new ApiError(404, 'NOT_AGENT', 'Activate the agent account first');
    if (profile.status !== 'ACTIVE') throw new ApiError(403, 'SUSPENDED', 'This agent account is suspended');
    const listing = await prisma.listing.findUnique({ where: { id: listingId } });
    if (!listing) throw new ApiError(404, 'NOT_FOUND', 'Listing not found');
    if (listing.status !== 'ACTIVE') {
      throw new ApiError(400, 'NOT_PROMOTABLE', 'Only verified, live listings can be promoted');
    }
    const row = await prisma.agentListing.upsert({
      where: { agentId_listingId: { agentId: profile.id, listingId } },
      update: {},
      create: { agentId: profile.id, listingId },
    });
    res.status(201).json({ ok: true, id: row.id });
  } catch (err) {
    next(err);
  }
});

agentsRoutes.delete('/api/agents/listings/:listingId', requireAuth, async (req, res, next) => {
  try {
    const profile = await myProfile(req.user!.id);
    if (!profile) throw new ApiError(404, 'NOT_AGENT', 'Activate the agent account first');
    await prisma.agentListing.deleteMany({
      where: { agentId: profile.id, listingId: String(req.params.listingId) },
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// ── earnings ───────────────────────────────────────────────────────────────

agentsRoutes.get('/api/agents/earnings', requireAuth, async (req, res, next) => {
  try {
    const profile = await myProfile(req.user!.id);
    if (!profile) throw new ApiError(404, 'NOT_AGENT', 'Activate the agent account first');
    const rows = await prisma.agentEarning.findMany({
      where: { agentId: profile.id },
      orderBy: { createdAt: 'desc' },
      include: {
        booking: {
          select: { code: true, totalAmount: true, commissionSnapshot: true, createdAt: true, listing: { select: { title: true, city: true } } },
        },
      },
    });
    const items = rows.map((r) => ({
      id: r.id,
      bookingCode: r.booking.code,
      listing: r.booking.listing ? `${r.booking.listing.title} · ${r.booking.listing.city}` : null,
      bookingTotal: r.booking.totalAmount,
      amountKobo: r.amountKobo,
      status: r.status,
      snapshot: r.booking.commissionSnapshot,
      paidAt: r.paidAt?.toISOString() ?? null,
      createdAt: r.createdAt.toISOString(),
    }));
    res.json({ items, stats: await agentStats(profile.id) });
  } catch (err) {
    next(err);
  }
});

// ── public surfaces ────────────────────────────────────────────────────────

const trackLimiter = rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: 'draft-7', legacyHeaders: false });
const trackSchema = z.object({ code: z.string().min(4).max(16), listingId: z.string().min(1).max(40) });

// Fire-and-forget click attribution — the client calls this when a listing is
// opened through a referral link. No auth; keyed by the public code.
agentsRoutes.post('/api/agents/track', trackLimiter, async (req, res, next) => {
  try {
    const { code, listingId } = trackSchema.parse(req.body);
    const profile = await prisma.agentProfile.findUnique({ where: { code } });
    // Self-clicks never count (the agent cannot earn on their own bookings).
    if (profile && profile.status === 'ACTIVE' && profile.userId !== req.user?.id) {
      await prisma.agentListing.updateMany({
        where: { agentId: profile.id, listingId },
        data: { clicks: { increment: 1 } },
      });
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// Minimal public identity for the "Referred by …" chip on the stay page.
agentsRoutes.get('/api/agents/lookup', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const code = z.string().trim().min(4).max(16).parse(req.query.code ?? '');
    const profile = await prisma.agentProfile.findUnique({
      where: { code },
      include: { user: { select: { firstName: true, lastName: true } } },
    });
    if (!profile || profile.status !== 'ACTIVE') {
      res.json({ agent: null });
      return;
    }
    res.json({
      agent: {
        code: profile.code,
        name: `${profile.user.firstName} ${(profile.user.lastName || '').charAt(0).toUpperCase()}.`.trim(),
      },
    });
  } catch (err) {
    next(err);
  }
});
