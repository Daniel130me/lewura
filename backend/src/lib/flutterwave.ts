import crypto from 'node:crypto';

/**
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
 */

const FLW_BASE = process.env.FLW_BASE_URL || 'https://api.flutterwave.com/v3';

export type CollectInput = {
  bookingCode: string;
  amountNaira: number;
  email: string;
  name?: string;
  phone?: string;
};

export type CollectResult = {
  mode: 'live' | 'simulated';
  reference: string; // our reference, sent as tx_ref
  paymentLink: string | null; // hosted checkout URL (live mode)
  status: 'PENDING' | 'SUCCESS' | 'FAILED';
};

export type VerifiedTransaction = {
  status: string; // 'successful' | 'failed' | 'pending' …
  amountNaira: number;
  currency: string;
  txRef: string;
  meta: Record<string, unknown> | null;
};

export type TransferInput = {
  bankName: string;
  accountNumber: string;
  accountName: string;
  bankCode?: string | null; // stored on the payout account when known
  amountNaira: number;
  narration: string;
};

let banksCache: { at: number; rows: { name: string; code: string }[] } | null = null;

/** Resolve a Nigerian bank's v3 code: stored code first, else live /banks lookup. */
async function resolveBankCode(bankName: string, bankCode?: string | null): Promise<string> {
  if (bankCode) return bankCode;
  if (!banksCache || Date.now() - banksCache.at > 10 * 60_000) {
    const res = await fetch(`${FLW_BASE}/banks?currency=NGN`, {
      headers: flwHeaders(),
      signal: AbortSignal.timeout(15000),
    });
    const data = (await res.json()) as { data?: { name?: string; code?: string }[] };
    banksCache = {
      at: Date.now(),
      rows: (data.data || []).map((b) => ({ name: String(b.name || ''), code: String(b.code || '') })),
    };
  }
  const needle = bankName.trim().toLowerCase();
  const hit =
    banksCache.rows.find((r) => r.name.toLowerCase() === needle) ||
    banksCache.rows.find(
      (r) => r.name.toLowerCase().includes(needle) || needle.includes(r.name.toLowerCase()),
    );
  if (!hit) {
    throw new Error(`Bank "${bankName}" could not be matched for payout — update the payout account with its bank code`);
  }
  return hit.code;
}

export type TransferResult = {
  mode: 'live' | 'simulated';
  reference: string;
  status: 'SUCCESS' | 'PENDING' | 'FAILED';
  message: string;
};

export function flutterwaveConfigured(): boolean {
  return Boolean(process.env.FLW_SECRET_KEY);
}

function flwReference(prefix: string): string {
  return `${prefix}-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
}

function siteOrigin(): string {
  return process.env.PUBLIC_SITE_URL || process.env.FRONTEND_ORIGIN || 'http://localhost:3000';
}

function flwHeaders() {
  return {
    'content-type': 'application/json',
    authorization: `Bearer ${process.env.FLW_SECRET_KEY}`,
  };
}

/**
 * Start a guest payment. Live mode returns the hosted checkout link; the
 * outcome is confirmed by the webhook (`POST /api/webhooks/flutterwave`,
 * signed with verif-hash) or by the return page calling
 * `POST /api/payments/confirm` — both re-query the transaction here before
 * the booking is marked paid. Simulated mode resolves SUCCESS immediately.
 */
export async function collectPayment(input: CollectInput): Promise<CollectResult> {
  if (!flutterwaveConfigured()) {
    throw new Error('Payments are not configured on this host yet');
  }
  const reference = flwReference('FLW');
  try {
    const res = await fetch(`${FLW_BASE}/payments`, {
      method: 'POST',
      headers: flwHeaders(),
      body: JSON.stringify({
        tx_ref: reference,
        amount: Math.round(input.amountNaira),
        currency: 'NGN',
        redirect_url: `${siteOrigin()}/payment-return`,
        customer: { email: input.email, name: input.name, phonenumber: input.phone },
        meta: { bookingCode: input.bookingCode },
        payment_options: 'card,banktransfer,ussd',
      }),
      signal: AbortSignal.timeout(15000),
    });
    const data = (await res.json()) as { status?: string; message?: string; data?: { link?: string } };
    if (data.status === 'success' && data.data?.link) {
      return { mode: 'live', reference, paymentLink: data.data.link, status: 'PENDING' };
    }
    throw new Error(data.message || 'Flutterwave rejected the payment request');
  } catch (err) {
    throw new Error(
      err instanceof Error && err.message !== 'Failed to fetch'
        ? `Payment could not be started: ${err.message}`
        : 'Payment could not be started — try again',
    );
  }
}

/**
 * Re-query a transaction by its Flutterwave id. Returns null when the
 * transaction cannot be verified (network error / unknown id) — callers
 * must treat null as "not confirmed yet", never as failure.
 */
export async function verifyTransaction(txId: string): Promise<VerifiedTransaction | null> {
  if (!flutterwaveConfigured() || !txId) return null;
  try {
    const res = await fetch(`${FLW_BASE}/transactions/${encodeURIComponent(txId)}/verify`, {
      headers: flwHeaders(),
      signal: AbortSignal.timeout(15000),
    });
    const data = (await res.json()) as {
      status?: string;
      data?: { status?: string; amount?: number; currency?: string; tx_ref?: string; meta?: Record<string, unknown> };
    };
    const d = data.data;
    if (!d) return null;
    return {
      status: String(d.status || ''),
      amountNaira: Number(d.amount || 0),
      currency: String(d.currency || ''),
      txRef: String(d.tx_ref || ''),
      meta: (d.meta as Record<string, unknown>) || null,
    };
  } catch {
    return null;
  }
}

/**
 * Send a payout (host release / agent payout) to a bank account.
 * Live mode calls /v3/transfers; simulated mode resolves SUCCESS.
 */
export async function transferPayout(input: TransferInput): Promise<TransferResult> {
  if (!flutterwaveConfigured()) {
    throw new Error('Payouts are not configured on this host yet');
  }
  const reference = flwReference('FLWX');
  try {
    // Resolve the payout bank code: a stored code wins; otherwise the code
    // is looked up live from /v3/banks by name (cached for 10 minutes).
    const bankCode = await resolveBankCode(input.bankName, input.bankCode);
    const res = await fetch(`${FLW_BASE}/transfers`, {
      method: 'POST',
      headers: flwHeaders(),
      body: JSON.stringify({
        account_bank: bankCode,
        account_number: input.accountNumber,
        amount: Math.round(input.amountNaira),
        narration: input.narration.slice(0, 100),
        currency: 'NGN',
        reference,
      }),
      signal: AbortSignal.timeout(20000),
    });
    const data = (await res.json()) as { status?: string; message?: string; data?: { status?: string } };
    if (data.status === 'success') {
      // v3 transfers start as NEW/PENDING and settle asynchronously; only an
      // explicit SUCCESSFUL release marks escrow released, FAILED reverses it.
      const inner = String(data.data?.status || 'PENDING').toUpperCase();
      if (inner === 'FAILED' || inner === 'REVERSED') {
        return { mode: 'live', reference, status: 'FAILED', message: 'Transfer failed at Flutterwave' };
      }
      if (inner === 'SUCCESSFUL') {
        return { mode: 'live', reference, status: 'SUCCESS', message: 'Transfer completed' };
      }
      return { mode: 'live', reference, status: 'PENDING', message: 'Transfer submitted to Flutterwave' };
    }
    return { mode: 'live', reference, status: 'FAILED', message: data.message || 'Transfer rejected' };
  } catch (err) {
    return { mode: 'live', reference, status: 'FAILED', message: err instanceof Error ? err.message : 'transfer error' };
  }
}
