import { cities } from '@/lib/site';

export function SearchForm({ compact = false }: { compact?: boolean }) {
  return (
    <form action="/stays" className={`grid gap-2 rounded-2xl bg-white p-2 shadow-soft ${compact ? 'md:grid-cols-[1fr_1fr_1fr_auto]' : 'md:grid-cols-[1.2fr_1fr_1fr_0.7fr_auto]'}`}>
      <label className="rounded-xl px-4 py-2.5 transition-colors focus-within:bg-canvas">
        <span className="block text-[0.68rem] font-bold uppercase tracking-[0.12em] text-muted">Where</span>
        <select className="mt-1 w-full bg-transparent text-sm font-medium outline-none" name="city" defaultValue="">
          <option value="">Anywhere in Lagos</option>
          {cities.map((city) => <option value={city} key={city}>{city}</option>)}
        </select>
      </label>
      <label className="rounded-xl px-4 py-2.5 transition-colors focus-within:bg-canvas">
        <span className="block text-[0.68rem] font-bold uppercase tracking-[0.12em] text-muted">Check-in</span>
        <input className="mt-1 w-full bg-transparent text-sm font-medium outline-none" name="checkIn" type="date" />
      </label>
      <label className="rounded-xl px-4 py-2.5 transition-colors focus-within:bg-canvas">
        <span className="block text-[0.68rem] font-bold uppercase tracking-[0.12em] text-muted">Check-out</span>
        <input className="mt-1 w-full bg-transparent text-sm font-medium outline-none" name="checkOut" type="date" />
      </label>
      {!compact ? <label className="rounded-xl px-4 py-2.5 transition-colors focus-within:bg-canvas">
        <span className="block text-[0.68rem] font-bold uppercase tracking-[0.12em] text-muted">Guests</span>
        <input className="mt-1 w-full bg-transparent text-sm font-medium outline-none" defaultValue="2" max="20" min="1" name="guests" type="number" />
      </label> : null}
      <button className="rounded-xl bg-brand px-6 py-3 text-sm font-semibold text-white transition hover:bg-brand-dark active:scale-[0.98]" type="submit">Search stays</button>
    </form>
  );
}
