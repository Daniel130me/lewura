"use client";

import { type FormEvent, useEffect, useMemo, useState } from "react";
import { ListingCard } from "@/components/listing-card";
import { PrototypeListingCard } from "@/components/prototype-listing-card";
import { PrototypeIcon } from "@/components/prototype-icon";
import { useHomeSearch } from "@/components/home-search-context";
import {
  additionalListings,
  type PrototypeListing,
} from "@/lib/prototype-content";
import type { ListingSummary } from "@/lib/types";

const DISCOVERY_ROWS = [
  {
    title: "Available in Lekki",
    copy: "Contemporary apartments, leisure stays and easy access to popular destinations.",
    area: "Lekki",
  },
  {
    title: "Available in Victoria Island",
    copy: "Convenient stays for business, dining and city life.",
    area: "Victoria Island",
  },
  {
    title: "Available in Ikeja",
    copy: "Practical stays for business, events and mainland travel.",
    area: "Ikeja",
  },
] as const;

const PROPERTY_TYPES = [
  "Apartment",
  "Penthouse",
  "Villa",
  "Studio",
  "Townhouse",
  "Loft",
] as const;
const AMENITIES = [
  "Wi-Fi",
  "Air conditioning",
  "Kitchen",
  "Parking",
  "Power backup",
  "Balcony",
  "Workspace",
  "Pool",
  "Elevator",
  "Security",
  "TV",
  "PS5",
  "Washing machine",
] as const;

type HomeFilters = {
  propertyType: string;
  bedrooms: number;
  maxPrice: number;
  sort: "recommended" | "low" | "high";
  amenities: string[];
  verifiedOnly: boolean;
};

const DEFAULT_FILTERS: HomeFilters = {
  propertyType: "",
  bedrooms: 0,
  maxPrice: 0,
  sort: "recommended",
  amenities: [],
  verifiedOnly: true,
};

function inferPropertyType(title: string): string {
  return (
    PROPERTY_TYPES.find((type) =>
      title.toLowerCase().includes(type.toLowerCase()),
    ) ?? "Apartment"
  );
}

function bedroomMatches(value: number, filter: number): boolean {
  return !filter || (filter === 4 ? value >= 4 : value === filter);
}

function matchesLocation(value: string, location: string): boolean {
  if (!location || /^anywhere in lagos$/i.test(location)) return true;
  return value.toLowerCase().includes(location.toLowerCase());
}

export function HomeListings({
  backendListings,
  fallbackListings,
}: {
  backendListings: ListingSummary[];
  fallbackListings: PrototypeListing[];
}) {
  const search = useHomeSearch();
  const [filters, setFilters] = useState<HomeFilters>(DEFAULT_FILTERS);
  const [draftFilters, setDraftFilters] =
    useState<HomeFilters>(DEFAULT_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const baseListings = backendListings.length
    ? backendListings
    : fallbackListings;
  const guestCount = search.guests.adults + search.guests.children;

  const filteredBackend = useMemo(() => {
    const rows = backendListings.filter(
      (listing) =>
        matchesLocation(`${listing.city} ${listing.title}`, search.location) &&
        listing.maxGuests >= guestCount &&
        (!filters.propertyType ||
          listing.propertyType === filters.propertyType) &&
        bedroomMatches(listing.bedrooms, filters.bedrooms) &&
        (!filters.maxPrice || listing.pricePerNight <= filters.maxPrice) &&
        (!filters.verifiedOnly || listing.host.verified) &&
        filters.amenities.every((amenity) =>
          listing.amenities.includes(amenity),
        ),
    );
    return rows.sort((left, right) =>
      filters.sort === "low"
        ? left.pricePerNight - right.pricePerNight
        : filters.sort === "high"
          ? right.pricePerNight - left.pricePerNight
          : 0,
    );
  }, [backendListings, filters, guestCount, search.location]);
  const filteredPrototypeListings = useMemo(() => {
    // The API supplies the featured cards. The prototype-only discovery rows
    // still participate in searches so the converted UI keeps the same result
    // set as the original page without duplicating the featured fallbacks.
    const prototypeSource = backendListings.length
      ? additionalListings
      : [...fallbackListings, ...additionalListings];
    const rows = prototypeSource.filter(
      (listing) =>
        matchesLocation(`${listing.area} ${listing.title}`, search.location) &&
        listing.guests >= guestCount &&
        (!filters.propertyType ||
          inferPropertyType(listing.title) === filters.propertyType) &&
        bedroomMatches(listing.bedrooms, filters.bedrooms) &&
        (!filters.maxPrice || listing.price <= filters.maxPrice),
    );
    return rows.sort((left, right) =>
      filters.sort === "low"
        ? left.price - right.price
        : filters.sort === "high"
          ? right.price - left.price
          : 0,
    );
  }, [
    backendListings.length,
    fallbackListings,
    filters,
    guestCount,
    search.location,
  ]);
  const filterCount =
    Number(Boolean(filters.propertyType)) +
    Number(Boolean(filters.bedrooms)) +
    Number(Boolean(filters.maxPrice)) +
    Number(filters.sort !== "recommended") +
    filters.amenities.length +
    Number(!filters.verifiedOnly);
  const showingSearch =
    (search.submitted && search.mode === "stays") || filterCount > 0;
  const resultCount = filteredBackend.length + filteredPrototypeListings.length;

  useEffect(() => {
    if (!filtersOpen) return;
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setFiltersOpen(false);
    }
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [filtersOpen]);

  function openFilters() {
    setDraftFilters(filters);
    setFiltersOpen(true);
  }

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFilters(draftFilters);
    setFiltersOpen(false);
    requestAnimationFrame(() =>
      document.getElementById("stays")?.scrollIntoView({ behavior: "smooth" }),
    );
  }

  function resetFilters() {
    setDraftFilters(DEFAULT_FILTERS);
    setFilters(DEFAULT_FILTERS);
    setFiltersOpen(false);
  }

  return (
    <>
      <section className="w" id="stays">
        <div className="sh">
          <div>
            <h2>
              {showingSearch
                ? `${resultCount} ${resultCount === 1 ? "stay" : "stays"} found${search.location && !/^anywhere/i.test(search.location) ? ` in ${search.location}` : ""}`
                : "Featured stays"}
            </h2>
            <p className="mut">
              Thoughtfully selected spaces for your next visit
            </p>
          </div>
          {showingSearch ? (
            <button
              className="lk"
              onClick={() => {
                search.clearSearch();
                setFilters(DEFAULT_FILTERS);
              }}
              type="button"
            >
              Clear search ✕
            </button>
          ) : null}
        </div>
        <div className="rbar">
          <button className="btn ghost sm2" onClick={openFilters} type="button">
            <PrototypeIcon name="filter" size={16} /> Filters
            {filterCount ? ` (${filterCount})` : ""}
          </button>
          <button
            aria-pressed={filters.verifiedOnly}
            className={`chip ${filters.verifiedOnly ? "cok" : "cnu"} fch`}
            onClick={() =>
              setFilters((current) => ({
                ...current,
                verifiedOnly: !current.verifiedOnly,
              }))
            }
            type="button"
          >
            <PrototypeIcon
              name={filters.verifiedOnly ? "check" : "filter"}
              size={12}
            />{" "}
            Verified properties only
          </button>
          {filters.maxPrice ? (
            <button
              className="chip cnu fch"
              onClick={() =>
                setFilters((current) => ({ ...current, maxPrice: 0 }))
              }
              type="button"
            >
              Up to ₦{filters.maxPrice.toLocaleString("en-NG")} ✕
            </button>
          ) : null}
          {filters.propertyType ? (
            <button
              className="chip cnu fch"
              onClick={() =>
                setFilters((current) => ({ ...current, propertyType: "" }))
              }
              type="button"
            >
              {filters.propertyType} ✕
            </button>
          ) : null}
          {filters.bedrooms ? (
            <button
              className="chip cnu fch"
              onClick={() =>
                setFilters((current) => ({ ...current, bedrooms: 0 }))
              }
              type="button"
            >
              {filters.bedrooms === 4
                ? "4+ bedrooms"
                : `${filters.bedrooms} bedroom${filters.bedrooms > 1 ? "s" : ""}`}{" "}
              ✕
            </button>
          ) : null}
        </div>
        <div className="gr" id="fg">
          {showingSearch ? (
            resultCount ? (
              <>
                {filteredBackend.map((listing) => (
                  <ListingCard listing={listing} key={`api-${listing.id}`} />
                ))}
                {filteredPrototypeListings.map((listing) => (
                  <PrototypeListingCard
                    listing={listing}
                    key={`prototype-${listing.id}`}
                  />
                ))}
              </>
            ) : (
              <p className="mut">
                No stays match yet — try another area or fewer guests.
              </p>
            )
          ) : backendListings.length ? (
            backendListings.map((listing) => (
              <ListingCard listing={listing} key={listing.id} />
            ))
          ) : (
            (baseListings as PrototypeListing[]).map((listing) => (
              <PrototypeListingCard listing={listing} key={listing.id} />
            ))
          )}
        </div>
      </section>

      {!showingSearch ? (
        <div id="rows">
          {DISCOVERY_ROWS.map((row) => {
            const listings = additionalListings.filter(
              (listing) => listing.area === row.area,
            );
            return (
              <section className="w" key={row.area}>
                <div className="sh">
                  <div>
                    <h2>{row.title}</h2>
                    <p className="mut">{row.copy}</p>
                  </div>
                  <button
                    className="va"
                    onClick={() => {
                      search.submitSearch({
                        mode: "stays",
                        location: row.area,
                        checkIn: null,
                        checkOut: null,
                        guests: {
                          adults: 2,
                          children: 0,
                          pets: 0,
                        },
                      });
                      document
                        .getElementById("stays")
                        ?.scrollIntoView({ behavior: "smooth" });
                    }}
                    type="button"
                  >
                    View all
                  </button>
                </div>
                <div className="sc">
                  {listings.map((listing) => (
                    <PrototypeListingCard listing={listing} key={listing.id} />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      ) : null}

      {filtersOpen ? (
        <div
          className="ov on"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setFiltersOpen(false);
          }}
          role="presentation"
        >
          <div
            className="md"
            role="dialog"
            aria-modal="true"
            aria-labelledby="filters-title"
          >
            <button
              className="x"
              aria-label="Close"
              onClick={() => setFiltersOpen(false)}
              type="button"
            >
              ✕
            </button>
            <h2 id="filters-title">Filters</h2>
            <form className="fm home-filter-form" onSubmit={applyFilters}>
              <label className="f">
                Property type
                <select
                  value={draftFilters.propertyType}
                  onChange={(event) =>
                    setDraftFilters((current) => ({
                      ...current,
                      propertyType: event.target.value,
                    }))
                  }
                >
                  <option value="">Any</option>
                  {PROPERTY_TYPES.map((type) => (
                    <option key={type}>{type}</option>
                  ))}
                </select>
                <em />
              </label>
              <label className="f">
                Bedrooms
                <select
                  value={draftFilters.bedrooms}
                  onChange={(event) =>
                    setDraftFilters((current) => ({
                      ...current,
                      bedrooms: Number(event.target.value),
                    }))
                  }
                >
                  <option value="0">Any</option>
                  <option value="1">1</option>
                  <option value="2">2</option>
                  <option value="3">3</option>
                  <option value="4">4+</option>
                </select>
                <em />
              </label>
              <label className="f">
                Max price per night (₦)
                <input
                  min="0"
                  step="5000"
                  type="number"
                  value={draftFilters.maxPrice || ""}
                  placeholder="Any"
                  onChange={(event) =>
                    setDraftFilters((current) => ({
                      ...current,
                      maxPrice: Math.max(0, Number(event.target.value) || 0),
                    }))
                  }
                />
                <em />
              </label>
              <label className="f">
                Sort by
                <select
                  value={draftFilters.sort}
                  onChange={(event) =>
                    setDraftFilters((current) => ({
                      ...current,
                      sort: event.target.value as HomeFilters["sort"],
                    }))
                  }
                >
                  <option value="recommended">Recommended</option>
                  <option value="low">Price: low to high</option>
                  <option value="high">Price: high to low</option>
                </select>
                <em />
              </label>
              <fieldset className="amf">
                <legend>Amenities</legend>
                {AMENITIES.map((amenity) => (
                  <label className="ackl" key={amenity}>
                    <input
                      checked={draftFilters.amenities.includes(amenity)}
                      onChange={(event) =>
                        setDraftFilters((current) => ({
                          ...current,
                          amenities: event.target.checked
                            ? [...current.amenities, amenity]
                            : current.amenities.filter(
                                (item) => item !== amenity,
                              ),
                        }))
                      }
                      type="checkbox"
                    />{" "}
                    {amenity}
                  </label>
                ))}
              </fieldset>
              <label className="ackl">
                <input
                  checked={draftFilters.verifiedOnly}
                  onChange={(event) =>
                    setDraftFilters((current) => ({
                      ...current,
                      verifiedOnly: event.target.checked,
                    }))
                  }
                  type="checkbox"
                />{" "}
                Verified properties only
              </label>
              <p className="mut sm">
                Turn this off to also see properties still being verified. They
                cannot be booked until verification is complete.
              </p>
              <div className="rowb">
                <button className="btn" type="submit">
                  Show results
                </button>
                <button
                  className="btn ghost"
                  onClick={resetFilters}
                  type="button"
                >
                  Reset
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
