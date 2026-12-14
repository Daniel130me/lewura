import type { Metadata } from 'next';
import { Suspense } from 'react';
import { LoginForm } from '@/components/login-form';

export const metadata: Metadata = { title: 'Sign in', robots: { index: false, follow: false } };

export default function LoginPage() {
  return <div className="mx-auto min-h-[70dvh] max-w-md px-5 py-16 sm:px-0"><p className="text-sm font-semibold text-brand">Welcome back</p><h1 className="mt-2 font-display text-5xl font-semibold tracking-tight">Sign in to Lewura.</h1><p className="mt-4 text-sm leading-6 text-muted">Manage your trips, saved stays, and hosting workspace.</p><Suspense><LoginForm /></Suspense></div>;
}
