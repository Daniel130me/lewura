"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { formatNaira } from "@/components/listing-card";
import { browserApi } from "@/lib/browser-api";
import type { HostOverview } from "@/lib/types";

type HostListing = {
  id: string;
  title: string;
  city: string;
  status: string;
  pricePerNight: number;
  cover: string | null;
  photoCount: number;
};

export function HostDashboard() {
  const router = useRouter();
  const [overview, setOverview] = useState<HostOverview | null>(null);
  const [listings, setListings] = useState<HostListing[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      browserApi<HostOverview>("/api/host/overview"),
      browserApi<{ items: HostListing[] }>("/api/host/listings"),
    ])
      .then(([summary, result]) => {
        setOverview(summary);
        setListings(result.items);
      })
      .catch((caught: unknown) => {
        if (
          typeof caught === "object" &&
          caught &&
          "status" in caught &&
          caught.status === 401
        )
          router.replace("/login?next=/host");
        else
          setError(
            caught instanceof Error
              ? caught.message
              : "Could not load the host dashboard.",
          );
      });
  }, [router]);

  if (error)
    return <EmptyState title="Dashboard unavailable" message={error} />;
  if (!overview)
    return (
      <div className="grid gap-4 md:grid-cols-4">
        {[1, 2, 3, 4].map((item) => (
          <div className="h-28 animate-pulse rounded-2xl bg-white" key={item} />
        ))}
      </div>
    );

  const metrics = [
    ["Upcoming bookings", overview.upcomingCheckIns.toString(), "Next 30 days"],
    ["Host earnings", formatNaira(overview.earningsTotal), "This month"],
    ["Average rating", "Not yet rated", "From 0 reviews"],
    [
      "Active listings",
      overview.listings.active.toString(),
      "Published properties",
    ],
  ];

  return (
    <>
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">
          Good afternoon, Amina
        </h1>
        <p className="text-xs text-muted">
          Here&apos;s what&apos;s happening with your properties.
        </p>
      </div>
      <p className="mt-6 rounded-lg bg-brand-soft px-4 py-2 text-[0.65rem] text-muted">
        Prototype: payouts, earnings and reviews are not connected to a backend
        yet, so they read zero. Bookings shown are those made in this browser on
        your own listings.
      </p>
      {listings.length ? (
        <div className="mt-7 grid gap-4">
          {listings.map((listing) => (
            <article
              className="grid gap-5 rounded-2xl border border-line bg-white p-5 sm:grid-cols-[6rem_1fr_auto] sm:items-center"
              key={listing.id}
            >
              {listing.cover ? (
                <img
                  className="size-24 rounded-xl object-cover"
                  src={listing.cover}
                  alt=""
                />
              ) : (
                <div className="grid size-24 place-items-center rounded-xl bg-brand-soft text-xs text-brand">
                  No photo
                </div>
              )}
              <div>
                <p className="text-[0.65rem] font-bold uppercase text-brand">
                  {listing.status}
                </p>
                <h2 className="font-bold">{listing.title}</h2>
                <p className="text-xs text-muted">
                  {listing.city} · {listing.photoCount} photos
                </p>
              </div>
              <p className="text-sm font-bold">
                {formatNaira(listing.pricePerNight)} / night
              </p>
            </article>
          ))}
        </div>
      ) : (
        <section className="mt-7 grid min-h-48 place-items-center rounded-2xl border border-line bg-white p-7 text-center">
          <div>
            <h2 className="text-2xl font-extrabold">No active listing</h2>
            <p className="mt-1 text-xs text-muted">
              Click the button below to create a listing
            </p>
            <p className="mt-2 text-[0.65rem] text-muted">
              You have a draft in progress —{" "}
              <Link className="font-bold text-brand underline" href="/host/new">
                continue your draft.
              </Link>
            </p>
            <Link
              className="mt-4 inline-flex rounded-full bg-brand px-5 py-2.5 text-xs font-bold text-white"
              href="/host/new"
            >
              Create New Listing
            </Link>
          </div>
        </section>
      )}
      <section className="mt-6 grid gap-5 rounded-2xl border border-line bg-white p-5 md:grid-cols-[1.5fr_1fr_auto] md:items-center">
        <div>
          <p className="text-[0.65rem] text-muted">Available balance</p>
          <p className="mt-1 text-2xl font-extrabold">
            {formatNaira(overview.paidOutAmount)}
          </p>
          <p className="text-[0.62rem] text-muted">
            Funds you can withdraw now
          </p>
        </div>
        <div>
          <p className="text-[0.65rem] text-muted">Pending release</p>
          <p className="mt-1 font-bold">{formatNaira(overview.heldAmount)}</p>
          <p className="text-[0.62rem] text-muted">Not yet withdrawable</p>
        </div>
        <div className="grid gap-2">
          <button
            className="rounded-full bg-brand px-5 py-2 text-xs font-bold text-white"
            type="button"
          >
            Withdraw to bank
          </button>
          <button
            className="rounded-full border border-brand px-5 py-2 text-xs font-bold text-brand"
            type="button"
          >
            View transactions
          </button>
        </div>
      </section>
      <section className="mt-5 grid gap-3 md:grid-cols-4">
        {metrics.map(([label, value, note]) => (
          <article
            className="rounded-xl border border-line bg-white p-4"
            key={label}
          >
            <p className="text-[0.68rem] text-muted">{label}</p>
            <p className="mt-2 text-xl font-extrabold">{value}</p>
            <p className="mt-1 text-[0.62rem] text-muted">{note}</p>
          </article>
        ))}
      </section>
    </>
  );
}
