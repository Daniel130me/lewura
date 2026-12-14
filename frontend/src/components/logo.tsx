import Link from 'next/link';

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link className={`inline-flex items-center gap-2 font-display text-3xl font-semibold tracking-tight ${light ? 'text-white' : 'text-ink'}`} href="/" aria-label="Lewura home">
      <span className="grid size-9 place-items-center rounded-[0.75rem] bg-brand text-lg font-bold text-white">L</span>
      Lewura
    </Link>
  );
}
