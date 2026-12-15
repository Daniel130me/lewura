import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms and conditions",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <article className="mx-auto max-w-3xl px-5 py-16 sm:px-8">
      <p className="text-sm font-semibold text-brand">Legal</p>
      <h1 className="mt-3 font-display text-5xl font-semibold tracking-tight">
        Terms and conditions
      </h1>
      <p className="mt-4 text-sm text-muted">Last updated 14 December 2026</p>
      <div className="mt-10 space-y-8 leading-7 text-muted">
        <section>
          <h2 className="text-xl font-semibold text-ink">Using Lewura</h2>
          <p className="mt-3">
            You must provide accurate account and booking information and use
            the platform lawfully. Property availability remains subject to
            confirmation and successful payment.
          </p>
        </section>
        <section>
          <h2 className="text-xl font-semibold text-ink">
            Bookings and payments
          </h2>
          <p className="mt-3">
            The total displayed at checkout includes the applicable stay,
            service, and platform charges. Cancellation and refund terms shown
            for a booking apply to that reservation.
          </p>
        </section>
        <section>
          <h2 className="text-xl font-semibold text-ink">
            Hosts and providers
          </h2>
          <p className="mt-3">
            Hosts and service providers are responsible for the accuracy,
            safety, and lawful delivery of their listings. Lewura may review,
            suspend, or remove content that fails platform standards.
          </p>
        </section>
        <section>
          <h2 className="text-xl font-semibold text-ink">Important notice</h2>
          <p className="mt-3">
            This is a product draft and requires review by qualified Nigerian
            counsel before production launch. It is not a substitute for final
            legal terms.
          </p>
        </section>
      </div>
    </article>
  );
}
