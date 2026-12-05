"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays } from "lucide-react";
import { apiFetch } from "@/lib/api/client";
import type { Booking } from "@/lib/api/types";
import { formatDate, formatNaira } from "@/lib/format";
import { useAuth } from "@/components/auth-provider";
import { EmptyState } from "@/components/empty-state";

export default function HostBookingsPage() {
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuth();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace("/login?next=/host/bookings");
      return;
    }
    let active = true;
    async function loadBookings() {
      try {
        const result = await apiFetch<{ items: Booking[] }>("/api/host/bookings");
        if (active) setBookings(result.items || []);
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "We couldn't load bookings.");
      } finally {
        if (active) setIsLoading(false);
      }
    }
    void loadBookings();
    return () => { active = false; };
  }, [authLoading, user, router]);

  if (authLoading || isLoading) return <div className="container page-section"><div className="skeleton skeleton--card" /></div>;

  return (
    <div className="container dashboard-shell">
      <div className="dashboard-top"><div><span className="eyebrow">Host workspace</span><h1>Guest bookings</h1><p className="muted">See the booking requests connected to your properties.</p></div></div>
      <nav className="dashboard-nav"><Link href="/host">Overview</Link><Link href="/host/listings/new">Add listing</Link><Link href="/host/bookings">Bookings</Link></nav>
      {error ? <div className="form-error">{error}</div> : null}
      {bookings.length ? (
        <div className="stack">
          {bookings.map((booking) => (
            <article className="panel" key={booking.id}>
              <div className="spread"><div><span className="badge">{booking.status.replaceAll("_", " ")}</span><h3 style={{ margin: "10px 0 4px" }}>{booking.listing?.title || "Property booking"}</h3><p className="small">{booking.code} · {booking.guest?.email || "Guest"}</p></div><strong>{formatNaira(booking.totalAmount)}</strong></div>
              <p className="row small"><CalendarDays size={15} /> {formatDate(booking.checkIn)} – {formatDate(booking.checkOut)}</p>
            </article>
          ))}
        </div>
      ) : <EmptyState title="No bookings yet" description="New guest bookings for your listings will appear here." action={<Link className="btn" href="/host">Back to overview</Link>} />}
    </div>
  );
}
