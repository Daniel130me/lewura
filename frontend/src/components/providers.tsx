"use client";

import type { ReactNode } from "react";
import { AuthProvider } from "./auth-provider";
import { WishlistProvider } from "./wishlist-provider";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <WishlistProvider>{children}</WishlistProvider>
    </AuthProvider>
  );
}
