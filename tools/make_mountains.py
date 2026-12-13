"""Generates the mountain sprites (own work, CC0). The Kenney pack has no mountains,
so these are drawn in the same flat style and palette (grey-blue facets, dark outline).
Run: python3 -I tools/make_mountains.py"""
from PIL import Image, ImageDraw

SS = 4                                   # supersampling
OUTLINE, MID, LIGHT, DARK, SNOW = '#686d6d', '#9ba6a6', '#c1d0d0', '#879090', '#f2f7f7'

def poly(d, pts, fill, w=5):
    p = [(x * SS, y * SS) for x, y in pts]
    d.polygon(p, fill=fill)
    d.line(p + [p[0]], fill=OUTLINE, width=w * SS, joint='curve')
    for x, y in p:                       # round the corners
        r = w * SS / 2; d.ellipse((x - r, y - r, x + r, y + r), fill=OUTLINE)

def mountain(d, ox, oy, s):
    """One peak with 160x130 footprint at scale s, top-left at (ox, oy)."""
    T = lambda x, y: (ox + x * s, oy + y * s)
    P, L, R, M = T(80, 4), T(2, 126), T(158, 126), T(96, 126)
    poly(d, [P, L, M], LIGHT); poly(d, [P, M, R], DARK)
    ex = lambda yy, xe: 80 + (yy - 4) / 122 * (xe - 80)          # edge x at height yy
    cap = [P, T(ex(50, 2), 50), T(62, 42), T(76, 58), T(90, 40), T(ex(50, 158), 50)]
    poly(d, cap, SNOW, 4)
    # a few ridge strokes for texture
    for a, b in [((60, 86), (74, 110)), ((112, 80), (104, 108)), ((88, 70), (92, 96))]:
        d.line([(ox + a[0] * s) * SS, (oy + a[1] * s) * SS, (ox + b[0] * s) * SS, (oy + b[1] * s) * SS], fill=OUTLINE, width=3 * SS)

def sprite(name, w, h, peaks):
    im = Image.new('RGBA', (w * SS, h * SS), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    for ox, oy, s in peaks: mountain(d, ox, oy, s)
    im = im.resize((w, h), Image.LANCZOS); im = im.crop(im.getbbox()); im.save(f'public/sprites/{name}.png'); print(name, im.size)

sprite('mountain', 170, 140, [(5, 5, 1.0)])
sprite('range', 330, 190, [(0, 55, 0.8), (170, 50, 0.85), (70, 0, 1.15)])
