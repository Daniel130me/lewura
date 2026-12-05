"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Heart } from "lucide-react";
import { apiFetch } from "@/lib/api/client";
import type { ListingSummary } from "@/lib/api/types";
import { useWishlist } from "@/components/wishlist-provider";
import { ListingCard } from "@/components/listing-card";
import { EmptyState } from "@/components/empty-state";

export default function WishlistPage() {
  const { listingIds, isLoading: wishlistLoading } = useWishlist();
  const [listings, setListings] = useState<ListingSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function loadSavedStays() {
      setIsLoading(true);
      try {
        const results = await Promise.all(
          listingIds.map((id) => apiFetch<{ items?: ListingSummary[]; listing?: ListingSummary; photos?: string[] }>("/api/listings/" + id)
            .then((result) => result.listing ? { ...result.listing, cover: result.listing.cover || result.photos?.[0] || null } : null)
            .catch(() => null)),
        );
        if (active) setListings(results.filter((item): item is ListingSummary => Boolean(item)));
      } finally {
        if (active) setIsLoading(false);
      }
    }
    if (!wishlistLoading) void loadSavedStays();
    return () => { active = false; };
  }, [listingIds, wishlistLoading]);

  return (
    <div className="container page-section">
      <div className="page-heading">
        <span className="eyebrow">Your saved places</span>
        <h1>Wishlist</h1>
        <p>Keep the stays you love in one place while you plan your trip.</p>
      </div>
      {isLoading || wishlistLoading ? <div className="skeleton skeleton--card" /> : listings.length ? (
        <div className="listing-grid">{listings.map((listing) => <ListingCard listing={listing} key={listing.id} />)}</div>
      ) : (
        <EmptyState
          icon={<Heart size={22} />}
          title="Your wishlist is empty"
          description="Tap the heart on a stay to save it here. You can come back whenever you're ready."
          action={<Link className="btn" href="/">Explore stays</Link>}
        />
      )}
    </div>
  );
}
