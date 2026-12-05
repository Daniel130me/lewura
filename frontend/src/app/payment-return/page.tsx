"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Clock3 } from "lucide-react";
import { apiFetch, jsonBody } from "@/lib/api/client";

export default function PaymentReturnPage() {
  const router = useRouter();
  const [message, setMessage] = useState("Checking your payment status...");
  const [isPending, setIsPending] = useState(true);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const reference = params.get("tx_ref") || "";
    const transactionId = params.get("transaction_id") || "";
    let active = true;

    async function confirmPayment() {
      if (!reference) {
        setMessage("We couldn't find a payment reference. Please check My Trip.");
        setIsPending(false);
        return;
      }
      try {
        const result = await apiFetch<{ paid?: boolean; pending?: boolean }>("/api/payments/confirm", jsonBody("POST", {
          tx_ref: reference,
          transaction_id: transactionId,
        }));
        if (!active) return;
        setMessage(result.paid ? "Your payment has been confirmed." : "Your payment is still being verified. Check My Trip again shortly.");
      } catch (cause) {
        if (active) setMessage(cause instanceof Error ? cause.message : "We couldn't confirm this payment yet.");
      } finally {
        if (active) setIsPending(false);
      }
    }

    void confirmPayment();
    return () => { active = false; };
  }, [router]);

  return (
    <div className="form-page">
      <section className="form-card">
        <div className="empty-state__icon">{isPending ? <Clock3 size={24} /> : <CheckCircle2 size={24} />}</div>
        <h1 style={{ marginTop: 18 }}>Payment status</h1>
        <p>{message}</p>
        <div className="row" style={{ marginTop: 20 }}>
          <Link className="btn" href="/trip">View My Trip</Link>
          <Link className="btn btn--outline" href="/">Back home</Link>
        </div>
      </section>
    </div>
  );
}
