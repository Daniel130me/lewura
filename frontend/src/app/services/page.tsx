"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CarFront, ChefHat, Clock3, MapPin, ShieldCheck } from "lucide-react";
import { apiFetch, jsonBody } from "@/lib/api/client";
import type { Provider } from "@/lib/api/types";
import { SERVICE_CATEGORIES } from "@/lib/constants";
import { useAuth } from "@/components/auth-provider";
import { EmptyState } from "@/components/empty-state";
import { SectionTitle } from "@/components/section-title";

const ICONS = [CarFront, CarFront, ShieldCheck, ChefHat];

export default function ServicesPage() {
  const router = useRouter();
  const { user } = useAuth();
  const [providers, setProviders] = useState<Provider[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("10:00");
  const [bookingId, setBookingId] = useState("");
  const [bookingError, setBookingError] = useState("");

  async function loadProviders() {
    setIsLoading(true);
    setError("");
    try {
      const current = new URLSearchParams(window.location.search);
      const filters = new URLSearchParams();
      if (current.get("category")) filters.set("cat", current.get("category") || "");
      if (current.get("area")) filters.set("area", current.get("area") || "");
      if (current.get("q")) filters.set("q", current.get("q") || "");
      const suffix = filters.toString() ? "?" + filters.toString() : "";
      const result = await apiFetch<{ items: Provider[] }>("/api/providers" + suffix);
      setProviders(result.items || []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "We couldn't load providers.");
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => { void loadProviders(); }, []);

  async function bookService(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBookingError("");
    if (!user) {
      router.push("/login?next=/services");
      return;
    }
    if (!date) {
      setBookingError("Choose the date you need this service.");
      return;
    }
    try {
      const result = await apiFetch<{ code: string }>("/api/bookings", jsonBody("POST", {
        providerId: bookingId,
        date,
        time,
      }));
      router.push("/trip?booking=" + encodeURIComponent(result.code));
    } catch (cause) {
      setBookingError(cause instanceof Error ? cause.message : "We couldn't request this service.");
    }
  }

  return (
    <div className="container page-section">
      <div className="page-heading">
        <span className="eyebrow">Services for your stay</span>
        <h1>Make your Lagos trip easier</h1>
        <p>Find local providers for transport, personal security and other services.</p>
      </div>

      {bookingError ? <div className="form-error" style={{ marginBottom: 18 }}>{bookingError}</div> : null}
      {isLoading ? <div className="skeleton skeleton--card" /> : error ? (
        <EmptyState title="Services are unavailable right now" description={error} action={<button className="btn" onClick={() => void loadProviders()} type="button">Try again</button>} />
      ) : providers.length ? (
        <>
          <SectionTitle title="Available providers" description="Choose a provider and send a booking request." />
          <div className="service-list">
            {providers.map((provider) => {
              const Icon = ICONS[provider.category] || CarFront;
              return (
                <article className="service-result" key={provider.id}>
                  <div>
                    <span className="badge">{provider.categoryEmoji} {provider.categoryName}</span>
                    <h3 className="row" style={{ marginTop: 10 }}><Icon size={20} /> {provider.name}</h3>
                    <p><MapPin size={13} /> {provider.areas.join(", ") || "Lagos"}</p>
                    <p><Clock3 size={13} /> {provider.opens} – {provider.closes}</p>
                    <strong>{provider.price === null ? "Quote on request" : "₦" + provider.price.toLocaleString("en-NG") + " / " + provider.unit}</strong>
                    <p className="small">{provider.autoConfirm ? "Instant confirmation" : "Provider confirms your request"}</p>
                  </div>
                  <button className="btn btn--outline btn--small" type="button" onClick={() => setBookingId(bookingId === provider.id ? "" : provider.id)}>
                    {bookingId === provider.id ? "Close" : "Request"}
                  </button>
                </article>
              );
            })}
          </div>
          {bookingId ? (
            <form className="panel form-stack" style={{ maxWidth: 500, marginTop: 22 }} onSubmit={bookService}>
              <h2>Request a service</h2>
              <div className="form-field"><label htmlFor="service-date">Date</label><input id="service-date" type="date" required min={new Date().toISOString().slice(0, 10)} value={date} onChange={(event) => setDate(event.target.value)} /></div>
              <div className="form-field"><label htmlFor="service-time">Preferred time</label><input id="service-time" type="time" required value={time} onChange={(event) => setTime(event.target.value)} /></div>
              <button className="btn" type="submit">Send booking request</button>
            </form>
          ) : null}
        </>
      ) : (
        <EmptyState title="No providers are listed yet" description="Our provider network is growing. Please check back soon." />
      )}

      <div className="page-section" style={{ paddingBottom: 0 }}>
        <SectionTitle eyebrow="Our service categories" title="Support beyond your accommodation" />
        <div className="category-grid">
          {SERVICE_CATEGORIES.map((category) => <div className="category-card" key={category.name}><strong style={{ fontSize: 24 }}>{category.emoji}</strong><strong>{category.name}</strong><span>{category.description}</span></div>)}
        </div>
      </div>
    </div>
  );
}
