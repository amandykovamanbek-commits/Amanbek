# Cuts the website's pictures from frames captured with dev/capture.cjs.
# usage: python3 dev/site-images.py <hero frame> <action frame> <knockout frame> <phone frame> <portraits dir> <web dir>
#   portraits dir holds portrait-<roster index>.jpg; the pictures go to <web dir>/img
import re
import sys
from pathlib import Path

from PIL import Image

hero, action, ko, phone, portraits, web = sys.argv[1:7]
out = Path(web) / 'img'
out.mkdir(parents=True, exist_ok=True)


def save(im, name, size, quality=80):
    im = im.convert('RGB')
    if im.size != size:
        im = im.resize(size, Image.LANCZOS)
    im.save(out / name, 'JPEG', quality=quality, optimize=True, progressive=True)
    print(f'img/{name} {size[0]}x{size[1]} {(out / name).stat().st_size // 1024} KB')


def fit169(im):
    # centre crop to 16:9
    w, h = im.size
    if w * 9 > h * 16:
        nw = h * 16 // 9
        return im.crop(((w - nw) // 2, 0, (w - nw) // 2 + nw, h))
    nh = w * 9 // 16
    return im.crop((0, (h - nh) // 2, w, (h - nh) // 2 + nh))


im = fit169(Image.open(hero))
save(im, 'hero.jpg', (1920, 1080), 78)
save(im, 'hero-960.jpg', (960, 540), 78)
save(im, 'shot-wide.jpg', (1600, 900), 82)

for src, name in ((action, 'action'), (ko, 'ko')):
    im = fit169(Image.open(src))
    save(im, f'{name}.jpg', (1200, 675))
    save(im, f'{name}-640.jpg', (640, 360))

# app-store style screenshot of the phone controls: no wider than 2.3:1, as install dialogs require
# (the phone's own frame is wider, so it gets thin dark bands above and below rather than losing its edges)
im = Image.open(phone)
w, h = im.size
nh = max(h, -(-w * 10 // 23))
pad = Image.new('RGB', (w, nh), (7, 8, 11))
pad.paste(im, (0, (nh - h) // 2))
save(pad, 'shot-phone.jpg', (w, nh), 82)

# fighter portraits, named by roster id
ids = re.findall(r"\bid: '([a-z]+)'", (Path(__file__).parent.parent / 'src/roster.js').read_text(encoding='utf-8'))
for i, rid in enumerate(ids):
    save(Image.open(Path(portraits) / f'portrait-{i}.jpg'), f'f-{rid}.jpg', (480, 600), 80)
