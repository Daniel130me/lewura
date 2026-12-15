import { Icon } from "@/components/icons";
import { cities } from "@/lib/site";

export function SearchForm({ compact = false }: { compact?: boolean }) {
  return (
    <form
      action="/stays"
      className={`grid w-full min-w-0 overflow-hidden border border-line bg-white/90 p-1.5 text-left shadow-soft backdrop-blur-md [&>*]:min-w-0 ${compact ? "rounded-2xl md:grid-cols-[1fr_1fr_1fr_auto]" : "rounded-3xl md:grid-cols-[1.35fr_1fr_1fr_0.9fr_auto] md:rounded-full"}`}
    >
      <label className="min-w-0 rounded-2xl px-5 py-2.5 transition-colors focus-within:bg-brand-soft/70 md:py-1.5">
        <span className="block text-[0.68rem] font-extrabold">Where</span>
        <select
          className="mt-0.5 w-full min-w-0 truncate bg-transparent text-[0.8rem] text-muted outline-none"
          name="city"
          defaultValue=""
        >
          <option value="">Lekki, Victoria Island, Ikeja...</option>
          {cities.map((city) => (
            <option value={city} key={city}>
              {city}
            </option>
          ))}
        </select>
      </label>
      <label className="rounded-2xl px-5 py-2.5 transition-colors focus-within:bg-brand-soft/70 md:py-1.5">
        <span className="block text-[0.68rem] font-extrabold">Check-in</span>
        <input
          className="mt-0.5 w-full bg-transparent text-[0.8rem] text-muted outline-none"
          name="checkIn"
          type="date"
          aria-label="Check-in date"
        />
      </label>
      <label className="rounded-2xl px-5 py-2.5 transition-colors focus-within:bg-brand-soft/70 md:py-1.5">
        <span className="block text-[0.68rem] font-extrabold">Check-out</span>
        <input
          className="mt-0.5 w-full bg-transparent text-[0.8rem] text-muted outline-none"
          name="checkOut"
          type="date"
          aria-label="Check-out date"
        />
      </label>
      {!compact ? (
        <label className="rounded-2xl px-5 py-2.5 transition-colors focus-within:bg-brand-soft/70 md:py-1.5">
          <span className="block text-[0.68rem] font-extrabold">Guests</span>
          <select
            className="mt-0.5 w-full bg-transparent text-[0.8rem] text-muted outline-none"
            name="guests"
            defaultValue="2"
          >
            {Array.from({ length: 8 }, (_, index) => index + 1).map((count) => (
              <option value={count} key={count}>
                {count} guest{count === 1 ? "" : "s"}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <button
        className="flex min-h-12 items-center justify-center gap-2 rounded-full bg-brand px-6 text-sm font-bold text-white transition hover:bg-brand-dark active:scale-[0.98]"
        type="submit"
      >
        <Icon className="size-4" name="search" /> Search
      </button>
    </form>
  );
}
