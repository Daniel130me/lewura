import Link from 'next/link';
import { Logo } from '@/components/logo';

export function Footer() {
  return (
    <footer className="mt-24 bg-ink text-white">
      <div className="mx-auto grid max-w-7xl gap-12 px-5 py-16 sm:px-8 lg:grid-cols-[1.5fr_1fr_1fr]">
        <div>
          <Logo light />
          <p className="mt-5 max-w-sm text-sm leading-7 text-white/65">Ilé + Wúrà — a trusted home, worth its weight in gold. Verified stays and trusted services for Lagos travel.</p>
        </div>
        <nav className="grid content-start gap-3 text-sm" aria-label="Explore">
          <p className="mb-2 font-semibold text-white">Explore</p>
          <Link className="text-white/65 hover:text-white" href="/stays">Stays</Link>
          <Link className="text-white/65 hover:text-white" href="/services">Services</Link>
          <Link className="text-white/65 hover:text-white" href="/host">Become a host</Link>
        </nav>
        <nav className="grid content-start gap-3 text-sm" aria-label="Legal">
          <p className="mb-2 font-semibold text-white">Information</p>
          <Link className="text-white/65 hover:text-white" href="/about">About Lewura</Link>
          <Link className="text-white/65 hover:text-white" href="/terms">Terms</Link>
          <Link className="text-white/65 hover:text-white" href="/privacy">Privacy</Link>
        </nav>
      </div>
      <div className="mx-auto max-w-7xl border-t border-white/10 px-5 py-6 text-xs text-white/45 sm:px-8">© {new Date().getFullYear()} Lewura. All rights reserved.</div>
    </footer>
  );
}
