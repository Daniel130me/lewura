'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import Logo from './logo';
import { Icon } from './icons';
import { api } from '@/lib/api';
import { useSession, useToast } from '@/lib/session';

/**
 * Header — prototype layout (logo, nav, auth area, mobile menu). The account
 * menu replaces the prototype's "coming soon" toasts with real routes now
 * that accounts exist.
 */
export default function Header() {
  const { user, loading, setUser } = useSession();
  const toast = useToast();
  const router = useRouter();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

  // Close any open menu whenever the route changes.
  useEffect(() => {
    setMenuOpen(false);
    setAccountOpen(false);
  }, [pathname]);

  async function logout(): Promise<void> {
    await api('/auth/logout', { method: 'POST' });
    setUser(null);
    toast('Logged out');
    router.push('/');
  }

  return (
    <header>
      <Link className="logo" href="/" aria-label="Lewura">
        <Logo />
      </Link>

      <nav id="nv">
        <Link href="/#stays">Stays</Link>
        <Link href="/services">Services</Link>
        <Link href="/#how">How it works</Link>
      </nav>

      <div className="ha">
        {loading ? null : user ? (
          <div className="acct">
            <button
              className="avatar"
              aria-label="Account menu"
              onClick={() => setAccountOpen((v) => !v)}
            >
              {(user.firstName || user.email || '?').slice(0, 1).toUpperCase()}
            </button>
            {accountOpen && (
              <div className="amenu" role="menu">
                <Link href="/trips"><Icon name="cal" size={16} /> My trips</Link>
                <Link href="/wishlist"><Icon name="heart" size={16} /> Wishlist</Link>
                <Link href="/host"><Icon name="dash" size={16} /> Host dashboard</Link>
                <Link href="/profile"><Icon name="user" size={16} /> Profile</Link>
                <button onClick={() => void logout()}><Icon name="out" size={16} /> Log out</button>
              </div>
            )}
          </div>
        ) : (
          <>
            <Link className="btn ghost hd" href="/login">Log in</Link>
            <Link className="btn" href="/signup">Sign up</Link>
          </>
        )}
        <button className="bg" id="mb" aria-label="Menu" onClick={() => setMenuOpen((v) => !v)}>
          ☰
        </button>
      </div>

      {menuOpen && (
        <div className="mnav">
          <Link href="/#stays">Stays</Link>
          <Link href="/services">Services</Link>
          <Link href="/#how">How it works</Link>
          {user ? (
            <>
              <Link href="/trips">My trips</Link>
              <Link href="/wishlist">Wishlist</Link>
              <Link href="/host">Host dashboard</Link>
              <Link href="/profile">Profile</Link>
              <button onClick={() => void logout()}>Log out</button>
            </>
          ) : (
            <>
              <Link href="/login">Log in</Link>
              <Link href="/signup">Sign up</Link>
            </>
          )}
        </div>
      )}
    </header>
  );
}
