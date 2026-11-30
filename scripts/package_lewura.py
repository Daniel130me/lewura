#!/usr/bin/env python3
"""Package the updated Lewura prototype into download/ as Lewura-updated.zip
and place a clickable copy of the prototype + report alongside it."""
import zipfile, pathlib, shutil

BUILD = pathlib.Path('/home/z/my-project/work/build/lewura.html')
ORIG  = pathlib.Path('/home/z/my-project/work/lewura_original')
DELIV = pathlib.Path('/home/z/my-project/work/delivery')
OUT   = pathlib.Path('/home/z/my-project/download/Lewura-updated.zip')
DL    = pathlib.Path('/home/z/my-project/download')

DL.mkdir(parents=True, exist_ok=True)

readme = (DELIV/'README.md').read_text()
report = (DELIV/'IMPLEMENTATION_REPORT.md').read_text()

with zipfile.ZipFile(OUT, 'w', zipfile.ZIP_DEFLATED) as z:
    z.writestr('lewura.html', BUILD.read_text())
    z.writestr('README.md', readme)
    z.writestr('IMPLEMENTATION_REPORT.md', report)
    z.writestr('original/lewura-original.html', (ORIG/'lewura.html').read_text())
    for d in ('flow', 'Listing'):
        for f in sorted((ORIG/d).glob('*.png')):
            z.write(f, f'{d}/{f.name}')

# standalone clickable copy + report next to the zip
shutil.copy(BUILD, DL/'lewura.html')
shutil.copy(DELIV/'IMPLEMENTATION_REPORT.md', DL/'IMPLEMENTATION_REPORT.md')

sz = OUT.stat().st_size
with zipfile.ZipFile(OUT) as z:
    names = z.namelist()
print(f'ZIP: {OUT} ({sz:,} bytes, {len(names)} files)')
for n in names: print('  ', n)
