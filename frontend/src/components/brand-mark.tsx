import Link from "next/link";

export function BrandMark({ light = false }: { light?: boolean }) {
  return (
    <Link className="brand" href="/" aria-label="Lewura home">
      <span className="brand__mark" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="23" height="23" fill="none">
          <path d="M4 18.5 12 4l8 14.5H4Z" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M8.1 14.5h7.8" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      </span>
      <span>
        <span className="brand__name" style={light ? { color: "white" } : undefined}>lewura</span>
        <span className="brand__tag" style={light ? { color: "#c3bdcf" } : undefined}>ARRIVE WELL. STAY BEAUTIFULLY.</span>
      </span>
    </Link>
  );
}
