import { Suspense } from "react";
import { PaymentReturn } from "@/components/payment-actions";

export default function PaymentReturnPage() {
  return (
    <div className="mx-auto grid min-h-[65dvh] max-w-3xl place-items-center px-5 py-20">
      <Suspense
        fallback={<p className="text-muted">Loading payment result…</p>}
      >
        <PaymentReturn />
      </Suspense>
    </div>
  );
}
