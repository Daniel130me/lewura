import { AccountNav } from "@/components/account-nav";
import { TripsView } from "@/components/account-pages";

export default function TripsPage() {
  return (
    <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8">
      <AccountNav />
      <h1 className="font-display text-5xl font-semibold tracking-tight">
        Your trips
      </h1>
      <p className="mb-10 mt-3 text-muted">
        Bookings, service requests, and their current status.
      </p>
      <TripsView />
    </div>
  );
}
