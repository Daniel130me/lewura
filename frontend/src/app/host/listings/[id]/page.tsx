'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { mon, fd } from '@/lib/format';
import { useToast } from '@/lib/session';

type VerificationEntry = { at: string; actor: string; action: string; from: string; to: string; reason: string };

type ConsoleListing = {
  id: string; title: string; city: string; address: string; status: string;
  pricePerNight: number; cautionFee: number; discount: string;
  description: string; photoCount: number; propertyType: string;
  utilityBill: { type: string; key?: string | null; fileName?: string | null } | null;
  idVerified: boolean; walkthroughVerified: boolean; locationVerified: boolean;
  verificationHistory: VerificationEntry[] | null; verifiedAt: string | null;
};

/**
 * Verification console — the checks the prototype tracks (identity,
 * walkthrough, location), the evidence trail and the submit/resubmit action.
 * SIMULATED (flagged): review approval is automatic once the checklist passes.
 */
export default function VerificationConsolePage() {
  const { id } = useParams<{ id: string }>();
  const toast = useToast();
  const [listing, setListing] = useState<ConsoleListing | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    api<{ listing: ConsoleListing }>(`/host/listings/${id}`)
      .then((res) => alive && setListing(res.listing))
      .catch((err: unknown) =>
        alive && setError(err instanceof Error ? err.message : 'Listing not found'));
    return () => { alive = false; };
  }, [id]);

  async function submit(): Promise<void> {
    setBusy(true);
    try {
      await api(`/host/listings/${id}/submit`, { method: 'POST' });
      toast('Submitted — verification checks passed and the listing is live');
      const res = await api<{ listing: ConsoleListing }>(`/host/listings/${id}`);
      setListing(res.listing);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not submit', 'err');
    } finally {
      setBusy(false);
    }
  }

  if (error) return <section className="w" style={{ padding: 40 }}><p className="mut">{error}</p></section>;
  if (!listing) return <section className="w" style={{ padding: 40 }}><p className="mut">Loading…</p></section>;

  const checks = [
    { label: 'Host identity (NIN)', ok: listing.idVerified },
    { label: 'Property walkthrough', ok: listing.walkthroughVerified },
    { label: 'Location / address proof', ok: listing.locationVerified },
  ];

  return (
    <section className="w" style={{ paddingTop: 24, maxWidth: 820 }}>
      <div className="r">
        <h1 className="h1s">{listing.title}</h1>
        <span className={`chip ${listing.status === 'ACTIVE' ? 'cok' : listing.status === 'REJECTED' ? 'cbad' : 'cwt'}`}>
          {listing.status}
        </span>
      </div>
      <p className="mut sm">
        {listing.city} · {listing.propertyType} · {mon(listing.pricePerNight)}/night · {listing.photoCount} photos
      </p>

      <div className="bx2" style={{ marginTop: 16 }}>
        <h2>Verification checks</h2>
        <div className="vchecks">
          {checks.map((c) => (
            <div className={`vcheck ${c.ok ? 'ok' : ''}`} key={c.label}>
              <b>{c.ok ? '✓' : '—'}</b>
              <span>{c.label}</span>
            </div>
          ))}
        </div>
        <p className="mut sm">
          Evidence on file: {listing.utilityBill?.type ?? 'no utility bill'}{listing.utilityBill?.fileName ? ` (${listing.utilityBill.fileName})` : ''}
        </p>
        {listing.status !== 'ACTIVE' && (
          <button className="btn" disabled={busy} onClick={() => void submit()}>
            {busy ? 'Submitting…' : 'Submit for review'}
          </button>
        )}
        {listing.status === 'ACTIVE' && (
          <p className="mut sm">Public and bookable since {fd(listing.verifiedAt?.slice(0, 10) ?? null)}.</p>
        )}
      </div>

      <div className="bx2">
        <h2>Verification history</h2>
        {(listing.verificationHistory ?? []).length === 0 ? (
          <p className="mut sm">No history yet.</p>
        ) : (
          <div className="stack">
            {(listing.verificationHistory ?? []).map((h, i) => (
              <div className="r" key={i}>
                <span>
                  <b>{h.action}</b>
                  <br />
                  <span className="mut sm">
                    {h.actor} · {new Date(h.at).toLocaleString()} · {h.from} → {h.to}
                    {h.reason ? ` · ${h.reason}` : ''}
                  </span>
                </span>
              </div>
            ))}
          </div>
        )}
        <p className="mut sm">
          SIMULATED (flagged): the review step is automatic — a production deployment would queue
          these for a human moderator instead.
        </p>
      </div>

      <Link className="btn ghost" href="/host/listings">← Back to my listings</Link>
    </section>
  );
}
