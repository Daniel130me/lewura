import type { Metadata } from 'next';
import { SignupForm } from '@/components/signup-form';

export const metadata: Metadata = { title: 'Create an account', robots: { index: false, follow: false } };

export default function SignupPage() {
  return <div className="mx-auto min-h-[70dvh] max-w-md px-5 py-16 sm:px-0"><p className="text-sm font-semibold text-brand">Start your next stay</p><h1 className="mt-2 font-display text-5xl font-semibold tracking-tight">Create your account.</h1><p className="mt-4 text-sm leading-6 text-muted">Your session is protected with an httpOnly cookie and your password is never stored in the browser.</p><SignupForm /></div>;
}
