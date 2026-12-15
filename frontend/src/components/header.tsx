import Link from 'next/link';
import { Icon } from '@/components/icons';
import { Logo } from '@/components/logo';

const links = [
  { href: '/stays', label: 'Stays' },
  { href: '/services', label: 'Services' },
  { href: '/#how-it-works', label: 'How it works' },
] as const;

export function Header() {
  return (
    <header className="sticky top-0 z-50 border-b border-line bg-canvas/95 backdrop-blur-xl">
      <div className="mx-auto grid min-h-16 max-w-[1440px] grid-cols-[1fr_auto] items-center gap-6 px-[5vw] md:grid-cols-[1fr_auto_1fr]">
        <Logo />
        <nav className="hidden items-center gap-8 md:flex" aria-label="Main navigation">
          {links.map((link) => <Link className="relative py-2 text-sm font-semibold after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:origin-left after:scale-x-0 after:bg-brand after:transition-transform hover:after:scale-x-100" href={link.href} key={link.href}>{link.label}</Link>)}
        </nav>
        <div className="flex items-center justify-self-end gap-2">
          <Link className="hidden rounded-full border border-brand px-5 py-2 text-sm font-bold text-brand transition hover:bg-brand-soft sm:inline-flex" href="/login">Log in</Link>
          <Link className="hidden rounded-full bg-brand px-5 py-2 text-sm font-bold text-white transition hover:bg-brand-dark sm:inline-flex" href="/signup">Sign up</Link>
          <details className="group relative">
            <summary className="grid size-11 cursor-pointer list-none place-items-center rounded-full bg-brand-soft text-ink marker:content-none" aria-label="Open menu">
              <Icon className="size-5" name="menu" />
            </summary>
            <nav className="absolute right-0 top-[calc(100%+0.65rem)] flex w-64 flex-col gap-1 rounded-2xl border border-line bg-white p-2 shadow-soft" aria-label="Account and mobile navigation">
              {links.map((link) => <Link className="rounded-xl px-4 py-3 text-sm font-semibold hover:bg-brand-soft" href={link.href} key={link.href}>{link.label}</Link>)}
              <Link className="rounded-xl px-4 py-3 text-sm font-semibold hover:bg-brand-soft" href="/host">Become a provider</Link>
              <div className="my-1 border-t border-line sm:hidden" />
              <Link className="rounded-xl px-4 py-3 text-sm font-semibold hover:bg-brand-soft sm:hidden" href="/login">Log in</Link>
              <Link className="rounded-xl bg-brand px-4 py-3 text-sm font-semibold text-white sm:hidden" href="/signup">Sign up</Link>
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}
