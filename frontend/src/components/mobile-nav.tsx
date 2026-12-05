"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Heart, Luggage, MessageCircle, UserRound } from "lucide-react";

const ITEMS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/wishlist", label: "Saved", icon: Heart },
  { href: "/trip", label: "My trip", icon: Luggage },
  { href: "/messages", label: "Inbox", icon: MessageCircle },
  { href: "/profile", label: "Profile", icon: UserRound },
];

export function MobileNav() {
  const pathname = usePathname();

  return (
    <nav className="mobile-nav" aria-label="Quick navigation">
      {ITEMS.map((item) => {
        const Icon = item.icon;
        const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
        return (
          <Link className={active ? "active" : ""} href={item.href} key={item.href} aria-current={active ? "page" : undefined}>
            <Icon size={19} strokeWidth={active ? 2.5 : 2} />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
