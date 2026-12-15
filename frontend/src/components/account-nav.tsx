import Link from "next/link";

const links = [
  ["/trips", "Trips"],
  ["/wishlist", "Wishlist"],
  ["/inbox", "Inbox"],
  ["/profile", "Profile"],
  ["/host", "Hosting"],
  ["/agent", "Agent"],
] as const;

export function AccountNav() {
  return (
    <nav
      className="mb-10 flex gap-2 overflow-x-auto border-b border-line pb-3"
      aria-label="Account navigation"
    >
      {links.map(([href, label]) => (
        <Link
          className="whitespace-nowrap rounded-lg px-4 py-2 text-sm font-semibold text-muted hover:bg-white hover:text-ink"
          href={href}
          key={href}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
