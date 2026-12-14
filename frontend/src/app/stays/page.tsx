import type { Metadata } from 'next';
import { EmptyState } from '@/components/empty-state';
import { ListingCard } from '@/components/listing-card';
import { SearchForm } from '@/components/search-form';
import { getListings } from '@/lib/api';

export const metadata: Metadata = {
  title: 'Verified stays in Lagos',
  description: 'Browse verified short-let apartments, villas and homes in Lekki, Victoria Island and Ikeja.',
  alternates: { canonical: '/stays' },
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function StaysPage({ searchParams }: { searchParams: SearchParams }) {
  const raw = await searchParams;
  const params = new URLSearchParams();
  for (const key of ['city', 'checkIn', 'checkOut', 'guests', 'sort']) {
    const value = raw[key];
    if (typeof value === 'string' && value) params.set(key, value);
  }
  params.set('limit', '24');

  const result = await getListings(`?${params.toString()}`).catch(() => ({ items: [], total: 0 }));
  return (
    <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8">
      <div className="max-w-3xl"><p className="text-sm font-semibold text-brand">Verified places to stay</p><h1 className="mt-2 text-balance font-display text-5xl font-semibold tracking-tight sm:text-6xl">Find your space in Lagos.</h1><p className="mt-5 leading-7 text-muted">Search considered homes with transparent nightly pricing and essential details upfront.</p></div>
      <div className="mt-10"><SearchForm compact /></div>
      <div className="mb-8 mt-14 flex items-center justify-between"><h2 className="text-xl font-semibold">{result.total} {result.total === 1 ? 'stay' : 'stays'}</h2><form><select className="rounded-xl border border-line bg-white px-4 py-2.5 text-sm" defaultValue={typeof raw.sort === 'string' ? raw.sort : 'featured'} name="sort"><option value="featured">Recommended</option><option value="newest">Newest</option><option value="price_asc">Lowest price</option><option value="price_desc">Highest price</option><option value="rating">Top rated</option></select></form></div>
      {result.items.length ? <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">{result.items.map((listing) => <ListingCard listing={listing} key={listing.id} />)}</div> : <EmptyState title="No stays found" message="Try a different Lagos area, date range, or guest count." actionHref="/stays" actionLabel="Clear filters" />}
    </div>
  );
}
