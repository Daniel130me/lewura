"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Copy, Link2, MousePointerClick, Plus, Wallet } from "lucide-react";
import { apiFetch, jsonBody } from "@/lib/api/client";
import { formatNaira } from "@/lib/format";
import { useAuth } from "@/components/auth-provider";
import { EmptyState } from "@/components/empty-state";

interface AgentProfile {
  code: string;
  status: string;
  name: string;
}

interface AgentStats {
  listings: number;
  clicks: number;
  bookingsDriven: number;
  earnedKobo: number;
  paidOutKobo: number;
  lifetimeKobo: number;
}

export default function AgentPage() {
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuth();
  const [profile, setProfile] = useState<AgentProfile | null>(null);
  const [stats, setStats] = useState<AgentStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isActivating, setIsActivating] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  async function loadAgent() {
    const result = await apiFetch<{ profile: AgentProfile | null; stats?: AgentStats }>("/api/agents/me");
    setProfile(result.profile);
    setStats(result.stats || null);
  }

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace("/login?next=/agent");
      return;
    }
    let active = true;
    async function load() {
      try {
        await loadAgent();
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "We couldn't load your agent account.");
      } finally {
        if (active) setIsLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, [authLoading, user, router]);

  async function activateAgent() {
    setError("");
    setIsActivating(true);
    try {
      await apiFetch("/api/agents/activate", jsonBody("POST", {}));
      await loadAgent();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "We couldn't activate your agent account.");
    } finally {
      setIsActivating(false);
    }
  }

  async function copyCode() {
    if (!profile) return;
    await navigator.clipboard.writeText(profile.code);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  if (authLoading || isLoading) return <div className="container page-section"><div className="skeleton skeleton--card" /></div>;

  return (
    <div className="container page-section">
      <div className="page-heading"><span className="eyebrow">Lewura partner network</span><h1>Agent programme</h1><p>Share live stays with people planning a trip and track the referrals connected to your code.</p></div>
      {error ? <div className="form-error" style={{ marginBottom: 18 }}>{error}</div> : null}
      {!profile ? (
        <EmptyState title="Become a Lewura agent" description="Activate your agent profile to receive a unique referral code. Identity verification is required before promoting listings." action={<button className="btn" type="button" onClick={() => void activateAgent()} disabled={isActivating}><Plus size={16} /> {isActivating ? "Activating..." : "Activate agent profile"}</button>} />
      ) : (
        <>
          <section className="panel agent-code-panel">
            <div><span className="badge badge--green">Agent {profile.status.toLowerCase()}</span><h2>Your referral code</h2><p>Share this code with guests or add it to a stay link.</p></div>
            <div className="agent-code">{profile.code}</div>
            <button className="btn btn--outline" type="button" onClick={() => void copyCode()}><Copy size={15} /> {copied ? "Copied" : "Copy code"}</button>
          </section>
          <div className="stat-grid" style={{ marginTop: 18 }}>
            <div className="stat-card"><span>Promoted listings</span><strong>{stats?.listings || 0}</strong></div>
            <div className="stat-card"><span>Listing clicks</span><strong>{stats?.clicks || 0}</strong></div>
            <div className="stat-card"><span>Bookings driven</span><strong>{stats?.bookingsDriven || 0}</strong></div>
            <div className="stat-card"><span>Earned commission</span><strong>{formatNaira((stats?.earnedKobo || 0) / 100)}</strong></div>
          </div>
          <div className="panel" style={{ marginTop: 18 }}>
            <h2>How it works</h2>
            <div className="data-list">
              <div className="data-row"><span className="row"><Link2 size={16} /> Choose live stays and share your referral link.</span></div>
              <div className="data-row"><span className="row"><MousePointerClick size={16} /> Clicks and paid bookings are attributed to your code.</span></div>
              <div className="data-row"><span className="row"><Wallet size={16} /> Commission is recorded by the backend after a verified payment.</span></div>
            </div>
            <p className="form-hint">To promote listings you must complete the required identity verification (Tier 2).</p>
          </div>
        </>
      )}
    </div>
  );
}
