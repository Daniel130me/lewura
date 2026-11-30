'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { Icon } from '@/components/icons';
import { api } from '@/lib/api';
import { SERVICE_CATEGORIES } from '@/lib/constants';
import { mon } from '@/lib/format';

type Provider = {
  id: string; name: string; category: number; categoryName: string; categoryEmoji: string;
  areas: string[]; price: number | null; unit: string; autoConfirm: boolean; opens: string; closes: string;
};

function ServicesInner() {
  const params = useSearchParams();
  const [items, setItems] = useState<Provider[] | null>(null);
  const [cat, setCat] = useState(params.get('cat') ?? '');
  const [area, setArea] = useState(params.get('area') ?? '');
  const [date, setDate] = useState(params.get('date') ?? '');
  const [time, setTime] = useState(params.get('time') ?? '');
  const [max, setMax] = useState(params.get('max') ?? '');

  useEffect(() => {
    let alive = true;
    const q = new URLSearchParams();
    if (cat !== '') q.set('cat', cat);
    if (area) q.set('area', area);
    if (date) q.set('date', date);
    if (time) q.set('time', time);
    if (max) q.set('max', max);
    api<{ items: Provider[] }>(`/providers?${q.toString()}`)
      .then((res) => alive && setItems(res.items))
      .catch(() => alive && setItems([]));
    return () => { alive = false; };
  }, [cat, area, date, time, max]);

  return (
    <section className="w" style={{ paddingTop: 24 }}>
      <h1 className="h1s">Services</h1>
      <p className="simb">
        Providers shown are sample data. Prices are starting prices, and a booking is a request until
        the provider confirms.
      </p>
      <form className="bx2" onSubmit={(e) => e.preventDefault()} noValidate>
        <div className="svf">
          <label className="f">Category
            <select value={cat} onChange={(e) => setCat(e.target.value)}>
              <option value="">All</option>
              {SERVICE_CATEGORIES.map((c, i) => (
                <option key={c.name} value={i}>{c.name}</option>
              ))}
            </select>
          </label>
          <label className="f">Service area
            <select value={area} onChange={(e) => setArea(e.target.value)}>
              <option value="">All areas</option>
              {['Lekki', 'Victoria Island', 'Ikeja'].map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
          </label>
          <label className="f">Date
            <input type="date" min={new Date().toISOString().slice(0, 10)} value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
          <label className="f">Time
            <input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
          </label>
          <label className="f">Max price (₦)
            <input type="number" min={0} step={5000} value={max} onChange={(e) => setMax(e.target.value)} placeholder="Any" />
          </label>
        </div>
        {(cat !== '' || area || date || time || max) && (
          <div>
            <button
              type="button"
              className="lnk sm"
              onClick={() => { setCat(''); setArea(''); setDate(''); setTime(''); setMax(''); }}
            >
              Clear filters
            </button>
          </div>
        )}
      </form>

      <p className="mut sm" style={{ margin: '8px 0' }}>
        {items === null ? 'Loading…' : `${items.length} provider${items.length === 1 ? '' : 's'} found`}
      </p>
      <div className="svr">
        {(items ?? []).map((p) => (
          <Link className="bx2 svc" key={p.id} href={`/services/${p.id}`}>
            <div className="svhead">
              <span className="svem">{p.categoryEmoji}</span>
              <div>
                <b>{p.name}</b>
                <p className="mut sm">{p.categoryName} · {p.areas.join(', ')}</p>
              </div>
            </div>
            <div className="svmeta">
              <b>{p.price != null ? `${mon(p.price)}` : 'Quote on request'}</b>
              <small className="mut">{p.price != null ? ` / ${p.unit}` : ''}</small>
              <span className={`chip ${p.autoConfirm ? 'cok' : 'cwt'}`}>
                {p.autoConfirm ? 'Instant confirmation' : 'Provider confirms'}
              </span>
            </div>
          </Link>
        ))}
      </div>
      {items !== null && items.length === 0 && (
        <div className="bx2 emp">
          <b>No providers match yet</b>
          <span className="mut sm">Try another area, date, time or price.</span>
        </div>
      )}
    </section>
  );
}

export default function ServicesPage() {
  return (
    <Suspense fallback={<section className="w" style={{ padding: 40 }}><p className="mut">Loading…</p></section>}>
      <ServicesInner />
    </Suspense>
  );
}
