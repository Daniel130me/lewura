import Link from 'next/link';
import { Icon } from '@/components/icons';
import type { ListingSummary } from '@/lib/types';

const fallbackImage = 'https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?auto=format&fit=crop&w=900&q=80';

export function formatNaira(value: number): string {
  return new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 }).format(value);
}

export function ListingCard({ listing }: { listing: ListingSummary }) {
  return (
    <article className="group min-w-0 overflow-hidden rounded-[1.1rem] border border-line bg-white transition duration-300 hover:-translate-y-1.5 hover:shadow-soft">
      <Link href={`/stays/${listing.id}`} className="block">
        <div className="relative aspect-[1/0.95] overflow-hidden bg-brand-soft">
          {/* Backend image URLs can be signed and host-dependent, so a native image is intentional here. */}
          <img className="size-full object-cover transition duration-700 group-hover:scale-105" src={listing.cover ?? fallbackImage} alt={`${listing.title} in ${listing.city}`} loading="lazy" />
          {listing.host.verified ? <span className="absolute bottom-2.5 left-2.5 flex items-center gap-1 rounded-full bg-[#e3f6ee] px-2.5 py-1 text-[0.65rem] font-bold text-success"><Icon className="size-3" name="check" /> Verified property</span> : null}
          <span className="absolute right-2.5 top-2.5 grid size-9 place-items-center rounded-full bg-white/90 text-ink" aria-hidden="true"><Icon className="size-4" name="heart" /></span>
        </div>
        <div className="p-3.5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="truncate text-sm font-bold tracking-tight">{listing.title}</h3>
              <p className="mt-1 flex items-center gap-1 text-xs text-muted"><Icon className="size-3.5" name="pin" />{listing.city}, Lagos</p>
            </div>
            {listing.rating ? <span className="flex shrink-0 items-center gap-1 text-xs font-semibold"><Icon className="size-3 fill-gold text-gold" name="star" />{listing.rating.toFixed(1)}</span> : null}
          </div>
          <p className="mt-2 flex flex-wrap gap-x-2 text-[0.68rem] text-muted"><span className="flex items-center gap-1"><Icon className="size-3.5" name="bed" />{listing.bedrooms} Bed</span><span className="flex items-center gap-1"><Icon className="size-3.5" name="bath" />{listing.bathrooms} Bathroom</span><span className="flex items-center gap-1"><Icon className="size-3.5" name="users" />{listing.maxGuests} Guest</span></p>
          <p className="mt-3 text-sm font-bold">{formatNaira(listing.pricePerNight)} <span className="text-[0.65rem] font-normal text-muted">/night</span></p>
        </div>
      </Link>
    </article>
  );
}
