'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Icon } from '@/components/icons';
import { api } from '@/lib/api';
import { mon, fd } from '@/lib/format';

type ConfirmationBooking = {
  code: string; kind: string; status: string;
  checkIn: string | null; checkOut: string | null; nights: number | null;
  adults: number; children: number; pets: number; totalAmount: number;
  listing: { id: string; title: string; city: string; cover: string | null; address: string | null } | null;
  provider: { name: string } | null;
  payment: { reference: string; method: string; status: string; amount: number } | null;
};

/** Booking success — badge, code, payment reference, address reveal. */
export default function ConfirmationPage() {
  const { code } = useParams<{ code: string }>();
  const [booking, setBooking] = useState<ConfirmationBooking | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    api<{ booking: ConfirmationBooking }>(`/bookings/${code}`)
      .then((res) => alive && setBooking(res.booking))
      .catch((err: unknown) =>
        alive && setError(err instanceof Error ? err.message : 'Booking not found'));
    return () => { alive = false; };
  }, [code]);

  if (error) return <section className="w" style={{ padding: 40 }}><p className="mut">{error}</p></section>;
  if (!booking) return <section className="w" style={{ padding: 40 }}><p className="mut">Loading…</p></section>;

  return (
    <section className="w" style={{ paddingTop: 32, maxWidth: 760 }}>
      <div className="bx2" style={{ textAlign: 'center', padding: '34px 20px' }}>
        <span className="okb">✓</span>
        <h1 className="h1s" style={{ marginTop: 12 }}>
          {booking.status === 'PAID' ? 'Booking successful!' : 'Request sent!'}
        </h1>
        <p className="mut">
          {booking.status === 'PAID'
            ? 'Your stay is confirmed. A copy of your booking details is in My trips.'
            : 'The provider will confirm your request shortly.'}
        </p>
        <div className="rowb" style={{ justifyContent: 'center', gap: 12, margin: '14px 0' }}>
          <span className="chip cok">Booking code: {booking.code}</span>
          {booking.payment && <span className="chip">Ref: {booking.payment.reference}</span>}
        </div>

        {booking.listing && (
          <div className="r" style={{ textAlign: 'left', marginTop: 16 }}>
            <span>
              <b>{booking.listing.title}</b>
              <br />
              <span className="mut sm">
                {booking.listing.city} · {fd(booking.checkIn)} → {fd(booking.checkOut)} ·{' '}
                {booking.nights} night{booking.nights === 1 ? '' : 's'} ·{' '}
                {booking.adults + booking.children} guest{(booking.adults + booking.children) === 1 ? '' : 's'}
                {booking.pets > 0 ? `, ${booking.pets} pet${booking.pets === 1 ? '' : 's'}` : ''}
              </span>
              {booking.listing.address && (
                <><br /><span className="mut sm"><Icon name="pin" size={13} /> {booking.listing.address}</span></>
              )}
            </span>
            <span><b>{mon(booking.totalAmount)}</b></span>
          </div>
        )}

        <div className="rowb" style={{ justifyContent: 'center', marginTop: 18 }}>
          <Link className="btn" href="/trips">View my trips</Link>
          <Link className="btn ghost" href="/#stays">Keep exploring</Link>
        </div>
        <p className="mut sm" style={{ marginTop: 14 }}>
          SIMULATED (flagged): payment is recorded as SIMULATED_PAID — no money moved and no email
          confirmations are sent yet.
        </p>
      </div>
    </section>
  );
}
