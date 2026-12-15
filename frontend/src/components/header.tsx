"use client";

import Link from "next/link";
import { useState } from "react";
import { Logo } from "@/components/logo";
import { PrototypeIcon } from "@/components/prototype-icon";

export function Header() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header>
      <Logo />
      <nav id="nv" aria-label="Main navigation">
        <Link href="/#stays">Stays</Link>
        <Link href="/services">Services</Link>
        <Link href="/#how">How it works</Link>
      </nav>
      <div className="ha">
        <span id="acct">
          <Link className="btn ghost hd" href="/login">
            Log in
          </Link>
          <Link className="btn" href="/signup">
            Sign up
          </Link>
        </span>
        <div className="mw">
          <button
            className="mb"
            type="button"
            aria-haspopup="true"
            aria-expanded={menuOpen}
            aria-label="Open menu"
            onClick={() => setMenuOpen((open) => !open)}
          >
            <PrototypeIcon name="menu" size={20} />
          </button>
          <div className="mn" hidden={!menuOpen}>
            <Link className="mi mo" href="/#stays">
              <PrototypeIcon name="home" />
              Stays
            </Link>
            <Link className="mi mo" href="/services">
              <PrototypeIcon name="car" />
              Services
            </Link>
            <Link className="mi mo" href="/#how">
              <PrototypeIcon name="sparkles" />
              How it works
            </Link>
            <hr className="mo" />
            <Link className="mi" href="/wishlist">
              <PrototypeIcon name="heart" />
              Wishlist<span className="bd">0</span>
            </Link>
            <Link className="mi" href="/trips">
              <PrototypeIcon name="calendar" />
              My Trip
            </Link>
            <Link className="mi" href="/inbox">
              <PrototypeIcon name="chat" />
              Messages
            </Link>
            <Link className="mi" href="/profile">
              <PrototypeIcon name="user" />
              Profile
            </Link>
            <hr />
            <Link className="mi" href="/host">
              <PrototypeIcon name="home" />
              <span>
                Become a Provider
                <small>Host a property or offer a service</small>
              </span>
            </Link>
            <Link className="mi" href="/about">
              <PrototypeIcon name="chat" />
              Help Centre
            </Link>
          </div>
        </div>
      </div>
    </header>
  );
}
