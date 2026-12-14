import Link from 'next/link';
import { Icon } from '@/components/icons';
import type { ListingSummary } from '@/lib/types';

const fallbackImage = 'https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?auto=format&fit=crop&w=900&q=80';

export function formatNaira(value: number): string {
  return new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 }).format(value);
}

export function ListingCard({ listing }: { listing: ListingSummary }) {
  return (
    <article className="group min-w-0">
      <Link href={`/stays/${listing.id}`} className="block overflow-hidden rounded-[1.4rem] bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-soft">
        <div className="relative aspect-[4/3] overflow-hidden bg-brand-soft">
          {/* Backend image URLs can be signed and host-dependent, so a native image is intentional here. */}
          <img className="size-full object-cover transition duration-500 group-hover:scale-[1.03]" src={listing.cover ?? fallbackImage} alt={`${listing.title} in ${listing.city}`} loading="lazy" />
          {listing.featured ? <span className="absolute left-4 top-4 rounded-lg bg-white/95 px-3 py-1.5 text-xs font-semibold text-ink shadow-sm">Guest favourite</span> : null}
        </div>
        <div className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="truncate text-base font-semibold tracking-tight">{listing.title}</h3>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-muted"><Icon className="size-4" name="pin" />{listing.city}</p>
            </div>
            {listing.rating ? <span className="flex shrink-0 items-center gap-1 text-sm font-semibold"><Icon className="size-3.5 fill-gold text-gold" name="star" />{listing.rating.toFixed(1)}</span> : null}
          </div>
          <p className="mt-4 text-sm text-muted">{listing.bedrooms} bed · {listing.bathrooms} bath · up to {listing.maxGuests} guests</p>
          <p className="mt-3 font-semibold">{formatNaira(listing.pricePerNight)} <span className="text-xs font-normal text-muted">/ night</span></p>
        </div>
      </Link>
    </article>
  );
}
