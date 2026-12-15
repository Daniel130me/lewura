import type { Metadata } from "next";
import { Suspense } from "react";
import { CheckoutSummary } from "@/components/checkout-summary";

export const metadata: Metadata = {
  title: "Booking summary",
  robots: { index: false, follow: false },
};

export default function CheckoutPage() {
  return (
    <div className="mx-auto max-w-5xl px-5 py-5 sm:px-8">
      <h1 className="text-3xl font-extrabold tracking-[-0.03em]">Summary</h1>
      <Suspense
        fallback={
          <div className="mt-5 h-72 animate-pulse rounded-2xl bg-white" />
        }
      >
        <CheckoutSummary />
      </Suspense>
    </div>
  );
}
