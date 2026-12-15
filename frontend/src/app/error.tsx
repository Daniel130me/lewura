"use client";

export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto grid min-h-[65dvh] max-w-3xl place-items-center px-5 py-20 text-center">
      <div>
        <p className="text-sm font-semibold text-brand">
          Connection interrupted
        </p>
        <h1 className="mt-4 font-display text-5xl font-semibold">
          We could not load this page.
        </h1>
        <p className="mt-4 text-muted">
          Check that the Lewura API is running, then try again.
        </p>
        <button
          className="mt-7 rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-white"
          onClick={reset}
          type="button"
        >
          Try again
        </button>
      </div>
    </div>
  );
}
