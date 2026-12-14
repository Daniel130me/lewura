import Link from 'next/link';
import { ListingForm } from '@/components/listing-form';

export default function NewListingPage() { return <div className="mx-auto max-w-5xl px-5 py-12 sm:px-8"><Link className="text-sm font-semibold text-brand" href="/host">← Back to hosting</Link><h1 className="mt-7 font-display text-5xl font-semibold tracking-tight">List your property</h1><p className="mb-10 mt-3 max-w-2xl leading-7 text-muted">Create a secure draft, upload property evidence, and prepare the listing for Lewura review.</p><ListingForm /></div>; }
