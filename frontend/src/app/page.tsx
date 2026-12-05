"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight, BedDouble, CarFront, ChefHat, CircleCheck, MapPin,
  Search, ShieldCheck, Sparkles, Star, Users,
} from "lucide-react";
import { apiFetch } from "@/lib/api/client";
import type { ListingSummary } from "@/lib/api/types";
import { CITIES, SERVICE_CATEGORIES } from "@/lib/constants";
import { EmptyState } from "@/components/empty-state";
import { ListingCard } from "@/components/listing-card";
import { SectionTitle } from "@/components/section-title";

export default function HomePage() {
  const router = useRouter();
  const [listings, setListings] = useState<ListingSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [location, setLocation] = useState("");
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [guests, setGuests] = useState("2");

  async function loadListings(query = "", filters?: URLSearchParams) {
    setIsLoading(true);
    setLoadError("");
    try {
      const params = new URLSearchParams({ type: "STAY", limit: "12", sort: "featured" });
      const cityFilter = filters?.get("city") || "";
      if (cityFilter && CITIES.includes(cityFilter as (typeof CITIES)[number])) {
        params.set("city", cityFilter);
      } else if (query) {
        params.set("q", query);
      }
      if (filters?.get("checkIn")) params.set("checkIn", filters.get("checkIn") || "");
      if (filters?.get("checkOut")) params.set("checkOut", filters.get("checkOut") || "");
      if (filters?.get("guests")) params.set("guests", filters.get("guests") || "");
      const result = await apiFetch<{ items: ListingSummary[] }>("/api/listings?" + params.toString());
      setListings(result.items || []);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "We couldn't load the stays.");
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const search = params.get("city") || params.get("q") || "";
    setLocation(search);
    setCheckIn(params.get("checkIn") || "");
    setCheckOut(params.get("checkOut") || "");
    setGuests(params.get("guests") || "2");
    void loadListings(search, params);
  }, []);

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = new URLSearchParams();
    if (location.trim()) params.set("city", location.trim());
    if (checkIn) params.set("checkIn", checkIn);
    if (checkOut) params.set("checkOut", checkOut);
    if (guests) params.set("guests", guests);
    router.push(params.size ? "/?" + params.toString() : "/");
    void loadListings(location.trim(), params);
  }

  return (
    <>
      <section className="hero">
        <div className="container hero__content">
          <span className="hero__tag"><Sparkles size={14} /> THE LEWURA EXPERIENCE</span>
          <h1>More than a place to stay.<br /><span>Your whole trip, taken care of.</span></h1>
          <p className="hero__lead">Discover verified stays and trusted services for your time in Lagos — all in one place.</p>

          <form className="search-panel" onSubmit={handleSearch}>
            <div className="search-field">
              <label htmlFor="search-location">Where</label>
              <input id="search-location" list="lagos-areas" placeholder="Search Lekki, Ikeja..." value={location} onChange={(event) => setLocation(event.target.value)} />
              <datalist id="lagos-areas">
                {CITIES.map((city) => <option value={city} key={city} />)}
              </datalist>
            </div>
            <div className="search-field">
              <label htmlFor="check-in">Check-in</label>
              <input id="check-in" type="date" value={checkIn} min={new Date().toISOString().slice(0, 10)} onChange={(event) => setCheckIn(event.target.value)} />
            </div>
            <div className="search-field">
              <label htmlFor="check-out">Check-out</label>
              <input id="check-out" type="date" value={checkOut} min={checkIn || new Date().toISOString().slice(0, 10)} onChange={(event) => setCheckOut(event.target.value)} />
            </div>
            <div className="search-field">
              <label htmlFor="guest-count">Guests</label>
              <select id="guest-count" value={guests} onChange={(event) => setGuests(event.target.value)}>
                {[1, 2, 3, 4, 5, 6, 7, 8].map((count) => <option key={count} value={count}>{count} guest{count > 1 ? "s" : ""}</option>)}
              </select>
            </div>
            <button className="btn" type="submit"><Search size={17} /> Search stays</button>
          </form>

          <div className="trust-strip">
            <span className="trust-item"><ShieldCheck size={15} /> Verification details shown</span>
            <span className="trust-item"><CircleCheck size={15} /> Total price before payment</span>
            <span className="trust-item"><Users size={15} /> Guest support in one place</span>
          </div>
        </div>
      </section>

      <section className="page-section">
        <div className="container">
          <SectionTitle eyebrow="Explore Lagos" title="What are you looking for?" description="Find the stay or service that makes your time in Lagos easier." />
          <div className="category-grid">
            <Link href="/?type=STAY" className="category-card"><span className="category-card__icon"><BedDouble size={22} /></span><strong>Stays</strong><span>Apartments, villas & more</span></Link>
            <Link href="/services?category=0" className="category-card"><span className="category-card__icon"><CarFront size={22} /></span><strong>Transport</strong><span>Airport pickup & car hire</span></Link>
            <Link href="/services?category=2" className="category-card"><span className="category-card__icon"><ShieldCheck size={22} /></span><strong>Security</strong><span>Personal & event security</span></Link>
            <Link href="/services?category=3" className="category-card"><span className="category-card__icon"><ChefHat size={22} /></span><strong>Private chef</strong><span>Meals & catering</span></Link>
            <Link href="/services?category=0" className="category-card"><span className="category-card__icon"><CarFront size={22} /></span><strong>Airport pickup</strong><span>Meet & greet on arrival</span></Link>
            <Link href="/services?category=1" className="category-card"><span className="category-card__icon"><Sparkles size={22} /></span><strong>Car hire</strong><span>With or without driver</span></Link>
          </div>
        </div>
      </section>

      <section className="page-section page-section--soft" id="stays">
        <div className="container">
          <SectionTitle
            eyebrow="Find your stay"
            title="Featured stays"
            description="Thoughtfully selected spaces for your next visit."
            action={<Link className="text-link" href="/?sort=featured">Explore all stays <ArrowRight size={15} /></Link>}
          />
          {isLoading ? (
            <div className="listing-grid">
              {[1, 2, 3].map((item) => <div className="skeleton skeleton--card" key={item} />)}
            </div>
          ) : loadError ? (
            <EmptyState title="Stays are taking a little longer to load" description={loadError} action={<button className="btn" type="button" onClick={() => void loadListings()}>Try again</button>} />
          ) : listings.length ? (
            <div className="listing-grid">
              {listings.slice(0, 6).map((listing) => <ListingCard listing={listing} key={listing.id} />)}
            </div>
          ) : (
            <EmptyState title="New stays are on their way" description="There are no published stays matching this search yet. Try another area or check back soon." />
          )}
        </div>
      </section>

      <section className="page-section">
        <div className="container">
          <SectionTitle eyebrow="Make the trip easier" title="Book trusted services alongside your stay" description="Arrange the important details before you arrive." />
          <div className="service-grid">
            {SERVICE_CATEGORIES.map((category) => (
              <Link href="/services" className="service-card" key={category.name}>
                <div className="service-card__image">{category.emoji}</div>
                <div className="service-card__body">
                  <h3>{category.name}</h3>
                  <p>{category.description}</p>
                  <span className="text-link">Explore services <ArrowRight size={14} /></span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="page-section" id="how-it-works">
        <div className="container">
          <SectionTitle eyebrow="Simple from start to finish" title="Your trip, made simple" description="Book your stay, add the services you need, and manage everything in one place." />
          <div className="steps-grid">
            <article className="step-card"><span className="step-card__number">1</span><h3>Find your stay</h3><p>Search by location, dates, guests and budget.</p></article>
            <article className="step-card"><span className="step-card__number">2</span><h3>Make it yours</h3><p>Add airport pickup, transport and other available services.</p></article>
            <article className="step-card"><span className="step-card__number">3</span><h3>Travel with confidence</h3><p>Keep your booking details and support information together in My Trip.</p></article>
          </div>
        </div>
      </section>

      <section className="page-section">
        <div className="container">
          <div className="feature-band">
            <div>
              <span className="eyebrow" style={{ color: "#c9baff" }}>PARTNER WITH LEWURA</span>
              <h2>Turn what you offer into someone's next great experience.</h2>
              <p>Whether you manage beautiful apartments, provide airport transfers or deliver exceptional concierge services, Lewura helps you connect with guests looking for trusted providers.</p>
              <Link className="btn btn--light" href="/host">Become a provider <ArrowRight size={16} /></Link>
            </div>
            <div className="feature-band__image" role="img" aria-label="Beautiful modern Lagos accommodation" />
          </div>
        </div>
      </section>
    </>
  );
}
