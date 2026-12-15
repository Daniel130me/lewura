import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy policy",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <article className="mx-auto max-w-3xl px-5 py-16 sm:px-8">
      <p className="text-sm font-semibold text-brand">Legal</p>
      <h1 className="mt-3 font-display text-5xl font-semibold tracking-tight">
        Privacy policy
      </h1>
      <p className="mt-4 text-sm text-muted">Last updated 14 December 2026</p>
      <div className="mt-10 space-y-8 leading-7 text-muted">
        <section>
          <h2 className="text-xl font-semibold text-ink">Information we use</h2>
          <p className="mt-3">
            Lewura processes account details, booking information, host listing
            content, verification evidence, and technical request data needed to
            operate and protect the service.
          </p>
        </section>
        <section>
          <h2 className="text-xl font-semibold text-ink">How we protect it</h2>
          <p className="mt-3">
            Sessions use secure httpOnly cookies. Passwords are hashed by the
            backend. Identity numbers are not stored in raw form, and private
            documents require an authenticated, authorised request.
          </p>
        </section>
        <section>
          <h2 className="text-xl font-semibold text-ink">Your choices</h2>
          <p className="mt-3">
            You may request access, correction, or deletion of eligible personal
            information by contacting Lewura. Some records may be retained where
            required for security, disputes, or legal compliance.
          </p>
        </section>
        <section>
          <h2 className="text-xl font-semibold text-ink">Important notice</h2>
          <p className="mt-3">
            This is a product draft and requires review against the Nigeria Data
            Protection Act and other applicable rules before production launch.
          </p>
        </section>
      </div>
    </article>
  );
}
