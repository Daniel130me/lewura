import crypto from 'node:crypto';

/**
 * Flutterwave integration — payments in, payouts out.
 *
 * All guest payments and all host/agent payouts go through Flutterwave.
 * When FLW_SECRET_KEY is configured the real v3 API is called:
 *   - collect:  POST https://api.flutterwave.com/v3/payments   (hosted checkout link)
 *   - transfer: POST https://api.flutterwave.com/v3/transfers  (bank payout)
 * Without a key (dev/preview) both calls resolve in deterministic simulation
 * mode so the escrow and payout flows are fully testable offline. References
 * are always generated server-side ("FLW-…") and returned to the caller.
 */

const FLW_BASE = process.env.FLW_BASE_URL || 'https://api.flutterwave.com/v3';

export type CollectInput = {
  bookingCode: string;
  amountKobo: number; // NGN kobo — sent to Flutterwave as naira-major? No: v3 expects major units
  email: string;
  name?: string;
  phone?: string;
};

export type CollectResult = {
  mode: 'live' | 'simulated';
  reference: string; // our reference (FLW-…), also sent as tx_ref
  paymentLink: string | null; // hosted checkout URL (live mode)
  status: 'PENDING' | 'SUCCESS' | 'FAILED';
};

export type TransferInput = {
  bankName: string;
  accountNumber: string;
  accountName: string;
  amountKobo: number;
  narration: string;
};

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

/** Naira kobo -> major units for the v3 API. */
function major(kobo: number): number {
  return Math.round(kobo) / 100;
}

/**
 * Start a guest payment. Live mode returns the hosted checkout link; the
 * outcome is confirmed by webhook (`POST /api/webhooks/flutterwave`, verify
 * with `verif-hash` + re-query the transaction) before the booking is marked
 * paid. Simulated mode resolves SUCCESS immediately.
 */
export async function collectPayment(input: CollectInput): Promise<CollectResult> {
  const reference = flwReference('FLW');
  if (!flutterwaveConfigured()) {
    return { mode: 'simulated', reference, paymentLink: null, status: 'SUCCESS' };
  }
  try {
    const res = await fetch(`${FLW_BASE}/payments`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${process.env.FLW_SECRET_KEY}`,
      },
      body: JSON.stringify({
        tx_ref: reference,
        amount: major(input.amountKobo),
        currency: 'NGN',
        redirect_url: `${process.env.PUBLIC_SITE_URL || 'http://localhost:3000'}/#/confirmation`,
        customer: { email: input.email, name: input.name, phonenumber: input.phone },
        meta: { bookingCode: input.bookingCode },
        payment_options: 'card,banktransfer',
      }),
      signal: AbortSignal.timeout(15000),
    });
    const data = (await res.json()) as { status?: string; data?: { link?: string } };
    if (data.status === 'success' && data.data?.link) {
      return { mode: 'live', reference, paymentLink: data.data.link, status: 'PENDING' };
    }
    return { mode: 'live', reference, paymentLink: null, status: 'FAILED' };
  } catch {
    return { mode: 'live', reference, paymentLink: null, status: 'FAILED' };
  }
}

/**
 * Send a payout (host release / agent payout) to a bank account.
 * Live mode calls /v3/transfers; simulated mode resolves SUCCESS.
 */
export async function transferPayout(input: TransferInput): Promise<TransferResult> {
  const reference = flwReference('FLWX');
  if (!flutterwaveConfigured()) {
    return {
      mode: 'simulated',
      reference,
      status: 'SUCCESS',
      message: `Simulated transfer of ₦${major(input.amountKobo).toLocaleString()} to ${input.bankName} ••••${input.accountNumber.slice(-4)}`,
    };
  }
  try {
    // Resolving the bank code is provider-specific (lookup /v3/banks); the
    // deploy config maps bankName -> bankCode in FLW_BANK_CODES when live.
    const bankCode = (process.env.FLW_BANK_CODES && (JSON.parse(process.env.FLW_BANK_CODES) as Record<string, string>)[input.bankName]) || '';
    const res = await fetch(`${FLW_BASE}/transfers`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${process.env.FLW_SECRET_KEY}`,
      },
      body: JSON.stringify({
        account_bank: bankCode,
        account_number: input.accountNumber,
        amount: major(input.amountKobo),
        narration: input.narration.slice(0, 100),
        currency: 'NGN',
        reference,
      }),
      signal: AbortSignal.timeout(20000),
    });
    const data = (await res.json()) as { status?: string; message?: string };
    if (data.status === 'success') {
      return { mode: 'live', reference, status: 'PENDING', message: 'Transfer submitted to Flutterwave' };
    }
    return { mode: 'live', reference, status: 'FAILED', message: data.message || 'Transfer rejected' };
  } catch (err) {
    return { mode: 'live', reference, status: 'FAILED', message: err instanceof Error ? err.message : 'transfer error' };
  }
}
