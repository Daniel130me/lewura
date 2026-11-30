'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { mon } from '@/lib/format';
import { useSession } from '@/lib/session';

type HostListing = {
  id: string; title: string; city: string; status: string; pricePerNight: number;
  discount: string; rating: number | null; reviewCount: number; cover: string | null;
  photoCount: number; idVerified: boolean; walkthroughVerified: boolean; locationVerified: boolean;
  verifiedAt: string | null; createdAt: string;
};

const STATUS_CHIP: Record<string, string> = {
  ACTIVE: 'cok', PENDING: 'cwt', DRAFT: '', REJECTED: 'cbad', SUSPENDED: 'cbad',
};

/** My listings — status chips + verification checks per listing. */
export default function HostListingsPage() {
  const { user, loading } = useSession();
  const [items, setItems] = useState<HostListing[] | null>(null);

  useEffect(() => {
    if (!user) return;
    let alive = true;
    api<{ items: HostListing[] }>('/host/listings')
      .then((res) => alive && setItems(res.items))
      .catch(() => alive && setItems([]));
    return () => { alive = false; };
  }, [user]);

  if (!loading && !user) {
    return (
      <section className="w" style={{ padding: 40 }}>
        <p className="mut">Log in to manage your listings.</p>
        <Link className="btn" href="/login">Log in</Link>
      </section>
    );
  }

  return (
    <section className="w" style={{ paddingTop: 24 }}>
      <div className="sh">
        <div>
          <h1 className="h1s">My listings</h1>
          <p className="mut sm">
            Listings are private until verification completes — then they go live and become bookable.
          </p>
        </div>
        <Link className="btn" href="/host/new">List a property</Link>
      </div>

      {items !== null && items.length === 0 && (
        <div className="bx2">
          <b>No listings yet</b>
          <span className="mut sm">List a property to start verification.</span>
        </div>
      )}

      <div className="stack">
        {(items ?? []).map((l) => (
          <article className="bx2" key={l.id}>
            <div className="r">
              <span className="rowb" style={{ gap: 12 }}>
                {l.cover && <img className="tripc" src={l.cover} alt="" />}
                <span>
                  <Link href={`/host/listings/${l.id}`}><b>{l.title}</b></Link>
                  <br />
                  <span className="mut sm">
                    {l.city} · {mon(l.pricePerNight)}/night · {l.photoCount} photos
                  </span>
                </span>
              </span>
              <span className={`chip ${STATUS_CHIP[l.status] ?? ''}`}>{l.status}</span>
            </div>
            <div className="rowb" style={{ marginTop: 8, gap: 6, flexWrap: 'wrap' }}>
              <span className={`chip ${l.idVerified ? 'cok' : ''}`}>Identity {l.idVerified ? '✓' : '—'}</span>
              <span className={`chip ${l.walkthroughVerified ? 'cok' : ''}`}>Walkthrough {l.walkthroughVerified ? '✓' : '—'}</span>
              <span className={`chip ${l.locationVerified ? 'cok' : ''}`}>Location {l.locationVerified ? '✓' : '—'}</span>
            </div>
            <div className="rowb" style={{ marginTop: 8 }}>
              <span className="mut sm">
                {l.status === 'ACTIVE' ? 'Public and bookable.' : 'Not public and not bookable.'}
                {l.rating != null && ` ★ ${l.rating.toFixed(1)} (${l.reviewCount})`}
              </span>
              <Link className="btn ghost" href={`/host/listings/${l.id}`}>Verification console</Link>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
