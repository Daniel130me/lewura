import Link from "next/link";
import { PrototypeIcon } from "@/components/prototype-icon";

const items = [
  { href: "/", label: "Home", icon: "home" },
  { href: "/wishlist", label: "Wishlist", icon: "heart" },
  { href: "/trips", label: "My Trip", icon: "calendar" },
  { href: "/inbox", label: "Inbox", icon: "chat" },
  { href: "/profile", label: "Profile", icon: "user" },
] as const;

export function MobileNav() {
  return (
    <nav className="bn" aria-label="Primary">
      {items.map((item) => (
        <Link href={item.href} key={item.href}>
          <PrototypeIcon name={item.icon} size={22} />
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
