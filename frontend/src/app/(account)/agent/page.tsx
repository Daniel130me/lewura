import { AccountNav } from "@/components/account-nav";
import { AgentDashboard } from "@/components/agent-dashboard";

export default function AgentPage() {
  return (
    <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8">
      <AccountNav />
      <p className="text-sm font-semibold text-brand">Lewura agent programme</p>
      <h1 className="mt-2 font-display text-5xl font-semibold tracking-tight">
        Share stays you trust.
      </h1>
      <p className="mb-10 mt-3 max-w-2xl leading-7 text-muted">
        Create tracked referral links, monitor attributed bookings, and review
        earnings.
      </p>
      <AgentDashboard />
    </div>
  );
}
