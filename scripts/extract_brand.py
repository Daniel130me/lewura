#!/usr/bin/env python3
"""Generate React components for the prototype's logo and icon set.

Parses work/lewura_original/lewura.html for:
  - the header logo <svg>  -> frontend/src/components/logo.tsx
  - the ic() icon map      -> printed for icons.tsx generation
Keeps path data byte-identical to the prototype (source of truth).
"""

import json
import pathlib
import re

ORIG = pathlib.Path('/home/z/my-project/work/lewura_original/lewura.html').read_text(encoding='utf-8')
# The BUILD file carries the merged prototype (original + v10 additions), so
# icon maps extended via Object.assign(I, {...}) live there; v10.js holds a
# few more (brand icons) added the same way.
BUILD = pathlib.Path('/home/z/my-project/work/build/lewura.html').read_text(encoding='utf-8')
V10 = pathlib.Path('/home/z/my-project/scripts/v10.js').read_text(encoding='utf-8')
OUT = pathlib.Path('/home/z/my-project/frontend/src/components')
OUT.mkdir(parents=True, exist_ok=True)


def js_str(s: str) -> str:
    return json.dumps(s)


# ── Logo: the <svg> inside the header <a class="logo"> anchor ─────────────
m = re.search(r'<a class="logo"[^>]*>\s*(<svg.*?</svg>)', ORIG, flags=re.S)
if not m:
    raise SystemExit('logo svg not found')
logo_svg = m.group(1)

logo_tsx = (
    "// Logo SVG — extracted byte-identical from the prototype header.\n"
    "// Rendered via innerHTML because the raw prototype markup is one SVG blob.\n"
    "export default function Logo() {\n"
    "  return (\n"
    "    <span\n"
    "      className=\"logo-svg\"\n"
    "      aria-hidden\n"
    "      dangerouslySetInnerHTML={{ __html: LOGO_SVG }}\n"
    "    />\n"
    "  );\n"
    "}\n\n"
    f"const LOGO_SVG = {js_str(logo_svg)};\n"
)
(OUT / 'logo.tsx').write_text(logo_tsx, encoding='utf-8')
print(f'logo.tsx written ({len(logo_svg)} bytes of SVG)')

# ── Icons: the prototype stores inner SVG markup in a map `I={name:...}` ──
# plus Object.assign(I, {...}) extensions across the original, the build and
# v10.js. Values are always backtick strings whose content starts with an SVG
# element, so match the backtick-delimited strings directly.
SVG_ENTRY = re.compile(r"([a-z0-9]+):(`[^`]*`)")
SVG_ELEM = re.compile(r'<(?:path|rect|circle|line|polyline|polygon|ellipse)\b')

def parse_icon_entries(src: str) -> dict[str, str]:
    icons: dict[str, str] = {}
    for name, val in SVG_ENTRY.findall(src):
        markup = val[1:-1]  # strip the surrounding backticks
        if SVG_ELEM.search(markup):
            icons[name] = markup
    return icons

icons = parse_icon_entries(BUILD)
icons.update({k: v for k, v in parse_icon_entries(V10).items()})
print(f'icon map parsed: {len(icons)} icons')

icons_tsx = (
    "// Icon set — inner SVG markup extracted byte-identical from the\n"
    "// prototype's icon map (I). Rendered like the prototype's ic() helper.\n"
    "const ICONS: Record<string, string> = {\n"
    + ''.join(f"  {name}: {js_str(markup)},\n" for name, markup in icons.items())
    + "};\n\n"
    "export function Icon({ name, size = 20 }: { name: string; size?: number }) {\n"
    "  return (\n"
    "    <svg\n"
    "      className=\"i\"\n"
    "      width={size}\n"
    "      height={size}\n"
    "      viewBox=\"0 0 24 24\"\n"
    "      fill=\"none\"\n"
    "      stroke=\"currentColor\"\n"
    "      strokeWidth=\"1.8\"\n"
    "      strokeLinecap=\"round\"\n"
    "      strokeLinejoin=\"round\"\n"
    "      dangerouslySetInnerHTML={{ __html: ICONS[name] ?? '' }}\n"
    "      aria-hidden\n"
    "    />\n"
    "  );\n"
    "}\n"
)
(OUT / 'icons.tsx').write_text(icons_tsx, encoding='utf-8')
print('icons.tsx written')
