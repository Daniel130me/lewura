#!/usr/bin/env python3
"""Copy curated QA screenshots of the final build into download/preview/ with friendly names."""
from PIL import Image
import pathlib

SRC = pathlib.Path('/tmp/lewura_shots')
OUT = pathlib.Path('/home/z/my-project/download/preview')
OUT.mkdir(parents=True, exist_ok=True)

PICK = {
    '01-home-desktop.png':        '01-home.jpg',
    '05-ob-email.png':            '02-onboarding-create-account.jpg',
    '06-ob-password.png':         '03-onboarding-create-password.jpg',
    '07-ob-profile.png':          '04-onboarding-complete-account.jpg',
    '08-home-greeting.png':       '05-home-after-signup.jpg',
    '09-checkout-pets.png':       '06-checkout-summary.jpg',
    '04-confirmation-desktop.png':'07-booking-success.jpg',
    '10-wz-loc.png':              '08-wizard-step1-location.jpg',
    '11-wz-bill.png':             '09-wizard-utility-bill.jpg',
    '12-wz-photos.png':           '10-wizard-photos.jpg',
    '14-wz-price.png':            '11-wizard-price.jpg',
    '16-wz-preview.png':          '12-wizard-preview.jpg',
    '17-listings.png':            '13-my-listings.jpg',
    '18-dash-empty.png':          '14-host-dashboard-empty.jpg',
    '19-m-home.png':              '15-mobile-home.jpg',
    '20-m-onboard.png':           '16-mobile-onboarding.jpg',
    '21-m-wizard.png':            '17-mobile-wizard.jpg',
    '22-m-stay.png':              '18-mobile-stay.jpg',
}
missing = []
for src, dst in PICK.items():
    f = SRC/src
    if not f.exists():
        missing.append(src); continue
    im = Image.open(f).convert('RGB')
    if im.width > 1000:
        im = im.resize((1000, int(im.height*1000/im.width)), Image.LANCZOS)
    im.save(OUT/dst, 'JPEG', quality=78)
print('written:', len(PICK)-len(missing), 'to', OUT)
if missing: print('MISSING:', missing)
for f in sorted(OUT.glob('*.jpg')):
    print(f'  {f.name}  {f.stat().st_size//1024}KB')
