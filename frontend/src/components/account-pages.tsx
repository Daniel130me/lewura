"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { formatNaira, ListingCard } from "@/components/listing-card";
import { PaymentButton } from "@/components/payment-actions";
import { browserApi } from "@/lib/browser-api";
import type { BookingSummary, ListingSummary, User } from "@/lib/types";

function LoadingState() {
  return (
    <div className="grid gap-4">
      <div className="h-36 animate-pulse rounded-2xl bg-white" />
      <div className="h-36 animate-pulse rounded-2xl bg-white" />
    </div>
  );
}

function usePrivateData<T>(path: string) {
  const router = useRouter();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    browserApi<T>(path)
      .then(setData)
      .catch((caught: unknown) => {
        if (
          typeof caught === "object" &&
          caught &&
          "status" in caught &&
          caught.status === 401
        )
          router.replace(
            `/login?next=${encodeURIComponent(location.pathname)}`,
          );
        else
          setError(
            caught instanceof Error
              ? caught.message
              : "Could not load this page.",
          );
      });
  }, [path, router]);
  return { data, error };
}

export function TripsView() {
  const { data, error } = usePrivateData<{ items: BookingSummary[] }>(
    "/api/bookings/mine",
  );
  if (error)
    return <EmptyState title="Trips could not be loaded" message={error} />;
  if (!data) return <LoadingState />;
  if (!data.items.length)
    return (
      <EmptyState
        title="No trips yet"
        message="When you reserve a stay or request a service, it will appear here."
        actionHref="/stays"
        actionLabel="Explore stays"
      />
    );
  return (
    <div className="grid gap-4">
      {data.items.map((booking) => (
        <article
          className="grid gap-5 rounded-2xl bg-white p-5 sm:grid-cols-[8rem_1fr_auto] sm:items-center"
          key={booking.id}
        >
          {booking.listing?.cover ? (
            <img
              className="aspect-square size-32 rounded-xl object-cover"
              src={booking.listing.cover}
              alt=""
            />
          ) : (
            <div className="grid aspect-square size-32 place-items-center rounded-xl bg-brand-soft text-3xl">
              {booking.kind === "STAY" ? "⌂" : "↗"}
            </div>
          )}
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-brand">
              {booking.status.replaceAll("_", " ")}
            </p>
            <h2 className="mt-1 text-lg font-semibold">
              {booking.listing?.title ??
                booking.provider?.name ??
                "Lewura booking"}
            </h2>
            <p className="mt-2 text-sm text-muted">
              {booking.checkIn
                ? `${booking.checkIn} → ${booking.checkOut}`
                : `${booking.scheduledDate} at ${booking.scheduledTime}`}{" "}
              · {booking.code}
            </p>
          </div>
          <div className="sm:text-right">
            <p className="font-semibold">
              {booking.totalAmount
                ? formatNaira(booking.totalAmount)
                : "Quote pending"}
            </p>
            {booking.listing ? (
              <Link
                className="mt-3 inline-block text-sm font-semibold text-brand"
                href={`/stays/${booking.listing.id}`}
              >
                View stay
              </Link>
            ) : null}
            {booking.status === "PENDING_PAYMENT" ? (
              <PaymentButton code={booking.code} />
            ) : null}
          </div>
        </article>
      ))}
    </div>
  );
}

export function WishlistView() {
  const { data, error } = usePrivateData<{ items: ListingSummary[] }>(
    "/api/wishlist",
  );
  if (error)
    return <EmptyState title="Wishlist could not be loaded" message={error} />;
  if (!data) return <LoadingState />;
  if (!data.items.length)
    return (
      <EmptyState
        title="Nothing saved yet"
        message="Save stays you want to compare or return to later."
        actionHref="/stays"
        actionLabel="Browse stays"
      />
    );
  return (
    <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
      {data.items.map((listing) => (
        <ListingCard listing={listing} key={listing.id} />
      ))}
    </div>
  );
}

export function ProfileView() {
  const router = useRouter();
  const { data, error } = usePrivateData<{ user: User }>("/api/auth/me");
  const [message, setMessage] = useState("");

  async function save(formData: FormData) {
    setMessage("");
    try {
      await browserApi("/api/auth/me", {
        method: "PATCH",
        body: JSON.stringify({
          firstName: formData.get("firstName"),
          lastName: formData.get("lastName"),
          country: formData.get("country"),
          phone: formData.get("phone"),
          dob: formData.get("dob") || undefined,
        }),
      });
      setMessage("Profile saved.");
    } catch (caught) {
      setMessage(
        caught instanceof Error
          ? caught.message
          : "Could not save your profile.",
      );
    }
  }

  async function logout() {
    await browserApi("/api/auth/logout", { method: "POST" });
    router.replace("/");
    router.refresh();
  }

  if (error)
    return <EmptyState title="Profile could not be loaded" message={error} />;
  if (!data) return <LoadingState />;
  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_18rem]">
      <form
        action={save}
        className="grid gap-5 rounded-3xl bg-white p-6 sm:grid-cols-2 sm:p-8"
      >
        <label className="text-sm font-semibold">
          First name
          <input
            className="mt-2 block w-full rounded-xl border border-line px-4 py-3 font-normal"
            defaultValue={data.user.firstName ?? ""}
            name="firstName"
            required
          />
        </label>
        <label className="text-sm font-semibold">
          Last name
          <input
            className="mt-2 block w-full rounded-xl border border-line px-4 py-3 font-normal"
            defaultValue={data.user.lastName ?? ""}
            name="lastName"
            required
          />
        </label>
        <label className="text-sm font-semibold">
          Country
          <input
            className="mt-2 block w-full rounded-xl border border-line px-4 py-3 font-normal"
            defaultValue={data.user.country ?? "Nigeria"}
            name="country"
          />
        </label>
        <label className="text-sm font-semibold">
          Phone
          <input
            className="mt-2 block w-full rounded-xl border border-line px-4 py-3 font-normal"
            defaultValue={data.user.phone ?? ""}
            name="phone"
            type="tel"
          />
        </label>
        <label className="text-sm font-semibold">
          Date of birth
          <input
            className="mt-2 block w-full rounded-xl border border-line px-4 py-3 font-normal"
            defaultValue={data.user.dob ?? ""}
            name="dob"
            type="date"
          />
        </label>
        <div className="sm:col-span-2">
          {message ? (
            <p className="mb-4 text-sm text-muted" role="status">
              {message}
            </p>
          ) : null}
          <button
            className="rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-white"
            type="submit"
          >
            Save profile
          </button>
        </div>
      </form>
      <aside className="rounded-3xl bg-brand-soft p-6">
        <p className="text-xs font-bold uppercase tracking-wider text-brand">
          Account
        </p>
        <p className="mt-3 break-all text-sm">{data.user.email}</p>
        <p className="mt-4 text-sm text-muted">
          Identity tier: {data.user.ninVerified ? "Verified" : "Basic"}
        </p>
        <button
          className="mt-8 text-sm font-semibold text-red-700"
          onClick={logout}
          type="button"
        >
          Sign out
        </button>
      </aside>
    </div>
  );
}
