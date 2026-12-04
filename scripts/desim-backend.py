"""Backend de-simulation: no-key fallbacks gone, record route gone, KYC manual review, bank resolution, host escrow sums, proto-booking sync removed."""

def patch(path, pairs, label):
    s = open(path).read()
    for old, new in pairs:
        assert s.count(old) == 1, f'{label}: x{s.count(old)} for {old[:70]!r}'
        s = s.replace(old, new, 1)
    open(path, 'w').write(s)
    print('ok:', label)

FW = '/home/z/my-project/backend/src/lib/flutterwave.ts'
BR = '/home/z/my-project/backend/src/routes/bookings.routes.ts'
KYC = '/home/z/my-project/backend/src/routes/kyc.routes.ts'
HOST = '/home/z/my-project/backend/src/routes/host.routes.ts'
PS = '/home/z/my-project/backend/src/routes/proto-sync.routes.ts'
SCHEMA = '/home/z/my-project/backend/prisma/schema.prisma'

# flutterwave.ts: header via marker slicing, branches via exact anchors
_h = open(FW).read()
_a = _h.find('/**')
_b = _h.find(' */', _a)
assert _a < 200 and _b > _a, (_a, _b)
NEWHEADER = """/**
 * Flutterwave integration — payments in, payouts out. Real calls only.
 *
 * All guest payments and all host/agent payouts go through the v3 API:
 *   - collect:  POST https://api.flutterwave.com/v3/payments     (hosted checkout link)
 *   - verify:   GET  https://api.flutterwave.com/v3/transactions/:id/verify
 *   - banks:    GET  https://api.flutterwave.com/v3/banks        (payout bank resolution)
 *   - transfer: POST https://api.flutterwave.com/v3/transfers    (bank payout)
 * Without FLW_SECRET_KEY the calls throw — there is no simulated mode;
 * a host without the key simply cannot take payments yet.
 *
 * UNITS: the v3 API for NGN expects MAJOR units (whole naira). Booking
 * amounts everywhere in this codebase (Booking.totalAmount, quote totals)
 * are plain naira, so they are sent as-is — never divided by 100.
 *
 * Payment confirmation is never trusted from the redirect or the webhook
 * payload alone: the transaction is re-queried server-side with the secret
 * key, and status + currency + amount + tx_ref must all match the stored
 * Payment row before a booking is marked paid. References are generated
 * server-side ("FLW-…") and used as tx_ref.
 */"""
_h = NEWHEADER + _h[_b + 3:]
open(FW, 'w').write(_h)
print('ok: flutterwave header')

patch(BR, [
 ("""    // Flutterwave collects the guest payment (simulated without a key).
    const collect = await collectPayment({""",
  """    // Flutterwave collects the guest payment. No key on this host? The
    // call throws and the guest sees a clean PAYMENT_INIT_FAILED — there is
    // no simulated success path.
    const collect = await collectPayment({"""),
 ("""    if (collect.status !== 'SUCCESS') {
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
    }

    const payment = await tx.payment.create({
      data: {
        bookingId: booking.id,
        method,
        status: 'SIMULATED_PAID',
        amount: booking.totalAmount,
        reference: collect.reference,
      },
    });
    const updated = await tx.booking.update({
      where: { id: booking.id },
      data: { status: 'PAID', escrowState: 'HELD' },
    });
    return { booking: updated, payment };
  });

  if ('pending' in result && result.pending) {
    // Live-mode checkout started — the guest follows the Flutterwave link.
    res.json({ ok: true, pending: true, paymentLink: result.paymentLink, reference: result.reference });
    return;
  }

  res.json({ ok: true, booking: result.booking, payment: result.payment });
});""",
  """    // Persist the pending charge so the webhook and the return-page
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
});""")], 'pay route live-only')

# release route: select bankCode + pass it
s = open(BR).read()
i = s.find('const payoutBank = await prisma.bankAccount.findFirst({')
assert i > -1
j = s.find('});', i) + 3
sel = s[i:j]
assert 'isPublished: true' in sel and 'bankCode' not in sel
s = s[:i] + sel.replace('select: {', 'select: { bankCode: true,', 1) + s[j:]
i = s.find('const transfer = await transferPayout({')
assert i > -1
j = s.find('});', i) + 3
tr = s[i:j]
assert 'amountNaira: hostAmount' in tr
tr = tr.replace('narration:', 'bankCode: payoutBank.bankCode,\n      narration:', 1)
s = s[:i] + tr + s[j:]
open(BR, 'w').write(s)
print('ok: release route bankCode')

# record route removal
s = open(BR).read()
start = s.find('const recordSchema = z.object({')
assert start > -1
endmark = '// \u2500\u2500 Cancel \u2500\u2500'
end = s.find('// \u2500\u2500 Cancel')
assert end > start, (start, end)
s = s[:start] + s[end:]
open(BR, 'w').write(s)
print('ok: record route removed')

if s.count('paymentReference') <= 1:
    s = s.replace("import { bookingCode, paymentReference } from '../lib/auth.js';",
                  "import { bookingCode } from '../lib/auth.js';", 1)
    open(BR, 'w').write(s)
    print('ok: paymentReference import dropped')
else:
    print('paymentReference still used x', s.count('paymentReference'))

patch(KYC, [
 ("""    const check = await verifyIdentity({
      docType,
      docNumber: input.docNumber.toUpperCase(),
      legalName: input.legalName,
      dob: input.dob || null,
    });
    const status = check.match ? 'API_MATCHED' : check.manualFallback ? 'MANUAL_REVIEW' : 'API_MISMATCH';""",
  """    // No simulated identity matching: with an identity provider configured
    // (KYC_API_URL) the record is checked live; without one every submission
    // goes to a human admin (MANUAL_REVIEW) — nothing auto-approves.
    let status: 'API_MATCHED' | 'MANUAL_REVIEW';
    if (process.env.KYC_API_URL) {
      const check = await verifyIdentity({
        docType,
        docNumber: input.docNumber.toUpperCase(),
        legalName: input.legalName,
        dob: input.dob || null,
      });
      status = check.match ? 'API_MATCHED' : 'MANUAL_REVIEW';
    } else {
      status = 'MANUAL_REVIEW';
    }"""),
 ("""      ok: true,
      status,
      provider: check.provider,
      message:
        status === 'API_MATCHED'
          ? 'The identity API matched your record. An admin will approve it shortly.'
          : status === 'MANUAL_REVIEW'
            ? 'The identity API could not verify this automatically. Our team will review it — you may be asked to upload a copy of the document.'
            : 'The identity API reported a mismatch. Please check the number and name, or contact support.',""",
  """      ok: true,
      status,
      provider: status === 'API_MATCHED' ? 'external' : 'manual-review',
      message:
        status === 'API_MATCHED'
          ? 'The identity provider matched your record. An admin will approve it shortly.'
          : 'Our team reviews every submission. An admin will check your document and approve it — you may be asked to upload a copy.',"""),
 ("""// Attach (or replace) the document copy on a submission — used for the
// manual path after an admin requests it. Prototype: we store the file name
// only (real storage goes through the R2 presign flow).""",
  """// Attach (or replace) the document copy on a submission — used for the
// manual review path after an admin requests it. Bulk storage goes through
// the R2 presign flow; this records the stored file reference."""),
 ("""  bankName: z.string().trim().min(2).max(60),""",
  """  bankName: z.string().trim().min(2).max(60),
  bankCode: z.string().trim().min(2).max(10).optional(),"""),
 ("""      data: { userId: req.user!.id, bankName: input.bankName, accountNumber: input.accountNumber, accountName: input.accountName },""",
  """      data: {
        userId: req.user!.id,
        bankName: input.bankName,
        bankCode: input.bankCode || null,
        accountNumber: input.accountNumber,
        accountName: input.accountName,
      },""")], 'kyc routes')

patch(HOST, [
 ("""  res.json({
    listings,
    paidBookings: paidAgg._count,
    earningsTotal: paidAgg._sum.totalAmount ?? 0,
    upcomingCheckIns: upcoming,
  });""",
  """  // Real escrow ledger: payments held (release pending) vs paid out.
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
  });""")], 'host overview escrow')

s = open(PS).read()
start = s.find("syncRoutes.get('/api/sync/bookings'")
end = s.find("syncRoutes.get('/api/sync/wishlist'")
assert start > -1 and end > start
s = s[:start] + s[end:]
open(PS, 'w').write(s)
print('ok: proto bookings sync removed')

patch(SCHEMA, [
 ("""// PENDING -> SUCCESS is the real Flutterwave flow (payment row is created
// when the hosted checkout link is issued; the webhook or the return-page
// verify flips it). SIMULATED_PAID remains for the no-key dev fallback and
// demo (sample) listings.
enum PaymentStatus {
  PENDING
  SUCCESS
  SIMULATED_PAID
  FAILED
}""",
  """// PENDING -> SUCCESS is the real Flutterwave flow (the payment row is
// created when the hosted checkout link is issued; the webhook or the
// return-page verify flips it). FAILED covers rejected/abandoned charges.
enum PaymentStatus {
  PENDING
  SUCCESS
  FAILED
}"""),
 ("""  bankName      String
  accountNumber String // stored in full for the payout provider; UI masks it
  accountName   String""",
  """  bankName      String
  bankCode      String? // provider bank code; resolved live from /v3/banks when absent
  accountNumber String // stored in full for the payout provider; UI masks it
  accountName   String""")], 'schema')

print('ALL BACKEND PATCHES DONE')
