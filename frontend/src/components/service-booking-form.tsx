'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { postJson } from '@/lib/browser-api';
import type { Provider } from '@/lib/types';

export function ServiceBookingForm({ provider }: { provider: Provider }) {
  const router = useRouter();
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  async function submit(formData: FormData) {
    setPending(true);
    setError('');
    try {
      const response = await postJson<{ code: string }>('/api/bookings', {
        providerId: provider.id,
        date: formData.get('date'),
        time: formData.get('time'),
      });
      router.push(`/trips?created=${encodeURIComponent(response.code)}`);
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : 'Could not request this service.';
      if ('status' in (caught as object) && (caught as { status: number }).status === 401) {
        router.push(`/login?next=${encodeURIComponent('/services')}`);
        return;
      }
      setError(message);
    } finally {
      setPending(false);
    }
  }

  return (
    <details className="relative">
      <summary className="cursor-pointer list-none rounded-xl bg-brand px-5 py-3 text-center text-sm font-semibold text-white hover:bg-brand-dark">Request service</summary>
      <form action={submit} className="mt-3 grid min-w-56 gap-3 rounded-2xl border border-line bg-canvas p-4">
        <label className="text-xs font-semibold text-muted">Date<input className="mt-1.5 block w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink" name="date" required type="date" /></label>
        <label className="text-xs font-semibold text-muted">Time<input className="mt-1.5 block w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink" defaultValue="10:00" name="time" required type="time" /></label>
        {error ? <p className="text-xs text-red-700" role="alert">{error}</p> : null}
        <button className="rounded-lg bg-ink px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50" disabled={pending} type="submit">{pending ? 'Sending…' : 'Confirm request'}</button>
      </form>
    </details>
  );
}
