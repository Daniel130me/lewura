import type { Metadata } from 'next';
import { EmptyState } from '@/components/empty-state';
import { formatNaira } from '@/components/listing-card';
import { ServiceBookingForm } from '@/components/service-booking-form';
import { getProviders } from '@/lib/api';

export const metadata: Metadata = { title: 'Trusted travel services', description: 'Book airport transfers, drivers, chefs and personal security in Lagos.', alternates: { canonical: '/services' } };

export default async function ServicesPage() {
  const result = await getProviders().catch(() => ({ items: [], total: 0 }));
  return (
    <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8">
      <div className="max-w-3xl"><p className="text-sm font-semibold text-brand">Trusted local support</p><h1 className="mt-2 text-balance font-display text-5xl font-semibold tracking-tight sm:text-6xl">Plan more than the stay.</h1><p className="mt-5 max-w-2xl leading-7 text-muted">Book practical support for your Lagos trip from providers reviewed by Lewura.</p></div>
      {result.items.length ? <div className="mt-14 grid gap-5 md:grid-cols-2">{result.items.map((provider) => <article className="grid gap-6 rounded-3xl bg-white p-6 shadow-sm sm:grid-cols-[1fr_auto] sm:p-8" key={provider.id}><div><span className="text-4xl" aria-hidden="true">{provider.categoryEmoji}</span><p className="mt-5 text-xs font-bold uppercase tracking-[0.14em] text-brand">{provider.categoryName}</p><h2 className="mt-2 text-2xl font-semibold">{provider.name}</h2><p className="mt-3 text-sm text-muted">Available {provider.opens}–{provider.closes} · {provider.areas.join(', ')}</p><p className="mt-5 font-semibold">{provider.price === null ? 'Quote on request' : `${formatNaira(provider.price)} / ${provider.unit}`}</p></div><div className="self-end"><ServiceBookingForm provider={provider} /></div></article>)}</div> : <div className="mt-14"><EmptyState title="Services are temporarily unavailable" message="Please try again shortly." /></div>}
    </div>
  );
}
