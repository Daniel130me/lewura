'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { WHERE_PLACEHOLDER } from '@/lib/constants';

export type GuestCounts = { adults: number; children: number; pets: number };

/**
 * Hero search bar — prototype .sbw fields (Where / Check-in / Check-out /
 * Guests) with the guests popover including pets. Routes to /search.
 */
export default function SearchBar({ mode = 'stays' }: { mode?: 'stays' | 'services' }) {
  const router = useRouter();
  const [loc, setLoc] = useState('');
  const [ci, setCi] = useState('');
  const [co, setCo] = useState('');
  const [guests, setGuests] = useState<GuestCounts>({ adults: 1, children: 0, pets: 0 });
  const [guestsOpen, setGuestsOpen] = useState(false);

  const guestLabel =
    `${guests.adults} Adult${guests.adults === 1 ? '' : 's'}` +
    `, ${guests.children} ${guests.children === 1 ? 'Child' : 'Children'}` +
    `, ${guests.pets} Pet${guests.pets === 1 ? '' : 's'}`;

  function search(): void {
    if (mode === 'services') {
      const q = new URLSearchParams();
      if (loc) q.set('area', loc);
      router.push(`/services?${q.toString()}`);
      return;
    }
    const q = new URLSearchParams();
    if (loc) q.set('loc', loc);
    if (ci) q.set('ci', ci);
    if (co) q.set('co', co);
    q.set('a', String(guests.adults));
    q.set('c', String(guests.children));
    q.set('p', String(guests.pets));
    router.push(`/search?${q.toString()}`);
  }

  return (
    <form
      className="sbw"
      onSubmit={(e) => {
        e.preventDefault();
        search();
      }}
    >
      <div className="sb">
        <label data-s="loc">
          <span>Where</span>
          <input
            id="li"
            value={loc}
            onChange={(e) => setLoc(e.target.value)}
            placeholder={WHERE_PLACEHOLDER}
          />
        </label>
        <label data-s="ci">
          <span>Check-in</span>
          <input type="date" value={ci} min={new Date().toISOString().slice(0, 10)} onChange={(e) => setCi(e.target.value)} />
        </label>
        <label data-s="co">
          <span>Check-out</span>
          <input type="date" value={co} min={ci || undefined} onChange={(e) => setCo(e.target.value)} />
        </label>
        <div className="gw" data-s="g">
          <button type="button" onClick={() => setGuestsOpen((v) => !v)}>
            <span>Guests</span>
            <b>{guestLabel}</b>
          </button>
          {guestsOpen && (
            <div className="gpop" role="dialog" aria-label="Guests">
              <Stepper label="Adults" sub="Ages 13+" value={guests.adults} min={1} max={16} onChange={(v) => setGuests((g) => ({ ...g, adults: v }))} />
              <Stepper label="Children" sub="Ages 2–12" value={guests.children} min={0} max={10} onChange={(v) => setGuests((g) => ({ ...g, children: v }))} />
              <Stepper label="Pets" sub="Service animals welcome" value={guests.pets} min={0} max={5} onChange={(v) => setGuests((g) => ({ ...g, pets: v }))} />
              <button type="button" className="lnk" onClick={() => setGuestsOpen(false)}>Done</button>
            </div>
          )}
        </div>
        <button className="btn go" type="submit">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          Search
        </button>
      </div>
    </form>
  );
}

function Stepper({
  label, sub, value, min, max, onChange,
}: {
  label: string; sub: string; value: number; min: number; max: number; onChange: (v: number) => void;
}) {
  return (
    <div className="grow">
      <div>
        <b>{label}</b>
        <span className="mut sm">{sub}</span>
      </div>
      <div className="gctl">
        <button type="button" aria-label={`Fewer ${label}`} disabled={value <= min} onClick={() => onChange(value - 1)}>−</button>
        <span>{value}</span>
        <button type="button" aria-label={`More ${label}`} disabled={value >= max} onClick={() => onChange(value + 1)}>+</button>
      </div>
    </div>
  );
}
