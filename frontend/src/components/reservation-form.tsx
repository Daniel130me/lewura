"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { formatNaira } from "@/components/listing-card";
import { postJson } from "@/lib/browser-api";

export function ReservationForm({
  listingId,
  maxGuests,
  petsAllowed,
  pricePerNight,
}: {
  listingId: string;
  maxGuests: number;
  petsAllowed: boolean;
  pricePerNight: number;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function reserve(formData: FormData) {
    setPending(true);
    setError("");
    try {
      const agentCode = searchParams.get("agent") ?? undefined;
      const response = await postJson<{ code: string }>("/api/bookings", {
        listingId,
        checkIn: formData.get("checkIn"),
        checkOut: formData.get("checkOut"),
        adults: Number(formData.get("adults")),
        children: Number(formData.get("children")),
        pets: Number(formData.get("pets")),
        addOnIds: [],
        ...(agentCode ? { agentCode } : {}),
      });
      router.push(`/checkout?code=${encodeURIComponent(response.code)}`);
    } catch (caught) {
      if (
        "status" in (caught as object) &&
        (caught as { status: number }).status === 401
      ) {
        router.push(`/login?next=${encodeURIComponent(`/stays/${listingId}`)}`);
        return;
      }
      setError(
        caught instanceof Error
          ? caught.message
          : "Could not create this booking.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <form action={reserve} className="bk reservation-form" id="book">
      <h3 className="bkh">Your stay starts here.</h3>
      <div>
        <b className="reservation-price">{formatNaira(pricePerNight)}</b>{" "}
        <span className="mut">/ night</span>
      </div>
      <p className="mut sm">
        Select your dates to check availability and your total.
      </p>
      <div className="fl">
        <label>
          Check-in
          <input name="checkIn" required type="date" />
        </label>
        <label>
          Check-out
          <input name="checkOut" required type="date" />
        </label>
      </div>
      <label className="fl1">
        Adults
        <input
          defaultValue="1"
          max={maxGuests}
          min="1"
          name="adults"
          type="number"
        />
      </label>
      <label className="fl1">
        Children
        <input
          defaultValue="0"
          max={Math.max(0, maxGuests - 1)}
          min="0"
          name="children"
          type="number"
        />
      </label>
      <label className="fl1">
        Pets
        <input
          defaultValue="0"
          disabled={!petsAllowed}
          max="5"
          min="0"
          name="pets"
          type="number"
        />
      </label>
      {error ? (
        <p className="reservation-error" role="alert">
          {error}
        </p>
      ) : null}
      <button className="btn" disabled={pending} type="submit">
        {pending ? "Checking availability…" : "Check availability"}
      </button>
      <p className="mut sm reservation-note">
        No payment is made until you continue to checkout.
      </p>
    </form>
  );
}
