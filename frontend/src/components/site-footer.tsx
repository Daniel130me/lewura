import Link from "next/link";
import { BrandMark } from "./brand-mark";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div className="footer-brand">
            <BrandMark light />
            <p>Discover verified places to stay and trusted services for your time in Lagos. Plan the details of your trip in one place.</p>
          </div>
          <div className="footer-column">
            <h3>Explore</h3>
            <Link href="/">Stays</Link>
            <Link href="/services">Services</Link>
            <Link href="/#how-it-works">How it works</Link>
            <Link href="/agent">Agent programme</Link>
          </div>
          <div className="footer-column">
            <h3>Partner with us</h3>
            <Link href="/host">Become a provider</Link>
            <Link href="/host/listings/new">List a property</Link>
            <Link href="/host/bookings">Manage bookings</Link>
          </div>
          <div className="footer-column">
            <h3>Support</h3>
            <Link href="/messages">Messages</Link>
            <Link href="/profile">My profile</Link>
            <a href="mailto:support@lewura.com">Contact support</a>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© 2026 Lewura. All rights reserved.</span>
          <span>Ilé + Wúrà — a trusted home, worth its weight in gold.</span>
        </div>
      </div>
    </footer>
  );
}
