"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BedDouble, CalendarCheck, CircleDollarSign, Plus, ShieldCheck } from "lucide-react";
import { apiFetch } from "@/lib/api/client";
import type { HostListing, HostOverview } from "@/lib/api/types";
import { formatNaira } from "@/lib/format";
import { useAuth } from "@/components/auth-provider";
import { EmptyState } from "@/components/empty-state";

const EMPTY_OVERVIEW: HostOverview = {
  listings: { draft: 0, pending: 0, active: 0, rejected: 0, suspended: 0 },
  paidBookings: 0,
  earningsTotal: 0,
  heldAmount: 0,
  paidOutAmount: 0,
  upcomingCheckIns: 0,
};

export default function HostDashboardPage() {
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuth();
  const [overview, setOverview] = useState<HostOverview>(EMPTY_OVERVIEW);
  const [listings, setListings] = useState<HostListing[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace("/login?next=/host");
      return;
    }
    let active = true;
    async function loadDashboard() {
      try {
        const [summary, list] = await Promise.all([
          apiFetch<HostOverview>("/api/host/overview"),
          apiFetch<{ items: HostListing[] }>("/api/host/listings"),
        ]);
        if (active) {
          setOverview(summary);
          setListings(list.items || []);
        }
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "We couldn't load your host workspace.");
      } finally {
        if (active) setIsLoading(false);
      }
    }
    void loadDashboard();
    return () => { active = false; };
  }, [authLoading, user, router]);

  if (authLoading || isLoading) return <div className="container page-section"><div className="skeleton skeleton--card" /></div>;

  return (
    <div className="container dashboard-shell">
      <div className="dashboard-top">
        <div><span className="eyebrow">Host workspace</span><h1>Good to see you, {user?.firstName || "host"}</h1><p className="muted">Manage your properties, bookings and earnings.</p></div>
        <Link className="btn" href="/host/listings/new"><Plus size={16} /> Add a property</Link>
      </div>
      <nav className="dashboard-nav">
        <Link href="/host">Overview</Link>
        <Link href="/host/listings/new">Add listing</Link>
        <Link href="/host/bookings">Bookings</Link>
      </nav>
      {error ? <div className="form-error" style={{ marginBottom: 18 }}>{error}</div> : null}
      <div className="stat-grid">
        <div className="stat-card"><span>Live listings</span><strong>{overview.listings.active}</strong></div>
        <div className="stat-card"><span>Paid bookings</span><strong>{overview.paidBookings}</strong></div>
        <div className="stat-card"><span>Booking value</span><strong>{formatNaira(overview.earningsTotal)}</strong></div>
        <div className="stat-card"><span>Upcoming check-ins</span><strong>{overview.upcomingCheckIns}</strong></div>
      </div>
      <div className="dashboard-grid" style={{ marginTop: 20 }}>
        <section className="panel">
          <h2>Listing status</h2>
          <div className="data-list">
            <div className="data-row"><span>Draft</span><strong>{overview.listings.draft}</strong></div>
            <div className="data-row"><span>Pending review</span><strong>{overview.listings.pending}</strong></div>
            <div className="data-row"><span>Active</span><strong>{overview.listings.active}</strong></div>
            <div className="data-row"><span>Needs attention</span><strong>{overview.listings.rejected + overview.listings.suspended}</strong></div>
          </div>
        </section>
        <section className="panel">
          <h2>Escrow overview</h2>
          <div className="data-row"><span>Funds held</span><strong>{formatNaira(overview.heldAmount)}</strong></div>
          <div className="data-row"><span>Paid out</span><strong>{formatNaira(overview.paidOutAmount)}</strong></div>
          <p className="form-hint">Payouts are handled by the existing backend payment workflow.</p>
        </section>
      </div>
      <section style={{ marginTop: 28 }}>
        <div className="spread" style={{ marginBottom: 16 }}><h2 style={{ margin: 0 }}>Your properties</h2><Link className="text-link" href="/host/listings/new">Add another <Plus size={14} /></Link></div>
        {listings.length ? (
          <div className="stack">
            {listings.map((listing) => (
              <article className="panel host-listing-row" key={listing.id}>
                <div className="host-listing-row__image">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={listing.cover || "https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?auto=format&fit=crop&w=600&q=80"} alt="" />
                </div>
                <div className="host-listing-row__content"><span className="badge">{listing.status}</span><h3>{listing.title}</h3><p>{listing.city} · {formatNaira(listing.pricePerNight)} / night</p></div>
                <span className="small muted">{listing.photoCount} photos</span>
              </article>
            ))}
          </div>
        ) : (
          <EmptyState icon={<BedDouble size={22} />} title="Your first property starts here" description="Create a listing, add photos and submit the property details for verification." action={<Link className="btn" href="/host/listings/new"><Plus size={16} /> Add a property</Link>} />
        )}
      </section>
    </div>
  );
}
