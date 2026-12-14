'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { postJson } from '@/lib/browser-api';

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  async function login(formData: FormData) {
    setPending(true);
    setError('');
    try {
      await postJson('/api/auth/login', { email: formData.get('email'), password: formData.get('password') });
      const destination = searchParams.get('next');
      router.replace(destination?.startsWith('/') && !destination.startsWith('//') ? destination : '/');
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Sign in failed. Please try again.');
    } finally { setPending(false); }
  }

  return (
    <form action={login} className="mt-8 grid gap-5">
      <label className="text-sm font-semibold">Email address<input autoComplete="email" className="mt-2 block w-full rounded-xl border border-line bg-white px-4 py-3 font-normal outline-none transition focus:border-brand" name="email" required type="email" /></label>
      <label className="text-sm font-semibold">Password<input autoComplete="current-password" className="mt-2 block w-full rounded-xl border border-line bg-white px-4 py-3 font-normal outline-none transition focus:border-brand" minLength={8} name="password" required type="password" /></label>
      {error ? <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700" role="alert">{error}</p> : null}
      <button className="rounded-xl bg-brand px-5 py-3.5 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50" disabled={pending} type="submit">{pending ? 'Signing in…' : 'Sign in'}</button>
      <p className="text-center text-sm text-muted">New to Lewura? <Link className="font-semibold text-brand hover:text-brand-dark" href="/signup">Create an account</Link></p>
    </form>
  );
}
