import Link from 'next/link';
import { Logo } from '@/components/logo';

const links = [
  { href: '/stays', label: 'Stays' },
  { href: '/services', label: 'Services' },
  { href: '/#how-it-works', label: 'How it works' },
] as const;

export function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-canvas/90 backdrop-blur-xl">
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-6 px-5 sm:px-8">
        <Logo />
        <nav className="hidden items-center gap-8 md:flex" aria-label="Main navigation">
          {links.map((link) => <Link className="text-sm font-medium text-muted transition-colors hover:text-ink" href={link.href} key={link.href}>{link.label}</Link>)}
        </nav>
        <div className="flex items-center gap-2">
          <Link className="hidden rounded-xl px-4 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-white sm:inline-flex" href="/host">List your property</Link>
          <Link className="rounded-xl bg-ink px-4 py-2.5 text-sm font-semibold text-white transition-transform hover:-translate-y-0.5 active:translate-y-0" href="/login">Sign in</Link>
        </div>
      </div>
    </header>
  );
}
