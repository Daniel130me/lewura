'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Icon } from './icons';
import { api } from '@/lib/api';
import { mon, DISCOUNT_LABEL } from '@/lib/format';
import { useSession, useToast } from '@/lib/session';

export type StayCard = {
  id: string;
  title: string;
  city: string;
  propertyType: string;
  bedrooms: number;
  beds: number;
  bathrooms: number;
  maxGuests: number;
  petsAllowed: boolean;
  amenities: string[];
  pricePerNight: number;
  cautionFee: number;
  weekendPrice: number | null;
  discount: string;
  rating: number | null;
  reviewCount: number;
  featured: boolean;
  cover: string | null;
  host: { name: string; verified: boolean; memberSince: number };
};

/**
 * Stay card — prototype markup ported to JSX (cover, verified chip,
 * wishlist heart, rating, location, capacity, price, discount badge).
 */
export default function StayCardView({ stay, index = 0 }: { stay: StayCard; index?: number }) {
  const { user } = useSession();
  const toast = useToast();
  const [saved, setSaved] = useState(false);

  async function toggleWishlist(): Promise<void> {
    if (!user) {
      toast('Log in to save stays to your wishlist', 'err');
      return;
    }
    try {
      const res = await api<{ saved: boolean }>('/wishlist/toggle', {
        method: 'POST',
        body: { listingId: stay.id },
      });
      setSaved(res.saved);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not update wishlist', 'err');
    }
  }

  return (
    <article className="card rv" style={{ transitionDelay: `${(index % 6) * 60}ms` }}>
      <div className="th">
        {stay.cover ? <img src={stay.cover} alt={stay.title} loading="lazy" /> : null}
        <b className="vb">
          <Icon name="check" size={12} /> Verified property
        </b>
        <button
          className={`hb ${saved ? 'on' : ''}`}
          onClick={() => void toggleWishlist()}
          aria-label="Save"
        >
          <Icon name="heart" size={22} />
        </button>
      </div>
      <div className="cb">
        <div className="ct2">
          <h3>
            <Link href={`/stay/${stay.id}`}>{stay.title}</Link>
          </h3>
          <span className="rt">
            <Icon name="star" size={13} /> {stay.rating?.toFixed(1) ?? 'New'}
            {stay.reviewCount > 0 && <em>({stay.reviewCount})</em>}
          </span>
        </div>
        <p className="mut sm">
          <Icon name="pin" size={14} /> {stay.city}, Lagos
        </p>
        <p className="sp">
          <span>
            <Icon name="bed" size={16} /> {stay.beds}
            <em> Bed</em>
          </span>
          <span>
            <Icon name="bath" size={16} /> {stay.bathrooms}
            <em> Bathroom</em>
          </span>
          <span>
            <Icon name="users" size={16} /> {stay.maxGuests}
            <em> Guest</em>
          </span>
        </p>
        <div className="pr">
          <b>
            {mon(stay.pricePerNight)}
            <small>/night</small>
          </b>
          {stay.discount !== 'NONE' && (
            <span className="chip cok">{DISCOUNT_LABEL[stay.discount] ?? ''}</span>
          )}
        </div>
      </div>
    </article>
  );
}
