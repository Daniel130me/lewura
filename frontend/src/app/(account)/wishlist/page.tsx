import { AccountNav } from "@/components/account-nav";
import { WishlistView } from "@/components/account-pages";

export default function WishlistPage() {
  return (
    <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8">
      <AccountNav />
      <h1 className="font-display text-5xl font-semibold tracking-tight">
        Saved stays
      </h1>
      <p className="mb-10 mt-3 text-muted">
        A shortlist for your next Lagos visit.
      </p>
      <WishlistView />
    </div>
  );
}
