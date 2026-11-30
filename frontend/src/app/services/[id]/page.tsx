'use client';

import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { mon, isoToday } from '@/lib/format';
import { useSession, useToast } from '@/lib/session';

type Provider = {
  id: string; name: string; category: number; categoryName: string; categoryEmoji: string;
  areas: string[]; price: number | null; unit: string; autoConfirm: boolean; opens: string; closes: string;
};

/** Service provider detail + request-to-book (date/time inside provider hours). */
export default function ProviderPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const { user } = useSession();
  const [provider, setProvider] = useState<Provider | null>(null);
  const [date, setDate] = useState(isoToday());
  const [time, setTime] = useState('12:00');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    api<{ items: Provider[] }>(`/providers`)
      .then((res) => {
        if (!alive) return;
        const found = res.items.find((p) => p.id === id) ?? null;
        setProvider(found);
      })
      .catch(() => alive && setProvider(null));
    return () => { alive = false; };
  }, [id]);

  async function book(): Promise<void> {
    if (!user) {
      toast('Log in to book this service', 'err');
      router.push('/login');
      return;
    }
    setBusy(true);
    try {
      const res = await api<{ code: string; booking: { status: string } }>('/bookings', {
        method: 'POST',
        body: { providerId: id, date, time },
      });
      toast(
        res.booking.status === 'CONFIRMED'
          ? 'Booked — confirmed instantly'
          : 'Request sent — awaiting provider confirmation',
      );
      router.push('/trips');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not book', 'err');
    } finally {
      setBusy(false);
    }
  }

  if (!provider) {
    return <section className="w" style={{ padding: 40 }}><p className="mut">Loading…</p></section>;
  }

  return (
    <section className="w" style={{ paddingTop: 24, maxWidth: 860 }}>
      <h1 className="h1s">{provider.name}</h1>
      <p className="mut sm">
        {provider.categoryEmoji} {provider.categoryName} · {provider.areas.join(', ')} ·
        Available {provider.opens}–{provider.closes}
      </p>
      <div className="bx2" style={{ marginTop: 16 }}>
        <h2>Booking</h2>
        <p className="mut sm">
          {provider.price != null
            ? `${mon(provider.price)} per ${provider.unit}`
            : 'Quote on request — the provider will confirm the final price.'}
        </p>
        <div className="rowb g2">
          <label className="f">Date
            <input type="date" min={isoToday()} value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
          <label className="f">Time
            <input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
          </label>
        </div>
        <button className="btn" disabled={busy} onClick={() => void book()}>
          {busy ? 'Sending…' : provider.autoConfirm ? 'Book now' : 'Request to book'}
        </button>
        <p className="mut sm" style={{ marginTop: 8 }}>
          {provider.autoConfirm
            ? 'This provider confirms instantly.'
            : 'A booking is a request until the provider confirms.'}
        </p>
      </div>
    </section>
  );
}
