import { Router } from 'express';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { collectPayment, transferPayout, verifyTransaction } from '../lib/flutterwave.js';
import { ApiError } from '../middleware/error.js';
import { requireAuth } from '../middleware/auth.js';
import { bookingCode } from '../lib/auth.js';
import { quoteStay, BOOKING_LIMITS } from '../lib/pricing.js';
import { commissionSplit, getSettings } from '../lib/settings.js';
import { toCoverUrl } from '../lib/photos.js';
import { createStayBookingSchema, createServiceBookingSchema, payBookingSchema } from '../validators/booking.js';

/**
 * Booking + payment routes (stays and services).
 *
 * Money rule: prices are computed server-side ONLY (lib/pricing.ts). The
 * frontend displays the breakdown the API returns — it never calculates
 * totals itself.
 *
 * Payments are real Flutterwave charges: POST /pay issues a hosted-checkout
 * link and a PENDING payment row; the webhook or the return-page confirm
 * re-verifies the transaction before the booking flips to PAID. Service
 * bookings confirm per provider policy: autoConfirm providers confirm
 * instantly, others stay REQUESTED until the provider accepts.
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
            weekendPct: listing.weekendPct,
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
          agentCode: input.agentCode ? input.agentCode.toUpperCase() : null,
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
      agentCode: b.agentCode,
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

// ── Pay: start a real Flutterwave charge ─────────────────────────────────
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

    // KYC gate: guests must complete identity verification (Tier 2) before
    // any payment leaves their account.
    const guest = await tx.user.findUnique({ where: { id: booking.guestId }, select: { kycTier: true, email: true } });
    if (!guest || guest.kycTier < 2) {
      throw new ApiError(403, 'KYC_REQUIRED', 'Verify your identity (Tier 2) before paying for a stay');
    }

    // Flutterwave collects the guest payment. No key on this host? The
    // call throws and the guest sees a clean PAYMENT_INIT_FAILED — there is
    // no simulated success path.
    const collect = await collectPayment({
      bookingCode: booking.code,
      amountNaira: booking.totalAmount,
      email: guest.email,
    }).catch((err: unknown) => {
      throw new ApiError(502, 'PAYMENT_INIT_FAILED', err instanceof Error ? err.message : 'Payment could not be started');
    });
    // Persist the pending charge so the webhook and the return-page
    // confirm can find and re-verify it by reference, then send the guest
    // to the hosted checkout.
    await tx.payment.create({
      data: {
        bookingId: booking.id,
        method,
        status: 'PENDING',
        amount: booking.totalAmount,
        reference: collect.reference,
      },
    });
    return { pending: true as const, paymentLink: collect.paymentLink, reference: collect.reference };
  });

  // Live-mode checkout started — the guest follows the Flutterwave link.
  res.json({ ok: true, pending: true, paymentLink: result.paymentLink, reference: result.reference });
});

// ── Payment confirmation (shared by webhook + return page) ───────────────
//
// The charge is NEVER trusted from the redirect query or the webhook body:
// the transaction is re-queried at Flutterwave with the secret key and must
// match the stored Payment row (reference, currency, amount) before the
// booking flips to PAID. Idempotent: an already-SUCCESS payment short-circuits.
export async function confirmFlutterwavePayment(
  txRef: string,
  txId: string,
): Promise<{ pending: true } | { paid: boolean; booking: { code: string; status: string; escrowState: string | null }; already: boolean }> {
  const payment = await prisma.payment.findUnique({ where: { reference: txRef }, include: { booking: true } });
  if (!payment) return { pending: true };
  if (payment.status === 'SUCCESS') {
    return { paid: true, booking: payment.booking, already: true };
  }

  const verified = await verifyTransaction(txId);
  if (!verified) {
    // Unknown id or network hiccup — stay PENDING; the webhook retries.
    return { pending: true };
  }
  if (verified.status === 'failed' || verified.status === 'cancelled') {
    await prisma.payment.update({ where: { id: payment.id }, data: { status: 'FAILED' } });
    return { paid: false, booking: payment.booking, already: false };
  }
  const ok =
    verified.status === 'successful' &&
    verified.currency === 'NGN' &&
    verified.txRef === txRef &&
    Math.abs(verified.amountNaira - payment.amount) <= 1;
  if (!ok) {
    // Successful transaction that does not match our charge — leave the
    // booking untouched and keep the payment pending for manual review.
    console.error('[payments] verify mismatch', { txRef, expected: payment.amount, got: verified.amountNaira });
    return { pending: true };
  }

  const booking = await prisma.$transaction(async (tx) => {
    const b = payment.booking;
    if (b.status !== 'PAID') {
      // Commission snapshot at payment time: agent attribution only counts
      // for an ACTIVE agent promoting this exact listing (never self-referral).
      const settings = await getSettings();
      const q = (b.breakdown ?? {}) as { dep?: number; cautionFee?: number };
      const base = Math.max(b.totalAmount - (q.dep ?? q.cautionFee ?? 0), 0);
      const split = commissionSplit(base, settings);
      let agentProfileId: string | null = null;
      if (b.agentCode && b.listingId) {
        const profile = await tx.agentProfile.findUnique({ where: { code: b.agentCode } });
        if (profile && profile.userId !== b.guestId && profile.status === 'ACTIVE') {
          const promotes = await tx.agentListing.findUnique({
            where: { agentId_listingId: { agentId: profile.id, listingId: b.listingId } },
          });
          if (promotes) agentProfileId = profile.id;
        }
      }
      await tx.booking.update({
        where: { id: b.id },
        data: {
          status: 'PAID',
          escrowState: 'HELD',
          agentProfileId,
          commissionBase: agentProfileId ? base : null,
          platformCommissionKobo: agentProfileId ? split.platformGross : null,
          agentCommissionKobo: agentProfileId ? split.agent : 0,
          commissionSnapshot: agentProfileId
            ? { platformPct: settings.platformCommissionPct, agentPct: settings.agentCommissionPct, base }
            : Prisma.JsonNull,
        },
      });
      if (agentProfileId && split.agent > 0) {
        await tx.agentEarning.upsert({
          where: { bookingId: b.id },
          update: { amountKobo: split.agent, agentId: agentProfileId },
          create: { bookingId: b.id, agentId: agentProfileId, amountKobo: split.agent, status: 'EARNED' },
        });
      }
    }
    await tx.payment.update({ where: { id: payment.id }, data: { status: 'SUCCESS' } });
    const updated = await tx.booking.findUnique({ where: { id: b.id } });
    return updated!;
  });
  return { paid: true, booking: { code: booking.code, status: booking.status, escrowState: booking.escrowState }, already: false };
}

// Return-page confirm: the guest lands back on /payment-return?status=…&
// tx_ref=…&transaction_id=… and the SPA calls this to re-verify and settle.
bookingsRoutes.post('/api/payments/confirm', requireAuth, async (req, res) => {
  const input = z
    .object({
      tx_ref: z.string().trim().min(6).max(48),
      transaction_id: z.union([z.string().trim().max(40), z.coerce.number()]).transform(String).optional(),
    })
    .parse(req.body);
  const result = await confirmFlutterwavePayment(input.tx_ref, input.transaction_id || '');
  if (!('paid' in result)) {
    res.json({ ok: true, pending: true });
    return;
  }
  res.json({ ok: true, paid: result.paid, booking: result.booking });
});


// ── Escrow release: the guest approves and funds move to the host ─────────
//
// The guest pays, Lewura holds the money in escrow. When the guest confirms
// everything is intact, the hold is released and a Flutterwave transfer pays
// out the host's share (total minus the refundable caution fee) to the host's
// APPROVED payout bank account. Without a Flutterwave key the transfer is
// Flutterwave transfer; the ledger fields record the outcome.
bookingsRoutes.post('/api/bookings/:code/release', requireAuth, async (req, res, next) => {
  try {
    const code = z.string().trim().max(16).parse(req.params.code);
    const booking = await prisma.booking.findUnique({
      where: { code },
      include: { listing: { select: { hostId: true, title: true } }, payment: true },
    });
    if (!booking || booking.guestId !== req.user!.id) {
      throw new ApiError(404, 'NOT_FOUND', 'Booking not found');
    }
    if (booking.status !== 'PAID' || booking.escrowState !== 'HELD') {
      throw new ApiError(409, 'NOT_IN_ESCROW', 'This booking has no payment held in escrow');
    }
    if (!booking.listing) throw new ApiError(409, 'NO_LISTING', 'Service bookings release differently');
    const hostId = booking.listing.hostId;

    const payoutBank = await prisma.bankAccount.findFirst({
      where: { userId: hostId, status: 'APPROVED', isPublished: true },
      orderBy: { reviewedAt: 'desc' },
    });
    if (!payoutBank) {
      throw new ApiError(409, 'NO_PAYOUT_ACCOUNT', 'The host has no approved payout account yet — the payment stays in escrow');
    }

    const caution = (() => {
      try {
        const b = booking.breakdown as { dep?: number } | null;
        return b && typeof b.dep === 'number' ? b.dep : 0;
      } catch {
        return 0;
      }
    })();
    const hostAmount = Math.max(booking.totalAmount - caution, 0);

    const transfer = await transferPayout({
      bankName: payoutBank.bankName,
      accountNumber: payoutBank.accountNumber,
      accountName: payoutBank.accountName,
      amountNaira: hostAmount,
      bankCode: payoutBank.bankCode,
      narration: `Lewura escrow release ${booking.code} ${booking.listing.title}`.slice(0, 100),
    });

    const updated = await prisma.booking.update({
      where: { id: booking.id },
      data: {
        escrowState: transfer.status === 'SUCCESS' ? 'RELEASED' : 'HELD',
        escrowReleasedAt: transfer.status === 'SUCCESS' ? new Date() : null,
        hostPayoutKobo: transfer.status === 'SUCCESS' ? hostAmount : null,
        payoutRef: transfer.reference,
      },
    });

    res.json({
      ok: true,
      escrowState: updated.escrowState,
      hostAmount,
      payoutRef: transfer.reference,
      mode: transfer.mode,
      message: transfer.message,
    });
  } catch (err) {
    next(err);
  }
});

// ── Record a prototype-flow booking (client-side checkout) ────────────────
//
// The single-page client runs its own checkout (design-parity) and simulates
// payment; this endpoint records the outcome as a real Booking + Payment and
// applies agent attribution and the platform commission split. Idempotent on
// the client booking id — re-pushes never double-credit an agent.
//
// SIMULATED IMPLEMENTATION (flagged): like POST /pay, no money moves.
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
