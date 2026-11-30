'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Icon } from '@/components/icons';
import { api } from '@/lib/api';
import { mon, fd } from '@/lib/format';
import { useSession, useToast } from '@/lib/session';

type Quote = {
  nights: number; rate: number; weekendNights: number; subtotal: number;
  discountLabel: string | null; discountPct: number; discountAmount: number;
  cleaningFee: number; guestServiceFee: number;
  addOns: { id: string; name: string; price: number; unit: string; instant: boolean }[];
  addOnsSubtotal: number; addOnServiceFee: number; cautionFee: number;
  nonRefundableTotal: number; total: number;
};

type Booking = {
  id: string; code: string; kind: string; status: string;
  checkIn: string | null; checkOut: string | null; nights: number | null;
  adults: number; children: number; pets: number;
  breakdown: Quote | { quoteOnly?: boolean; flat?: boolean; price?: number; unit?: string };
  totalAmount: number;
  listing: { id: string; title: string; city: string; cover: string | null } | null;
  provider: { id: string; name: string } | null;
};

/**
 * Checkout — review and pay. The price breakdown comes straight from the
 * booking's backend snapshot; the frontend never recomputes totals.
 * Payment is SIMULATED (no payment provider connected yet) — flagged in the UI.
 */
export default function CheckoutPage() {
  const { code } = useParams<{ code: string }>();
  const router = useRouter();
  const toast = useToast();
  const { loading } = useSession();
  const [booking, setBooking] = useState<Booking | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [method, setMethod] = useState<'CARD' | 'BANK_TRANSFER'>('CARD');
  const [ack, setAck] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    api<{ booking: Booking }>(`/bookings/${code}`)
      .then((res) => alive && setBooking(res.booking))
      .catch((err: unknown) =>
        alive && setError(err instanceof Error ? err.message : 'Booking not found'));
    return () => { alive = false; };
  }, [code]);

  async function pay(): Promise<void> {
    if (!ack) {
      toast('Please accept the cancellation policy first', 'err');
      return;
    }
    setBusy(true);
    try {
      const res = await api<{ payment: { reference: string } }>(`/bookings/${code}/pay`, {
        method: 'POST',
        body: { method },
      });
      toast(`Payment complete — reference ${res.payment.reference}`);
      router.push(`/confirmation/${code}`);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Payment failed', 'err');
    } finally {
      setBusy(false);
    }
  }

  if (loading || (!booking && !error)) {
    return <section className="w" style={{ padding: 40 }}><p className="mut">Loading…</p></section>;
  }
  if (error || !booking) {
    return <section className="w" style={{ padding: 40 }}><p className="mut">{error ?? 'Booking not found'}</p></section>;
  }
  if (booking.status === 'PAID') {
    return (
      <section className="w" style={{ padding: 40 }}>
        <p>This booking is already paid.</p>
        <Link className="btn" href={`/confirmation/${booking.code}`}>View confirmation</Link>
      </section>
    );
  }

  const q = booking.breakdown as Quote;
  const isStay = booking.kind === 'STAY' && 'nights' in q;

  return (
    <section className="w" style={{ paddingTop: 24 }}>
      <h1 className="h1s">Review and pay</h1>
      <p className="simb">
        Prototype: payments are simulated — no real money moves and no payment provider is connected yet.
      </p>
      <div className="pc">
        <div>
          {isStay && booking.listing && (
            <div className="bx2">
              <h2>Your stay</h2>
              <div className="r">
                <span>
                  <b>{booking.listing.title}</b>
                  <br />
                  <span className="mut sm">
                    {booking.listing.city} · {fd(booking.checkIn)} to {fd(booking.checkOut)} ·{' '}
                    {q.nights} night{q.nights === 1 ? '' : 's'} ·{' '}
                    {booking.adults + booking.children} guest{(booking.adults + booking.children) === 1 ? '' : 's'}
                    {booking.pets > 0 ? `, ${booking.pets} pet${booking.pets === 1 ? '' : 's'}` : ''}
                  </span>
                </span>
                <span className="chip cok">Instant booking</span>
              </div>
              <Link className="btn ghost" href={`/stay/${booking.listing.id}`} style={{ marginTop: 10 }}>
                Change dates or services
              </Link>
            </div>
          )}

          {booking.provider && (
            <div className="bx2">
              <h2>Your service</h2>
              <div className="r">
                <span><b>{booking.provider.name}</b></span>
                <span className="chip cwt">Request sent</span>
              </div>
            </div>
          )}

          <div className="bx2">
            <h2>Cancellation terms</h2>
            <p className="mut">
              Provisional policy, not final: full refund up to 48 hours before check-in, 50% after.
              Services follow their own provider terms.
            </p>
            <label className="ackl">
              <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} />
              I have read the cancellation and refund policies.
            </label>
          </div>

          <div className="bx2">
            <h2>Payment (simulated)</h2>
            <label className="f">
              Payment method
              <select value={method} onChange={(e) => setMethod(e.target.value as 'CARD' | 'BANK_TRANSFER')}>
                <option value="CARD">Card</option>
                <option value="BANK_TRANSFER">Bank transfer</option>
              </select>
            </label>
            <p className="mut sm">Card, bank transfer and USSD connect once a payment partner is confirmed.</p>
            <p className="mut sm">Always pay inside Lewura. Never send money to a host or provider directly.</p>
          </div>
        </div>

        <aside className="bk">
          <h2>Price breakdown</h2>
          {isStay ? (
            <>
              <div className="r">
                <span>{mon(q.rate)} × {q.nights} night{q.nights === 1 ? '' : 's'}</span>
                <span>{mon(q.subtotal)}</span>
              </div>
              {q.weekendNights > 0 && (
                <div className="r">
                  <span><small className="mut">incl. {q.weekendNights} weekend night{q.weekendNights === 1 ? '' : 's'}</small></span>
                  <span />
                </div>
              )}
              {q.discountAmount > 0 && (
                <div className="r">
                  <span>{q.discountLabel}</span>
                  <span>−{mon(q.discountAmount)}</span>
                </div>
              )}
              <div className="r"><span>Cleaning fee</span><span>{mon(q.cleaningFee)}</span></div>
              <div className="r"><span>Guest service fee (5%)</span><span>{mon(q.guestServiceFee)}</span></div>
              {q.addOns.map((a) => (
                <div className="r" key={a.id}>
                  <span>{a.name}<br /><small className="mut">{mon(a.price)} per {a.unit}</small></span>
                  <span>{mon(a.price)}</span>
                </div>
              ))}
              {q.addOnsSubtotal > 0 && (
                <div className="r"><span>Service fee on add-ons (5%)</span><span>{mon(q.addOnServiceFee)}</span></div>
              )}
              {q.cautionFee > 0 && (
                <div className="r">
                  <span>Caution fee (security deposit)<br /><small className="mut">Refundable, held separately</small></span>
                  <span>{mon(q.cautionFee)}</span>
                </div>
              )}
              <div className="r tot"><span>Total payable now</span><span>{mon(q.total)}</span></div>
              {q.cautionFee > 0 && (
                <p className="mut sm">
                  Includes {mon(q.cautionFee)} refundable deposit. Non-refundable portion: {mon(q.nonRefundableTotal)}.
                </p>
              )}
            </>
          ) : (
            <div className="r tot">
              <span>Total</span>
              <span>{booking.totalAmount > 0 ? mon(booking.totalAmount) : 'Quote on request'}</span>
            </div>
          )}
          <p className="mut sm">Provisional: fee rates, deposit and policies are configurable placeholders, not final.</p>
          <button className="btn" style={{ width: '100%' }} disabled={busy || booking.kind !== 'STAY'} onClick={() => void pay()}>
            {busy ? 'Processing…' : 'Confirm and pay'}
          </button>
          {booking.kind !== 'STAY' && (
            <p className="mut sm">Service requests are confirmed by the provider — no payment is taken here yet.</p>
          )}
          <div className="esci">
            <Icon name="lock" size={16} /> Escrow protection — held securely, released to the host 24 hours after check-in (intended model).
          </div>
        </aside>
      </div>
    </section>
  );
}
