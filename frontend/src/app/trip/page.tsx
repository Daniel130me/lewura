"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, CreditCard, Luggage, MapPin } from "lucide-react";
import { apiFetch, jsonBody } from "@/lib/api/client";
import type { Booking } from "@/lib/api/types";
import { formatDate, formatNaira } from "@/lib/format";
import { useAuth } from "@/components/auth-provider";
import { EmptyState } from "@/components/empty-state";

export default function TripPage() {
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuth();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [payingCode, setPayingCode] = useState("");

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace("/login?next=/trip");
      return;
    }
    let active = true;
    async function loadBookings() {
      try {
        const result = await apiFetch<{ items: Booking[] }>("/api/bookings/mine");
        if (active) setBookings(result.items || []);
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "We couldn't load your bookings.");
      } finally {
        if (active) setIsLoading(false);
      }
    }
    void loadBookings();
    return () => { active = false; };
  }, [authLoading, user, router]);

  async function payForBooking(code: string) {
    setError("");
    setPayingCode(code);
    try {
      const result = await apiFetch<{ paymentLink: string }>("/api/bookings/" + code + "/pay", jsonBody("POST", { method: "CARD" }));
      if (result.paymentLink) window.location.assign(result.paymentLink);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Payment could not be started.");
    } finally {
      setPayingCode("");
    }
  }

  if (authLoading || isLoading) return <div className="container page-section"><div className="skeleton skeleton--card" /></div>;

  return (
    <div className="container page-section">
      <div className="page-heading">
        <span className="eyebrow">Your travel plans</span>
        <h1>My Trip</h1>
        <p>View your stay and service bookings, payment status and travel details.</p>
      </div>
      {error ? <div className="form-error" style={{ marginBottom: 18 }}>{error}</div> : null}
      {bookings.length ? (
        <div className="stack">
          {bookings.map((booking) => (
            <article className="panel" key={booking.id}>
              <div className="spread" style={{ alignItems: "start" }}>
                <div>
                  <span className={"badge " + (booking.status === "PAID" || booking.status === "CONFIRMED" ? "badge--green" : "badge--amber")}>{booking.status.replaceAll("_", " ")}</span>
                  <h2 style={{ marginTop: 12, marginBottom: 5 }}>{booking.listing?.title || booking.provider?.name || "Your booking"}</h2>
                  <p className="small">Booking reference: <strong>{booking.code}</strong></p>
                </div>
                <strong>{formatNaira(booking.totalAmount)}</strong>
              </div>
              <div className="row" style={{ flexWrap: "wrap", gap: 18, marginTop: 12 }}>
                {booking.checkIn ? <span className="row small"><CalendarDays size={15} /> {formatDate(booking.checkIn)} – {formatDate(booking.checkOut)}</span> : null}
                {booking.listing?.city ? <span className="row small"><MapPin size={15} /> {booking.listing.city}, Lagos</span> : null}
                <span className="row small"><Luggage size={15} /> {booking.kind}</span>
              </div>
              {booking.status === "PENDING_PAYMENT" ? (
                <div style={{ marginTop: 18 }}>
                  <button className="btn" type="button" disabled={payingCode === booking.code} onClick={() => void payForBooking(booking.code)}>
                    <CreditCard size={16} /> {payingCode === booking.code ? "Starting payment..." : "Continue to payment"}
                  </button>
                  <p className="form-hint" style={{ marginTop: 8 }}>Identity verification may be required before payment can proceed.</p>
                </div>
              ) : null}
            </article>
          ))}
        </div>
      ) : (
        <EmptyState icon={<Luggage size={22} />} title="No trips yet" description="When you book a stay or service, the details will appear here." action={<Link className="btn" href="/">Find a stay</Link>} />
      )}
    </div>
  );
}
