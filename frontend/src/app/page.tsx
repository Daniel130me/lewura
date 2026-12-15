import Link from 'next/link';
import { EmptyState } from '@/components/empty-state';
import { Icon } from '@/components/icons';
import { ListingCard } from '@/components/listing-card';
import { SearchForm } from '@/components/search-form';
import { getListings, getProviders } from '@/lib/api';

const categories = [
  { label: 'Stays', description: 'Apartments, villas & more', icon: 'home', href: '/stays' },
  { label: 'Transport', description: 'Airport pickup & car hire', icon: 'car', href: '/services' },
  { label: 'Security', description: 'Personal & event security', icon: 'shield', href: '/services' },
  { label: 'Private Chef', description: 'Meals & catering', icon: 'chef', href: '/services' },
  { label: 'Experiences', description: 'Tours, events & more', icon: 'sparkles', href: '/services' },
  { label: 'Airport Pickup', description: 'Meet & greet on arrival', icon: 'plane', href: '/services' },
  { label: 'Car Hire', description: 'With or without driver', icon: 'key', href: '/services' },
] as const;

const neighbourhoods = [
  { name: 'Lekki', description: 'Modern stays, leisure spots, great restaurants.', image: 'https://images.unsplash.com/photo-1648023200201-8fcede127835?auto=format&fit=crop&w=900&q=75' },
  { name: 'Victoria Island', description: 'Business, dining and city life.', image: 'https://images.unsplash.com/photo-1593717191400-84f38ee95485?auto=format&fit=crop&w=900&q=75' },
  { name: 'Ikeja', description: 'Convenient stays for work and events.', image: 'https://images.unsplash.com/photo-1594538756542-8c88bda491c5?auto=format&fit=crop&w=900&q=75' },
] as const;

export default async function HomePage() {
  // Independent public reads run together and fail separately so one API issue does not blank the page.
  const [listingResult, providerResult] = await Promise.allSettled([getListings('?featured=true&limit=5'), getProviders()]);
  const listings = listingResult.status === 'fulfilled' ? listingResult.value.items : [];
  const providers = providerResult.status === 'fulfilled' ? providerResult.value.items.slice(0, 4) : [];

  return (
    <>
      <section className="relative isolate w-full max-w-full overflow-hidden rounded-b-[2.25rem] px-[5vw] pb-10 pt-12 text-center text-white md:pb-8 md:pt-10">
        <div className="absolute inset-0 -z-30 bg-[url('https://images.unsplash.com/photo-1618828665011-0abd973f7bb8?auto=format&fit=crop&w=1800&q=80')] bg-cover bg-center" />
        <div className="absolute inset-0 -z-20 bg-gradient-to-b from-[#120a30]/60 via-[#332075]/35 to-[#120a30]/75" />
        <div className="absolute inset-0 -z-10 bg-brand/20" />
        <h1 className="mx-auto max-w-[95vw] text-[2rem] font-extrabold leading-[1.06] tracking-[-0.04em] drop-shadow-lg sm:max-w-4xl md:text-[2.75rem]"><span className="md:hidden">More than a place to<br />stay.<br /><span className="bg-gradient-to-r from-[#f8e2a0] to-[#e2b04e] bg-clip-text text-transparent">Your whole trip, taken<br />care of.</span></span><span className="hidden md:inline">More than a place to stay.<br /><span className="bg-gradient-to-r from-[#f8e2a0] to-[#e2b04e] bg-clip-text text-transparent">Your whole trip, taken care of.</span></span></h1>
        <p className="mx-auto mt-2 w-full max-w-xl text-sm leading-6 text-white/85 md:text-[0.9rem]">Discover verified stays and book trusted services for your time in Lagos — all in one place.</p>
        <div className="mx-auto mt-5 inline-flex rounded-full border border-white/25 bg-white/15 p-1 backdrop-blur-md"><Link className="rounded-full bg-white px-6 py-2 text-sm font-semibold text-brand-dark" href="/stays">Stays</Link><Link className="rounded-full px-6 py-2 text-sm font-semibold text-white" href="/services">Services</Link></div>
        <div className="mx-auto mt-2 w-full min-w-0 max-w-[860px]"><SearchForm /></div>
        <ul className="mt-4 flex flex-wrap justify-center gap-x-7 gap-y-2 text-[0.72rem] font-medium text-white/80"><li className="flex items-center gap-1.5"><Icon className="size-3.5 text-[#f8e2a0]" name="shield" /> Every listing shows what was checked</li><li className="flex items-center gap-1.5"><Icon className="size-3.5 text-[#f8e2a0]" name="card" /> Total price shown before you pay</li><li className="flex items-center gap-1.5"><Icon className="size-3.5 text-[#f8e2a0]" name="chat" /> Support hours published before launch</li></ul>
      </section>

      <section className="overflow-x-auto py-4 [scrollbar-width:none]" aria-label="Booking categories"><div className="mx-auto flex min-w-max max-w-[1440px] justify-center px-5">{categories.map((category) => <Link className="group flex items-center gap-3 rounded-full px-4 py-2 transition hover:-translate-y-0.5 hover:bg-brand-soft" href={category.href} key={category.label}><span className="grid size-11 place-items-center rounded-full bg-brand-soft text-brand"><Icon className="size-5" name={category.icon} /></span><span className="text-left"><strong className="block text-sm">{category.label}</strong><small className="block text-[0.68rem] text-muted">{category.description}</small></span></Link>)}</div></section>

      <section className="mx-auto max-w-[1440px] px-[5vw] py-10" id="stays"><div className="mb-5 flex items-end justify-between gap-4"><div><h2 className="text-2xl font-bold tracking-[-0.03em] md:text-3xl">Featured stays</h2><p className="mt-1 text-sm text-muted">Thoughtfully selected spaces for your next visit</p></div><Link className="hidden text-sm font-bold text-brand md:inline" href="/stays">View all stays</Link></div>{listings.length ? <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">{listings.map((listing) => <ListingCard listing={listing} key={listing.id} />)}</div> : <EmptyState title="Stays are being prepared" message="The listing service is unavailable right now. Please try again shortly." />}</section>

      <section className="bg-brand-soft py-11" id="services"><div className="mx-auto grid max-w-[1440px] gap-8 px-[5vw] lg:grid-cols-[0.9fr_3fr] lg:items-center"><div><h2 className="text-3xl font-bold tracking-tight">Make your trip easier</h2><p className="my-3 text-sm text-muted">Book trusted services alongside your stay.</p><Link className="inline-flex rounded-full bg-brand px-5 py-2.5 text-sm font-bold text-white" href="/services">Browse services →</Link></div><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{providers.map((provider) => <article className="rounded-2xl border border-line bg-white p-5" key={provider.id}><span className="text-3xl" aria-hidden="true">{provider.categoryEmoji}</span><h3 className="mt-4 font-bold">{provider.categoryName}</h3><p className="mt-1 text-xs text-muted">{provider.name}</p></article>)}</div></div></section>

      <section className="mx-auto max-w-[1440px] px-[5vw] py-11" id="how-it-works"><div className="mb-6 flex flex-wrap items-end justify-between gap-4"><div><h2 className="text-3xl font-bold tracking-tight">Your trip, made simple.</h2><p className="mt-1 text-sm text-muted">Book your stay, add the services you need, and manage everything in one place.</p></div><Link className="rounded-full bg-brand px-5 py-2.5 text-sm font-bold text-white" href="/stays">Start planning</Link></div><ol className="grid gap-5 md:grid-cols-3">{[['1', 'Find your stay', 'Search by location, dates, guests and budget.'], ['2', 'Make it yours', 'Add airport pickup, transport and other available services.'], ['3', 'Travel with confidence', 'Keep your booking details and support information together.']].map(([number, title, copy]) => <li className="rounded-2xl border border-line bg-white p-6" key={number}><span className="grid size-10 place-items-center rounded-full bg-brand font-bold text-white">{number}</span><h3 className="mt-4 font-bold">{title}</h3><p className="mt-2 text-sm text-muted">{copy}</p></li>)}</ol></section>

      <section className="mx-auto max-w-[1440px] px-[5vw] py-8"><div className="mb-5"><h2 className="text-3xl font-bold tracking-tight">Find your kind of Lagos.</h2><p className="mt-1 text-sm text-muted">From business trips to weekend getaways, find the right neighbourhood.</p></div><div className="grid gap-5 md:grid-cols-3">{neighbourhoods.map((area) => <Link className="group relative isolate flex h-56 flex-col justify-end overflow-hidden rounded-[1.25rem] p-5 text-white" href={`/stays?city=${encodeURIComponent(area.name)}`} key={area.name}><img className="absolute inset-0 -z-20 size-full object-cover transition duration-700 group-hover:scale-105" src={area.image} alt="" loading="lazy" /><span className="absolute inset-0 -z-10 bg-gradient-to-t from-black/80 via-black/10 to-transparent" /><strong className="text-xl">{area.name}</strong><span className="mt-1 text-sm text-white/80">{area.description}</span></Link>)}</div></section>

      <section className="mx-auto max-w-[1440px] px-[5vw] py-10"><div className="grid gap-7 rounded-3xl bg-gradient-to-r from-brand-dark to-brand p-8 text-white lg:grid-cols-[1.1fr_2fr] lg:items-center"><div><h2 className="text-2xl font-bold">A better stay begins with trust.</h2><p className="mt-2 text-sm text-white/80">Clear fees, verified listings and support within reach.</p></div><ul className="grid gap-4 text-sm font-semibold md:grid-cols-3"><li className="flex gap-2"><Icon className="size-5" name="shield" /> Verified properties and providers</li><li className="flex gap-2"><Icon className="size-5" name="card" /> Secure, transparent payments</li><li className="flex gap-2"><Icon className="size-5" name="chat" /> Support when you need it</li></ul></div></section>
    </>
  );
}
