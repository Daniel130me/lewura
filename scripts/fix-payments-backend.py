"""Real Flutterwave payment flow: pending payment row, confirm helper, webhook + confirm routes, naira fix."""
P = '/home/z/my-project/backend/src/routes/bookings.routes.ts'
s = open(P).read()
n = 0

def rep(old, new, why):
    global s, n
    assert s.count(old) == 1, f'anchor x{s.count(old)} (want 1): {why}'
    s = s.replace(old, new, 1)
    n += 1
    print('ok:', why)

rep("import { collectPayment, transferPayout } from '../lib/flutterwave.js';",
    "import { collectPayment, transferPayout, verifyTransaction } from '../lib/flutterwave.js';",
    'import verifyTransaction')

# ── pay route: naira units, init errors surface cleanly, pending row persisted ──
rep("""    // Flutterwave collects the guest payment (simulated without a key).
    const collect = await collectPayment({
      bookingCode: booking.code,
      amountKobo: booking.totalAmount,
      email: guest.email,
    });
    if (collect.status !== 'SUCCESS') {
      // Live mode: the guest completes the Flutterwave checkout first; the
      // webhook confirms the charge and the booking is then marked paid.
      return { pending: true as const, paymentLink: collect.paymentLink, reference: collect.reference };
    }""",
    """    // Flutterwave collects the guest payment (simulated without a key).
    const collect = await collectPayment({
      bookingCode: booking.code,
      amountNaira: booking.totalAmount,
      email: guest.email,
    }).catch((err: unknown) => {
      throw new ApiError(502, 'PAYMENT_INIT_FAILED', err instanceof Error ? err.message : 'Payment could not be started');
    });
    if (collect.status !== 'SUCCESS') {
      // Live mode: persist the pending charge so the webhook and the
      // return-page confirm can find and re-verify it by reference, then
      // send the guest to the hosted checkout.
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
    }""",
    'pay route: naira amount + pending Payment row')

# ── release route: naira units ──
rep("      amountKobo: hostAmount,",
    "      amountNaira: hostAmount,",
    'release route naira amount')

# ── confirm helper + routes, placed right after the pay route ──
rep("""// ── Escrow release: the guest approves and funds move to the host ─────────""",
    """// ── Payment confirmation (shared by webhook + return page) ───────────────
//
// The charge is NEVER trusted from the redirect query or the webhook body:
// the transaction is re-queried at Flutterwave with the secret key and must
// match the stored Payment row (reference, currency, amount) before the
// booking flips to PAID. Idempotent: an already-SUCCESS payment short-circuits.
async function confirmFlutterwavePayment(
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
            : null,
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
  if ('pending' in result && result.pending) {
    res.json({ ok: true, pending: true });
    return;
  }
  res.json({ ok: true, paid: result.paid, booking: result.booking });
});

// Flutterwave webhook. Signature first (verif-hash == FLW_SECRET_HASH when
// configured), then the authoritative re-verify — the body is only a hint.
bookingsRoutes.post('/api/webhooks/flutterwave', async (req, res) => {
  const hash = String(req.headers['verif-hash'] || '');
  if (process.env.FLW_SECRET_HASH && hash !== process.env.FLW_SECRET_HASH) {
    res.status(401).json({ ok: false });
    return;
  }
  const txId = String(req.body?.data?.id ?? '');
  const txRef = String(req.body?.data?.tx_ref ?? '');
  if (txId && txRef) {
    try {
      const result = await confirmFlutterwavePayment(txRef, txId);
      if ('paid' in result && result.paid) console.log('[payments] webhook confirmed', txRef);
    } catch (err) {
      console.error('[payments] webhook error', err instanceof Error ? err.message : err);
    }
  }
  res.json({ ok: true });
});

// ── Escrow release: the guest approves and funds move to the host ─────────""",
    'confirm helper + confirm/webhook routes')

open(P, 'w').write(s)
print(f'{n} bookings.routes patches applied')
