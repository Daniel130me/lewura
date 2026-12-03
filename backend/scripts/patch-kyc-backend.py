#!/usr/bin/env python3
"""Backend patch: KYC gates, escrow, self-referral block, weekend pct, route mounting."""
import re

# ── 1. app.ts: mount kycRoutes ────────────────────────────────────────────────
p = 'src/app.ts'
s = open(p).read()
old = "import { adminRoutes } from './routes/admin.routes.js';"
new = old + "\nimport { kycRoutes } from './routes/kyc.routes.js';"
assert s.count(old) == 1
s = s.replace(old, new, 1)
old = "  app.use(adminRoutes);"
new = "  app.use(adminRoutes);\n  app.use(kycRoutes);"
assert s.count(old) == 1
s = s.replace(old, new, 1)
open(p, 'w').write(s)
print('app.ts: kycRoutes mounted')

# ── 2. pricing.ts: weekendPct support ────────────────────────────────────────
p = 'src/lib/pricing.ts'
s = open(p).read()
old = """export type QuoteStayInput = {
  pricePerNight: number;
  weekendPrice: number | null;"""
new = """export type QuoteStayInput = {
  pricePerNight: number;
  weekendPrice: number | null;
  /** Host-set weekend surcharge percent (Fri/Sat/Sun). Used when
   *  weekendPrice is not set — the host chooses a % instead of an amount. */
  weekendPct?: number | null;"""
assert s.count(old) == 1
s = s.replace(old, new, 1)
old = """  const { pricePerNight, weekendPrice } = input;

  let weekendNights = 0;
  let subtotal = 0;
  for (const night of nightDates) {
    if (weekendPrice != null && isWeekendNight(night)) {
      subtotal += weekendPrice;
      weekendNights++;
    } else {
      subtotal += pricePerNight;
    }
  }"""
new = """  const { pricePerNight, weekendPrice, weekendPct } = input;
  const pct = weekendPct != null && weekendPct > 0 ? weekendPct : 0;
  // Effective weekend rate: absolute price wins for legacy listings, the
  // percentage surcharge applies otherwise.
  const weekendRate = weekendPrice ?? (pct > 0 ? Math.round((pricePerNight * (100 + pct)) / 100) : null);

  let weekendNights = 0;
  let subtotal = 0;
  for (const night of nightDates) {
    if (weekendRate != null && isWeekendNight(night)) {
      subtotal += weekendRate;
      weekendNights++;
    } else {
      subtotal += pricePerNight;
    }
  }"""
assert s.count(old) == 1
s = s.replace(old, new, 1)
open(p, 'w').write(s)
print('pricing.ts: weekendPct')

# ── 3. validators/listing.ts: weekendPct field ───────────────────────────────
p = 'src/validators/listing.ts'
s = open(p).read()
old = "  weekendPrice: z.coerce.number().int().min(1).max(10_000_000).nullish(),"
new = old + "\n  weekendPct: z.coerce.number().int().min(0).max(100).nullish(),"
assert s.count(old) == 1
s = s.replace(old, new, 1)
open(p, 'w').write(s)
print('validators: weekendPct')

# ── 4. host.routes.ts: persist weekendPct ────────────────────────────────────
p = 'src/routes/host.routes.ts'
s = open(p).read()
assert s.count("      weekendPrice: payload.weekendPrice ?? null,") == 2
s = s.replace("      weekendPrice: payload.weekendPrice ?? null,",
              "      weekendPrice: payload.weekendPrice ?? null,\n      weekendPct: payload.weekendPct ?? null,")
open(p, 'w').write(s)
print('host.routes: weekendPct persisted')

# ── 5. bookings.routes.ts ─────────────────────────────────────────────────────
p = 'src/routes/bookings.routes.ts'
s = open(p).read()

# 5a. quoteStay call passes weekendPct
old = """            pricePerNight: listing.pricePerNight,
            weekendPrice: listing.weekendPrice,
            cautionFee: listing.cautionFee,"""
new = """            pricePerNight: listing.pricePerNight,
            weekendPrice: listing.weekendPrice,
            weekendPct: listing.weekendPct,
            cautionFee: listing.cautionFee,"""
assert s.count(old) == 1
s = s.replace(old, new, 1)

# 5b. pay endpoint: KYC gate + escrow HELD
old = """    if (booking.kind !== 'STAY' || booking.status !== 'PENDING_PAYMENT') {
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
    return { booking: updated, payment };"""
new = """    if (booking.kind !== 'STAY' || booking.status !== 'PENDING_PAYMENT') {
      throw new ApiError(409, 'NOT_PAYABLE', 'This booking is not awaiting payment');
    }

    // KYC gate: guests must complete identity verification (Tier 2) before
    // any payment leaves their account.
    const guest = await tx.user.findUnique({ where: { id: booking.guestId }, select: { kycTier: true, email: true } });
    if (!guest || guest.kycTier < 2) {
      throw new ApiError(403, 'KYC_REQUIRED', 'Verify your identity (Tier 2) before paying for a stay');
    }

    // Flutterwave collects the guest payment (simulated without a key).
    const collect = await collectPayment({
      bookingCode: booking.code,
      amountKobo: booking.totalAmount,
      email: guest.email,
    });

    const payment = await tx.payment.create({
      data: {
        bookingId: booking.id,
        method,
        status: collect.status === 'SUCCESS' ? 'SIMULATED_PAID' : 'INITIATED',
        amount: booking.totalAmount,
        reference: collect.reference,
      },
    });
    const updated = await tx.booking.update({
      where: { id: booking.id },
      data: { status: 'PAID', escrowState: 'HELD' },
    });
    return { booking: updated, payment };"""
assert s.count(old) == 1
s = s.replace(old, new, 1)

# import collectPayment + transferPayout
old = "import { prisma } from '../lib/prisma.js';"
new = """import { prisma } from '../lib/prisma.js';
import { collectPayment, transferPayout } from '../lib/flutterwave.js';"""
assert s.count(old) == 1, 'prisma import anchor'
s = s.replace(old, new, 1)

# 5c. record endpoint: KYC gate, self-referral block, escrow HELD
old = """  const existing = await prisma.booking.findUnique({ where: { code: input.id }, include: { payment: true } });
  if (existing && existing.status === 'PAID' && existing.payment) {"""
new = """  // KYC gate: guests must be Tier 2 verified before paying for a stay.
  const guestUser = await prisma.user.findUnique({ where: { id: req.user!.id }, select: { kycTier: true } });
  if (!guestUser || guestUser.kycTier < 2) {
    throw new ApiError(403, 'KYC_REQUIRED', 'Verify your identity (Tier 2) before paying for a stay');
  }

  const existing = await prisma.booking.findUnique({ where: { code: input.id }, include: { payment: true } });
  if (existing && existing.status === 'PAID' && existing.payment) {"""
assert s.count(old) == 1
s = s.replace(old, new, 1)

# self-referral: reject when the agent code belongs to the booking guest
old = """  if (agentCode) {
    const profile = await prisma.agentProfile.findUnique({ where: { code: agentCode } });"""
new = """  if (agentCode) {
    const profile = await prisma.agentProfile.findUnique({ where: { code: agentCode } });
    // An agent cannot book through their own referral link: no commission,
    // no attribution, no self-dealing.
    if (profile && profile.userId === req.user!.id) {
      throw new ApiError(409, 'SELF_REFERRAL', 'You cannot book a stay through your own referral link');
    }"""
assert s.count(old) == 1
s = s.replace(old, new, 1)

# escrow HELD on both create/update paths of the record transaction
old = "data: { status: 'PAID', agentProfileId, agentCode, commissionBase: base, platformCommissionKobo: split.platformGross, agentCommissionKobo, commissionSnapshot: { platformPct: settings.platformCommissionPct, agentPct: settings.agentCommissionPct, base } },"
new = "data: { status: 'PAID', escrowState: 'HELD', agentProfileId, agentCode, commissionBase: base, platformCommissionKobo: split.platformGross, agentCommissionKobo, commissionSnapshot: { platformPct: settings.platformCommissionPct, agentPct: settings.agentCommissionPct, base } },"
assert s.count(old) == 1
s = s.replace(old, new, 1)
old = """            totalAmount: input.q.tot,
            status: 'PAID',
            agentProfileId,"""
new = """            totalAmount: input.q.tot,
            status: 'PAID',
            escrowState: 'HELD',
            agentProfileId,"""
assert s.count(old) == 1
s = s.replace(old, new, 1)

open(p, 'w').write(s)
print('bookings.routes: gates + escrow + self-referral')

# 5d. release endpoint — append after the pay endpoint (before record comment)
anchor = "// ── Record a prototype-flow booking (client-side checkout) ────────────────"
release = """// ── Escrow release: the guest approves and funds move to the host ─────────
//
// The guest pays, Lewura holds the money in escrow. When the guest confirms
// everything is intact, the hold is released and a Flutterwave transfer pays
// out the host's share (total minus the refundable caution fee) to the host's
// APPROVED payout bank account. Without a Flutterwave key the transfer is
// simulated; the ledger fields still record the outcome.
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
      amountKobo: hostAmount,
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

""" + anchor
assert s.count(anchor) == 1
s = s.replace(anchor, release, 1)
open(p, 'w').write(s)
print('bookings.routes: release endpoint added')

# ── 6. agents.routes.ts ──────────────────────────────────────────────────────
p = 'src/routes/agents.routes.ts'
s = open(p).read()

# helper after myProfile
old = """/** Aggregate stats used by the dashboard, the admin console and me(). */"""
new = """/** Tier-2 gate: promoting requires an approved identity document. */
async function requireTier2(userId: string) {
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { kycTier: true } });
  if (!u || u.kycTier < 2) {
    throw new ApiError(403, 'KYC_REQUIRED', 'Verify your identity (Tier 2) before promoting properties');
  }
}

/** Aggregate stats used by the dashboard, the admin console and me(). */"""
assert s.count(old) == 1
s = s.replace(old, new, 1)

# catalog + add listing gates
old = """agentsRoutes.get('/api/agents/catalog', requireAuth, async (req, res, next) => {
  try {
    const profile = await myProfile(req.user!.id);
    if (!profile) throw new ApiError(404, 'NOT_AGENT', 'Activate the agent account first');"""
new = """agentsRoutes.get('/api/agents/catalog', requireAuth, async (req, res, next) => {
  try {
    const profile = await myProfile(req.user!.id);
    if (!profile) throw new ApiError(404, 'NOT_AGENT', 'Activate the agent account first');
    await requireTier2(req.user!.id);"""
assert s.count(old) == 1
s = s.replace(old, new, 1)

old = """// ── promoted listings ──────────────────────────────────────────────────────

const addSchema = z.object({ listingId: z.string().min(1).max(40) });"""
new = """// ── promoted listings ──────────────────────────────────────────────────────

const addSchema = z.object({ listingId: z.string().min(1).max(40) });

agentsRoutes.post('/api/agents/listings/gate', requireAuth, async (req, res, next) => {
  try {
    await requireTier2(req.user!.id);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});"""
assert s.count(old) == 1
s = s.replace(old, new, 1)

# track: skip clicks by the agent themself
old = """    const { code, listingId } = trackSchema.parse(req.body);
    const profile = await prisma.agentProfile.findUnique({ where: { code } });
    if (profile && profile.status === 'ACTIVE') {"""
new = """    const { code, listingId } = trackSchema.parse(req.body);
    const profile = await prisma.agentProfile.findUnique({ where: { code } });
    // Self-clicks never count (the agent cannot earn on their own bookings).
    if (profile && profile.status === 'ACTIVE' && profile.userId !== req.user?.id) {"""
assert s.count(old) == 1
s = s.replace(old, new, 1)
open(p, 'w').write(s)
print('agents.routes: tier gate + self-click skip')

open(p, 'w').write(s)
print('done')
