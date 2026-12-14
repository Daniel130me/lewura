import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Icon } from '@/components/icons';
import { ReservationForm } from '@/components/reservation-form';
import { StructuredData } from '@/components/structured-data';
import { WishlistButton } from '@/components/wishlist-button';
import { getListing, ServerApiError } from '@/lib/api';
import { siteConfig } from '@/lib/site';

type Params = Promise<{ id: string }>;

async function loadListing(id: string) {
  try { return await getListing(id); } catch (error) { if (error instanceof ServerApiError && error.status === 404) notFound(); throw error; }
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const { listing, photos } = await loadListing(id);
  const description = `${listing.propertyType} in ${listing.city} for up to ${listing.maxGuests} guests. ${listing.description.slice(0, 120)}`;
  return {
    title: listing.title,
    description,
    alternates: { canonical: `/stays/${id}` },
    openGraph: { title: listing.title, description, url: `/stays/${id}`, images: photos[0] ? [{ url: photos[0], alt: listing.title }] : [] },
  };
}

export default async function ListingPage({ params }: { params: Params }) {
  const { id } = await params;
  const { listing, photos, reviews } = await loadListing(id);
  const gallery = photos.length ? photos : [listing.cover].filter((photo): photo is string => Boolean(photo));
  return (
    <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div><p className="text-sm font-semibold text-brand">{listing.propertyType} in {listing.city}</p><h1 className="mt-2 text-balance font-display text-4xl font-semibold tracking-tight sm:text-5xl">{listing.title}</h1><p className="mt-3 flex flex-wrap items-center gap-4 text-sm text-muted"><span className="flex items-center gap-1"><Icon className="size-4 fill-gold text-gold" name="star" />{listing.rating?.toFixed(1) ?? 'New'} ({listing.reviewCount} reviews)</span><span>{listing.city}, Lagos</span>{listing.host.verified ? <span className="flex items-center gap-1 text-brand"><Icon className="size-4" name="check" />Verified host</span> : null}</p></div>
        <WishlistButton listingId={listing.id} />
      </div>

      <div className="mt-8 grid max-h-[38rem] grid-cols-1 gap-2 overflow-hidden rounded-3xl sm:grid-cols-2">
        {gallery.slice(0, 3).map((photo, index) => <img className={`size-full min-h-64 object-cover ${index === 0 ? 'sm:row-span-2' : 'hidden sm:block'}`} src={photo} alt={`${listing.title} — photo ${index + 1}`} key={photo} />)}
      </div>

      <div className="mt-12 grid gap-12 lg:grid-cols-[minmax(0,1fr)_23rem]">
        <div>
          <section className="border-b border-line pb-9"><h2 className="text-2xl font-semibold">About this stay</h2><p className="mt-4 max-w-3xl whitespace-pre-line leading-7 text-muted">{listing.description}</p><div className="mt-7 flex flex-wrap gap-5 text-sm font-medium"><span className="flex items-center gap-2"><Icon className="size-5" name="bed" />{listing.bedrooms} bedrooms</span><span className="flex items-center gap-2"><Icon className="size-5" name="bath" />{listing.bathrooms} bathrooms</span><span className="flex items-center gap-2"><Icon className="size-5" name="users" />{listing.maxGuests} guests</span></div></section>
          <section className="border-b border-line py-9"><h2 className="text-2xl font-semibold">What this place offers</h2><ul className="mt-6 grid gap-3 sm:grid-cols-2">{listing.amenities.map((amenity) => <li className="flex items-center gap-3 text-sm text-muted" key={amenity}><Icon className="size-4 text-brand" name="check" />{amenity}</li>)}</ul></section>
          <section className="border-b border-line py-9"><h2 className="text-2xl font-semibold">House rules</h2><ul className="mt-5 grid gap-3 text-sm text-muted sm:grid-cols-2"><li>{listing.petsAllowed ? 'Pets are welcome' : 'No pets'}</li><li>{listing.smokingAllowed ? 'Smoking is allowed' : 'No smoking'}</li><li>{listing.partiesAllowed ? 'Events are allowed' : 'No parties or events'}</li><li>{listing.kidsAllowed ? 'Suitable for children' : 'Not suitable for children'}</li></ul></section>
          <section className="pt-9"><h2 className="text-2xl font-semibold">Guest reviews</h2>{reviews.length ? <div className="mt-6 grid gap-4 sm:grid-cols-2">{reviews.map((review) => <article className="rounded-2xl bg-white p-5" key={review.id}><p className="font-semibold">{review.guestName} · {review.rating}/5</p><p className="mt-3 text-sm leading-6 text-muted">{review.comment ?? 'The guest left a rating without a written review.'}</p></article>)}</div> : <p className="mt-4 text-sm text-muted">No guest reviews yet.</p>}</section>
        </div>
        <aside><ReservationForm listingId={listing.id} maxGuests={listing.maxGuests} petsAllowed={listing.petsAllowed} pricePerNight={listing.pricePerNight} /></aside>
      </div>
      <StructuredData value={{ '@context': 'https://schema.org', '@type': 'LodgingBusiness', name: listing.title, description: listing.description, url: `${siteConfig.url}/stays/${listing.id}`, image: gallery, address: { '@type': 'PostalAddress', addressLocality: listing.city, addressRegion: 'Lagos', addressCountry: 'NG' }, aggregateRating: listing.rating ? { '@type': 'AggregateRating', ratingValue: listing.rating, reviewCount: listing.reviewCount } : undefined, priceRange: `₦${listing.pricePerNight}` }} />
    </div>
  );
}
