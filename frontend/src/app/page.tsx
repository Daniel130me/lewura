import Link from 'next/link';
import { EmptyState } from '@/components/empty-state';
import { Icon } from '@/components/icons';
import { ListingCard } from '@/components/listing-card';
import { SearchForm } from '@/components/search-form';
import { getListings, getProviders } from '@/lib/api';

export default async function HomePage() {
  const [listingResult, providerResult] = await Promise.allSettled([
    getListings('?featured=true&limit=6'),
    getProviders(),
  ]);
  const listings = listingResult.status === 'fulfilled' ? listingResult.value.items : [];
  const providers = providerResult.status === 'fulfilled' ? providerResult.value.items.slice(0, 4) : [];

  return (
    <>
      <section className="relative isolate overflow-hidden bg-ink px-5 pb-20 pt-16 text-white sm:px-8 lg:pb-28 lg:pt-24">
        <div className="absolute inset-0 -z-20 bg-[url('https://images.unsplash.com/photo-1618828665011-0abd973f7bb8?auto=format&fit=crop&w=1800&q=85')] bg-cover bg-center opacity-50" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-ink via-ink/75 to-transparent" />
        <div className="mx-auto max-w-7xl">
          <p className="mb-5 text-sm font-semibold uppercase tracking-[0.22em] text-white/70">Curated stays across Lagos</p>
          <h1 className="max-w-4xl text-balance font-display text-5xl font-semibold leading-[0.98] tracking-[-0.04em] sm:text-7xl lg:text-[5.5rem]">More than a place to stay. <span className="text-white/70">Your whole trip, taken care of.</span></h1>
          <p className="mt-7 max-w-xl text-pretty text-base leading-7 text-white/75 sm:text-lg">Discover verified stays and book trusted services for your time in Lagos, all in one place.</p>
          <div className="mt-10 max-w-6xl"><SearchForm /></div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-20 sm:px-8">
        <div className="mb-9 flex items-end justify-between gap-6">
          <div><p className="text-sm font-semibold text-brand">Stay your way</p><h2 className="mt-2 font-display text-4xl font-semibold tracking-tight sm:text-5xl">Featured stays</h2></div>
          <Link className="hidden items-center gap-1 text-sm font-semibold text-brand hover:text-brand-dark sm:flex" href="/stays">View all <Icon className="size-4" name="arrow" /></Link>
        </div>
        {listings.length ? <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">{listings.map((listing) => <ListingCard listing={listing} key={listing.id} />)}</div> : <EmptyState title="Stays are being prepared" message="The listing service is unavailable right now. Please try again shortly." />}
      </section>

      <section className="bg-brand-soft/65 py-20">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:items-end">
            <div><p className="text-sm font-semibold text-brand">Travel support</p><h2 className="mt-2 text-balance font-display text-4xl font-semibold tracking-tight sm:text-5xl">The details around your stay matter too.</h2><p className="mt-5 max-w-md leading-7 text-muted">Arrange airport pickup, a private driver, a chef, or personal security through vetted providers.</p><Link className="mt-7 inline-flex rounded-xl bg-ink px-5 py-3 text-sm font-semibold text-white hover:bg-brand-dark" href="/services">Explore services</Link></div>
            <div className="grid gap-3 sm:grid-cols-2">
              {providers.length ? providers.map((provider) => <article className="rounded-2xl bg-white p-6" key={provider.id}><span className="text-3xl" aria-hidden="true">{provider.categoryEmoji}</span><h3 className="mt-5 font-semibold">{provider.name}</h3><p className="mt-2 text-sm text-muted">{provider.categoryName} · {provider.areas.join(', ')}</p></article>) : <p className="text-muted">Service providers will appear here when the API is available.</p>}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-20 sm:px-8" id="how-it-works">
        <div className="max-w-xl"><p className="text-sm font-semibold text-brand">A clearer way to book</p><h2 className="mt-2 font-display text-4xl font-semibold tracking-tight sm:text-5xl">Three steps. No guesswork.</h2></div>
        <ol className="mt-12 grid gap-8 md:grid-cols-3">
          {[
            ['01', 'Find your stay', 'Search by area, dates and guest count. Every public listing has passed Lewura review.'],
            ['02', 'Book with clarity', 'See pricing and house details before you pay. The server calculates the final amount.'],
            ['03', 'Arrive prepared', 'Manage the booking and any travel services from your account.'],
          ].map(([number, title, copy]) => <li className="border-t border-line pt-6" key={number}><span className="font-mono text-sm text-brand">{number}</span><h3 className="mt-7 text-xl font-semibold">{title}</h3><p className="mt-3 max-w-sm text-sm leading-6 text-muted">{copy}</p></li>)}
        </ol>
      </section>
    </>
  );
}
