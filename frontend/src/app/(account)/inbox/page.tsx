import { AccountNav } from "@/components/account-nav";
import { Inbox } from "@/components/inbox";

export default function InboxPage() {
  return (
    <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8">
      <AccountNav />
      <h1 className="font-display text-5xl font-semibold tracking-tight">
        Inbox
      </h1>
      <p className="mb-10 mt-3 text-muted">
        Private guest and host conversations for paid stays.
      </p>
      <Inbox />
    </div>
  );
}
