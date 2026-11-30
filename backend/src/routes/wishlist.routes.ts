import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { ApiError } from '../middleware/error.js';
import { requireAuth } from '../middleware/auth.js';
import { toCoverUrl } from '../lib/photos.js';

/**
 * Wishlist (saved stays). Toggle semantics keep the client simple: one call
 * returns the new state, so the heart button needs a single round trip.
 */

export const wishlistRoutes = Router();
wishlistRoutes.use(requireAuth);

wishlistRoutes.get('/api/wishlist', async (req, res) => {
  const rows = await prisma.wishlistItem.findMany({
    where: { userId: req.user!.id },
    orderBy: { createdAt: 'desc' },
    include: {
      listing: {
        select: {
          id: true,
          title: true,
          city: true,
          status: true,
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
          discount: true,
          rating: true,
          reviewCount: true,
          featured: true,
          photos: true,
          host: { select: { firstName: true, lastName: true, ninVerifiedAt: true, createdAt: true } },
        },
      },
    },
  });

  const items = await Promise.all(
    rows
      .filter((w) => w.listing.status === 'ACTIVE')
      .map(async (w) => ({
        id: w.listing.id,
        title: w.listing.title,
        city: w.listing.city,
        propertyType: w.listing.propertyType,
        bedrooms: w.listing.bedrooms,
        beds: w.listing.beds,
        bathrooms: w.listing.bathrooms,
        maxGuests: w.listing.maxGuests,
        petsAllowed: w.listing.petsAllowed,
        amenities: w.listing.amenities,
        pricePerNight: w.listing.pricePerNight,
        cautionFee: w.listing.cautionFee,
        weekendPrice: w.listing.weekendPrice,
        discount: w.listing.discount,
        rating: w.listing.rating,
        reviewCount: w.listing.reviewCount,
        featured: w.listing.featured,
        cover: await toCoverUrl(w.listing.photos),
        host: {
          name: [w.listing.host.firstName, w.listing.host.lastName].filter(Boolean).join(' ') || 'Host',
          verified: w.listing.host.ninVerifiedAt != null,
          memberSince: w.listing.host.createdAt.getUTCFullYear(),
        },
      })),
  );

  res.json({ items });
});

wishlistRoutes.post('/api/wishlist/toggle', async (req, res) => {
  const listingId = z.string().cuid().parse(req.body?.listingId);
  const userId = req.user!.id;

  const listing = await prisma.listing.findFirst({
    where: { id: listingId, status: 'ACTIVE' },
    select: { id: true },
  });
  if (!listing) throw new ApiError(404, 'NOT_FOUND', 'Listing not found');

  const existing = await prisma.wishlistItem.findUnique({
    where: { userId_listingId: { userId, listingId } },
    select: { userId: true },
  });

  if (existing) {
    await prisma.wishlistItem.delete({ where: { userId_listingId: { userId, listingId } } });
    res.json({ saved: false });
  } else {
    await prisma.wishlistItem.create({ data: { userId, listingId } });
    res.json({ saved: true });
  }
});
