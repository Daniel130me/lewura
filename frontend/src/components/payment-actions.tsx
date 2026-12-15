"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { postJson } from "@/lib/browser-api";

export function PaymentButton({ code }: { code: string }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function pay() {
    setPending(true);
    setError("");
    try {
      const result = await postJson<{ paymentLink: string }>(
        `/api/bookings/${encodeURIComponent(code)}/pay`,
        { method: "CARD" },
      );
      window.location.assign(result.paymentLink);
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Could not start payment.",
      );
      setPending(false);
    }
  }

  return (
    <div>
      <button
        className="mt-4 w-full rounded-full bg-brand px-5 py-3 text-xs font-bold text-white disabled:opacity-50"
        disabled={pending}
        onClick={pay}
        type="button"
      >
        {pending ? "Opening payment…" : "Next"}
      </button>
      {error ? (
        <p className="mt-2 text-xs text-red-700" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function PaymentReturn() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [state, setState] = useState<"working" | "success" | "failed">(
    "working",
  );
  const [message, setMessage] = useState("Confirming your payment securely…");

  useEffect(() => {
    const reference = searchParams.get("tx_ref");
    const transactionId = searchParams.get("transaction_id");
    const status = searchParams.get("status");
    if (!reference || status !== "successful") {
      setState("failed");
      setMessage("Payment was not completed. No booking status was changed.");
      return;
    }
    postJson<{ paid: boolean }>("/api/payments/confirm", {
      tx_ref: reference,
      transaction_id: transactionId ?? "",
    })
      .then((result) => {
        if (!result.paid)
          throw new Error(
            "The payment provider has not confirmed this transaction yet.",
          );
        setState("success");
        setMessage("Payment confirmed. Your stay is now in your trips.");
        router.refresh();
      })
      .catch((caught: unknown) => {
        setState("failed");
        setMessage(
          caught instanceof Error
            ? caught.message
            : "Payment confirmation failed.",
        );
      });
  }, [router, searchParams]);

  return (
    <div className="text-center">
      <div
        className={`mx-auto grid size-16 place-items-center rounded-full text-2xl ${state === "success" ? "bg-green-100 text-green-700" : state === "failed" ? "bg-red-100 text-red-700" : "animate-pulse bg-brand-soft text-brand"}`}
      >
        {state === "success" ? "✓" : state === "failed" ? "×" : "…"}
      </div>
      <h1 className="mt-6 font-display text-5xl font-semibold">
        {state === "working"
          ? "Confirming payment"
          : state === "success"
            ? "Payment confirmed"
            : "Payment incomplete"}
      </h1>
      <p className="mx-auto mt-4 max-w-lg leading-7 text-muted">{message}</p>
      <button
        className="mt-8 rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-white"
        onClick={() => router.replace("/trips")}
        type="button"
      >
        View your trips
      </button>
    </div>
  );
}
