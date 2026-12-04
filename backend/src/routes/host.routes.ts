import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { ApiError } from '../middleware/error.js';
import { requireAuth } from '../middleware/auth.js';
import { toCoverUrl } from '../lib/photos.js';
import { listingPayloadSchema } from '../validators/listing.js';
import { LIMITS } from '../validators/limits.js';

/**
 * Host routes: dashboard, listings CRUD (wizard), verification submit.
 *
 * Verification model (prototype parity):
 * - The wizard saves DRAFTs freely.
 * - "Submit for review" runs a completeness checklist; when it passes the
 *   listing moves to PENDING and — SIMULATED (flagged) — is auto-approved to
 *   ACTIVE immediately, because no human moderation backend exists yet. The
 *   history trail records both transitions so a real reviewer queue can be
 *   slotted in without schema changes.
 */

export const hostRoutes = Router();
hostRoutes.use(requireAuth);

type HistoryEntry = { at: string; actor: string; action: string; from: string; to: string; reason: string };

function historyEntry(actor: string, action: string, from: string, to: string, reason = ''): HistoryEntry {
  return { at: new Date().toISOString(), actor, action, from, to, reason };
}

// ── Dashboard overview (aggregates — no row scans in JS) ──────────────────
hostRoutes.get('/api/host/overview', async (req, res) => {
  const hostId = req.user!.id;

  const [byStatus, paidAgg, upcoming] = await Promise.all([
    prisma.listing.groupBy({
      by: ['status'],
      where: { hostId },
      _count: true,
    }),
    prisma.booking.aggregate({
      where: { listing: { hostId }, status: 'PAID' },
      _sum: { totalAmount: true },
      _count: true,
    }),
    prisma.booking.count({
      where: { listing: { hostId }, status: 'PAID', checkIn: { gte: new Date() } },
    }),
  ]);

  const listings = { draft: 0, pending: 0, active: 0, rejected: 0, suspended: 0 };
  for (const row of byStatus) {
    listings[row.status.toLowerCase() as keyof typeof listings] = row._count;
  }

  // Real escrow ledger: payments held (release pending) vs paid out.
  const escrowRows = await prisma.booking.groupBy({
    by: ['escrowState'],
    where: { listing: { hostId }, status: 'PAID', escrowState: { in: ['HELD', 'RELEASED'] } },
    _sum: { totalAmount: true, hostPayoutKobo: true },
  });
  const heldAmount = escrowRows.find((r) => r.escrowState === 'HELD')?._sum.totalAmount ?? 0;
  const paidOutAmount = escrowRows.find((r) => r.escrowState === 'RELEASED')?._sum.hostPayoutKobo ?? 0;

  res.json({
    listings,
    paidBookings: paidAgg._count,
    earningsTotal: paidAgg._sum.totalAmount ?? 0,
    heldAmount,
    paidOutAmount,
    upcomingCheckIns: upcoming,
  });
});

// ── My listings ───────────────────────────────────────────────────────────
hostRoutes.get('/api/host/listings', async (req, res) => {
  const rows = await prisma.listing.findMany({
    where: { hostId: req.user!.id },
    orderBy: { createdAt: 'desc' },
  });

  const items = await Promise.all(
    rows.map(async (l) => ({
      id: l.id,
      title: l.title,
      city: l.city,
      status: l.status,
      pricePerNight: l.pricePerNight,
      discount: l.discount,
      rating: l.rating,
      reviewCount: l.reviewCount,
      cover: await toCoverUrl(l.photos),
      photoCount: (l.photos as unknown[]).length ?? 0,
      idVerified: l.idVerified,
      walkthroughVerified: l.walkthroughVerified,
      locationVerified: l.locationVerified,
      verifiedAt: l.verifiedAt?.toISOString() ?? null,
      createdAt: l.createdAt.toISOString(),
    })),
  );

  res.json({ items });
});

// ── Create (wizard save) ──────────────────────────────────────────────────
hostRoutes.post('/api/host/listings', async (req, res) => {
  const payload = listingPayloadSchema.parse(req.body);

  const listing = await prisma.listing.create({
    data: {
      hostId: req.user!.id,
      type: 'STAY',
      status: 'DRAFT',
      title: payload.title,
      description: payload.description,
      city: payload.city,
      address: payload.address,
      propertyType: payload.propertyType,
      bedrooms: payload.bedrooms,
      beds: payload.beds,
      bathrooms: payload.bathrooms,
      maxGuests: payload.maxGuests,
      bedroomLock: payload.bedroomLock,
      amenities: payload.amenities,
      petsAllowed: payload.petsAllowed,
      smokingAllowed: payload.smokingAllowed,
      partiesAllowed: payload.partiesAllowed,
      kidsAllowed: payload.kidsAllowed,
      quietFrom: payload.quietFrom ?? null,
      quietTo: payload.quietTo ?? null,
      additionalRules: payload.additionalRules ?? null,
      safetyCamera: payload.safetyCamera,
      safetyWeapons: payload.safetyWeapons,
      safetyNoise: payload.safetyNoise,
      photos: payload.photos,
      pricePerNight: payload.pricePerNight,
      cautionFee: payload.cautionFee,
      weekendPrice: payload.weekendPrice ?? null,
      weekendPct: payload.weekendPct ?? null,
      discount: payload.discount,
      utilityBill: payload.utilityBill ?? undefined,
      verificationHistory: [historyEntry('host', 'saved draft', '—', 'DRAFT')],
    },
    select: { id: true, status: true },
  });

  res.status(201).json({ ok: true, listing });
});

// ── Single listing (verification console) ─────────────────────────────────
hostRoutes.get('/api/host/listings/:id', async (req, res) => {
  const id = z.string().cuid().parse(req.params.id);

  const listing = await prisma.listing.findFirst({
    where: { id, hostId: req.user!.id },
  });
  if (!listing) throw new ApiError(404, 'NOT_FOUND', 'Listing not found');

  res.json({
    listing: {
      id: listing.id,
      title: listing.title,
      city: listing.city,
      address: listing.address,
      status: listing.status,
      propertyType: listing.propertyType,
      description: listing.description,
      pricePerNight: listing.pricePerNight,
      cautionFee: listing.cautionFee,
      discount: listing.discount,
      photoCount: (listing.photos as unknown[]).length ?? 0,
      utilityBill: listing.utilityBill,
      idVerified: listing.idVerified,
      walkthroughVerified: listing.walkthroughVerified,
      locationVerified: listing.locationVerified,
      verificationHistory: listing.verificationHistory,
      verifiedAt: listing.verifiedAt?.toISOString() ?? null,
      createdAt: listing.createdAt.toISOString(),
    },
  });
});

// ── Update (wizard re-save) ───────────────────────────────────────────────
hostRoutes.patch('/api/host/listings/:id', async (req, res) => {
  const id = z.string().cuid().parse(req.params.id);
  const payload = listingPayloadSchema.parse(req.body);

  const listing = await prisma.listing.findFirst({
    where: { id, hostId: req.user!.id },
    select: { id: true },
  });
  if (!listing) throw new ApiError(404, 'NOT_FOUND', 'Listing not found');

  await prisma.listing.update({
    where: { id },
    data: {
      title: payload.title,
      description: payload.description,
      city: payload.city,
      address: payload.address,
      propertyType: payload.propertyType,
      bedrooms: payload.bedrooms,
      beds: payload.beds,
      bathrooms: payload.bathrooms,
      maxGuests: payload.maxGuests,
      bedroomLock: payload.bedroomLock,
      amenities: payload.amenities,
      petsAllowed: payload.petsAllowed,
      smokingAllowed: payload.smokingAllowed,
      partiesAllowed: payload.partiesAllowed,
      kidsAllowed: payload.kidsAllowed,
      quietFrom: payload.quietFrom ?? null,
      quietTo: payload.quietTo ?? null,
      additionalRules: payload.additionalRules ?? null,
      safetyCamera: payload.safetyCamera,
      safetyWeapons: payload.safetyWeapons,
      safetyNoise: payload.safetyNoise,
      photos: payload.photos,
      pricePerNight: payload.pricePerNight,
      cautionFee: payload.cautionFee,
      weekendPrice: payload.weekendPrice ?? null,
      weekendPct: payload.weekendPct ?? null,
      discount: payload.discount,
      utilityBill: payload.utilityBill ?? undefined,
    },
  });

  res.json({ ok: true });
});

// ── Submit for verification ───────────────────────────────────────────────
hostRoutes.post('/api/host/listings/:id/submit', async (req, res) => {
  const id = z.string().cuid().parse(req.params.id);

  const listing = await prisma.listing.findFirst({
    where: { id, hostId: req.user!.id },
    include: { host: { select: { ninVerifiedAt: true } } },
  });
  if (!listing) throw new ApiError(404, 'NOT_FOUND', 'Listing not found');
  if (listing.status === 'ACTIVE') {
    throw new ApiError(409, 'ALREADY_ACTIVE', 'This listing is already live');
  }

  // Completeness checklist (prototype verification console requirements).
  const missing: string[] = [];
  if (listing.description.length < LIMITS.descMin) {
    missing.push(`Write at least ${LIMITS.descMin} characters of description`);
  }
  if ((listing.photos as unknown[]).length < LIMITS.photosMin) {
    missing.push(`Add at least ${LIMITS.photosMin} photos`);
  }
  const bill = listing.utilityBill as { key?: string } | null;
  if (!bill?.key) missing.push('Upload a utility bill as ownership evidence');

  if (missing.length > 0) {
    throw new ApiError(422, 'VERIFICATION_INCOMPLETE', 'A few things are missing before you can submit', missing);
  }

  // Submission for review: the listing stays PENDING until an admin makes
  // the decision in the review console — there is no automatic approval.
  const history = [
    ...(Array.isArray(listing.verificationHistory) ? (listing.verificationHistory as HistoryEntry[]) : []),
    historyEntry('host', 'submitted for review', listing.status, 'PENDING'),
  ];

  const updated = await prisma.listing.update({
    where: { id: listing.id },
    data: {
      status: 'PENDING',
      idVerified: listing.host.ninVerifiedAt != null,
      verificationHistory: history,
    },
    select: { id: true, status: true },
  });

  res.json({ ok: true, listing: updated, status: 'PENDING' });
});

// ── Bookings on my listings (host side) ───────────────────────────────────
hostRoutes.get('/api/host/bookings', async (req, res) => {
  const rows = await prisma.booking.findMany({
    where: { listing: { hostId: req.user!.id } },
    orderBy: { createdAt: 'desc' },
    take: 50,
    include: {
      listing: { select: { id: true, title: true, city: true } },
      guest: { select: { firstName: true, lastName: true, email: true } },
      payment: { select: { reference: true, method: true, status: true } },
    },
  });

  res.json({
    items: rows.map((b) => ({
      id: b.id,
      code: b.code,
      status: b.status,
      checkIn: b.checkIn?.toISOString().slice(0, 10) ?? null,
      checkOut: b.checkOut?.toISOString().slice(0, 10) ?? null,
      nights: b.nights,
      adults: b.adults,
      children: b.children,
      pets: b.pets,
      totalAmount: b.totalAmount,
      createdAt: b.createdAt.toISOString(),
      listing: b.listing,
      guest: b.guest,
      payment: b.payment,
    })),
  });
});
