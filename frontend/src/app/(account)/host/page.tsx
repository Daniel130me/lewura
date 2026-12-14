import { AccountNav } from '@/components/account-nav';
import { HostDashboard } from '@/components/host-dashboard';

export default function HostPage() { return <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8"><AccountNav /><div className="mb-10"><p className="text-sm font-semibold text-brand">Host workspace</p><h1 className="mt-2 font-display text-5xl font-semibold tracking-tight">Your hosting overview</h1></div><HostDashboard /></div>; }
