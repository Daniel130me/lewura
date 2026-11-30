'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { mon, fd } from '@/lib/format';
import { useSession } from '@/lib/session';

type Overview = {
  listings: { draft: number; pending: number; active: number; rejected: number; suspended: number };
  paidBookings: number;
  earningsTotal: number;
  upcomingCheckIns: number;
};

type HostBooking = {
  id: string; code: string; status: string;
  checkIn: string | null; checkOut: string | null; nights: number | null;
  adults: number; children: number; pets: number; totalAmount: number;
  listing: { title: string; city: string } | null;
  guest: { firstName: string | null; lastName: string | null; email: string };
};

/** Host dashboard — aggregates from /api/host/overview + latest bookings. */
export default function HostPage() {
  const { user, loading } = useSession();
  const [overview, setOverview] = useState<Overview | null>(null);
  const [bookings, setBookings] = useState<HostBooking[] | null>(null);

  useEffect(() => {
    if (!user) return;
    let alive = true;
    api<Overview>('/host/overview')
      .then((res) => alive && setOverview(res))
      .catch(() => {});
    api<{ items: HostBooking[] }>('/host/bookings')
      .then((res) => alive && setBookings(res.items))
      .catch(() => alive && setBookings([]));
    return () => { alive = false; };
  }, [user]);

  if (!loading && !user) {
    return (
      <section className="w" style={{ padding: 40 }}>
        <p className="mut">Log in to access the host dashboard.</p>
        <Link className="btn" href="/login">Log in</Link>
      </section>
    );
  }

  return (
    <section className="w" style={{ paddingTop: 24 }}>
      <div className="sh">
        <div>
          <h1 className="h1s">Host dashboard</h1>
          <p className="mut sm">Welcome back{user?.firstName ? `, ${user.firstName}` : ''} — here is how your listings are doing.</p>
        </div>
        <Link className="btn" href="/host/new">List a property</Link>
      </div>

      <div className="dashgrid">
        <div className="bx2 dcard">
          <span className="mut sm">Total earnings (paid)</span>
          <b className="dbig">{overview ? mon(overview.earningsTotal) : '…'}</b>
          <span className="mut sm">SIMULATED payments included</span>
        </div>
        <div className="bx2 dcard">
          <span className="mut sm">Paid bookings</span>
          <b className="dbig">{overview?.paidBookings ?? '…'}</b>
          <span className="mut sm">Across all your listings</span>
        </div>
        <div className="bx2 dcard">
          <span className="mut sm">Upcoming check-ins</span>
          <b className="dbig">{overview?.upcomingCheckIns ?? '…'}</b>
          <span className="mut sm">Paid, starting today or later</span>
        </div>
        <div className="bx2 dcard">
          <span className="mut sm">Listings</span>
          <b className="dbig">{overview ? overview.listings.active : '…'} <small className="mut">active</small></b>
          <span className="mut sm">
            {overview
              ? `${overview.listings.draft} draft · ${overview.listings.pending} pending · ${overview.listings.rejected} rejected`
              : ''}
          </span>
        </div>
      </div>

      <div className="bx2" style={{ marginTop: 18 }}>
        <h2>Bookings on your listings</h2>
        {(bookings ?? []).length === 0 && bookings !== null && (
          <p className="mut">No bookings yet — once a guest books one of your stays it appears here.</p>
        )}
        <div className="stack">
          {(bookings ?? []).slice(0, 8).map((b) => (
            <div className="r" key={b.id}>
              <span>
                <b>{b.listing?.title ?? 'Listing'}</b>
                <br />
                <span className="mut sm">
                  {b.guest.firstName || b.guest.email} · {fd(b.checkIn)} → {fd(b.checkOut)} ·{' '}
                  {b.adults + b.children} guest{b.adults + b.children === 1 ? '' : 's'}
                  {b.pets ? `, ${b.pets} pet${b.pets === 1 ? '' : 's'}` : ''} · {b.code}
                </span>
              </span>
              <span className="rowb" style={{ gap: 8 }}>
                <b>{mon(b.totalAmount)}</b>
                <span className={`chip ${b.status === 'PAID' ? 'cok' : 'cwt'}`}>{b.status.replace('_', ' ')}</span>
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
