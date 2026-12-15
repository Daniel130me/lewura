import Link from 'next/link';

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link className={`inline-flex items-center gap-2 text-[1.35rem] font-extrabold tracking-[-0.04em] ${light ? 'text-white' : 'text-brand'}`} href="/" aria-label="Lewura home">
      <svg className="size-8" viewBox="0 0 40 40" fill="none" aria-hidden="true">
        <path d="M20 4.5 7.2 12.8v10.7c0 6.7 5.3 10.5 12.8 12 7.5-1.5 12.8-5.3 12.8-12V12.8L20 4.5Z" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
        <path d="m12.4 20.4 5.1 5.1 11-12" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="m5.5 10.5 14.5-9 14.5 9" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
      <span>Léwura</span>
    </Link>
  );
}
