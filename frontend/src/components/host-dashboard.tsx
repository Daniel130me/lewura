'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { EmptyState } from '@/components/empty-state';
import { formatNaira } from '@/components/listing-card';
import { browserApi } from '@/lib/browser-api';
import type { HostOverview } from '@/lib/types';

type HostListing = { id: string; title: string; city: string; status: string; pricePerNight: number; cover: string | null; photoCount: number; createdAt: string };

export function HostDashboard() {
  const router = useRouter();
  const [overview, setOverview] = useState<HostOverview | null>(null);
  const [listings, setListings] = useState<HostListing[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([browserApi<HostOverview>('/api/host/overview'), browserApi<{ items: HostListing[] }>('/api/host/listings')])
      .then(([summary, result]) => { setOverview(summary); setListings(result.items); })
      .catch((caught: unknown) => {
        if (typeof caught === 'object' && caught && 'status' in caught && caught.status === 401) router.replace('/login?next=/host');
        else setError(caught instanceof Error ? caught.message : 'Could not load the host dashboard.');
      });
  }, [router]);

  if (error) return <EmptyState title="Dashboard unavailable" message={error} />;
  if (!overview) return <div className="grid gap-4 md:grid-cols-3">{[1, 2, 3].map((item) => <div className="h-32 animate-pulse rounded-2xl bg-white" key={item} />)}</div>;

  const cards = [
    ['Active listings', overview.listings.active.toString()],
    ['Upcoming check-ins', overview.upcomingCheckIns.toString()],
    ['Held earnings', formatNaira(overview.heldAmount)],
  ];
  return <><div className="grid gap-4 md:grid-cols-3">{cards.map(([label, value]) => <article className="rounded-2xl bg-white p-6" key={label}><p className="text-sm text-muted">{label}</p><p className="mt-3 text-3xl font-semibold tabular-nums">{value}</p></article>)}</div><div className="mt-12 flex items-end justify-between gap-4"><div><h2 className="text-2xl font-semibold">Your properties</h2><p className="mt-2 text-sm text-muted">Draft, review, and live listings in one place.</p></div><Link className="rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-white hover:bg-brand-dark" href="/host/new">Add a property</Link></div>{listings.length ? <div className="mt-6 grid gap-4">{listings.map((listing) => <article className="grid gap-5 rounded-2xl bg-white p-5 sm:grid-cols-[7rem_1fr_auto] sm:items-center" key={listing.id}>{listing.cover ? <img className="aspect-square size-28 rounded-xl object-cover" src={listing.cover} alt="" /> : <div className="grid aspect-square size-28 place-items-center rounded-xl bg-brand-soft text-brand">No photo</div>}<div><p className="text-xs font-bold uppercase tracking-wider text-brand">{listing.status}</p><h3 className="mt-1 text-lg font-semibold">{listing.title}</h3><p className="mt-2 text-sm text-muted">{listing.city} · {listing.photoCount} photos</p></div><p className="font-semibold">{formatNaira(listing.pricePerNight)}<span className="text-xs font-normal text-muted"> / night</span></p></article>)}</div> : <div className="mt-6"><EmptyState title="No properties yet" message="Create a draft, add your property details and upload verification evidence." actionHref="/host/new" actionLabel="Create your first listing" /></div>}</>;
}
