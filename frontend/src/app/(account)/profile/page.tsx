import { AccountNav } from "@/components/account-nav";
import { ProfileView } from "@/components/account-pages";

export default function ProfilePage() {
  return (
    <div className="mx-auto max-w-5xl px-5 py-12 sm:px-8">
      <AccountNav />
      <h1 className="font-display text-5xl font-semibold tracking-tight">
        Your profile
      </h1>
      <p className="mb-10 mt-3 text-muted">
        Keep your contact details accurate for hosts and providers.
      </p>
      <ProfileView />
    </div>
  );
}
