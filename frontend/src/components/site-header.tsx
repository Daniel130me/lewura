"use client";

import Link from "next/link";
import { useState } from "react";
import { Heart, Menu, X, ChevronDown, LogOut, LayoutDashboard, UserRound } from "lucide-react";
import { useAuth } from "./auth-provider";
import { useWishlist } from "./wishlist-provider";
import { getInitials } from "@/lib/format";

export function SiteHeader() {
  const { user, isLoading, signOut } = useAuth();
  const { listingIds } = useWishlist();
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

  async function handleSignOut() {
    await signOut();
    setAccountOpen(false);
    setMenuOpen(false);
  }

  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <Link className="brand" href="/" aria-label="Lewura home" onClick={() => setMenuOpen(false)}>
          <span className="brand__mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="23" height="23" fill="none">
              <path d="M4 18.5 12 4l8 14.5H4Z" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
              <path d="M8.1 14.5h7.8" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
            </svg>
          </span>
          <span>
            <span className="brand__name">lewura</span>
            <span className="brand__tag">ARRIVE WELL. STAY BEAUTIFULLY.</span>
          </span>
        </Link>

        <nav className="desktop-nav" aria-label="Main navigation">
          <Link href="/">Stays</Link>
          <Link href="/services">Services</Link>
          <Link href="/#how-it-works">How it works</Link>
          <Link href="/host">Become a provider</Link>
        </nav>

        <div className="header-actions">
          <Link className="icon-button" href="/wishlist" aria-label="Wishlist">
            <Heart size={19} />
            {listingIds.length > 0 ? <span className="small">{listingIds.length}</span> : null}
          </Link>

          {!isLoading && user ? (
            <div className="account-wrap">
              <button className="account-button" type="button" onClick={() => setAccountOpen(!accountOpen)} aria-expanded={accountOpen}>
                <span className="avatar">{getInitials((user.firstName + " " + user.lastName).trim() || user.email)}</span>
                <span className="desktop-account-name">{user.firstName || "Account"}</span>
                <ChevronDown size={14} />
              </button>
              {accountOpen ? (
                <div className="account-menu">
                  <Link href="/profile" onClick={() => setAccountOpen(false)}><UserRound size={16} /> My profile</Link>
                  <Link href="/trip" onClick={() => setAccountOpen(false)}><LayoutDashboard size={16} /> My trip</Link>
                  <Link href="/host" onClick={() => setAccountOpen(false)}><LayoutDashboard size={16} /> Host workspace</Link>
                  <button type="button" onClick={handleSignOut}><LogOut size={16} /> Sign out</button>
                </div>
              ) : null}
            </div>
          ) : (
            <>
              <Link className="btn btn--outline header-signup" href="/signup">Create account</Link>
              <Link className="btn" href="/login">Log in</Link>
            </>
          )}

          <button className="icon-button header-menu-button" type="button" aria-label={menuOpen ? "Close menu" : "Open menu"} aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>
            {menuOpen ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>
      </div>

      {menuOpen ? (
        <nav className="mobile-menu" aria-label="Mobile navigation">
          <Link href="/" onClick={() => setMenuOpen(false)}>Stays</Link>
          <Link href="/services" onClick={() => setMenuOpen(false)}>Services</Link>
          <Link href="/#how-it-works" onClick={() => setMenuOpen(false)}>How it works</Link>
          <Link href="/host" onClick={() => setMenuOpen(false)}>Become a provider</Link>
          <Link href="/agent" onClick={() => setMenuOpen(false)}>Agent programme</Link>
          {user ? (
            <>
              <Link href="/profile" onClick={() => setMenuOpen(false)}>My profile</Link>
              <Link href="/trip" onClick={() => setMenuOpen(false)}>My trip</Link>
              <button type="button" onClick={handleSignOut}>Sign out</button>
            </>
          ) : (
            <>
              <Link href="/login" onClick={() => setMenuOpen(false)}>Log in</Link>
              <Link href="/signup" onClick={() => setMenuOpen(false)}>Create account</Link>
            </>
          )}
        </nav>
      ) : null}
    </header>
  );
}
