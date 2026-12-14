'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { formatNaira } from '@/components/listing-card';
import { postJson } from '@/lib/browser-api';

export function ReservationForm({ listingId, maxGuests, petsAllowed, pricePerNight }: { listingId: string; maxGuests: number; petsAllowed: boolean; pricePerNight: number }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  async function reserve(formData: FormData) {
    setPending(true);
    setError('');
    try {
      const agentCode = searchParams.get('agent') ?? undefined;
      const response = await postJson<{ code: string }>('/api/bookings', {
        listingId,
        checkIn: formData.get('checkIn'),
        checkOut: formData.get('checkOut'),
        adults: Number(formData.get('adults')),
        children: Number(formData.get('children')),
        pets: Number(formData.get('pets')),
        addOnIds: [],
        ...(agentCode ? { agentCode } : {}),
      });
      router.push(`/trips?created=${encodeURIComponent(response.code)}`);
    } catch (caught) {
      if ('status' in (caught as object) && (caught as { status: number }).status === 401) {
        router.push(`/login?next=${encodeURIComponent(`/stays/${listingId}`)}`);
        return;
      }
      setError(caught instanceof Error ? caught.message : 'Could not create this booking.');
    } finally {
      setPending(false);
    }
  }

  return (
    <form action={reserve} className="rounded-3xl bg-white p-6 shadow-soft lg:sticky lg:top-28">
      <p className="text-2xl font-semibold">{formatNaira(pricePerNight)} <span className="text-sm font-normal text-muted">/ night</span></p>
      <div className="mt-6 grid grid-cols-2 overflow-hidden rounded-xl border border-line">
        <label className="border-r border-line p-3 text-[0.68rem] font-bold uppercase tracking-wider text-muted">Check-in<input className="mt-1 block w-full bg-transparent text-sm font-medium text-ink outline-none" name="checkIn" required type="date" /></label>
        <label className="p-3 text-[0.68rem] font-bold uppercase tracking-wider text-muted">Check-out<input className="mt-1 block w-full bg-transparent text-sm font-medium text-ink outline-none" name="checkOut" required type="date" /></label>
        <label className="border-r border-t border-line p-3 text-[0.68rem] font-bold uppercase tracking-wider text-muted">Adults<input className="mt-1 block w-full bg-transparent text-sm font-medium text-ink outline-none" defaultValue="1" max={maxGuests} min="1" name="adults" type="number" /></label>
        <label className="border-t border-line p-3 text-[0.68rem] font-bold uppercase tracking-wider text-muted">Children<input className="mt-1 block w-full bg-transparent text-sm font-medium text-ink outline-none" defaultValue="0" max={maxGuests - 1} min="0" name="children" type="number" /></label>
        <label className="col-span-2 border-t border-line p-3 text-[0.68rem] font-bold uppercase tracking-wider text-muted">Pets<input className="mt-1 block w-full bg-transparent text-sm font-medium text-ink outline-none disabled:opacity-50" defaultValue="0" disabled={!petsAllowed} max="5" min="0" name="pets" type="number" /></label>
      </div>
      {error ? <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700" role="alert">{error}</p> : null}
      <button className="mt-5 w-full rounded-xl bg-brand px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-brand-dark active:scale-[0.99] disabled:opacity-50" disabled={pending} type="submit">{pending ? 'Checking availability…' : 'Reserve'}</button>
      <p className="mt-4 text-center text-xs leading-5 text-muted">Your final price is calculated securely by the server before payment.</p>
    </form>
  );
}
