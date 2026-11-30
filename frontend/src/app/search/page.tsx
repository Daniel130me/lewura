'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import SearchBar from '@/components/search-bar';
import StayCardView, { type StayCard } from '@/components/stay-card';
import { api } from '@/lib/api';

/**
 * Search results — same page pattern as the prototype home ("N stays found
 * in Lekki") driven by URL params from the hero search bar.
 */
function SearchInner() {
  const params = useSearchParams();
  const [stays, setStays] = useState<StayCard[] | null>(null);
  const [total, setTotal] = useState(0);

  const loc = params.get('loc') ?? '';
  const ci = params.get('ci') ?? '';
  const co = params.get('co') ?? '';
  const adults = params.get('a') ?? '';
  const children = params.get('c') ?? '';
  const pets = params.get('p') ?? '';

  useEffect(() => {
    let alive = true;
    const q = new URLSearchParams({ type: 'STAY' });
    if (loc) q.set('q', loc);
    if (ci && co) {
      q.set('checkIn', ci);
      q.set('checkOut', co);
    }
    if (adults && children && Number(adults) + Number(children) > 0) {
      q.set('guests', String(Number(adults) + Number(children)));
    }
    api<{ items: StayCard[]; total: number }>(`/listings?${q.toString()}`)
      .then((res) => {
        if (!alive) return;
        let items = res.items;
        if (pets && Number(pets) > 0) items = items.filter((s) => s.petsAllowed);
        setStays(items);
        setTotal(items.length);
      })
      .catch(() => alive && setStays([]));
    return () => {
      alive = false;
    };
  }, [loc, ci, co, adults, children, pets]);

  return (
    <section className="w" style={{ paddingTop: 24 }}>
      <div className="swt">
        <button className="on">Stays</button>
        <button onClick={() => (window.location.href = '/services')}>Services</button>
      </div>
      <SearchBar mode="stays" />
      <div className="sh" style={{ marginTop: 24 }}>
        <div>
          <h2 id="fh">
            {stays === null
              ? 'Searching…'
              : `${total} stay${total === 1 ? '' : 's'} found${loc ? ` in ${loc}` : ''}`}
          </h2>
          <p className="mut">Thoughtfully selected spaces for your next visit</p>
        </div>
      </div>
      <div className="gr" id="fg">
        {(stays ?? []).map((s, i) => (
          <StayCardView key={s.id} stay={s} index={i} />
        ))}
      </div>
      {stays !== null && total === 0 && (
        <p className="mut">No stays match yet — try another area or fewer guests.</p>
      )}
    </section>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<section className="w" style={{ padding: 40 }}><p className="mut">Loading…</p></section>}>
      <SearchInner />
    </Suspense>
  );
}
