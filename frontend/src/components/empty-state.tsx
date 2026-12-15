import Link from "next/link";

export function EmptyState({
  title,
  message,
  actionHref,
  actionLabel,
}: {
  title: string;
  message: string;
  actionHref?: string;
  actionLabel?: string;
}) {
  return (
    <div className="rounded-3xl border border-dashed border-line bg-white px-6 py-16 text-center">
      <h2 className="font-display text-3xl font-semibold">{title}</h2>
      <p className="mx-auto mt-3 max-w-lg text-sm leading-6 text-muted">
        {message}
      </p>
      {actionHref && actionLabel ? (
        <Link
          className="mt-6 inline-flex rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-white hover:bg-brand-dark"
          href={actionHref}
        >
          {actionLabel}
        </Link>
      ) : null}
    </div>
  );
}
