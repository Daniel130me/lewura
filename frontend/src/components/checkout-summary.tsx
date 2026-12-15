"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { formatNaira } from "@/components/listing-card";
import { PaymentButton } from "@/components/payment-actions";
import { browserApi } from "@/lib/browser-api";

type PriceBreakdown = {
  rate?: number;
  subtotal?: number;
  discountLabel?: string | null;
  discountAmount?: number;
  addOnsSubtotal?: number;
  cautionFee?: number;
  total?: number;
};

type CheckoutBooking = {
  code: string;
  status: string;
  checkIn: string | null;
  checkOut: string | null;
  nights: number | null;
  adults: number;
  children: number;
  pets: number;
  totalAmount: number;
  breakdown: PriceBreakdown;
  listing: {
    id: string;
    title: string;
    city: string;
    cover: string | null;
  } | null;
  guest: {
    firstName: string | null;
    lastName: string | null;
    email: string;
    phone: string | null;
  };
};

export function CheckoutSummary() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const code = searchParams.get("code");
  const [booking, setBooking] = useState<CheckoutBooking | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!code) {
      setError("This booking link is incomplete.");
      return;
    }
    browserApi<{ booking: CheckoutBooking }>(
      `/api/bookings/${encodeURIComponent(code)}`,
    )
      .then((result) => setBooking(result.booking))
      .catch((caught: unknown) => {
        if (
          typeof caught === "object" &&
          caught &&
          "status" in caught &&
          caught.status === 401
        )
          router.replace(
            `/login?next=${encodeURIComponent(`/checkout?code=${code}`)}`,
          );
        else
          setError(
            caught instanceof Error
              ? caught.message
              : "Could not load this booking.",
          );
      });
  }, [code, router]);

  if (error)
    return (
      <div className="mt-6">
        <EmptyState
          title="Summary unavailable"
          message={error}
          actionHref="/stays"
          actionLabel="Browse stays"
        />
      </div>
    );
  if (!booking)
    return <div className="mt-5 h-72 animate-pulse rounded-2xl bg-white" />;

  const price = booking.breakdown;
  return (
    <>
      <p className="mt-3 rounded-lg bg-brand-soft px-4 py-2 text-[0.68rem] text-muted">
        Your price, dates and guest details are reviewed here before the payment
        provider opens.
      </p>
      <div className="mt-4 grid gap-5 lg:grid-cols-[1.45fr_0.85fr]">
        <div className="grid gap-4">
          <section className="rounded-2xl border border-line bg-white p-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs text-muted">Amount</p>
                <p className="mt-1 text-2xl font-extrabold">
                  {formatNaira(booking.totalAmount)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-muted">Bill ID #{booking.code}</p>
                <span className="mt-1 inline-flex rounded-full bg-red-50 px-2 py-1 text-[0.62rem] font-bold text-red-700">
                  UNPAID
                </span>
              </div>
            </div>
            {booking.listing ? (
              <div className="mt-4 flex items-center gap-3">
                {booking.listing.cover ? (
                  <img
                    className="size-14 rounded-xl object-cover"
                    src={booking.listing.cover}
                    alt=""
                  />
                ) : null}
                <div>
                  <h2 className="text-sm font-bold">{booking.listing.title}</h2>
                  <p className="text-xs text-muted">
                    {booking.listing.city}, Lagos
                  </p>
                  <span className="mt-1 inline-flex rounded-full bg-amber-50 px-2 py-1 text-[0.6rem] font-bold text-amber-800">
                    Needs host approval
                  </span>
                </div>
              </div>
            ) : null}
            <div className="mt-4 border-t border-line py-3">
              <div className="flex justify-between">
                <div>
                  <strong className="text-sm">Date</strong>
                  <p className="mt-1 text-xs text-muted">
                    {booking.checkIn} to {booking.checkOut} · {booking.nights}{" "}
                    nights
                  </p>
                </div>
                <button
                  className="rounded-full border border-brand px-4 py-1 text-xs font-bold text-brand"
                  type="button"
                  onClick={() => router.back()}
                >
                  Edit
                </button>
              </div>
            </div>
            <div className="border-t border-line pt-3">
              <div className="flex justify-between">
                <div>
                  <strong className="text-sm">Guests</strong>
                  <p className="mt-1 text-xs text-muted">
                    {booking.adults} Adults, {booking.children} Children,{" "}
                    {booking.pets} Pets
                  </p>
                </div>
                <button
                  className="rounded-full border border-brand px-4 py-1 text-xs font-bold text-brand"
                  type="button"
                  onClick={() => router.back()}
                >
                  Edit
                </button>
              </div>
            </div>
          </section>
          <section className="rounded-2xl border border-line bg-white p-5">
            <h2 className="font-bold">Your details</h2>
            <dl className="mt-4 grid gap-3 text-sm">
              <div>
                <dt className="text-xs font-semibold">Full name</dt>
                <dd className="mt-1 rounded-xl border border-line px-3 py-2 text-muted">
                  {[booking.guest.firstName, booking.guest.lastName]
                    .filter(Boolean)
                    .join(" ") || "Not provided"}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold">Phone number</dt>
                <dd className="mt-1 rounded-xl border border-line px-3 py-2 text-muted">
                  {booking.guest.phone || "Not provided"}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold">Email address</dt>
                <dd className="mt-1 rounded-xl border border-line px-3 py-2 text-muted">
                  {booking.guest.email}
                </dd>
              </div>
            </dl>
          </section>
        </div>
        <aside className="h-fit rounded-2xl border border-line bg-white p-5 shadow-soft lg:sticky lg:top-24">
          <h2 className="font-bold">Price details</h2>
          <dl className="mt-4 grid gap-3 text-sm">
            {price.subtotal != null ? (
              <div className="flex justify-between">
                <dt>
                  {formatNaira(price.rate ?? 0)} × {booking.nights} nights
                </dt>
                <dd>{formatNaira(price.subtotal)}</dd>
              </div>
            ) : null}
            {price.discountAmount ? (
              <div className="flex justify-between text-success">
                <dt>{price.discountLabel ?? "Discount"}</dt>
                <dd>−{formatNaira(price.discountAmount)}</dd>
              </div>
            ) : null}
            {price.addOnsSubtotal ? (
              <div className="flex justify-between">
                <dt>Add-on services</dt>
                <dd>{formatNaira(price.addOnsSubtotal)}</dd>
              </div>
            ) : null}
            {price.cautionFee ? (
              <div className="flex justify-between">
                <dt>Refundable caution fee</dt>
                <dd>{formatNaira(price.cautionFee)}</dd>
              </div>
            ) : null}
            <div className="flex justify-between border-t border-line pt-3 font-extrabold">
              <dt>Total payable now</dt>
              <dd>{formatNaira(booking.totalAmount)}</dd>
            </div>
          </dl>
          <div className="mt-5 rounded-xl border border-brand/20 bg-brand-soft p-4">
            <strong className="text-xs">🔒 Secure payment</strong>
            <p className="mt-2 text-[0.68rem] leading-5 text-muted">
              Payment is handled by the configured payment provider. Lewura
              verifies the transaction before confirming your trip.
            </p>
          </div>
          <PaymentButton code={booking.code} />
        </aside>
      </div>
    </>
  );
}
