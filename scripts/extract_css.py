#!/usr/bin/env python3
"""Extract the prototype's full design-system CSS (original + v10 additions)
from the built prototype into the Next.js frontend, plus report the fonts."""

import pathlib
import re

BUILD = pathlib.Path('/home/z/my-project/work/build/lewura.html')
OUT = pathlib.Path('/home/z/my-project/frontend/src/app/globals.css')

html = BUILD.read_text(encoding='utf-8')

# The prototype ships one <style> block per CSS source; concatenate them all.
blocks = re.findall(r'<style>(.*?)</style>', html, flags=re.S)
css = '\n\n'.join(b.strip() for b in blocks)

OUT.parent.mkdir(parents=True, exist_ok=True)
OUT.write_text(css + '\n', encoding='utf-8')

fonts = sorted(set(re.findall(r"font-family:([^;}]+)", css)))
links = re.findall(r'<link[^>]+href="(https://fonts[^"]+)"', html)
print(f"wrote {OUT} ({len(css)//1024} KB from {len(blocks)} style blocks)")
print("font-family decls:", fonts[:6])
print("font <link>s:", links[:4])
