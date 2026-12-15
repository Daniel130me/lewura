import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "About",
  description: "Why Lewura exists and how we approach trusted stays in Lagos.",
  alternates: { canonical: "/about" },
};

export default function AboutPage() {
  return (
    <article className="mx-auto max-w-4xl px-5 py-16 sm:px-8">
      <p className="text-sm font-semibold text-brand">About Lewura</p>
      <h1 className="mt-3 text-balance font-display text-6xl font-semibold tracking-tight">
        A trusted home, worth its weight in gold.
      </h1>
      <div className="mt-10 max-w-2xl space-y-6 leading-8 text-muted">
        <p>
          Lewura helps guests find considered short-let stays and practical
          travel services across Lagos. The name brings together <em>ilé</em>,
          home, and <em>wúrà</em>, gold.
        </p>
        <p>
          We focus on clear information, verified listings, secure booking
          records, and useful support around the stay. Hosts manage their
          properties through the same platform guests use to plan their trips.
        </p>
        <p>
          Lewura currently serves Lekki, Victoria Island, and Ikeja, with more
          Lagos neighbourhoods planned as the supply of reviewed properties
          grows.
        </p>
      </div>
    </article>
  );
}
