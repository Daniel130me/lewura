'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { mon, fd } from '@/lib/format';
import { useSession, useToast } from '@/lib/session';

type Trip = {
  id: string; code: string; kind: string; status: string;
  checkIn: string | null; checkOut: string | null; nights: number | null;
  adults: number; children: number; pets: number;
  scheduledDate: string | null; scheduledTime: string | null;
  totalAmount: number; paymentReference: string | null;
  listing: { id: string; title: string; city: string; cover: string | null } | null;
  provider: { id: string; name: string } | null;
};

const STATUS_CLASS: Record<string, string> = {
  PAID: 'cok',
  PENDING_PAYMENT: 'cwt',
  REQUESTED: 'cwt',
  CONFIRMED: 'cok',
  CANCELLED: 'cbad',
};

/** My trips — every booking (stays and services) with status and actions. */
export default function TripsPage() {
  const toast = useToast();
  const { user, loading } = useSession();
  const [trips, setTrips] = useState<Trip[] | null>(null);

  useEffect(() => {
    if (loading || !user) return;
    let alive = true;
    api<{ items: Trip[] }>('/bookings/mine')
      .then((res) => alive && setTrips(res.items))
      .catch(() => alive && setTrips([]));
    return () => { alive = false; };
  }, [user, loading]);

  async function cancel(code: string): Promise<void> {
    try {
      const res = await api<{ note: string }>(`/bookings/${code}/cancel`, { method: 'POST' });
      toast(res.note.slice(0, 90));
      setTrips((cur) => (cur ?? []).map((t) => (t.code === code ? { ...t, status: 'CANCELLED' } : t)));
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not cancel', 'err');
    }
  }

  if (!loading && !user) {
    return (
      <section className="w" style={{ padding: 40 }}>
        <p className="mut">Log in to see your trips.</p>
        <Link className="btn" href="/login">Log in</Link>
      </section>
    );
  }

  return (
    <section className="w" style={{ paddingTop: 24 }}>
      <h1 className="h1s">My trips</h1>
      <p className="mut sm" style={{ marginBottom: 16 }}>
        Stays and services you booked — amounts and status come straight from the API.
      </p>
      {(trips ?? []).length === 0 && trips !== null && (
        <div className="bx2 emp">
          <b>No trips yet</b>
          <span className="mut sm">Book a stay or a service and it will show up here.</span>
          <Link className="btn" href="/#stays" style={{ marginTop: 10 }}>Explore stays</Link>
        </div>
      )}
      <div className="stack">
        {(trips ?? []).map((t) => (
          <article className="bx2 trip" key={t.id}>
            {t.listing?.cover && <img className="tripc" src={t.listing.cover} alt="" />}
            <div className="tripb">
              <div className="r">
                <span>
                  <b>{t.listing?.title ?? t.provider?.name ?? 'Booking'}</b>
                  <br />
                  <span className="mut sm">
                    {t.kind === 'STAY'
                      ? `${fd(t.checkIn)} → ${fd(t.checkOut)} · ${t.nights} night${t.nights === 1 ? '' : 's'} · ${t.adults + t.children} guest${t.adults + t.children === 1 ? '' : 's'}${t.pets ? `, ${t.pets} pet${t.pets === 1 ? '' : 's'}` : ''}`
                      : `${fd(t.scheduledDate)} at ${t.scheduledTime}`}
                    {' · '}{t.code}
                  </span>
                </span>
                <span className={`chip ${STATUS_CLASS[t.status] ?? ''}`}>{t.status.replace('_', ' ')}</span>
              </div>
              <div className="rowb" style={{ marginTop: 10 }}>
                <b>{t.totalAmount > 0 ? mon(t.totalAmount) : 'Quote pending'}</b>
                <span className="rowb" style={{ gap: 8 }}>
                  {t.status === 'PENDING_PAYMENT' && (
                    <Link className="btn" href={`/checkout/${t.code}`}>Complete payment</Link>
                  )}
                  {['PENDING_PAYMENT', 'PAID', 'REQUESTED'].includes(t.status) && (
                    <button className="btn ghost" onClick={() => void cancel(t.code)}>Cancel</button>
                  )}
                </span>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
