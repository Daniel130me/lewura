"use client";

import Link from "next/link";
import { Bath, BedDouble, Heart, MapPin, Star, Users } from "lucide-react";
import type { ListingSummary } from "@/lib/api/types";
import { FALLBACK_LISTING_IMAGE } from "@/lib/constants";
import { formatNaira } from "@/lib/format";
import { useWishlist } from "./wishlist-provider";

export function ListingCard({ listing }: { listing: ListingSummary }) {
  const { isSaved, toggle } = useWishlist();
  const saved = isSaved(listing.id);

  return (
    <article className="listing-card">
      <Link className="listing-card__image" href={"/listings/" + listing.id} aria-label={"View " + listing.title}>
        {/* The API can return an R2 presigned URL or a public image URL. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={listing.cover || FALLBACK_LISTING_IMAGE} alt={listing.title} loading="lazy" />
        {listing.featured ? <span className="badge listing-card__badge">Featured stay</span> : null}
      </Link>
      <button
        className={"listing-card__save" + (saved ? " is-saved" : "")}
        type="button"
        aria-label={saved ? "Remove from wishlist" : "Save to wishlist"}
        aria-pressed={saved}
        onClick={() => void toggle(listing.id)}
      >
        <Heart size={18} fill={saved ? "currentColor" : "none"} />
      </button>
      <div className="listing-card__body">
        <div className="listing-card__top">
          <Link href={"/listings/" + listing.id}><h3>{listing.title}</h3></Link>
          {listing.rating > 0 ? <span className="listing-card__rating"><Star size={13} fill="#e5a52f" color="#e5a52f" /> {listing.rating.toFixed(1)}</span> : null}
        </div>
        <p className="listing-card__location"><MapPin size={13} /> {listing.city}, Lagos</p>
        <div className="listing-card__meta">
          <span><BedDouble size={13} /> {listing.bedrooms} bed</span>
          <span><Bath size={13} /> {listing.bathrooms} bath</span>
          <span><Users size={13} /> {listing.maxGuests} guests</span>
        </div>
        <div className="listing-card__price">
          <strong>{formatNaira(listing.pricePerNight)}</strong>
          <span>/ night</span>
        </div>
      </div>
    </article>
  );
}
