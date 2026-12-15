"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { formatNaira } from "@/components/listing-card";
import { browserApi, postJson } from "@/lib/browser-api";
import { siteConfig } from "@/lib/site";

type AgentStats = {
  listings: number;
  clicks: number;
  bookingsDriven: number;
  earnedKobo: number;
  paidOutKobo: number;
  lifetimeKobo: number;
};
type AgentProfile = { code: string; status: string; name?: string };
type PromotedListing = {
  listingId: string;
  title: string;
  city: string;
  pricePerNight: number;
  cover: string | null;
  clicks: number;
  bookings: number;
  earnedKobo: number;
};
type CatalogListing = {
  id: string;
  title: string;
  city: string;
  pricePerNight: number;
  cover: string | null;
};

export function AgentDashboard() {
  const router = useRouter();
  const [profile, setProfile] = useState<AgentProfile | null | undefined>(
    undefined,
  );
  const [stats, setStats] = useState<AgentStats | null>(null);
  const [promoted, setPromoted] = useState<PromotedListing[]>([]);
  const [catalog, setCatalog] = useState<CatalogListing[]>([]);
  const [error, setError] = useState("");

  async function load() {
    try {
      const me = await browserApi<{
        profile: AgentProfile | null;
        stats?: AgentStats;
      }>("/api/agents/me");
      setProfile(me.profile);
      setStats(me.stats ?? null);
      if (me.profile) {
        const [mine, available] = await Promise.all([
          browserApi<{ items: PromotedListing[] }>("/api/agents/listings"),
          browserApi<{ items: CatalogListing[] }>("/api/agents/catalog").catch(
            () => ({ items: [] }),
          ),
        ]);
        setPromoted(mine.items);
        setCatalog(available.items);
      }
    } catch (caught) {
      if (
        typeof caught === "object" &&
        caught &&
        "status" in caught &&
        caught.status === 401
      )
        router.replace("/login?next=/agent");
      else
        setError(
          caught instanceof Error
            ? caught.message
            : "Could not load the agent workspace.",
        );
    }
  }
  useEffect(() => {
    void load();
  }, []);

  async function activate() {
    try {
      await postJson("/api/agents/activate");
      await load();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Could not activate the programme.",
      );
    }
  }
  async function promote(listingId: string) {
    try {
      await postJson("/api/agents/listings", { listingId });
      await load();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Could not add this listing.",
      );
    }
  }
  async function copyLink(listingId: string) {
    if (!profile) return;
    await navigator.clipboard.writeText(
      `${siteConfig.url}/stays/${listingId}?agent=${profile.code}`,
    );
  }

  if (profile === undefined && !error)
    return <div className="h-48 animate-pulse rounded-3xl bg-white" />;
  if (!profile)
    return (
      <div>
        <EmptyState
          title="Become a Lewura agent"
          message="Promote verified stays with your referral link and track bookings attributed to your code."
        />
        <button
          className="mx-auto mt-6 block rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-white"
          onClick={activate}
          type="button"
        >
          Activate agent account
        </button>
        {error ? (
          <p className="mt-4 text-center text-sm text-red-700">{error}</p>
        ) : null}
      </div>
    );
  const summary = [
    ["Promoted stays", stats?.listings ?? 0],
    ["Referral clicks", stats?.clicks ?? 0],
    ["Bookings driven", stats?.bookingsDriven ?? 0],
    ["Lifetime earned", formatNaira((stats?.lifetimeKobo ?? 0) / 100)],
  ];
  return (
    <>
      <div className="rounded-2xl bg-brand-soft p-5 text-sm">
        <strong>Referral code: {profile.code}</strong>
        <span className="ml-3 text-muted">Status: {profile.status}</span>
      </div>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {summary.map(([label, value]) => (
          <article className="rounded-2xl bg-white p-5" key={label}>
            <p className="text-sm text-muted">{label}</p>
            <p className="mt-2 text-2xl font-semibold tabular-nums">{value}</p>
          </article>
        ))}
      </div>
      {error ? (
        <p className="mt-5 text-sm text-red-700" role="alert">
          {error}
        </p>
      ) : null}
      <h2 className="mt-12 text-2xl font-semibold">Your promoted stays</h2>
      {promoted.length ? (
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {promoted.map((listing) => (
            <article
              className="flex gap-4 rounded-2xl bg-white p-4"
              key={listing.listingId}
            >
              {listing.cover ? (
                <img
                  className="size-24 rounded-xl object-cover"
                  src={listing.cover}
                  alt=""
                />
              ) : null}
              <div>
                <h3 className="font-semibold">{listing.title}</h3>
                <p className="mt-1 text-sm text-muted">
                  {listing.clicks} clicks · {listing.bookings} bookings
                </p>
                <button
                  className="mt-3 text-sm font-semibold text-brand"
                  onClick={() => void copyLink(listing.listingId)}
                  type="button"
                >
                  Copy referral link
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <p className="mt-4 text-sm text-muted">
          You have not selected a stay to promote.
        </p>
      )}
      <h2 className="mt-12 text-2xl font-semibold">Available to promote</h2>
      {catalog.length ? (
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {catalog.slice(0, 8).map((listing) => (
            <article
              className="flex items-center justify-between gap-4 rounded-2xl bg-white p-5"
              key={listing.id}
            >
              <div>
                <h3 className="font-semibold">{listing.title}</h3>
                <p className="mt-1 text-sm text-muted">
                  {listing.city} · {formatNaira(listing.pricePerNight)}
                </p>
              </div>
              <button
                className="rounded-lg border border-brand px-3 py-2 text-xs font-semibold text-brand"
                onClick={() => void promote(listing.id)}
                type="button"
              >
                Promote
              </button>
            </article>
          ))}
        </div>
      ) : (
        <p className="mt-4 text-sm text-muted">
          Verify your identity to browse the promotion catalogue.
        </p>
      )}
    </>
  );
}
