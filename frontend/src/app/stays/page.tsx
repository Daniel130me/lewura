import type { Metadata } from "next";
import Link from "next/link";
import { ListingCard } from "@/components/listing-card";
import { PrototypeIcon } from "@/components/prototype-icon";
import { getListings } from "@/lib/api";

export const metadata: Metadata = {
  title: "Verified stays in Lagos",
  description:
    "Browse verified short-let apartments, villas and homes in Lekki, Victoria Island and Ikeja.",
  alternates: { canonical: "/stays" },
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function StaysPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const raw = await searchParams;
  const params = new URLSearchParams();

  // Only forward the public filters understood by the existing backend.
  for (const key of ["city", "checkIn", "checkOut", "guests", "sort"]) {
    const value = raw[key];
    if (typeof value === "string" && value) params.set(key, value);
  }
  params.set("limit", "24");

  const result = await getListings(`?${params.toString()}`).catch(() => ({
    items: [],
    total: 0,
  }));

  return (
    <div className="pw stays-page">
      <p className="mut sm bc">
        <Link href="/">Home</Link> / Stays
      </p>
      <div className="sh stays-heading">
        <div>
          <h1 className="h1s">Stays</h1>
          <p className="mut">
            Find verified places with the details you need before booking.
          </p>
        </div>
      </div>
      <form className="sb stays-search" action="/stays">
        <div className="sg">
          <label htmlFor="stays-city">Where</label>
          <input
            id="stays-city"
            name="city"
            defaultValue={typeof raw.city === "string" ? raw.city : ""}
            placeholder="Lekki, Victoria Island, Ikeja..."
          />
        </div>
        <div className="sg">
          <label htmlFor="stays-check-in">Check-in</label>
          <input
            id="stays-check-in"
            name="checkIn"
            type="date"
            defaultValue={typeof raw.checkIn === "string" ? raw.checkIn : ""}
          />
        </div>
        <div className="sg">
          <label htmlFor="stays-check-out">Check-out</label>
          <input
            id="stays-check-out"
            name="checkOut"
            type="date"
            defaultValue={typeof raw.checkOut === "string" ? raw.checkOut : ""}
          />
        </div>
        <div className="sg">
          <label htmlFor="stays-guests">Guests</label>
          <input
            id="stays-guests"
            name="guests"
            type="number"
            min="1"
            defaultValue={typeof raw.guests === "string" ? raw.guests : "2"}
          />
        </div>
        <button className="go" type="submit">
          <PrototypeIcon name="search" size={18} /> Search
        </button>
      </form>
      <div className="sh stays-results-heading">
        <div>
          <h2>
            {result.total} stay{result.total === 1 ? "" : "s"} found
          </h2>
        </div>
        <form action="/stays">
          <select
            className="prototype-select"
            defaultValue={typeof raw.sort === "string" ? raw.sort : "featured"}
            name="sort"
          >
            <option value="featured">Recommended</option>
            <option value="newest">Newest</option>
            <option value="price_asc">Price: low to high</option>
            <option value="price_desc">Price: high to low</option>
            <option value="rating">Top rated</option>
          </select>
        </form>
      </div>
      <div className="rbar">
        <Link className="btn ghost sm2" href="/stays">
          <PrototypeIcon name="filter" size={16} /> Filters
        </Link>
        <span className="chip cok fch">
          <PrototypeIcon name="check" size={12} /> Verified properties only
        </span>
      </div>
      {result.items.length ? (
        <div className="gr stays-grid">
          {result.items.map((listing) => (
            <ListingCard listing={listing} key={listing.id} />
          ))}
        </div>
      ) : (
        <div className="bx2 emp">
          <b>No stays match yet</b>
          <span className="mut sm">
            Try another area, date range or guest count.
          </span>
          <div>
            <Link className="btn ghost" href="/stays">
              Clear filters
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
