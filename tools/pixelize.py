"""Turns the 2x rasterised sprites into pixel art (own work, CC0): box-downscale, hard alpha, one shared colour palette,
dark outline on the outer edge. Usage: python3 tools/pixelize.py <hires-dir> <out-dir>   (updates src/sprites.json sizes)"""
import json, sys, os, colorsys
from PIL import Image, ImageEnhance
SRC, OUT = sys.argv[1], sys.argv[2]
F = float(os.environ.get('PIXEL_F', 3))      # source pixels per art pixel
NCOL = int(os.environ.get('PIXEL_COLORS', 64))
OUTLINE = (38, 26, 36)
man = json.load(open(os.path.join(os.path.dirname(__file__), '../src/sprites.json')))
os.makedirs(OUT, exist_ok=True)

def lowres(id, m):
    im = Image.open(os.path.join(SRC, id + '.png')).convert('RGBA')
    w, h = max(8, round(im.width / 2 / F)), max(8, round(im.height / 2 / F))     # hires input is 2x the original size
    im = im.resize((w, h), Image.BOX)
    a = im.getchannel('A').point(lambda v: 255 if v >= 120 else 0)
    rgb = im.convert('RGB'); rgb = ImageEnhance.Color(rgb).enhance(1.18); rgb = ImageEnhance.Contrast(rgb).enhance(1.12)
    rgb.putalpha(a); return rgb

imgs = {id: lowres(id, m) for id, m in man.items()}
# shared palette from every opaque pixel (so all sprites use the same colours)
pix = []
for im in imgs.values():
    px = im.load(); w, h = im.size
    pix += [px[x, y][:3] for y in range(0, h, 2) for x in range(0, w, 2) if px[x, y][3]]
sample = Image.new('RGB', (len(pix), 1)); sample.putdata(pix)
pal = sample.quantize(colors=NCOL, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
lum = lambda c: 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]
for id, im in imgs.items():
    a = im.getchannel('A'); q = im.convert('RGB').quantize(palette=pal, dither=Image.Dither.NONE).convert('RGB'); q.putalpha(a)
    w, h = q.size; px = q.load(); out = q.copy(); op = out.load()
    for y in range(h):
        for x in range(w):
            if px[x, y][3]: continue
            nb = [(x + dx, y + dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)) if 0 <= x + dx < w and 0 <= y + dy < h and px[x + dx, y + dy][3]]
            if nb and any(lum(px[p][:3]) > 80 for p in nb): op[x, y] = OUTLINE + (255,)
    out.save(os.path.join(OUT, id + '.png'), optimize=True)
    man[id]['w'], man[id]['h'] = out.size
json.dump(man, open(os.path.join(os.path.dirname(__file__), '../src/sprites.json'), 'w'), ensure_ascii=False, indent=0)
print('pixelised', len(imgs), 'sprites, palette', NCOL)
