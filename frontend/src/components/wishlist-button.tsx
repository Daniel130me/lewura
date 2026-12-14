'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Icon } from '@/components/icons';
import { postJson } from '@/lib/browser-api';

export function WishlistButton({ listingId }: { listingId: string }) {
  const router = useRouter();
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);

  async function toggle() {
    setPending(true);
    try {
      const result = await postJson<{ saved: boolean }>('/api/wishlist/toggle', { listingId });
      setSaved(result.saved);
    } catch (error) {
      if ('status' in (error as object) && (error as { status: number }).status === 401) router.push(`/login?next=${encodeURIComponent(`/stays/${listingId}`)}`);
    } finally {
      setPending(false);
    }
  }

  return <button aria-label={saved ? 'Remove from wishlist' : 'Save to wishlist'} className="inline-flex items-center gap-2 rounded-xl border border-line bg-white px-4 py-2.5 text-sm font-semibold hover:bg-canvas disabled:opacity-50" disabled={pending} onClick={toggle} type="button"><Icon className={`size-4 ${saved ? 'fill-brand text-brand' : ''}`} name="heart" />{saved ? 'Saved' : 'Save'}</button>;
}
