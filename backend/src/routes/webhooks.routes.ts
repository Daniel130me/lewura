import { Router } from 'express';
import { confirmFlutterwavePayment } from './bookings.routes.js';

/**
 * Flutterwave webhook — mounted BEFORE the cookie-gated legacy routers so
 * the provider can call it unauthenticated. Integrity comes from the
 * `verif-hash` signature plus the authoritative server-side re-verify of
 * the transaction (see confirmFlutterwavePayment in bookings.routes).
 */
export const webhookRoutes = Router();

// Flutterwave webhook. Signature first (verif-hash == FLW_SECRET_HASH when
// configured), then the authoritative re-verify — the body is only a hint.
webhookRoutes.post('/api/webhooks/flutterwave', async (req, res) => {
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
