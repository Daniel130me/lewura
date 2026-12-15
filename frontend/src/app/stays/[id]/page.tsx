import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Icon } from "@/components/icons";
import { formatNaira } from "@/components/listing-card";
import { PrototypeStayDetail } from "@/components/prototype-stay-detail";
import { ReservationForm } from "@/components/reservation-form";
import { StructuredData } from "@/components/structured-data";
import { WishlistButton } from "@/components/wishlist-button";
import { getListing, ServerApiError } from "@/lib/api";
import { siteConfig } from "@/lib/site";
import { prototypeListings } from "@/lib/prototype-content";

type Params = Promise<{ id: string }>;

const loadListing = cache(async (id: string) => {
  try {
    return await getListing(id);
  } catch (error) {
    if (error instanceof ServerApiError && error.status === 404) notFound();
    throw error;
  }
});

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { id } = await params;
  const prototypeListing = prototypeListings.find(
    (listing) => String(listing.id) === id,
  );
  if (prototypeListing) {
    return {
      title: prototypeListing.title,
      description: `${prototypeListing.title} in ${prototypeListing.area}, Lagos, for up to ${prototypeListing.guests} guests.`,
      alternates: { canonical: `/stays/${id}` },
      robots: { index: false, follow: true },
    };
  }
  const { listing, photos } = await loadListing(id);
  const description = `${listing.propertyType} in ${listing.city} for up to ${listing.maxGuests} guests. ${listing.description.slice(0, 120)}`;
  return {
    title: listing.title,
    description,
    alternates: { canonical: `/stays/${id}` },
    openGraph: {
      title: listing.title,
      description,
      url: `/stays/${id}`,
      images: photos[0] ? [{ url: photos[0], alt: listing.title }] : [],
    },
  };
}

export default async function ListingPage({ params }: { params: Params }) {
  const { id } = await params;
  const prototypeListing = prototypeListings.find(
    (listing) => String(listing.id) === id,
  );
  if (prototypeListing)
    return <PrototypeStayDetail listing={prototypeListing} />;

  const { listing, photos, reviews } = await loadListing(id);
  const gallery = photos.length
    ? photos
    : [listing.cover].filter((photo): photo is string => Boolean(photo));

  return (
    <div className="mx-auto max-w-[1160px] px-5 pb-28 pt-5 sm:px-8 lg:pb-12">
      <nav className="text-xs text-muted" aria-label="Breadcrumb">
        <Link href="/">Home</Link> / <Link href="/stays">Stays</Link> /{" "}
        {listing.city} / {listing.title}
      </nav>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="max-w-3xl text-3xl font-extrabold leading-[1.05] tracking-[-0.035em] md:text-4xl">
            {listing.title}
          </h1>
          <p className="mt-2 flex items-center gap-1 text-sm text-muted">
            <Icon className="size-4" name="pin" /> {listing.city}, Lagos,
            Nigeria
          </p>
          <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
            <span className="flex items-center gap-1 font-bold text-ink">
              <Icon className="size-3.5 fill-gold text-gold" name="star" />
              {listing.rating?.toFixed(1) ?? "New"}
            </span>{" "}
            ({listing.reviewCount} verified-stay reviews) · {listing.bedrooms}{" "}
            bedrooms · {listing.maxGuests} guests
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            {listing.host.verified ? (
              <span className="flex items-center gap-1 rounded-full bg-[#e3f6ee] px-3 py-1.5 text-xs font-bold text-success">
                <Icon className="size-3" name="check" /> Verified property
              </span>
            ) : null}
            <a
              className="text-xs font-bold text-brand underline"
              href="#verification"
            >
              What was checked
            </a>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            className="rounded-full border border-brand px-5 py-2.5 text-sm font-bold text-brand"
            type="button"
          >
            ↥ Share
          </button>
          <WishlistButton listingId={listing.id} />
        </div>
      </div>

      <div className="mt-5 flex snap-x gap-2 overflow-x-auto rounded-2xl [scrollbar-width:none] md:grid md:grid-cols-[2fr_1fr_1fr] md:grid-rows-2 md:overflow-hidden">
        {gallery.slice(0, 5).map((photo, index) => (
          <img
            className={`h-64 min-w-[88%] snap-center rounded-2xl object-cover md:h-44 md:min-w-0 md:rounded-xl ${index === 0 ? "md:row-span-2 md:h-full" : ""}`}
            src={photo}
            alt={`${listing.title} — photo ${index + 1}`}
            key={photo}
          />
        ))}
      </div>

      <div className="relative z-10 -mt-[4.5rem] ml-3 w-fit rounded-2xl bg-white px-4 py-3 shadow-soft md:ml-5">
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-full bg-brand text-white">
            ▷
          </span>
          <span>
            <strong className="block text-xs">
              See the property walkthrough
            </strong>
            <small className="block text-[0.65rem] text-muted">
              Explore the space before you book.
            </small>
          </span>
        </div>
      </div>

      <div className="mt-20 grid gap-10 lg:grid-cols-[minmax(0,1.7fr)_minmax(19rem,1fr)]">
        <div>
          <section className="border-b border-line pb-7">
            <h2 className="text-xl font-extrabold">
              Everything you need to know at a glance
            </h2>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="flex items-center gap-3 rounded-2xl border border-line bg-white p-4">
                <Icon className="size-5 text-brand" name="bed" />
                <span className="text-sm font-semibold">
                  {listing.bedrooms} bedrooms · {listing.beds} beds
                </span>
              </div>
              <div className="flex items-center gap-3 rounded-2xl border border-line bg-white p-4">
                <Icon className="size-5 text-brand" name="users" />
                <span className="text-sm font-semibold">
                  Up to {listing.maxGuests} guests
                </span>
              </div>
              <div className="col-span-2 flex items-center gap-3 rounded-2xl border border-line bg-white p-4 sm:col-span-1">
                <Icon className="size-5 text-brand" name="bath" />
                <span className="text-sm font-semibold">
                  {listing.bathrooms} bathrooms
                </span>
              </div>
            </div>
          </section>
          <section className="border-b border-line py-7">
            <h2 className="text-xl font-extrabold">About this stay</h2>
            <p className="mt-3 whitespace-pre-line text-sm leading-7 text-muted">
              {listing.description}
            </p>
          </section>
          <section className="border-b border-line py-7">
            <h2 className="text-xl font-extrabold">What this place offers</h2>
            <ul className="mt-5 grid gap-3 sm:grid-cols-2">
              {listing.amenities.map((amenity) => (
                <li
                  className="flex items-center gap-3 text-sm text-muted"
                  key={amenity}
                >
                  <Icon className="size-4 text-brand" name="check" />
                  {amenity}
                </li>
              ))}
            </ul>
          </section>
          <section className="border-b border-line py-7" id="verification">
            <h2 className="text-xl font-extrabold">Property verification</h2>
            <p className="mt-3 text-sm leading-7 text-muted">
              Lewura reviewed the property details, host identity and published
              amenities before this listing became bookable.
            </p>
          </section>
          <section className="pt-7">
            <h2 className="text-xl font-extrabold">Guest reviews</h2>
            {reviews.length ? (
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                {reviews.map((review) => (
                  <article
                    className="rounded-2xl border border-line bg-white p-5"
                    key={review.id}
                  >
                    <p className="font-semibold">
                      {review.guestName} · {review.rating}/5
                    </p>
                    <p className="mt-3 text-sm leading-6 text-muted">
                      {review.comment ??
                        "The guest left a rating without a written review."}
                    </p>
                  </article>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-sm text-muted">No guest reviews yet.</p>
            )}
          </section>
        </div>
        <aside className="hidden lg:block">
          <ReservationForm
            listingId={listing.id}
            maxGuests={listing.maxGuests}
            petsAllowed={listing.petsAllowed}
            pricePerNight={listing.pricePerNight}
          />
        </aside>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-between gap-4 border-t border-line bg-white px-5 py-3 lg:hidden">
        <div>
          <strong className="block text-lg">
            {formatNaira(listing.pricePerNight)}{" "}
            <span className="text-xs font-normal text-muted">/ night</span>
          </strong>
          <span className="text-[0.68rem] text-muted">
            Select dates for total price
          </span>
        </div>
        <a
          className="rounded-full bg-brand px-6 py-3 text-sm font-bold text-white"
          href="#book"
        >
          Check availability
        </a>
      </div>

      <StructuredData
        value={{
          "@context": "https://schema.org",
          "@type": "LodgingBusiness",
          name: listing.title,
          description: listing.description,
          url: `${siteConfig.url}/stays/${listing.id}`,
          image: gallery,
          address: {
            "@type": "PostalAddress",
            addressLocality: listing.city,
            addressRegion: "Lagos",
            addressCountry: "NG",
          },
          aggregateRating: listing.rating
            ? {
                "@type": "AggregateRating",
                ratingValue: listing.rating,
                reviewCount: listing.reviewCount,
              }
            : undefined,
          priceRange: `₦${listing.pricePerNight}`,
        }}
      />
    </div>
  );
}
