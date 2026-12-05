"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ClipboardList, X } from "lucide-react";
import { apiFetch, jsonBody } from "@/lib/api/client";
import { useAuth } from "@/components/auth-provider";
import { EmptyState } from "@/components/empty-state";

interface ReviewItem {
  id: string;
  status: string;
  vs: string;
  proto: { s?: unknown[]; x?: { title?: string; addr?: string; desc?: string; host?: { name?: string } } } | null;
  photos: string[];
}

export default function AdminPage() {
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuth();
  const [items, setItems] = useState<ReviewItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");

  async function loadQueue() {
    const result = await apiFetch<{ listings: ReviewItem[] }>("/api/sync/all");
    setItems((result.listings || []).filter((item) => ["PENDING", "REREVIEW"].includes(item.status)));
  }

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace("/login?next=/admin");
      return;
    }
    if (user.role !== "admin") {
      setError("This area is restricted to Lewura administrators.");
      setIsLoading(false);
      return;
    }
    let active = true;
    async function load() {
      try {
        await loadQueue();
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "We couldn't load the review queue.");
      } finally {
        if (active) setIsLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, [authLoading, user, router]);

  async function decide(id: string, action: "approve" | "reject") {
    setError("");
    setBusyId(id);
    try {
      await apiFetch("/api/sync/decisions", jsonBody("POST", {
        id,
        action,
        reason: action === "reject" ? "Please review the listing requirements and resubmit." : "",
      }));
      await loadQueue();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "We couldn't save the review decision.");
    } finally {
      setBusyId("");
    }
  }

  if (authLoading || isLoading) return <div className="container page-section"><div className="skeleton skeleton--card" /></div>;

  return (
    <div className="container dashboard-shell">
      <div className="page-heading"><span className="eyebrow">Platform administration</span><h1>Listing review queue</h1><p>Review submitted property listings and record a decision.</p></div>
      {error ? <div className="form-error" style={{ marginBottom: 18 }}>{error}</div> : null}
      {items.length ? (
        <div className="stack">
          {items.map((item) => (
            <article className="panel" key={item.id}>
              <div className="spread"><div><span className="badge badge--amber">{item.status}</span><h2 style={{ marginTop: 10 }}>{item.proto?.x?.title || "Untitled property"}</h2><p>{item.proto?.x?.addr || "Location not provided"}</p></div><span className="small muted">{item.photos.length} photos</span></div>
              <p>{item.proto?.x?.desc || "No description provided."}</p>
              <div className="row">
                <button className="btn btn--small" type="button" disabled={busyId === item.id} onClick={() => void decide(item.id, "approve")}><Check size={15} /> Approve</button>
                <button className="btn btn--outline btn--small" type="button" disabled={busyId === item.id} onClick={() => void decide(item.id, "reject")}><X size={15} /> Request changes</button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <EmptyState icon={<ClipboardList size={22} />} title="The review queue is clear" description="There are no pending synced property submissions to review." />
      )}
    </div>
  );
}
