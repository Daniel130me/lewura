'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import StayCardView, { type StayCard } from '@/components/stay-card';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';

/** Wishlist — saved stays (hearts on cards) rendered with the stay card. */
export default function WishlistPage() {
  const { user, loading } = useSession();
  const [items, setItems] = useState<StayCard[] | null>(null);

  useEffect(() => {
    if (loading || !user) return;
    let alive = true;
    api<{ items: StayCard[] }>('/wishlist')
      .then((res) => alive && setItems(res.items))
      .catch(() => alive && setItems([]));
    return () => { alive = false; };
  }, [user, loading]);

  if (!loading && !user) {
    return (
      <section className="w" style={{ padding: 40 }}>
        <p className="mut">Log in to see your wishlist.</p>
        <Link className="btn" href="/login">Log in</Link>
      </section>
    );
  }

  return (
    <section className="w" style={{ paddingTop: 24 }}>
      <h1 className="h1s">Wishlist</h1>
      <p className="mut sm" style={{ marginBottom: 16 }}>Stays you saved while browsing.</p>
      {items !== null && items.length === 0 && (
        <div className="bx2 emp">
          <b>Nothing saved yet</b>
          <span className="mut sm">Tap the heart on any stay to save it here.</span>
        </div>
      )}
      <div className="gr">
        {(items ?? []).map((s, i) => (
          <StayCardView key={s.id} stay={s} index={i} />
        ))}
      </div>
    </section>
  );
}
