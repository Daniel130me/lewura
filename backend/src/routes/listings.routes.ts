import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { toCoverUrl, toPhotoUrls } from '../lib/photos.js';
import { CITIES } from '../validators/limits.js';

/**
 * Public listing browse endpoints (stays only — services live on /api/providers).
 *
 * Query performance: list queries fetch everything in ONE round trip
 * (filters + host include + booking overlap via relation filter), plus one
 * cheap COUNT for the "N stays found" headline, wrapped in a transaction.
 * No N+1: cover images are resolved after the fetch (local HMAC presigns,
 * no DB per row).
 */

export const listingsRoutes = Router();

const sortSchema = z.enum(['featured', 'newest', 'price_asc', 'price_desc', 'rating']);

const listQuerySchema = z.object({
  type: z.enum(['STAY', 'SERVICE']).default('STAY'),
  city: z.enum(CITIES).optional(),
  q: z.string().trim().max(80).optional(),
  guests: z.coerce.number().int().min(1).max(20).optional(),
  minPrice: z.coerce.number().int().min(0).optional(),
  maxPrice: z.coerce.number().int().min(0).optional(),
  sort: sortSchema.default('featured'),
  featured: z.coerce.boolean().default(false),
  checkIn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  checkOut: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(24),
  offset: z.coerce.number().int().min(0).max(1000).default(0),
});

function dateAtUTC(day: string, endOfDay = false): Date {
  return new Date(endOfDay ? `${day}T23:59:59.999Z` : `${day}T00:00:00.000Z`);
}

listingsRoutes.get('/api/listings', async (req, res) => {
  const q = listQuerySchema.parse(req.query);

  const where = {
    type: q.type,
    status: 'ACTIVE' as const,
    ...(q.city ? { city: q.city } : {}),
    ...(q.featured ? { featured: true } : {}),
    ...(q.q ? { OR: [{ title: { contains: q.q, mode: 'insensitive' as const } }, { city: { contains: q.q, mode: 'insensitive' as const } }] } : {}),
    ...(q.minPrice ? { pricePerNight: { gte: q.minPrice } } : {}),
    ...(q.maxPrice ? { pricePerNight: { lte: q.maxPrice } } : {}),
    ...(q.guests ? { maxGuests: { gte: q.guests } } : {}),
    // Overlap filter for the requested window: a PAID booking blocks the
    // nights if it starts before our check-out and ends after our check-in.
    ...(q.checkIn && q.checkOut
      ? {
          bookings: {
            none: {
              status: 'PAID' as const,
              checkIn: { lt: dateAtUTC(q.checkOut) },
              checkOut: { gt: dateAtUTC(q.checkIn) },
            },
          },
        }
      : {}),
  };

  const orderBy = {
    featured: [{ featured: 'desc' as const }, { rating: 'desc' as const }],
    newest: [{ createdAt: 'desc' as const }],
    price_asc: [{ pricePerNight: 'asc' as const }],
    price_desc: [{ pricePerNight: 'desc' as const }],
    rating: [{ rating: 'desc' as const }],
  }[q.sort];

  const [rows, total] = await prisma.$transaction([
    prisma.listing.findMany({
      where,
      orderBy,
      take: q.limit,
      skip: q.offset,
      select: {
        id: true,
        title: true,
        city: true,
        propertyType: true,
        bedrooms: true,
        beds: true,
        bathrooms: true,
        maxGuests: true,
        petsAllowed: true,
        amenities: true,
        pricePerNight: true,
        cautionFee: true,
        weekendPrice: true,
        weekendPct: true,
        discount: true,
        rating: true,
        reviewCount: true,
        featured: true,
        photos: true,
        host: { select: { firstName: true, lastName: true, ninVerifiedAt: true, createdAt: true } },
      },
    }),
    prisma.listing.count({ where }),
  ]);

  const items = await Promise.all(
    rows.map(async (l) => ({
      id: l.id,
      title: l.title,
      city: l.city,
      propertyType: l.propertyType,
      bedrooms: l.bedrooms,
      beds: l.beds,
      bathrooms: l.bathrooms,
      maxGuests: l.maxGuests,
      petsAllowed: l.petsAllowed,
      amenities: l.amenities,
      pricePerNight: l.pricePerNight,
      cautionFee: l.cautionFee,
      weekendPrice: l.weekendPrice,
      weekendPct: l.weekendPct,
      discount: l.discount,
      rating: l.rating,
      reviewCount: l.reviewCount,
      featured: l.featured,
      cover: await toCoverUrl(l.photos),
      host: {
        // Privacy: the host's identity is revealed only after payment
        // (through the booking chat thread). Public payloads stay anonymous.
        name: null,
        verified: l.host.ninVerifiedAt != null,
      },
    })),
  );

  res.json({ items, total });
});

const idParamSchema = z.string().cuid();

listingsRoutes.get('/api/listings/:id', async (req, res) => {
  const id = idParamSchema.parse(req.params.id);

  const listing = await prisma.listing.findUnique({
    where: { id },
    include: {
      host: { select: { firstName: true, lastName: true, ninVerifiedAt: true, createdAt: true } },
      reviews: {
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: { id: true, guestName: true, rating: true, comment: true, createdAt: true },
      },
    },
  });

  if (!listing || listing.status !== 'ACTIVE') {
    res.status(404).json({ error: 'NOT_FOUND', message: 'Listing not found' });
    return;
  }

  // Booked windows for the date picker (PAID bookings, present and future).
  const bookedRanges = await prisma.booking.findMany({
    where: {
      listingId: listing.id,
      status: 'PAID',
      checkOut: { gte: new Date() },
    },
    select: { checkIn: true, checkOut: true },
  });

  // The street address is private until the viewer has a paid booking
  // (prototype: "shared only after booking").
  let viewerHasBooking = false;
  if (req.user) {
    viewerHasBooking = Boolean(
      await prisma.booking.findFirst({
        where: { listingId: listing.id, guestId: req.user.id, status: 'PAID' },
        select: { id: true },
      }),
    );
  }

  res.json({
    listing: {
      id: listing.id,
      type: listing.type,
      title: listing.title,
      description: listing.description,
      city: listing.city,
      areaAddress: viewerHasBooking ? listing.address : null,
      propertyType: listing.propertyType,
      bedrooms: listing.bedrooms,
      beds: listing.beds,
      bathrooms: listing.bathrooms,
      maxGuests: listing.maxGuests,
      bedroomLock: listing.bedroomLock,
      amenities: listing.amenities,
      petsAllowed: listing.petsAllowed,
      smokingAllowed: listing.smokingAllowed,
      partiesAllowed: listing.partiesAllowed,
      kidsAllowed: listing.kidsAllowed,
      quietFrom: listing.quietFrom,
      quietTo: listing.quietTo,
      additionalRules: listing.additionalRules,
      safetyCamera: listing.safetyCamera,
      safetyWeapons: listing.safetyWeapons,
      safetyNoise: listing.safetyNoise,
      pricePerNight: listing.pricePerNight,
      cautionFee: listing.cautionFee,
      weekendPrice: listing.weekendPrice,
      discount: listing.discount,
      rating: listing.rating,
      reviewCount: listing.reviewCount,
      featured: listing.featured,
      host: {
        // Privacy: the host's identity is revealed only after payment
        // (through the booking chat thread). Public payloads stay anonymous.
        name: null,
        verified: listing.host.ninVerifiedAt != null,
      },
    },
    photos: await toPhotoUrls(listing.photos),
    reviews: listing.reviews.map((r) => ({
      id: r.id,
      guestName: r.guestName,
      rating: r.rating,
      comment: r.comment,
      createdAt: r.createdAt.toISOString(),
    })),
    bookedRanges: bookedRanges.map((b) => ({
      checkIn: b.checkIn?.toISOString().slice(0, 10),
      checkOut: b.checkOut?.toISOString().slice(0, 10),
    })),
    viewerHasBooking,
  });
});
