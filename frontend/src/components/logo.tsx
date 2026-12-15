import Link from "next/link";

type LogoProps = {
  light?: boolean;
  className?: string;
};

/** The original prototype artwork, preserved as an SVG asset. */
export function Logo({ light = false, className = "logo" }: LogoProps) {
  return (
    <Link className={className} href="/" aria-label="Lewura home">
      <img
        src={light ? "/lewura-logo.svg" : "/lewura-logo-purple.svg"}
        alt="Lewura"
      />
    </Link>
  );
}
