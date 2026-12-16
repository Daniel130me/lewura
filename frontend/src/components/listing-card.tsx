import Link from "next/link";
import { CardWishlistButton } from "@/components/card-wishlist-button";
import { PrototypeIcon } from "@/components/prototype-icon";
import type { ListingSummary } from "@/lib/types";

const fallbackImage =
  "https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?auto=format&fit=crop&w=900&q=80";

export function formatNaira(value: number): string {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(value);
}

export function ListingCard({ listing }: { listing: ListingSummary }) {
  return (
    <article className="card rv">
      <div className="th listing-photo">
        <Link
          href={`/stays/${listing.id}`}
          aria-label={`View ${listing.title}`}
        >
          {/* Backend image URLs can be signed and host-dependent, so a native image is intentional here. */}
          <img
            src={listing.cover ?? fallbackImage}
            alt={`${listing.title} in ${listing.city}`}
            loading="lazy"
          />
          {listing.host.verified ? (
            <b className="vb">
              <PrototypeIcon name="check" size={12} /> Verified property
            </b>
          ) : (
            <b className="vb nv">Verification pending</b>
          )}
        </Link>
        <CardWishlistButton listingId={listing.id} />
      </div>
      <Link href={`/stays/${listing.id}`}>
        <div className="cb">
          <div className="ct2">
            <h3>{listing.title}</h3>
            {listing.rating ? (
              <i className="rt">
                <PrototypeIcon name="star" size={12} />{" "}
                {listing.rating.toFixed(1)}
              </i>
            ) : (
              <i className="rt mut">New</i>
            )}
          </div>
          <p className="mut sm">
            <PrototypeIcon name="pin" size={14} /> {listing.city}, Lagos
          </p>
          <p className="sp">
            <span>
              <PrototypeIcon name="bed" size={16} /> {listing.bedrooms}
              <em> Bed</em>
            </span>
            <span>
              <PrototypeIcon name="bath" size={16} /> {listing.bathrooms}
              <em> Bathroom</em>
            </span>
            <span>
              <PrototypeIcon name="users" size={16} /> {listing.maxGuests}
              <em> Guest</em>
            </span>
          </p>
          <div className="pr">
            <b>
              {formatNaira(listing.pricePerNight)}
              <small>/night</small>
            </b>
          </div>
        </div>
      </Link>
    </article>
  );
}
