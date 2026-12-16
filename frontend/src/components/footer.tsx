"use client";

import Link from "next/link";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { Logo } from "@/components/logo";

export function Footer() {
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [message, setMessage] = useState("");

  useEffect(
    () => () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    },
    [],
  );

  function subscribe(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    event.currentTarget.reset();
    setMessage("Thanks — you're on the list!");
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => setMessage(""), 2800);
  }

  return (
    <footer>
      <div className="ft">
        <div className="fb">
          <Logo light className="footer-logo" />
          <p>Ilé + Wúrà: a trusted home, worth its weight in gold.</p>
          <form onSubmit={subscribe}>
            <b>Get the latest deals and updates</b>
            <div className="nl">
              <input
                type="email"
                required
                placeholder="Enter your email address"
                aria-label="Email address"
              />
              <button type="submit" aria-label="Subscribe">
                →
              </button>
            </div>
          </form>
        </div>
        <div className="fc2">
          <div>
            <h4>Explore</h4>
            <Link href="/#stays">Stays</Link>
            <Link href="/services">Services</Link>
            <Link href="/#how">How it works</Link>
            <Link href="/host">Become a Provider</Link>
          </div>
          <div>
            <h4>Support</h4>
            <Link href="/about">Help Centre</Link>
            <Link href="/about">Contact</Link>
          </div>
          <div>
            <h4>Legal</h4>
            <Link href="/terms">Terms &amp; Conditions</Link>
            <Link href="/privacy">Privacy Policy</Link>
            <Link href="/privacy">Cancellation Policy</Link>
          </div>
        </div>
      </div>
      <p className="fcp">
        © 2026 Lewura. Sample listings, prices, ratings and testimonials are
        illustrative placeholders. Photos from Unsplash contributors.
      </p>
      <div className={`toast${message ? " on" : ""}`} role="status">
        {message}
      </div>
    </footer>
  );
}
