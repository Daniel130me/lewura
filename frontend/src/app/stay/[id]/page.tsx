'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { Icon } from '@/components/icons';
import { api } from '@/lib/api';
import { mon, isoToday, addDaysIso, nightsBetween, DISCOUNT_LABEL } from '@/lib/format';
import { AMENITY_ICONS } from '@/lib/constants';
import { useSession, useToast } from '@/lib/session';

type Review = { id: string; guestName: string; rating: number; comment: string | null; createdAt: string };

type StayDetail = {
  listing: {
    id: string; title: string; description: string; city: string; areaAddress: string | null;
    propertyType: string; bedrooms: number; beds: number; bathrooms: number; maxGuests: number;
    bedroomLock: boolean; amenities: string[]; petsAllowed: boolean; smokingAllowed: boolean;
    partiesAllowed: boolean; kidsAllowed: boolean; quietFrom: string | null; quietTo: string | null;
    additionalRules: string | null; safetyCamera: boolean; safetyWeapons: boolean; safetyNoise: boolean;
    pricePerNight: number; cautionFee: number; weekendPrice: number | null; discount: string;
    rating: number | null; reviewCount: number; host: { name: string; verified: boolean; memberSince: number };
  };
  photos: string[];
  reviews: Review[];
  bookedRanges: { checkIn: string; checkOut: string }[];
  viewerHasBooking: boolean;
};

/** Client-side mirror of the backend add-on catalogue (display only). */
const ADDONS = [
  { id: 'airport-transfer', name: 'Airport transfer', price: 25_000, instant: true },
  { id: 'private-chef', name: 'Private chef', price: 75_000, instant: false },
] as const;

export default function StayPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const { user } = useSession();

  const [data, setData] = useState<StayDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ci, setCi] = useState('');
  const [co, setCo] = useState('');
  const [adults, setAdults] = useState(1);
  const [children, setChildren] = useState(0);
  const [pets, setPets] = useState(0);
  const [addOns, setAddOns] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [lightbox, setLightbox] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    api<StayDetail>(`/listings/${id}`)
      .then((res) => alive && setData(res))
      .catch((err: unknown) =>
        alive && setError(err instanceof Error ? err.message : 'Could not load this stay'));
    return () => { alive = false; };
  }, [id]);

  const nights = useMemo(() => (ci && co ? nightsBetween(ci, co) : 0), [ci, co]);

  // Indicative estimate only — the checkout shows the authoritative
  // backend-computed breakdown (this matches the prototype's hint text).
  const estimate = useMemo(() => {
    if (!data || !nights) return null;
    const subtotal = data.listing.pricePerNight * nights;
    const service = Math.round((subtotal + 10_000) * 0.05);
    const addOnTotal = ADDONS.filter((a) => addOns.includes(a.id)).reduce((s, a) => s + a.price, 0);
    return { subtotal, service, addOnTotal, total: subtotal + 10_000 + service + addOnTotal };
  }, [data, nights, addOns]);

  const blockedOverlap = useMemo(() => {
    if (!ci || !co || !data) return false;
    return data.bookedRanges.some(
      (r) => r.checkIn && r.checkOut && r.checkIn < co && r.checkOut > ci,
    );
  }, [ci, co, data]);

  async function reserve(): Promise<void> {
    if (!user) {
      toast('Log in to book this stay', 'err');
      router.push('/login');
      return;
    }
    if (!ci || !co) {
      toast('Choose your dates first', 'err');
      return;
    }
    setBusy(true);
    try {
      const res = await api<{ code: string }>('/bookings', {
        method: 'POST',
        body: { listingId: id, checkIn: ci, checkOut: co, adults, children, pets, addOnIds: addOns },
      });
      router.push(`/checkout/${res.code}`);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not create booking', 'err');
    } finally {
      setBusy(false);
    }
  }

  if (error) return <section className="w" style={{ padding: '40px 0' }}><p className="mut">{error}</p></section>;
  if (!data) return <section className="w" style={{ padding: '40px 0' }}><p className="mut">Loading…</p></section>;

  const L = data.listing;
  const rules: string[] = [
    `${L.kidsAllowed ? 'Suitable for children' : 'Not suitable for children'}`,
    `${L.petsAllowed ? 'Pets allowed' : 'No pets'}`,
    `${L.smokingAllowed ? 'Smoking allowed' : 'No smoking'}`,
    `${L.partiesAllowed ? 'Parties allowed' : 'No parties or events'}`,
    ...(L.quietFrom && L.quietTo ? [`Quiet hours ${L.quietFrom}–${L.quietTo}`] : []),
  ];

  return (
    <section className="w staypg">
      {/* Gallery — prototype .gal grid with a lightbox */}
      <div className="gal">
        {data.photos.slice(0, 5).map((p, i) => (
          <button key={p + i} className={`th${i === 0 ? ' main' : ''}`} onClick={() => setLightbox(i)} aria-label={`Photo ${i + 1}`}>
            <img src={p} alt={`${L.title} photo ${i + 1}`} />
          </button>
        ))}
      </div>

      <div className="pc">
        <div>
          <h1 className="h1s">{L.title}</h1>
          <p className="mut sm">
            <Icon name="pin" size={14} /> {L.city}, Lagos · {L.propertyType}
            {L.rating != null && (
              <span className="rt" style={{ marginLeft: 12 }}>
                <Icon name="star" size={13} /> {L.rating.toFixed(1)} <em>({L.reviewCount} reviews)</em>
              </span>
            )}
          </p>
          {L.discount !== 'NONE' && (
            <p><span className="chip cok">{DISCOUNT_LABEL[L.discount]}</span></p>
          )}

          <div className="bx2 hostc">
            <div className="ha2">
              <span className="havatar">{L.host.name.slice(0, 1)}</span>
              <div>
                <b>{L.host.name}</b>
                <span className="mut sm">
                  Host since {L.host.memberSince} · {L.host.verified ? 'Identity verified' : 'Verification pending'}
                </span>
              </div>
            </div>
          </div>

          <div className="bx2">
            <h2>About this space</h2>
            <p>{L.description}</p>
            {data.viewerHasBooking && L.areaAddress && (
              <p className="mut sm"><Icon name="pin" size={14} /> Address: {L.areaAddress} — shared after booking</p>
            )}
          </div>

          <div className="bx2">
            <h2>What this place offers</h2>
            <div className="amg">
              {L.amenities.map((a) => (
                <span className="am" key={a}>
                  <Icon name={AMENITY_ICONS[a] ?? 'check'} size={18} /> {a}
                </span>
              ))}
            </div>
          </div>

          <div className="bx2">
            <h2>House rules</h2>
            <ul className="rules">
              {rules.map((r) => <li key={r}>{r}</li>)}
              {L.additionalRules && <li>{L.additionalRules}</li>}
            </ul>
          </div>

          {(L.safetyCamera || L.safetyWeapons || L.safetyNoise) && (
            <div className="bx2">
              <h2>Safety details</h2>
              <ul className="rules">
                {L.safetyCamera && <li>Exterior security camera present</li>}
                {L.safetyWeapons && <li>Weapons on property</li>}
                {L.safetyNoise && <li>Noise decibel monitor present</li>}
              </ul>
            </div>
          )}

          <div className="bx2">
            <h2>Reviews ({L.reviewCount})</h2>
            <div className="revs">
              {data.reviews.map((r) => (
                <div className="rev" key={r.id}>
                  <div className="rt">
                    <Icon name="star" size={13} /> {r.rating} · <b>{r.guestName}</b>
                  </div>
                  <p className="mut sm">{r.comment}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <aside className="bk">
          <h2>Book this stay</h2>
          <div className="rowb g2">
            <label className="f">Check-in
              <input type="date" min={isoToday()} value={ci} onChange={(e) => { setCi(e.target.value); if (co && e.target.value >= co) setCo(addDaysIso(e.target.value, 1)); }} />
            </label>
            <label className="f">Check-out
              <input type="date" min={ci ? addDaysIso(ci, 1) : undefined} value={co} onChange={(e) => setCo(e.target.value)} />
            </label>
          </div>
          <div className="rowb g2">
            <label className="f">Adults
              <input type="number" min={1} max={L.maxGuests} value={adults} onChange={(e) => setAdults(Math.max(1, Number(e.target.value) || 1))} />
            </label>
            <label className="f">Children
              <input type="number" min={0} max={L.maxGuests} value={children} onChange={(e) => setChildren(Math.max(0, Number(e.target.value) || 0))} />
            </label>
          </div>
          <label className="f">Pets
            <input type="number" min={0} max={5} value={pets} onChange={(e) => setPets(Math.max(0, Number(e.target.value) || 0))} />
            {!L.petsAllowed && <span className="mut sm"> — this stay does not allow pets</span>}
          </label>

          <div className="mut sm" style={{ margin: '6px 0' }}>
            {nights > 0 ? `${nights} night${nights === 1 ? '' : 's'} selected` : 'Choose your dates'} · up to {L.maxGuests} guests
          </div>

          <div className="addn">
            {ADDONS.map((a) => (
              <label key={a.id} className="ackl">
                <input
                  type="checkbox"
                  checked={addOns.includes(a.id)}
                  onChange={(e) =>
                    setAddOns((cur) => (e.target.checked ? [...cur, a.id] : cur.filter((x) => x !== a.id)))}
                />
                {a.name} — {mon(a.price)} ({a.instant ? 'instant confirmation' : 'provider confirms'})
              </label>
            ))}
          </div>

          {estimate && (
            <div className="est">
              <div className="r"><span>{mon(L.pricePerNight)} × {nights} night{nights === 1 ? '' : 's'}</span><span>{mon(estimate.subtotal)}</span></div>
              <div className="r"><span>Cleaning fee</span><span>{mon(10_000)}</span></div>
              <div className="r"><span>Guest service fee (5%)</span><span>{mon(estimate.service)}</span></div>
              {estimate.addOnTotal > 0 && (
                <div className="r"><span>Add-ons</span><span>{mon(estimate.addOnTotal)}</span></div>
              )}
              {L.cautionFee > 0 && (
                <div className="r"><span>Caution fee (refundable)</span><span>{mon(L.cautionFee)}</span></div>
              )}
              <div className="r tot"><span>Estimated total</span><span>{mon(estimate.total + L.cautionFee)}</span></div>
              <p className="mut sm">Indicative only — the checkout shows the final backend-computed price.</p>
            </div>
          )}

          {blockedOverlap && <p className="aerr">Those dates overlap an existing booking — try different nights.</p>}

          <button className="btn" style={{ width: '100%' }} disabled={busy || blockedOverlap} onClick={() => void reserve()}>
            {busy ? 'Reserving…' : 'Reserve · Continue to payment'}
          </button>
          <div className="esci"><Icon name="lock" size={16} /> Escrow protection — payment released to the host 24h after check-in (intended model).</div>
        </aside>
      </div>

      {lightbox !== null && data.photos[lightbox] && (
        <div className="lb on" onClick={() => setLightbox(null)}>
          <div className="lbw" onClick={(e) => e.stopPropagation()}>
            <img src={data.photos[lightbox]!} alt={`${L.title} photo ${lightbox + 1}`} />
            <div className="lbc">{lightbox + 1} / {data.photos.length}</div>
            <button className="x" onClick={() => setLightbox(null)}>✕</button>
          </div>
        </div>
      )}
    </section>
  );
}
