"use client";

import { useEffect, useState } from "react";
import { PrototypeIcon } from "@/components/prototype-icon";
import { BrowserApiError, postJson } from "@/lib/browser-api";

const STORAGE_KEY = "lewura-anonymous-wishlist";

function readAnonymousWishlist(): string[] {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(value)
      ? value.filter((item) => typeof item === "string")
      : [];
  } catch {
    return [];
  }
}

function writeAnonymousWishlist(items: string[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  window.dispatchEvent(
    new CustomEvent("lewura:wishlist", { detail: { count: items.length } }),
  );
}

export function CardWishlistButton({ listingId }: { listingId: string }) {
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    setSaved(readAnonymousWishlist().includes(listingId));
  }, [listingId]);

  async function toggle() {
    if (pending) return;
    const nextSaved = !saved;
    setSaved(nextSaved);
    setPending(true);

    try {
      const result = await postJson<{ saved: boolean }>(
        "/api/wishlist/toggle",
        { listingId },
      );
      setSaved(result.saved);
    } catch (error) {
      if (!(error instanceof BrowserApiError) || error.status !== 401) {
        setSaved(!nextSaved);
        return;
      }

      // The prototype keeps anonymous saves in-browser until an account exists.
      const current = readAnonymousWishlist();
      const next = nextSaved
        ? Array.from(new Set([...current, listingId]))
        : current.filter((id) => id !== listingId);
      writeAnonymousWishlist(next);
    } finally {
      setPending(false);
    }
  }

  return (
    <button
      aria-label={saved ? "Remove from wishlist" : "Save to wishlist"}
      aria-pressed={saved}
      className={`hb${saved ? " on" : ""}`}
      disabled={pending}
      onClick={toggle}
      type="button"
    >
      <PrototypeIcon name="heart" size={22} />
    </button>
  );
}
