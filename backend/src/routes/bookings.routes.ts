import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { ApiError } from '../middleware/error.js';
import { requireAuth } from '../middleware/auth.js';
import { bookingCode, paymentReference } from '../lib/auth.js';
import { quoteStay, BOOKING_LIMITS } from '../lib/pricing.js';
import { toCoverUrl } from '../lib/photos.js';
import { createStayBookingSchema, createServiceBookingSchema, payBookingSchema } from '../validators/booking.js';

/**
 * Booking + payment routes (stays and services).
 *
 * Money rule: prices are computed server-side ONLY (lib/pricing.ts). The
 * frontend displays the breakdown the API returns — it never calculates
 * totals itself.
 *
 * SIMULATED IMPLEMENTATION (flagged):
 * - Payment: no payment provider is connected. POST /pay always succeeds and
 *   records a Payment with status SIMULATED_PAID (prototype parity).
 * - Service bookings: "confirmed" status is simulated; there is no provider
 *   inbox yet, so autoConfirm providers confirm instantly, others stay
 *   REQUESTED.
 */

const MS_DAY = 86_400_000;

export const bookingsRoutes = Router();
bookingsRoutes.use(requireAuth);

const startOfDayUTC = (day: string): Date => new Date(`${day}T00:00:00.000Z`);

/** Retries code generation on the (rare) unique-collision of "LW-XXXXXX". */
async function createBookingWithCode(data: Omit<{ code: string }, 'code'> & Record<string, unknown>) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await prisma.booking.create({ data: { ...data, code: bookingCode() } as never });
    } catch (err) {
      const isCodeCollision =
        typeof err === 'object' && err !== null && (err as { code?: string }).code === 'P2002';
      if (!isCodeCollision || attempt === 2) throw err;
    }
  }
  throw new Error('unreachable');
}

// ── Create a booking (stay or service — discriminated by payload keys) ────
bookingsRoutes.post('/api/bookings', async (req, res) => {
  const hasListing = typeof req.body?.listingId === 'string';
  const hasProvider = typeof req.body?.providerId === 'string';

  if (!hasListing && !hasProvider) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Provide listingId (stay) or providerId (service)');
  }

  if (hasListing) {
    const input = createStayBookingSchema.parse(req.body);
    const checkIn = startOfDayUTC(input.checkIn);
    const checkOut = startOfDayUTC(input.checkOut);
    const nights = Math.round((checkOut.getTime() - checkIn.getTime()) / MS_DAY);

    if (nights < 1) throw new ApiError(422, 'INVALID_DATES', 'Check-out must be after check-in');
    if (nights > BOOKING_LIMITS.maxNights) {
      throw new ApiError(422, 'INVALID_DATES', `Bookings are limited to ${BOOKING_LIMITS.maxNights} nights`);
    }
    if (checkIn.getTime() < startOfDayUTC(new Date().toISOString().slice(0, 10)).getTime()) {
      throw new ApiError(422, 'INVALID_DATES', 'Check-in cannot be in the past');
    }
    if (input.adults + input.children > BOOKING_LIMITS.maxGuests) {
      throw new ApiError(422, 'TOO_MANY_GUESTS', 'Too many guests for one booking');
    }

    // Serializable transaction: the availability check and the booking
    // insert must not race with another guest paying for the same nights.
    const booking = await prisma.$transaction(
      async (tx) => {
        const listing = await tx.listing.findFirst({
          where: { id: input.listingId, status: 'ACTIVE' },
        });
        if (!listing) throw new ApiError(404, 'NOT_FOUND', 'Listing not found or no longer available');

        if (input.adults + input.children > listing.maxGuests) {
          throw new ApiError(422, 'TOO_MANY_GUESTS', `This stay hosts up to ${listing.maxGuests} guests`);
        }
        if (input.pets > 0 && !listing.petsAllowed) {
          throw new ApiError(422, 'PETS_NOT_ALLOWED', 'This stay does not allow pets');
        }

        const overlapping = await tx.booking.count({
          where: {
            listingId: listing.id,
            status: 'PAID',
            checkIn: { lt: checkOut },
            checkOut: { gt: checkIn },
          },
        });
        if (overlapping > 0) {
          throw new ApiError(409, 'DATES_UNAVAILABLE', 'Those dates are no longer available');
        }

        const guestPaidBookings = await tx.booking.count({
          where: { guestId: req.user!.id, listingId: listing.id, status: 'PAID' },
        });

        // Walk the real calendar nights so weekend pricing is exact.
        const nightDates: Date[] = [];
        for (let i = 0; i < nights; i++) nightDates.push(new Date(checkIn.getTime() + i * MS_DAY));

        const quote = quoteStay(
          {
            pricePerNight: listing.pricePerNight,
            weekendPrice: listing.weekendPrice,
            cautionFee: listing.cautionFee,
            discount: listing.discount,
            addOnIds: input.addOnIds,
            guestPaidBookingsOnListing: guestPaidBookings,
          },
          nightDates,
        );

        return createBookingWithCode({
          kind: 'STAY',
          guestId: req.user!.id,
          listingId: listing.id,
          checkIn,
          checkOut,
          nights,
          adults: input.adults,
          children: input.children,
          pets: input.pets,
          addOns: quote.addOns,
          breakdown: quote,
          totalAmount: quote.total,
          status: 'PENDING_PAYMENT',
        });
      },
      { isolationLevel: 'Serializable' },
    );

    res.status(201).json({ ok: true, code: (booking as { code: string }).code, booking });
    return;
  }

  // ── Service booking ──────────────────────────────────────────────────────
  const input = createServiceBookingSchema.parse(req.body);
  const provider = await prisma.provider.findFirst({ where: { id: input.providerId, active: true } });
  if (!provider) throw new ApiError(404, 'NOT_FOUND', 'Provider not found');

  const day = new Date(`${input.date}T00:00:00Z`).getUTCDay();
  if (!provider.days.includes(day)) {
    throw new ApiError(422, 'PROVIDER_UNAVAILABLE', 'This provider does not operate that day');
  }
  if (input.time < provider.opens || input.time > provider.closes) {
    throw new ApiError(422, 'PROVIDER_UNAVAILABLE', `Book between ${provider.opens} and ${provider.closes}`);
  }

  // Quote-only providers (e.g. security services): request with no amount.
  const isQuoteOnly = provider.price == null;
  const breakdown = isQuoteOnly
    ? { quoteOnly: true, unit: provider.unit, note: 'Final price is quoted by the provider' }
    : { flat: true, price: provider.price, unit: provider.unit };

  const booking = await createBookingWithCode({
    kind: 'SERVICE',
    guestId: req.user!.id,
    providerId: provider.id,
    scheduledDate: startOfDayUTC(input.date),
    scheduledTime: input.time,
    breakdown,
    totalAmount: provider.price ?? 0,
    status: isQuoteOnly || !provider.autoConfirm ? 'REQUESTED' : 'CONFIRMED',
  });

  res.status(201).json({ ok: true, code: (booking as { code: string }).code, booking });
});

// ── Guest booking lists ───────────────────────────────────────────────────
bookingsRoutes.get('/api/bookings/mine', async (req, res) => {
  const rows = await prisma.booking.findMany({
    where: { guestId: req.user!.id },
    orderBy: { createdAt: 'desc' },
    take: 50,
    include: {
      listing: {
        select: { id: true, title: true, city: true, propertyType: true, photos: true },
      },
      provider: { select: { id: true, name: true, category: true, unit: true } },
      payment: { select: { reference: true, method: true, status: true } },
    },
  });

  const items = await Promise.all(
    rows.map(async (b) => ({
      id: b.id,
      code: b.code,
      kind: b.kind,
      status: b.status,
      checkIn: b.checkIn?.toISOString().slice(0, 10) ?? null,
      checkOut: b.checkOut?.toISOString().slice(0, 10) ?? null,
      nights: b.nights,
      adults: b.adults,
      children: b.children,
      pets: b.pets,
      scheduledDate: b.scheduledDate?.toISOString().slice(0, 10) ?? null,
      scheduledTime: b.scheduledTime,
      totalAmount: b.totalAmount,
      breakdown: b.breakdown,
      paymentReference: b.payment?.reference ?? null,
      createdAt: b.createdAt.toISOString(),
      listing: b.listing
        ? {
            id: b.listing.id,
            title: b.listing.title,
            city: b.listing.city,
            propertyType: b.listing.propertyType,
            cover: await toCoverUrl(b.listing.photos),
          }
        : null,
      provider: b.provider,
    })),
  );

  res.json({ items });
});

// ── Single booking (guest owner or host of the stay) ──────────────────────
bookingsRoutes.get('/api/bookings/:code', async (req, res) => {
  const code = z.string().trim().max(16).parse(req.params.code);

  const booking = await prisma.booking.findUnique({
    where: { code },
    include: {
      listing: { include: { host: { select: { id: true } } } },
      provider: { select: { id: true, name: true, unit: true } },
      payment: true,
      guest: { select: { firstName: true, lastName: true, email: true, phone: true } },
    },
  });
  if (!booking) throw new ApiError(404, 'NOT_FOUND', 'Booking not found');

  const isGuest = booking.guestId === req.user!.id;
  const isHost = booking.listing?.host.id === req.user!.id;
  if (!isGuest && !isHost) throw new ApiError(403, 'FORBIDDEN', 'This booking belongs to another account');

  res.json({
    booking: {
      id: booking.id,
      code: booking.code,
      kind: booking.kind,
      status: booking.status,
      checkIn: booking.checkIn?.toISOString().slice(0, 10) ?? null,
      checkOut: booking.checkOut?.toISOString().slice(0, 10) ?? null,
      nights: booking.nights,
      adults: booking.adults,
      children: booking.children,
      pets: booking.pets,
      addOns: booking.addOns,
      scheduledDate: booking.scheduledDate?.toISOString().slice(0, 10) ?? null,
      scheduledTime: booking.scheduledTime,
      breakdown: booking.breakdown,
      totalAmount: booking.totalAmount,
      createdAt: booking.createdAt.toISOString(),
      payment: booking.payment,
      guest: booking.guest,
      listing: booking.listing
        ? {
            id: booking.listing.id,
            title: booking.listing.title,
            city: booking.listing.city,
            address: booking.listing?.address ?? null, // revealed to guests with a paid booking
            propertyType: booking.listing.propertyType,
            cover: await toCoverUrl(booking.listing.photos),
          }
        : null,
      provider: booking.provider,
    },
  });
});

// ── Pay (simulated) ───────────────────────────────────────────────────────
bookingsRoutes.post('/api/bookings/:code/pay', async (req, res) => {
  const code = z.string().trim().max(16).parse(req.params.code);
  const { method } = payBookingSchema.parse(req.body);

  const result = await prisma.$transaction(async (tx) => {
    const booking = await tx.booking.findUnique({ where: { code }, include: { payment: true } });
    if (!booking || booking.guestId !== req.user!.id) {
      throw new ApiError(404, 'NOT_FOUND', 'Booking not found');
    }
    if (booking.kind !== 'STAY' || booking.status !== 'PENDING_PAYMENT') {
      throw new ApiError(409, 'NOT_PAYABLE', 'This booking is not awaiting payment');
    }

    // SIMULATED payment — always succeeds; no money moves. A real PSP would
    // redirect the guest and confirm via webhook instead.
    const payment = await tx.payment.create({
      data: {
        bookingId: booking.id,
        method,
        status: 'SIMULATED_PAID',
        amount: booking.totalAmount,
        reference: paymentReference(),
      },
    });
    const updated = await tx.booking.update({
      where: { id: booking.id },
      data: { status: 'PAID' },
    });
    return { booking: updated, payment };
  });

  res.json({ ok: true, booking: result.booking, payment: result.payment });
});

// ── Cancel ────────────────────────────────────────────────────────────────
bookingsRoutes.post('/api/bookings/:code/cancel', async (req, res) => {
  const code = z.string().trim().max(16).parse(req.params.code);

  const booking = await prisma.booking.findUnique({ where: { code } });
  if (!booking || booking.guestId !== req.user!.id) {
    throw new ApiError(404, 'NOT_FOUND', 'Booking not found');
  }
  if (!['PENDING_PAYMENT', 'PAID', 'REQUESTED'].includes(booking.status)) {
    throw new ApiError(409, 'NOT_CANCELLABLE', 'This booking can no longer be cancelled');
  }

  // FLAG: no refund engine yet. Prototype policy text: full refund up to
  // 48 hours before check-in, 50% after — a real payout flow is future work.
  const updated = await prisma.booking.update({
    where: { id: booking.id },
    data: { status: 'CANCELLED' },
  });

  res.json({
    ok: true,
    booking: updated,
    note: 'Prototype: refunds are not processed yet. Policy: full refund up to 48 hours before check-in, 50% after.',
  });
});
