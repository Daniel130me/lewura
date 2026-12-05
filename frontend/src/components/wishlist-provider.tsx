"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { apiFetch, jsonBody } from "@/lib/api/client";
import { useAuth } from "./auth-provider";

interface WishlistContextValue {
  listingIds: string[];
  isSaved: (listingId: string) => boolean;
  toggle: (listingId: string) => Promise<void>;
  isLoading: boolean;
}

const WishlistContext = createContext<WishlistContextValue | null>(null);
const LOCAL_KEY = "lw_wishlist_ids";

export function WishlistProvider({ children }: { children: ReactNode }) {
  const { user, isLoading: authLoading } = useAuth();
  const [listingIds, setListingIds] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (authLoading) return;
    let active = true;

    async function loadWishlist() {
      try {
        if (user) {
          const result = await apiFetch<{ items?: Array<number | { sid?: string }> }>("/api/sync/wishlist");
          const ids = (result.items || [])
            .map((item) => (typeof item === "object" ? item.sid : undefined))
            .filter((id): id is string => Boolean(id));
          if (active) setListingIds(Array.from(new Set(ids)));
        } else {
          const saved = window.localStorage.getItem(LOCAL_KEY);
          if (active) setListingIds(saved ? (JSON.parse(saved) as string[]) : []);
        }
      } catch {
        const saved = window.localStorage.getItem(LOCAL_KEY);
        if (active) setListingIds(saved ? (JSON.parse(saved) as string[]) : []);
      } finally {
        if (active) setIsLoading(false);
      }
    }

    void loadWishlist();
    return () => {
      active = false;
    };
  }, [authLoading, user]);

  const toggle = useCallback(async (listingId: string) => {
    const next = listingIds.includes(listingId)
      ? listingIds.filter((id) => id !== listingId)
      : [...listingIds, listingId];

    setListingIds(next);
    window.localStorage.setItem(LOCAL_KEY, JSON.stringify(next));

    if (user) {
      try {
        await apiFetch("/api/sync/wishlist", jsonBody("PUT", {
          items: next.map((sid, index) => ({ i: index, sid })),
        }));
      } catch {
        // Keep the local change; the next page load can retry from local state.
      }
    }
  }, [listingIds, user]);

  const value = useMemo(
    () => ({ listingIds, isSaved: (id: string) => listingIds.includes(id), toggle, isLoading }),
    [listingIds, toggle, isLoading],
  );

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export function useWishlist(): WishlistContextValue {
  const context = useContext(WishlistContext);
  if (!context) throw new Error("useWishlist must be used inside WishlistProvider");
  return context;
}
