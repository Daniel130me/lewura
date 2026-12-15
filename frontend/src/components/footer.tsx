import Link from 'next/link';
import { Logo } from '@/components/logo';
import { siteConfig } from '@/lib/site';

export function Footer() {
  return (
    <footer className="mt-8 bg-ink px-[5vw] py-12 text-white/80">
      <div className="mx-auto grid max-w-7xl gap-8 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.6fr]">
        <div><Logo light /><p className="mt-3 max-w-sm text-xs leading-6 text-white/60">Ilé + Wúrà — a trusted home, worth its weight in gold.</p></div>
        <nav className="grid content-start gap-2 text-sm" aria-label="Explore"><Link href="/about">About Lewura</Link><Link href="/stays">Stays</Link><Link href="/services">Services</Link><Link href="/host">Become a Provider</Link></nav>
        <nav className="grid content-start gap-2 text-sm" aria-label="Help and legal"><a href={`mailto:${siteConfig.email}`}>Help Centre</a><a href={`mailto:${siteConfig.email}`}>Contact</a><Link href="/terms">Terms &amp; Conditions</Link><Link href="/privacy">Privacy &amp; Cancellation Policy</Link></nav>
        <form action="#" className="content-start"><label className="text-sm font-bold" htmlFor="newsletter-email">Get the latest deals and updates</label><div className="mt-2 flex"><input className="min-w-0 flex-1 rounded-l-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm text-white outline-none focus:border-brand" id="newsletter-email" type="email" placeholder="Enter your email address" /><button className="rounded-r-xl bg-brand px-4 font-bold text-white" type="submit" aria-label="Subscribe">→</button></div></form>
      </div>
      <p className="mx-auto mt-8 max-w-7xl text-xs text-white/40">© {new Date().getFullYear()} Lewura. Sample listings, prices and ratings are illustrative placeholders. Photos from Unsplash contributors.</p>
    </footer>
  );
}
