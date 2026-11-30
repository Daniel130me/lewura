'use client';

import Link from 'next/link';
import { useState } from 'react';
import Logo from './logo';
import { useToast } from '@/lib/session';

/**
 * Footer — prototype columns plus the newsletter form. SIMULATED (flagged):
 * the newsletter has no backend; it acknowledges locally like the prototype.
 */
export default function Footer() {
  const toast = useToast();
  const [email, setEmail] = useState('');

  return (
    <footer>
      <div className="fg">
        <div className="flogo">
          <Logo />
          <p className="sm" style={{ marginTop: 10 }}>
            Ilé + Wúrà — a trusted home, worth its weight in gold.
          </p>
        </div>
        <div>
          <a href="#">About Lewura</a>
          <Link href="/#stays">Stays</Link>
          <Link href="/services">Services</Link>
          <Link href="/host/new">Become a Provider</Link>
        </div>
        <div>
          <a href="#">Help Centre</a>
          <a href="#">Contact</a>
          <a href="#">Terms &amp; Conditions</a>
          <a href="#">Privacy &amp; Cancellation Policy</a>
        </div>
        <form
          id="nlf"
          onSubmit={(e) => {
            e.preventDefault();
            toast('You are on the list — updates coming soon');
            setEmail('');
          }}
        >
          <b>Get the latest deals and updates</b>
          <div className="nl">
            <input
              type="email"
              required
              placeholder="Enter your email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <button aria-label="Subscribe">→</button>
          </div>
        </form>
      </div>
      <p className="sm" style={{ maxWidth: 1200, margin: '28px auto 0', opacity: 0.6 }}>
        © 2026 Lewura. Sample listings, prices and ratings are illustrative. Photos from Unsplash contributors.
      </p>
    </footer>
  );
}
