'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useMemo, useState } from 'react';
import { Icon } from '@/components/icons';
import { api } from '@/lib/api';
import { mon } from '@/lib/format';
import { useSession, useToast } from '@/lib/session';

/**
 * Listing wizard — the prototype's 11 steps:
 *   loc → bill → capacity → amenities → photos → review → title → price →
 *   discounts → rules → safety, then submit for verification.
 *
 * Uploads go browser → R2 via presigned PUTs; only object keys travel to the
 * API. Drafts are saved with POST; submit runs the verification checklist.
 */

type WizardData = {
  city: string;
  address: string;
  billType: string;
  billKey: string;
  billFileName: string;
  maxGuests: number;
  bedrooms: number;
  beds: number;
  bathrooms: number;
  bedroomLock: boolean;
  amenities: string[];
  photos: { key: string; preview?: string }[];
  title: string;
  description: string;
  pricePerNight: number;
  cautionFee: number;
  weekendOn: boolean;
  weekendPrice: number | null;
  commissionOn: boolean;
  agentCommissionPct: number;
  discount: 'NONE' | 'NEW_LISTING' | 'WEEKLY' | 'MONTHLY';
  rules: { smoke: boolean; pets: boolean; party: boolean; kids: boolean; quiet: boolean; quietFrom: string; quietTo: string; extra: string };
  safety: { camera: boolean; weapons: boolean; noise: boolean };
};

const INITIAL: WizardData = {
  city: 'Lekki', address: '', billType: 'NEPA/EKEDC Bill', billKey: '', billFileName: '',
  maxGuests: 4, bedrooms: 2, beds: 2, bathrooms: 1, bedroomLock: false,
  amenities: [], photos: [], title: '', description: '',
  pricePerNight: 0, cautionFee: 0, weekendOn: false, weekendPrice: null,
  commissionOn: false, agentCommissionPct: 0, discount: 'NONE',
  rules: { smoke: false, pets: true, party: false, kids: true, quiet: false, quietFrom: '', quietTo: '', extra: '' },
  safety: { camera: false, weapons: false, noise: false },
};

const STEPS = ['loc', 'bill', 'capacity', 'amenities', 'photos', 'review', 'title', 'price', 'discounts', 'rules', 'safety'] as const;

const HEADS: Record<(typeof STEPS)[number], string> = {
  loc: "Where's your apartment located?",
  bill: 'Upload utility bill',
  capacity: 'Tell us about your apartment',
  amenities: 'Tell us what your apartment has to offer',
  photos: 'Add some photos of your apartment',
  review: 'Photo review',
  title: 'Add a title',
  price: 'Add your price',
  discounts: 'Add discounts',
  rules: 'House rules',
  safety: 'Safety details',
};

const SUBS: Record<(typeof STEPS)[number], string> = {
  loc: "Your address won't be shared with guests until they make a booking",
  bill: "Must clearly show your name, the property address, and a date within the last 3 months. This confirms you're the owner or principal agent",
  capacity: 'To help guests find their perfect match, please specify the capacity and layout of your apartment.',
  amenities: 'Highlight the amenities that make your place stand out.',
  photos: "You'll need at least 5 photos to get started.",
  review: 'Confirm the arrangement of your photos. The first photo becomes your cover image.',
  title: 'You can change them later.',
  price: 'This is your default rate for weekdays. You can also set custom weekend pricing.',
  discounts: 'Listings with tailored discounts are 3x more likely to get booked.',
  rules: 'What are your non-negotiables?',
  safety: 'Does your place have any of these items listed below?',
};

const FAV = ['Wi-Fi', 'TV', 'AC', '24/7 power', 'PS5', 'Free Parking'];
const ESS = ['Wi-Fi', 'TV', 'AC', 'Washing machine', 'PS5', 'Free Parking'];
const AMENITY_SET = Array.from(new Set([...FAV, ...ESS]));
const DISCOUNTS: [WizardData['discount'], string, string, string][] = [
  ['NEW_LISTING', '20%', 'New Listing Offer', 'Offer 20% off your first 3 bookings'],
  ['WEEKLY', '8%', 'Weekly discount', 'For bookings of 7 nights or more'],
  ['MONTHLY', '15%', 'Monthly discount', 'For bookings of 28 nights or more'],
  ['NONE', '0%', 'No discount', 'Guests pay the standard nightly rate'],
];

/** Upload one file: presign → PUT to R2 → return the object key. */
async function uploadToR2(file: File, kind: 'LISTING_PHOTO' | 'UTILITY_BILL'): Promise<string> {
  const presign = await api<{ key: string; uploadUrl: string }>(`/uploads/presign`, {
    method: 'POST',
    body: { kind, contentType: file.type },
  });
  const put = await fetch(presign.uploadUrl, {
    method: 'PUT',
    headers: { 'content-type': file.type },
    body: file,
  });
  if (!put.ok) throw new Error(`Upload failed (${put.status})`);
  return presign.key;
}

export default function WizardPage() {
  const router = useRouter();
  const toast = useToast();
  const { user, loading } = useSession();
  const [step, setStep] = useState(0);
  const [data, setData] = useState<WizardData>(INITIAL);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const set = useCallback(<K extends keyof WizardData>(key: K, value: WizardData[K]) => {
    setData((d) => ({ ...d, [key]: value }));
  }, []);

  const progress = Math.round(((step + 1) / STEPS.length) * 100);

  const stepValid = useMemo((): boolean => {
    switch (STEPS[step]) {
      case 'loc': return Boolean(data.address.trim());
      case 'bill': return Boolean(data.billKey);
      case 'capacity': return data.maxGuests >= 1 && data.bedrooms >= 1 && data.beds >= 1 && data.bathrooms >= 1;
      case 'amenities': return data.amenities.length > 0;
      case 'photos': case 'review': return data.photos.length >= 5;
      case 'title': return data.title.trim().length >= 1 && data.description.trim().length >= 40;
      case 'price': return data.pricePerNight > 0 && (!data.weekendOn || (data.weekendPrice ?? 0) > 0);
      default: return true;
    }
  }, [step, data]);

  async function addPhotos(files: FileList | null): Promise<void> {
    if (!files?.length) return;
    setBusy(true);
    setErr('');
    try {
      const added: { key: string; preview: string }[] = [];
      for (const file of Array.from(files)) {
        const key = await uploadToR2(file, 'LISTING_PHOTO');
        added.push({ key, preview: URL.createObjectURL(file) });
      }
      setData((d) => ({ ...d, photos: [...d.photos, ...added] }));
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Upload failed');
    } finally {
      setBusy(false);
    }
  }

  async function addBill(file: File | null): Promise<void> {
    if (!file) return;
    setBusy(true);
    setErr('');
    try {
      const key = await uploadToR2(file, 'UTILITY_BILL');
      setData((d) => ({ ...d, billKey: key, billFileName: file.name }));
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Upload failed');
    } finally {
      setBusy(false);
    }
  }

  function movePhoto(index: number, dir: -1 | 1): void {
    setData((d) => {
      const photos = [...d.photos];
      const target = index + dir;
      if (target < 0 || target >= photos.length) return d;
      [photos[index], photos[target]] = [photos[target]!, photos[index]!];
      return { ...d, photos };
    });
  }

  function payload(): Record<string, unknown> {
    return {
      city: data.city,
      address: data.address.trim(),
      propertyType: 'Apartment', // prototype wizard lists apartments; extend later
      title: data.title.trim(),
      description: data.description.trim(),
      bedrooms: data.bedrooms,
      beds: data.beds,
      bathrooms: data.bathrooms,
      maxGuests: data.maxGuests,
      bedroomLock: data.bedroomLock,
      amenities: data.amenities,
      petsAllowed: data.rules.pets,
      smokingAllowed: data.rules.smoke,
      partiesAllowed: data.rules.party,
      kidsAllowed: data.rules.kids,
      quietFrom: data.rules.quiet && data.rules.quietFrom ? data.rules.quietFrom : null,
      quietTo: data.rules.quiet && data.rules.quietTo ? data.rules.quietTo : null,
      additionalRules: data.rules.extra.trim() || null,
      safetyCamera: data.safety.camera,
      safetyWeapons: data.safety.weapons,
      safetyNoise: data.safety.noise,
      photos: data.photos.map((p) => ({ key: p.key })),
      pricePerNight: data.pricePerNight,
      cautionFee: data.cautionFee,
      weekendPrice: data.weekendOn ? data.weekendPrice : null,
      agentCommissionPct: data.commissionOn ? data.agentCommissionPct : 0,
      discount: data.discount,
      utilityBill: { type: data.billType, key: data.billKey, fileName: data.billFileName },
    };
  }

  async function submit(): Promise<void> {
    setBusy(true);
    setErr('');
    try {
      const created = await api<{ listing: { id: string } }>('/host/listings', {
        method: 'POST',
        body: payload(),
      });
      await api(`/host/listings/${created.listing.id}/submit`, { method: 'POST' });
      toast('Listing submitted and live after simulated review');
      router.push('/host/listings');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not submit listing');
    } finally {
      setBusy(false);
    }
  }

  if (!loading && !user) {
    return (
      <section className="w" style={{ padding: 40 }}>
        <p className="mut">Log in to list a property.</p>
        <a className="btn" href="/login">Log in</a>
      </section>
    );
  }

  const current = STEPS[step]!;

  return (
    <section className="wz">
      <div className="wzbar">
        <button className="lnk" onClick={() => (step === 0 ? router.push('/host') : setStep((s) => s - 1))}>
          ← Back
        </button>
        <div className="wzprog"><i style={{ width: `${progress}%` }} /></div>
        <span className="mut sm">{step + 1}/{STEPS.length}</span>
      </div>

      <h1 className="obh">{HEADS[current]}</h1>
      <p className="obs">{SUBS[current]}</p>

      {/* ── Step bodies ─────────────────────────────────────────────────── */}
      <div className="wzbody">
        {current === 'loc' && (
          <>
            <label className="f">City / area *
              <select value={data.city} onChange={(e) => set('city', e.target.value)}>
                {['Lekki', 'Victoria Island', 'Ikeja'].map((c) => <option key={c}>{c}</option>)}
              </select>
            </label>
            <label className="f">Street address *
              <input
                placeholder="Street and building"
                value={data.address}
                onChange={(e) => set('address', e.target.value)}
              />
            </label>
            <p className="obhint">Guests only see the area until they book — then they get the full address.</p>
          </>
        )}

        {current === 'bill' && (
          <>
            <label className="f">Bill type *
              <select value={data.billType} onChange={(e) => set('billType', e.target.value)}>
                {['NEPA/EKEDC Bill', 'LAWMA Bill', 'DSTV Bill', 'Water Board Bill'].map((b) => (
                  <option key={b}>{b}</option>
                ))}
              </select>
            </label>
            <label className="wzdrop">
              <input
                type="file"
                accept="image/*,application/pdf"
                hidden
                onChange={(e) => void addBill(e.target.files?.[0] ?? null)}
              />
              <Icon name="plus" size={28} />
              <b>{data.billKey ? 'Replace bill document' : 'Upload a picture or PDF'}</b>
              {data.billFileName && <span className="mut sm">{data.billFileName}</span>}
            </label>
          </>
        )}

        {current === 'capacity' && (
          <>
            <div className="wzcard">
              <h3>How many people can stay here?</h3>
              <NumberRow label="Guests" value={data.maxGuests} min={1} max={20} onChange={(v) => set('maxGuests', v)} />
              <NumberRow label="Bedrooms" value={data.bedrooms} min={1} max={10} onChange={(v) => set('bedrooms', v)} />
              <NumberRow label="Beds" value={data.beds} min={1} max={20} onChange={(v) => set('beds', v)} />
              <NumberRow label="Bathrooms" value={data.bathrooms} min={1} max={10} onChange={(v) => set('bathrooms', v)} />
            </div>
            <div className="wzcard">
              <h3>Does each bedroom have a lock?</h3>
              {(['Yes', 'No'] as const).map((label) => {
                const value = label === 'Yes';
                return (
                  <button
                    type="button"
                    className="wzrow"
                    key={label}
                    onClick={() => set('bedroomLock', value)}
                  >
                    <span>{label}</span>
                    <span className={`rdot ${data.bedroomLock === value ? 'on' : ''}`} />
                  </button>
                );
              })}
            </div>
          </>
        )}

        {current === 'amenities' && (
          <div className="wztiles">
            {AMENITY_SET.map((a) => {
              const on = data.amenities.includes(a);
              return (
                <button
                  type="button"
                  key={a}
                  className={`wztile ${on ? 'on' : ''}`}
                  onClick={() =>
                    set('amenities', on ? data.amenities.filter((x) => x !== a) : [...data.amenities, a])}
                >
                  {a}
                </button>
              );
            })}
          </div>
        )}

        {(current === 'photos' || current === 'review') && (
          <>
            <label className="wzdrop">
              <input
                type="file"
                accept="image/*"
                multiple
                hidden
                onChange={(e) => void addPhotos(e.target.files)}
              />
              <Icon name="plus" size={28} />
              <b>Upload a picture</b>
              <span className="mut sm">{data.photos.length} of at least 5 photos added</span>
            </label>
            <div className="thumbs">
              {data.photos.map((p, i) => (
                <div className="thumb" key={p.key + i}>
                  <img src={p.preview} alt={`Photo ${i + 1}`} />
                  {current === 'review' && (
                    <div className="thumbctl">
                      <button type="button" aria-label="Move up" disabled={i === 0} onClick={() => movePhoto(i, -1)}>↑</button>
                      <button type="button" aria-label="Move down" disabled={i === data.photos.length - 1} onClick={() => movePhoto(i, 1)}>↓</button>
                    </div>
                  )}
                  {current === 'photos' && (
                    <button
                      type="button"
                      className="thumbx"
                      aria-label="Remove photo"
                      onClick={() => set('photos', data.photos.filter((_, k) => k !== i))}
                    >
                      ✕
                    </button>
                  )}
                </div>
              ))}
            </div>
          </>
        )}

        {current === 'title' && (
          <>
            <label className="f">Add your title
              <input
                maxLength={30}
                placeholder="e.g. Bright 2-bedroom flat in Lekki"
                value={data.title}
                onChange={(e) => set('title', e.target.value)}
              />
            </label>
            <p className="count"><span>{data.title.length}</span>/30</p>
            <label className="f">Add a description
              <textarea
                rows={5}
                maxLength={500}
                placeholder="Describe the space, what makes it special, and what guests can expect..."
                value={data.description}
                onChange={(e) => set('description', e.target.value)}
              />
            </label>
            <p className="count"><span>{data.description.length}</span>/500</p>
            <p className="obhint">Write at least 40 characters so reviewers can verify your listing.</p>
          </>
        )}

        {current === 'price' && (
          <>
            <label className="f">Base price (₦ per night)
              <input
                type="number" min={0} step={1000} placeholder="e.g. 65000"
                value={data.pricePerNight || ''}
                onChange={(e) => set('pricePerNight', Math.max(0, Number(e.target.value) || 0))}
              />
            </label>
            <label className="f">Refundable caution fee (₦)
              <input
                type="number" min={0} step={5000} placeholder="e.g. 50000"
                value={data.cautionFee || ''}
                onChange={(e) => set('cautionFee', Math.max(0, Number(e.target.value) || 0))}
              />
            </label>
            <div className="wzcard">
              <div className="wzrow">
                <b>Apply weekend premium</b>
                <Toggle on={data.weekendOn} onClick={() => { set('weekendOn', !data.weekendOn); if (data.weekendOn) set('weekendPrice', null); }} />
              </div>
              {data.weekendOn && (
                <label className="f">Weekend price (₦ per night)
                  <input
                    type="number" min={1} step={1000} placeholder="e.g. 80000"
                    value={data.weekendPrice ?? ''}
                    onChange={(e) => set('weekendPrice', Number(e.target.value) || null)}
                  />
                </label>
              )}
              <div className="wzrow">
                <b>Agent commission</b>
                <Toggle on={data.commissionOn} onClick={() => set('commissionOn', !data.commissionOn)} />
              </div>
              {data.commissionOn && (
                <label className="f">Commission (%)
                  <input
                    type="number" min={0} max={50}
                    value={data.agentCommissionPct || ''}
                    onChange={(e) => set('agentCommissionPct', Math.min(50, Math.max(0, Number(e.target.value) || 0)))}
                  />
                </label>
              )}
            </div>
            <p className="mut sm">SIMULATED (flagged): agent commission is stored only — there is no payout engine yet.</p>
          </>
        )}

        {current === 'discounts' && (
          <div className="wzstack">
            {DISCOUNTS.map(([value, pct, label, sub]) => (
              <button
                type="button"
                key={value}
                className={`disc ${data.discount === value ? 'on' : ''}`}
                onClick={() => set('discount', value)}
              >
                <span className="dp">{pct}</span>
                <span><b>{label}</b><small>{sub}</small></span>
                <span className={`rdot ${data.discount === value ? 'on' : ''}`} />
              </button>
            ))}
          </div>
        )}

        {current === 'rules' && (
          <>
            <div className="wzcard">
              <RuleToggle label="Allow smoking" on={data.rules.smoke} onClick={() => set('rules', { ...data.rules, smoke: !data.rules.smoke })} />
              <RuleToggle label="Allow pets" on={data.rules.pets} onClick={() => set('rules', { ...data.rules, pets: !data.rules.pets })} />
              <RuleToggle label="Allow parties / events" on={data.rules.party} onClick={() => set('rules', { ...data.rules, party: !data.rules.party })} />
              <RuleToggle label="Suitable for children" on={data.rules.kids} onClick={() => set('rules', { ...data.rules, kids: !data.rules.kids })} />
              <RuleToggle label="Set quiet hours" on={data.rules.quiet} onClick={() => set('rules', { ...data.rules, quiet: !data.rules.quiet })} />
            </div>
            {data.rules.quiet && (
              <div className="g2">
                <label className="f">From *
                  <input type="time" value={data.rules.quietFrom} onChange={(e) => set('rules', { ...data.rules, quietFrom: e.target.value })} />
                </label>
                <label className="f">To *
                  <input type="time" value={data.rules.quietTo} onChange={(e) => set('rules', { ...data.rules, quietTo: e.target.value })} />
                </label>
              </div>
            )}
            <label className="f">Additional rules
              <textarea
                rows={3}
                placeholder="Add other rules guests should know before booking..."
                value={data.rules.extra}
                onChange={(e) => set('rules', { ...data.rules, extra: e.target.value })}
              />
            </label>
          </>
        )}

        {current === 'safety' && (
          <div className="wzcard">
            <RuleToggle label="Exterior security camera present" on={data.safety.camera} onClick={() => set('safety', { ...data.safety, camera: !data.safety.camera })} />
            <RuleToggle label="Weapons on property" on={data.safety.weapons} onClick={() => set('safety', { ...data.safety, weapons: !data.safety.weapons })} />
            <RuleToggle label="Noise decibel monitor present" on={data.safety.noise} onClick={() => set('safety', { ...data.safety, noise: !data.safety.noise })} />
            <p className="mut sm">Guests see these disclosures on your listing before they book.</p>
          </div>
        )}
      </div>

      {err && <p className="aerr" role="alert">{err}</p>}

      <div className="rowb wzfoot">
        <span className="mut sm">
          {current === 'price' && data.pricePerNight > 0
            ? `Guests will see ${mon(data.pricePerNight)}/night before fees`
            : 'Next: ' + (STEPS[step + 1] ? HEADS[STEPS[step + 1]!] : 'Submit')}
        </span>
        <div className="rowb" style={{ gap: 8 }}>
          {current === 'safety' ? (
            <button className="btn" disabled={busy} onClick={() => void submit()}>
              {busy ? 'Submitting…' : 'Submit for verification'}
            </button>
          ) : (
            <button className="btn" disabled={!stepValid || busy} onClick={() => setStep((s) => s + 1)}>
              Next
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

function Toggle({ on, onClick }: { on: boolean; onClick: () => void }) {
  return <button type="button" className={`tgl ${on ? 'on' : ''}`} onClick={onClick} aria-label="Toggle" />;
}

function RuleToggle({ label, on, onClick }: { label: string; on: boolean; onClick: () => void }) {
  return (
    <div className="wzrow">
      <span>{label}</span>
      <Toggle on={on} onClick={onClick} />
    </div>
  );
}

function NumberRow({
  label, value, min, max, onChange,
}: {
  label: string; value: number; min: number; max: number; onChange: (v: number) => void;
}) {
  return (
    <div className="wzqrow">
      <span>{label}</span>
      <div className="gctl">
        <button type="button" disabled={value <= min} onClick={() => onChange(value - 1)}>−</button>
        <span>{value}</span>
        <button type="button" disabled={value >= max} onClick={() => onChange(value + 1)}>+</button>
      </div>
    </div>
  );
}
