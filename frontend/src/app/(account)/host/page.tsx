import Link from "next/link";
import { Logo } from "@/components/logo";
import { HostDashboard } from "@/components/host-dashboard";

const hostLinks = [
  "Dashboard",
  "My listings",
  "Bookings",
  "Calendar",
  "Inbox",
  "Earnings & Payouts",
  "Reviews",
  "Account & Settings",
] as const;

export default function HostPage() {
  return (
    <div className="host-workspace min-h-dvh bg-canvas lg:grid lg:grid-cols-[13rem_1fr]">
      <aside className="hidden border-r border-line bg-white p-5 lg:flex lg:flex-col">
        <Logo />
        <nav className="mt-7 grid gap-1" aria-label="Host navigation">
          {hostLinks.map((label, index) => (
            <Link
              className={`rounded-xl px-3 py-2.5 text-xs font-medium ${index === 0 ? "bg-brand-soft text-brand" : "text-muted hover:bg-canvas"}`}
              href={index === 1 ? "/host" : "#"}
              key={label}
            >
              {label}
            </Link>
          ))}
        </nav>
        <Link className="mt-auto text-xs text-muted" href="/">
          ↪ Back to Lewura
        </Link>
      </aside>
      <main>
        <header className="flex h-16 items-center justify-between border-b border-line bg-white px-5 lg:px-8">
          <strong className="text-sm">Dashboard</strong>
          <div className="flex items-center gap-4">
            <Link
              className="rounded-full bg-brand px-4 py-2 text-xs font-bold text-white"
              href="/host/new"
            >
              + Add a New Listing
            </Link>
            <span className="grid size-8 place-items-center rounded-full bg-brand text-xs font-bold text-white">
              A
            </span>
          </div>
        </header>
        <div className="p-5 lg:p-8">
          <HostDashboard />
        </div>
      </main>
    </div>
  );
}
