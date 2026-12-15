import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto grid min-h-[65dvh] max-w-3xl place-items-center px-5 py-20 text-center">
      <div>
        <p className="font-mono text-sm text-brand">404</p>
        <h1 className="mt-5 font-display text-6xl font-semibold tracking-tight">
          This page checked out.
        </h1>
        <p className="mx-auto mt-5 max-w-lg leading-7 text-muted">
          The address may have changed, or the page is no longer available.
        </p>
        <Link
          className="mt-8 inline-flex rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-white hover:bg-brand-dark"
          href="/stays"
        >
          Browse available stays
        </Link>
      </div>
    </div>
  );
}
