"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { ArrowRight, BadgeCheck, BriefcaseBusiness, Heart, Luggage, ShieldCheck, UserRound } from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { getInitials } from "@/lib/format";

export default function ProfilePage() {
  const router = useRouter();
  const { user, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading && !user) router.replace("/login?next=/profile");
  }, [isLoading, user, router]);

  if (isLoading || !user) return <div className="container page-section"><div className="skeleton skeleton--card" /></div>;

  const displayName = (user.firstName + " " + user.lastName).trim() || "Lewura member";

  return (
    <div className="container page-section">
      <div className="page-heading">
        <span className="eyebrow">Your account</span>
        <h1>Welcome, {user.firstName || "there"}</h1>
        <p>Manage your profile and get back to the parts of Lewura you use most.</p>
      </div>
      <section className="panel profile-summary">
        <span className="avatar avatar--large">{getInitials(displayName)}</span>
        <div><h2>{displayName}</h2><p>{user.email}</p><span className="badge"><BadgeCheck size={13} /> {user.role || "Guest"} account</span></div>
      </section>
      <div className="dashboard-grid" style={{ marginTop: 18 }}>
        <Link className="panel action-panel" href="/trip"><Luggage size={22} /><h3>My Trip</h3><p>See your current and past bookings.</p><span className="text-link">Open My Trip <ArrowRight size={14} /></span></Link>
        <Link className="panel action-panel" href="/wishlist"><Heart size={22} /><h3>Wishlist</h3><p>Return to stays you have saved.</p><span className="text-link">View saved stays <ArrowRight size={14} /></span></Link>
        <Link className="panel action-panel" href="/host"><BriefcaseBusiness size={22} /><h3>Host workspace</h3><p>Manage your property listings and guest bookings.</p><span className="text-link">Open workspace <ArrowRight size={14} /></span></Link>
        <Link className="panel action-panel" href="/agent"><ShieldCheck size={22} /><h3>Agent programme</h3><p>Promote live stays and view referral earnings.</p><span className="text-link">Explore programme <ArrowRight size={14} /></span></Link>
      </div>
    </div>
  );
}
