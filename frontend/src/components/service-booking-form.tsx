"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { postJson } from "@/lib/browser-api";
import type { Provider } from "@/lib/types";

export function ServiceBookingForm({ provider }: { provider: Provider }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(formData: FormData) {
    setPending(true);
    setError("");
    try {
      const response = await postJson<{ code: string }>("/api/bookings", {
        providerId: provider.id,
        date: formData.get("date"),
        time: formData.get("time"),
      });
      router.push(`/trips?created=${encodeURIComponent(response.code)}`);
    } catch (caught) {
      const message =
        caught instanceof Error
          ? caught.message
          : "Could not request this service.";
      if (
        "status" in (caught as object) &&
        (caught as { status: number }).status === 401
      ) {
        router.push(`/login?next=${encodeURIComponent("/services")}`);
        return;
      }
      setError(message);
    } finally {
      setPending(false);
    }
  }

  return (
    <details className="service-request">
      <summary className="btn ghost sm2">Request</summary>
      <form action={submit} className="bx2 service-request-form">
        <label className="f">
          Date
          <input name="date" required type="date" />
          <em />
        </label>
        <label className="f">
          Time
          <input defaultValue="10:00" name="time" required type="time" />
          <em />
        </label>
        {error ? (
          <p className="service-error" role="alert">
            {error}
          </p>
        ) : null}
        <button className="btn" disabled={pending} type="submit">
          {pending ? "Sending…" : "Confirm request"}
        </button>
      </form>
    </details>
  );
}
