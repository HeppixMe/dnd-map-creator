"""Generates all map sprites as SVG (own work, CC0). One shared hand-inked style:
warm watercolour fills, brown ink outlines, curved hatching and swirls.
Run: python3 -I tools/make_sprites.py   (writes public/sprites/*.svg)"""
import os, itertools

INK = '#3a2a1d'
OUT = os.path.join(os.path.dirname(__file__), '_svg')     # vector sources; build_sprites.sh turns them into pixel-art PNGs in public/sprites
_ids = itertools.count(1)

def _hex(c):
    c = c.lstrip('#'); c = ''.join(ch * 2 for ch in c) if len(c) == 3 else c
    return tuple(int(c[i:i + 2], 16) for i in (0, 2, 4))
def mix(c1, c2, t):
    a, b = _hex(c1), _hex(c2); return '#%02x%02x%02x' % tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))
def _ishex(c): return isinstance(c, str) and c.startswith('#') and len(c.lstrip('#')) in (3, 6)

import re as _re, colorsys as _cs
def _auto_tex(d, fill):
    """Picks a surface texture from the fill colour (green -> leaves/grass, brown -> bark, sand, snow, grey -> rock ...) for shapes big enough to show it."""
    if not _ishex(fill): return None
    nums = [float(v) for v in _re.findall(r'-?\d+\.?\d*', d)]
    if len(nums) < 8: return None
    xs, ys = nums[0::2], nums[1::2]
    if (max(xs) - min(xs)) * (max(ys) - min(ys)) < 650: return None
    h = fill.lstrip('#'); h = ''.join(c * 2 for c in h) if len(h) == 3 else h
    r, g, b = (int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)); hh, l, ss = _cs.rgb_to_hls(r, g, b); hh *= 360
    if ss < .13: return ('snow' if b >= r else 'plaster') if l > .8 else ('rock' if l > .32 else None)
    if 65 <= hh <= 175 and ss > .18: return 'grass' if l > .55 else 'leaf'
    if 18 <= hh <= 48 and l > .62 and ss > .3: return 'sand'
    if 12 <= hh <= 48 and l <= .62 and ss > .2: return 'bark'
    return None

def shape(d, fill, shade='', sw=3, extra_stroke='', tex=None, vol=1.0):
    """Volumetric shape: gradient fill (light top-left, cool shadow bottom-right), optional texture pattern, the caller's shading layer,
    soft ambient occlusion and a rim highlight clipped to the shape, then the ink outline."""
    i = next(_ids)
    if not _ishex(fill):                                   # url(...) or named fills: keep flat, only add the volume layers
        base = '#8a8a8a'; body = f'<path d="{d}" fill="{fill}"/>'; defs = ''
    else:
        lt, dk = mix(fill, '#fffbe8', .34 * vol), mix(mix(fill, '#241a4a', .42 * vol), '#000000', .05)
        defs = (f'<linearGradient id="g{i}" x1=".1" y1="0" x2=".9" y2="1"><stop offset="0" stop-color="{lt}"/><stop offset=".42" stop-color="{fill}"/>'
                f'<stop offset="1" stop-color="{dk}"/></linearGradient>')
        body = f'<path d="{d}" fill="url(#g{i})"/>'; base = fill
    if tex is None: tex = _auto_tex(d, fill)
    t = f'<path d="{d}" fill="url(#{TEX[tex]})" opacity=".55"/>' if tex in TEX else ''
    ao = mix(base, '#1e1236', .62) if _ishex(base) else '#2a1d3a'
    defs += (f'<clipPath id="c{i}"><path d="{d}"/></clipPath><filter id="b{i}" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="{1.6 + sw * .5:.1f}"/></filter>')
    fx = (f'<g clip-path="url(#c{i})">{shade}{t}'
          f'<path d="{d}" fill="none" stroke="{ao}" stroke-width="{sw * 3.4 * vol:.1f}" opacity=".42" transform="translate(-1.6 -2.4)" filter="url(#b{i})"/>'
          f'<path d="{d}" fill="none" stroke="#fffbe6" stroke-width="{sw * 2.4 * vol:.1f}" opacity=".5" transform="translate(1.6 2.4)" filter="url(#b{i})"/></g>')
    return (f'<defs>{defs}</defs>{body}{fx}'
            f'<path d="{d}" fill="none" stroke="{INK}" stroke-width="{sw}" {extra_stroke}/>')

# texture patterns (userSpaceOnUse so they scale with the sprite); referenced by shape(..., tex=name)
TEX = {'tiles': 'tx_tiles', 'brick': 'tx_brick', 'planks': 'tx_planks', 'stone': 'tx_stone', 'thatch': 'tx_thatch', 'scales': 'tx_scales', 'rock': 'tx_rock', 'leaf': 'tx_leaf', 'grass': 'tx_grass', 'bark': 'tx_bark', 'sand': 'tx_sand', 'snow': 'tx_snow', 'plaster': 'tx_plaster', 'wood': 'tx_wood'}
TEX_DEFS = (
  '<pattern id="tx_tiles" width="12" height="9" patternUnits="userSpaceOnUse"><path d="M0 8.5 Q3 3 6 8.5 Q9 3 12 8.5 M-6 4 Q-3 -1.5 0 4 Q3 -1.5 6 4 Q9 -1.5 12 4 Q15 -1.5 18 4" fill="none" stroke="#2a1630" stroke-width="1" opacity=".55"/><path d="M1 3 L5 3 M7 7.5 L11 7.5" stroke="#fff" stroke-width=".8" opacity=".35"/></pattern>'
  '<pattern id="tx_brick" width="14" height="8" patternUnits="userSpaceOnUse"><path d="M0 0.5 H14 M0 4.5 H14 M3 0.5 V4.5 M10 4.5 V8.5" fill="none" stroke="#2a1630" stroke-width=".9" opacity=".5"/></pattern>'
  '<pattern id="tx_planks" width="8" height="20" patternUnits="userSpaceOnUse"><path d="M0.5 0 V20 M4 0 V20" fill="none" stroke="#2a1630" stroke-width=".9" opacity=".45"/><path d="M2 4 Q3 8 2 12 M6 9 Q5 14 6 18" fill="none" stroke="#2a1630" stroke-width=".6" opacity=".3"/></pattern>'
  '<pattern id="tx_stone" width="22" height="12" patternUnits="userSpaceOnUse"><path d="M0 .5 H22 M0 6.5 H22 M5 .5 V6.5 M16 6.5 V12.5" fill="none" stroke="#2a1630" stroke-width=".9" opacity=".48"/><path d="M8 3 H12 M2 9 H6 M18 9 H21" stroke="#fff" stroke-width=".8" opacity=".3"/></pattern>'
  '<pattern id="tx_thatch" width="7" height="14" patternUnits="userSpaceOnUse"><path d="M1 0 L2 14 M3.5 0 L3 14 M6 0 L5 14" fill="none" stroke="#3a2a10" stroke-width=".9" opacity=".5"/><path d="M0 9 H7" stroke="#fff" stroke-width=".6" opacity=".25"/></pattern>'
  '<pattern id="tx_scales" width="10" height="8" patternUnits="userSpaceOnUse"><path d="M0 8 Q5 -1 10 8 M-5 4 Q0 -5 5 4 Q10 -5 15 4" fill="none" stroke="#1a0c20" stroke-width=".9" opacity=".4"/></pattern>'
  '<pattern id="tx_leaf" width="14" height="11" patternUnits="userSpaceOnUse"><path d="M1 8 Q4 2 7 8 M8 3 Q11 -3 14 3 M-6 3 Q-3 -3 0 3 M8 14 Q11 8 14 14 M-6 14 Q-3 8 0 14" fill="none" stroke="#12280e" stroke-width="1" opacity=".34"/><path d="M3 6 Q5 3 6.5 5 M10 1 Q12 -1 13 1" fill="none" stroke="#e6f4b4" stroke-width=".9" opacity=".42"/><circle cx="9.5" cy="8" r=".7" fill="#12280e" opacity=".3"/></pattern>'
  '<pattern id="tx_grass" width="12" height="10" patternUnits="userSpaceOnUse"><path d="M2 9 L1.4 4 M2 9 L3.4 3.4 M6 9 L6 4 M6 9 L7.6 4.4 M10 9 L9.4 5 M10 9 L11.4 4" fill="none" stroke="#2e5a1c" stroke-width=".9" opacity=".34"/><path d="M4 7 L4.6 3.6 M8.4 8 L8 5" fill="none" stroke="#e8f6b8" stroke-width=".8" opacity=".5"/></pattern>'
  '<pattern id="tx_bark" width="9" height="16" patternUnits="userSpaceOnUse"><path d="M1.5 0 Q0 5 1.5 9 Q3 13 1.5 16 M5 0 Q6.4 5 5 9 Q3.8 13 5.4 16 M8 0 Q7 6 8.2 11" fill="none" stroke="#1e1208" stroke-width="1" opacity=".42"/><path d="M3.2 3 Q3.8 5 3.2 7 M6.8 10 Q7.4 12 6.8 14" fill="none" stroke="#f0d8a8" stroke-width=".8" opacity=".4"/></pattern>'
  '<pattern id="tx_sand" width="13" height="9" patternUnits="userSpaceOnUse"><path d="M0 6 Q3 3.6 6 6 Q9 8.4 12 6" fill="none" stroke="#6a4a18" stroke-width=".8" opacity=".3"/><circle cx="3" cy="2" r=".6" fill="#6a4a18" opacity=".4"/><circle cx="9" cy="3.4" r=".5" fill="#fff6d0" opacity=".6"/><circle cx="11.4" cy="7.6" r=".6" fill="#6a4a18" opacity=".35"/><circle cx="5.4" cy="8" r=".5" fill="#fff6d0" opacity=".6"/></pattern>'
  '<pattern id="tx_snow" width="16" height="12" patternUnits="userSpaceOnUse"><path d="M1 9 Q4 6.6 7 9 M9 4 Q12 1.6 15 4" fill="none" stroke="#7fa4c4" stroke-width=".9" opacity=".34"/><circle cx="11" cy="9" r=".7" fill="#7fa4c4" opacity=".3"/><circle cx="4" cy="3" r=".6" fill="#fff" opacity=".9"/></pattern>'
  '<pattern id="tx_plaster" width="12" height="12" patternUnits="userSpaceOnUse"><circle cx="2" cy="3" r=".7" fill="#4a3a28" opacity=".22"/><circle cx="8" cy="2" r=".5" fill="#4a3a28" opacity=".2"/><circle cx="6" cy="8" r=".8" fill="#4a3a28" opacity=".2"/><circle cx="10.4" cy="10" r=".5" fill="#4a3a28" opacity=".22"/><circle cx="4" cy="11" r=".4" fill="#fff" opacity=".6"/><circle cx="9" cy="6" r=".4" fill="#fff" opacity=".6"/></pattern>'
  '<pattern id="tx_wood" width="22" height="9" patternUnits="userSpaceOnUse"><path d="M0 2 Q6 0.4 11 2 T22 2 M0 6.4 Q5 5 10 6.4 T22 6" fill="none" stroke="#2a1608" stroke-width=".9" opacity=".34"/><path d="M5 4 Q7 3 9 4" fill="none" stroke="#f0d8a8" stroke-width=".7" opacity=".5"/></pattern>'
  '<pattern id="tx_rock" width="26" height="22" patternUnits="userSpaceOnUse"><path d="M2 4 L9 2 L14 7 M16 12 L23 10 L25 17 M3 16 L8 20" fill="none" stroke="#1a1020" stroke-width="1" opacity=".38"/></pattern>')

def line(d, color=INK, w=1.8, op=1, extra=''):
    return f'<path d="{d}" fill="none" stroke="{color}" stroke-width="{w}" stroke-opacity="{op}" {extra}/>'

def fillp(d, color, op=1):
    return f'<path d="{d}" fill="{color}" fill-opacity="{op}"/>'

def shadow(cx, cy, rx, ry, op=.22):
    return f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="{INK}" opacity="{op}"/>'

PAD = 12
# width in world units each sprite should cover on the map (height follows the aspect ratio)
WORLD_WIDTH = {'mountain': 120, 'range': 270, 'hills': 110, 'crag': 84, 'rock': 32, 'tree': 34, 'pine': 28, 'bush': 26, 'waves': 64,
               'house': 38, 'cottage': 42, 'barn': 50, 'church': 46, 'windmill': 52, 'tower': 40, 'walls': 90, 'castle': 120, 'town': 124,
               'ship': 76, 'serpent': 96, 'dragon': 100, 'compass': 120,
               'dune': 110, 'palm': 38, 'cactus': 24, 'snowpine': 28, 'deadtree': 32, 'swamp': 74, 'bridge': 90, 'ruin': 84, 'tent': 42, 'lighthouse': 46}
MANIFEST = {}

def svg(name, w, h, body):
    W, H = w + 2 * PAD, h + 2 * PAD
    s = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">'
         f'<defs>{TEX_DEFS}</defs><g transform="translate({PAD} {PAD})" stroke-linejoin="round" stroke-linecap="round">{body}</g></svg>')
    open(os.path.join(OUT, name + '.svg'), 'w').write(s)
    MANIFEST[name] = {'w': W, 'h': H, 'world': WORLD_WIDTH[name]}
    print(name, W, H)

# palette
LEAF, LEAF_D, LEAF_L = '#79a95a', '#4a7c3f', '#b4d98a'
PINE, PINE_D, PINE_L = '#4f8a5a', '#2f6146', '#86bd86'
WOOD, WOOD_D = '#9a6638', '#6b4423'
STONE, STONE_D, STONE_L = '#c4b8a3', '#8f8473', '#e6dcc8'
ROOF, ROOF_D, ROOF_L = '#c0583e', '#8e3a2b', '#e08a62'
CREAM, CREAM_D = '#f3e4bd', '#d9c391'
THATCH, THATCH_D, THATCH_L = '#dba84a', '#a87a2b', '#f2cf7a'
SNOW = '#fbf8ef'
WATER, WATER_D, WATER_L = '#6fa8c9', '#3f78a0', '#b9dcee'

# ------------------------------------------------------------------ nature
def mountain_body():
    d = 'M4 112 C20 98 30 80 42 60 C50 46 58 32 64 18 C67 10 73 8 76 14 C84 30 90 40 98 54 C110 74 124 96 138 112 C104 119 40 119 4 112 Z'
    shade = (fillp('M72 8 C78 30 80 52 76 72 C73 88 80 102 92 120 L144 120 L144 0 Z', '#6e6354', .55)
             + line('M62 40 C52 58 44 74 28 96', INK, 1.7, .55) + line('M56 54 C52 70 46 84 40 100', INK, 1.4, .4)
             + line('M70 36 C66 56 62 76 56 100', INK, 1.5, .5)
             + line('M86 56 C90 72 96 88 110 104', '#fff', 1.6, .35) + line('M94 64 C98 78 106 92 118 104', INK, 1.4, .45)
             + line('M78 80 C80 92 84 100 90 112', INK, 1.4, .45)
             + fillp('M4 112 C40 104 100 104 138 112 L138 122 L4 122 Z', '#6e6354', .35))
    shade += (fillp('M64 18 L40 62 L54 72 L67 34 Z', '#ffffff', .17) + fillp('M98 54 L120 96 L104 100 L92 66 Z', '#2a1d3a', .14)
              + line('M30 90 C44 84 60 88 72 80 M44 74 C56 70 66 72 74 66 M84 78 C96 80 108 86 120 96', INK, 1.1, .35)
              + line('M58 28 C54 36 50 44 46 52 M90 46 C94 52 98 58 104 66', '#fff', 1.6, .45)
              + ''.join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="#e6dccb" stroke="{INK}" stroke-width=".9" opacity=".75"/>' for x, y, r in
                        [(22, 108, 2.4), (30, 111, 1.8), (46, 112, 2.2), (60, 113, 1.6), (86, 112, 2.4), (100, 111, 1.8), (118, 109, 2.2), (128, 111, 1.6)]))
    base = shape(d, '#c2b7a2', shade, 3.2, tex='rock')
    cap = shape('M50 48 C56 38 60 28 64 18 C67 10 73 8 76 14 C82 26 88 36 96 50 C90 46 86 54 80 48 C76 56 72 48 68 54 C64 46 60 56 56 48 C54 52 52 50 50 48 Z',
                SNOW, fillp('M76 14 C82 26 88 36 96 50 C90 46 86 54 80 48 C76 56 76 40 76 14Z', '#bcd0e0', .8), 2.4)
    pines = ''.join(f'<path d="M{x} {y-14*k} L{x-5*k} {y} L{x+5*k} {y} Z" fill="#3f7a4c" stroke="{INK}" stroke-width="1.2"/><path d="M{x} {y-14*k} L{x-5*k} {y} L{x} {y} Z" fill="#6fa86e" opacity=".7"/>' for x, y, k in [(14, 112, 1), (22, 114, .8), (122, 113, 1), (130, 113, .8)])
    return base + cap + pines

def snippet_mountain():
    svg('mountain', 142, 124, shadow(72, 116, 58, 5, .18) + mountain_body())

def snippet_range():
    m = mountain_body()
    body = (shadow(140, 148, 125, 6, .18)
            + f'<g transform="translate(0 40) scale(.78)">{mountain_body()}</g>'
            + f'<g transform="translate(150 36) scale(.82)">{mountain_body()}</g>'
            + f'<g transform="translate(56 0) scale(1.1)">{m}</g>')
    svg('range', 290, 156, body)

def snippet_hills():
    def hill(x, y, s, c1, c2):
        d = f'M{x} {y} C{x+8*s} {y-30*s} {x+44*s} {y-36*s} {x+60*s} {y-14*s} C{x+66*s} {y-6*s} {x+68*s} {y-2*s} {x+70*s} {y} Z'
        sh = (fillp(f'M{x+34*s} {y-30*s} C{x+54*s} {y-24*s} {x+66*s} {y-8*s} {x+72*s} {y+2*s} L{x+30*s} {y+2*s} Z', '#000', .12)
              + line(f'M{x+14*s} {y-8*s} C{x+20*s} {y-18*s} {x+30*s} {y-22*s} {x+40*s} {y-22*s}', '#e8f2c0', 2.2, .7)
              + line(f'M{x+28*s} {y-6*s} C{x+36*s} {y-8*s} {x+44*s} {y-6*s} {x+50*s} {y-2*s}', INK, 1.3, .35))
        return shape(d, c1, sh, 2.8)
    body = shadow(80, 58, 74, 4, .15) + hill(4, 56, 1.1, '#9cc16c', '') + hill(70, 56, 1.0, '#86b25c', '') + hill(34, 56, .9, '#a9cb78', '')
    svg('hills', 160, 64, body)

def snippet_tree():
    trunk = shape('M44 118 C47 104 45 96 38 86 C44 88 56 88 62 86 C55 96 53 104 56 118 C52 120 48 120 44 118 Z', WOOD,
                  fillp('M52 86 L66 86 L60 120 L52 120 Z', '#000', .18) + line('M48 112 C50 104 48 98 46 92', WOOD_D, 1.6), 2.6)
    d = 'M50 6 C65 2 82 10 82 25 C96 27 102 46 91 58 C99 72 86 88 70 85 C62 96 41 96 33 85 C17 89 5 73 13 59 C3 46 9 28 24 25 C24 12 36 4 50 6 Z'
    sh = (fillp('M10 60 C24 74 38 78 52 76 C68 78 84 70 94 56 L100 100 L0 100 Z', LEAF_D, .7)
          + line('M26 36 C32 24 46 20 56 26', LEAF_L, 3.6) + line('M60 42 C68 34 78 38 78 48', LEAF_L, 3) + line('M22 52 C26 46 32 44 36 46', LEAF_L, 2.4)
          + line('M44 56 C50 52 58 54 60 60', LEAF_D, 2, .8) + line('M70 66 C74 62 80 62 82 66', LEAF_D, 2, .8))
    svg('tree', 100, 122, shadow(50, 118, 30, 4) + trunk + shape(d, LEAF, sh, 3.2))

def snippet_pine():
    tiers = ''
    for k, (y0, w, hgt) in enumerate([(8, 22, 40), (34, 30, 44), (62, 38, 48)]):
        cx = 40
        d = (f'M{cx} {y0} C{cx+4} {y0+14} {cx+w*.6} {y0+hgt*.55} {cx+w} {y0+hgt-4} '
             f'C{cx+w*.7} {y0+hgt+2} {cx+w*.4} {y0+hgt-2} {cx+w*.25} {y0+hgt+3} C{cx+w*.1} {y0+hgt-2} {cx-w*.1} {y0+hgt+2} {cx-w*.25} {y0+hgt+3} '
             f'C{cx-w*.4} {y0+hgt-2} {cx-w*.7} {y0+hgt+2} {cx-w} {y0+hgt-4} C{cx-w*.6} {y0+hgt*.55} {cx-4} {y0+14} {cx} {y0} Z')
        sh = (fillp(f'M{cx} {y0} C{cx+6} {y0+20} {cx+w} {y0+hgt-6} {cx+w+4} {y0+hgt+6} L{cx} {y0+hgt+6} Z', PINE_D, .65)
              + line(f'M{cx-w*.5} {y0+hgt*.55} C{cx-w*.3} {y0+hgt*.4} {cx-w*.2} {y0+hgt*.3} {cx-4} {y0+hgt*.2}', PINE_L, 2.4)
              + line(f'M{cx-w*.6} {y0+hgt*.85} C{cx-w*.4} {y0+hgt*.7} {cx-w*.25} {y0+hgt*.62} {cx-6} {y0+hgt*.55}', PINE_L, 2.4))
        tiers += shape(d, PINE, sh, 2.8)
    trunk = shape('M36 104 L44 104 L45 122 L35 122 Z', WOOD, '', 2.4)
    svg('pine', 80, 126, shadow(40, 122, 24, 3.5) + trunk + tiers)

def snippet_bush():
    d = 'M8 42 C0 32 6 20 18 20 C20 10 34 6 42 14 C52 8 66 14 64 26 C74 28 76 40 66 44 C50 48 24 48 8 42 Z'
    sh = (fillp('M0 36 C20 44 50 46 78 34 L78 56 L0 56 Z', LEAF_D, .55) + line('M16 28 C22 20 30 18 36 20', LEAF_L, 2.6) + line('M44 22 C50 18 58 20 60 26', LEAF_L, 2.4))
    berries = ''.join(f'<circle cx="{x}" cy="{y}" r="2.6" fill="#c2402f" stroke="{INK}" stroke-width="1"/>' for x, y in [(26, 34), (40, 30), (54, 36), (34, 40)])
    svg('bush', 78, 54, shadow(38, 50, 30, 3) + shape(d, LEAF, sh, 2.8) + berries)

def snippet_rock():
    d = 'M6 46 C2 32 12 18 28 14 C38 6 56 10 62 24 C72 30 74 42 66 48 C46 52 22 52 6 46 Z'
    sh = (fillp('M44 10 C60 14 72 30 76 52 L30 52 Z', '#000', .2) + line('M16 34 C22 24 32 20 42 22', '#f4efe2', 2.6, .8)
          + line('M20 42 C34 38 46 40 58 44', INK, 1.5, .45) + line('M34 28 C38 32 38 38 36 42', INK, 1.4, .4))
    svg('rock', 78, 56, shadow(38, 52, 32, 3) + shape(d, STONE, sh, 2.8))

def snippet_crag():
    def rock(d, sh=''):
        return shape(d, STONE, fillp(d, '#000', 0) + sh, 2.8)
    b = shadow(52, 84, 46, 4)
    b += rock('M4 82 C0 66 8 52 22 50 C26 38 44 36 50 48 C60 52 62 66 56 82 C40 86 18 86 4 82 Z',
              fillp('M40 40 C60 50 66 66 60 88 L24 88 Z', '#000', .18) + line('M12 70 C22 64 32 64 44 68', INK, 1.5, .5) + line('M14 58 C22 52 30 52 36 54', '#f4efe2', 2.4, .8))
    b += rock('M44 82 C42 62 52 42 66 32 C74 20 92 22 98 38 C108 46 108 64 100 82 C80 88 60 88 44 82 Z',
              fillp('M78 24 C100 34 110 60 102 90 L60 90 Z', '#000', .2) + line('M56 70 C70 62 84 62 98 68', INK, 1.5, .5) + line('M60 52 C70 44 80 42 88 44', '#f4efe2', 2.4, .8)
              + line('M70 40 C74 50 74 58 72 66', INK, 1.4, .4))
    b += f'<g fill="#e7c25a" stroke="{INK}" stroke-width="1"><path d="M72 56 l3 -5 l3 5 l-3 4z"/><path d="M26 64 l2.4 -4 l2.4 4 l-2.4 3z"/></g>'
    svg('crag', 108, 90, b)

def snippet_waves():
    def w(y, x0, x1, c):
        d = f'M{x0} {y}'
        x = x0
        while x < x1 - 14:
            d += f' c4 -9 12 -9 14 0 c2 8 10 8 14 -2'
            x += 28
        return line(d, c, 2.6, .95)
    svg('waves', 90, 36, w(8, 4, 86, WATER_D) + w(18, 14, 80, '#fff') + w(28, 2, 70, WATER_D))

# ------------------------------------------------------------------ buildings
def house_body(roof=ROOF, roof_d=ROOF_D, roof_l=ROOF_L):
    smoke = line('M64 22 C58 16 68 10 62 4 C58 0 66 -4 62 -8', '#9a948a', 3, .7)
    chim = shape('M58 26 L70 26 L70 46 L58 46 Z', STONE, line('M58 32 L70 32', INK, 1.2, .5) + line('M58 38 L70 38', INK, 1.2, .5), 2.4)
    walls = shape('M14 54 L76 54 L76 98 C60 101 30 101 14 98 Z', CREAM,
                  line('M14 66 L76 66', WOOD, 2.6, .9) + line('M30 54 L30 99', WOOD, 2.6, .9) + line('M60 54 L60 99', WOOD, 2.6, .9)
                  + line('M30 66 L60 99', WOOD, 2.2, .6) + fillp('M60 54 L80 54 L80 100 L60 100 Z', '#000', .14), 2.8)
    door = shape('M36 99 L36 82 C36 72 52 72 52 82 L52 99 Z', WOOD, line('M44 74 L44 99', WOOD_D, 1.3), 2.4)
    win = shape('M16 74 L26 74 L26 86 L16 86 Z', '#a9d3e8', line('M21 74 L21 86 M16 80 L26 80', INK, 1.2), 2)
    rf = 'M6 56 C16 40 30 24 45 12 C60 24 74 40 84 56 C64 60 26 60 6 56 Z'
    rsh = (fillp('M45 12 C60 24 74 40 90 58 L45 62 Z', roof_d, .6)
           + ''.join(line(f'M{12+i*7} {54-i*2.5} C{22+i*8} {42-i*3} {30+i*8} {34-i*3} {38+i*7} {26-i*1}', roof_d, 1.3, .55) for i in range(0, 7, 2))
           + line('M18 52 C30 44 40 32 45 20', roof_l, 2.6, .8))
    roof_s = shape(rf, roof, rsh, 3)
    return chim + smoke + walls + door + win + roof_s

def snippet_house():
    svg('house', 90, 106, shadow(45, 101, 36, 4) + f'<g transform="translate(0 8)">{house_body()}</g>')

def snippet_cottage():
    smoke = line('M78 22 C72 16 82 10 76 4 C72 0 80 -4 76 -8', '#9a948a', 3, .7)
    chim = shape('M70 28 L82 28 L82 48 L70 48 Z', STONE, line('M70 34 L82 34', INK, 1.2, .5), 2.4)
    walls = shape('M14 58 C14 56 90 56 90 58 L90 100 C70 104 34 104 14 100 Z', '#e9d6a6',
                  fillp('M60 56 L94 56 L94 104 L60 104 Z', '#000', .13) + line('M14 72 C40 76 66 76 90 72', CREAM_D, 1.8) + line('M14 86 C40 90 66 90 90 86', CREAM_D, 1.8), 2.8)
    door = shape('M44 102 L44 82 C44 70 60 70 60 82 L60 102 Z', WOOD, line('M52 72 L52 102', WOOD_D, 1.3), 2.4)
    win = shape('M20 74 C20 68 32 68 32 74 L32 88 L20 88 Z', '#a9d3e8', line('M26 70 L26 88', INK, 1.1), 2)
    roof = 'M4 62 C4 34 26 12 52 10 C78 12 100 34 100 62 C84 56 66 66 52 62 C38 66 20 56 4 62 Z'
    rsh = (fillp('M52 10 C80 14 100 36 102 66 L52 66 Z', THATCH_D, .5)
           + ''.join(line(f'M{10+i*10} 58 C{16+i*10} 40 {30+i*7} 24 52 14', THATCH_D, 1.4, .6) for i in range(0, 8, 2))
           + line('M14 54 C22 38 36 24 50 16', THATCH_L, 3, .85) + line('M10 62 C20 58 28 66 38 62 C48 66 58 58 68 64 C78 58 90 66 98 62', THATCH_D, 1.8, .8))
    svg('cottage', 104, 112, shadow(52, 106, 40, 4) + f'<g transform="translate(0 6)">{chim}{smoke}{walls}{door}{win}{shape(roof, THATCH, rsh, 3)}</g>')

def snippet_barn():
    walls = shape('M12 52 L100 52 L100 100 C76 104 36 104 12 100 Z', '#b5603f',
                  ''.join(line(f'M{12+i*11} 52 L{12+i*11} 102', '#7e3d25', 1.6, .7) for i in range(1, 8)) + fillp('M70 52 L104 52 L104 104 L70 104 Z', '#000', .15), 2.8)
    door = shape('M38 101 L38 72 C38 64 74 64 74 72 L74 101 Z', '#7e4a2a', line('M56 66 L56 101', INK, 1.6) + line('M38 74 L74 100', CREAM, 2.4, .8) + line('M74 74 L38 100', CREAM, 2.4, .8), 2.6)
    roof = 'M4 56 C8 36 20 20 36 12 C46 8 66 8 76 12 C92 20 104 36 108 56 C76 62 36 62 4 56 Z'
    rsh = (fillp('M56 8 C84 12 104 36 112 60 L56 62 Z', '#000', .2) + line('M16 50 C24 34 36 22 50 16', '#8fa4ad', 3, .8)
           + ''.join(line(f'M{10+i*13} 56 C{14+i*13} 40 {26+i*11} 26 {38+i*10} 16', '#41525a', 1.3, .55) for i in range(0, 6, 2)))
    hay = shape('M44 34 C44 26 52 22 56 22 C62 22 68 28 68 34 Z', THATCH, line('M48 32 C54 28 60 28 64 32', THATCH_D, 1.4), 2)
    svg('barn', 112, 112, shadow(56, 106, 46, 4) + f'<g transform="translate(0 4)">{walls}{door}{shape(roof, "#6f7f88", rsh, 3)}{hay}</g>')

def snippet_church():
    nave = shape('M8 70 L72 70 L72 108 C54 111 26 111 8 108 Z', CREAM, line('M8 82 L72 82', CREAM_D, 1.5) + fillp('M52 70 L76 70 L76 112 L52 112 Z', '#000', .13), 2.8)
    nroof = shape('M2 72 C18 60 30 52 40 46 C50 52 62 60 78 72 C54 76 26 76 2 72 Z', ROOF, fillp('M40 46 C54 54 66 62 82 74 L40 76 Z', ROOF_D, .55) + line('M14 68 C24 60 32 54 40 50', ROOF_L, 2.4, .8), 2.8)
    tower = shape('M84 40 L112 40 L112 108 C104 111 92 111 84 108 Z', STONE, line('M84 56 L112 56', INK, 1.1, .4) + line('M84 74 L112 74', INK, 1.1, .4) + fillp('M100 40 L116 40 L116 112 L100 112 Z', '#000', .15), 2.8)
    belfry = shape('M90 44 L90 58 C90 52 106 52 106 58 L106 44 Z', '#3b2a1d', '', 1.6)
    spire = shape('M80 42 C88 30 94 14 98 -2 C102 14 108 30 116 42 C102 46 94 46 80 42 Z', ROOF, fillp('M98 -2 C104 16 110 30 118 44 L98 46 Z', ROOF_D, .55) + line('M88 36 C92 26 96 16 98 6', ROOF_L, 2.2, .8), 2.8)
    cross = line('M98 -2 L98 -14 M93 -9 L103 -9', INK, 2.4)
    door = shape('M30 109 L30 92 C30 82 46 82 46 92 L46 109 Z', WOOD, line('M38 85 L38 109', WOOD_D, 1.3), 2.4)
    win = ''.join(shape(f'M{x} 90 L{x} 80 C{x} 72 {x+8} 72 {x+8} 80 L{x+8} 90 Z', '#a9d3e8', '', 2) for x in (14, 58))
    rose = f'<circle cx="38" cy="62" r="0"/>'
    svg('church', 120, 124, shadow(60, 118, 50, 4) + f'<g transform="translate(0 12)">{nave}{door}{win}{nroof}{tower}{belfry}{spire}{cross}</g>')

def snippet_windmill():
    tower = shape('M30 124 C32 104 34 86 36 66 L66 66 C68 86 70 104 72 124 C60 128 42 128 30 124 Z', CREAM,
                  fillp('M54 66 L74 66 L76 128 L54 128 Z', '#000', .15) + line('M34 84 C46 88 56 88 68 84', CREAM_D, 1.8) + line('M32 104 C46 108 58 108 70 104', CREAM_D, 1.8), 2.8)
    door = shape('M44 126 L44 112 C44 104 58 104 58 112 L58 126 Z', WOOD, '', 2.2)
    cap = shape('M30 68 C30 48 44 38 51 38 C58 38 72 48 72 68 C60 72 42 72 30 68 Z', ROOF, fillp('M52 38 C66 42 74 54 74 70 L52 72 Z', ROOF_D, .55) + line('M38 62 C40 52 46 46 52 44', ROOF_L, 2.2, .8), 2.8)
    blades = ''
    for a in (18, 108, 198, 288):
        blades += (f'<g transform="rotate({a} 51 54)">'
                   + shape('M51 54 C47 40 44 22 46 4 C58 6 68 14 70 24 C64 36 58 46 51 54 Z', '#f6ecd0',
                           line('M54 46 C54 34 56 22 60 10', INK, 1.1, .6) + line('M50 40 C52 30 54 20 56 12', INK, 1.1, .6) + line('M58 44 C60 36 63 28 66 22', INK, 1.1, .6), 2.2)
                   + '</g>')
    hub = f'<circle cx="51" cy="54" r="5" fill="{WOOD}" stroke="{INK}" stroke-width="2.4"/>'
    svg('windmill', 102, 134, shadow(51, 128, 30, 4) + tower + door + cap + blades + hub)

def snippet_tower():
    body = shape('M16 124 C18 100 20 76 22 50 L58 50 C60 76 62 100 64 124 C52 128 28 128 16 124 Z', STONE,
                 fillp('M42 50 L66 50 L68 128 L42 128 Z', '#000', .17)
                 + ''.join(line(f'M{20+ (i%2)*8} {64+i*14} C34 {68+i*14} 48 {68+i*14} 62 {64+i*14}', INK, 1.2, .38) for i in range(5)), 2.8)
    crown = shape('M14 52 L14 42 L24 42 L24 48 L32 48 L32 42 L48 42 L48 48 L56 48 L56 42 L66 42 L66 52 C50 56 30 56 14 52 Z', STONE_L, fillp('M40 42 L68 42 L68 56 L40 56 Z', '#000', .12), 2.6)
    roof = shape('M18 44 C26 30 34 16 40 -2 C46 16 54 30 62 44 C48 48 32 48 18 44 Z', ROOF, fillp('M40 -2 C48 16 56 30 64 46 L40 48 Z', ROOF_D, .55) + line('M26 38 C32 28 36 16 40 6', ROOF_L, 2.4, .8), 2.8)
    flag = shape('M40 -2 L40 -26', INK, '', 2.4).replace('fill="' + INK + '"', 'fill="none"') + shape('M40 -26 C50 -32 58 -22 70 -28 C66 -20 66 -14 70 -8 C58 -14 50 -6 40 -12 Z', '#c0392b', line('M46 -22 C54 -24 60 -20 66 -22', '#f6b0a0', 1.6, .8), 2)
    win = shape('M34 84 L34 74 C34 68 46 68 46 74 L46 84 Z', '#1f1710', '', 2)
    svg('tower', 80, 150, shadow(40, 126, 28, 4) + f'<g transform="translate(0 28)">{body}{win}{crown}{roof}{flag}</g>')

def snippet_walls():
    wall = shape('M4 72 L4 38 L16 38 L16 30 L28 30 L28 38 L44 38 L44 30 L56 30 L56 38 L72 38 L72 30 L84 30 L84 38 L100 38 L100 30 L112 30 L112 38 L130 38 L130 72 C100 78 34 78 4 72 Z', STONE,
                 fillp('M70 28 L134 28 L134 80 L70 80 Z', '#000', .13)
                 + ''.join(line(f'M{8+ (j%2)*12+i*24} {46+j*10} C{14+ (j%2)*12+i*24} {44+j*10} {20+ (j%2)*12+i*24} {44+j*10} {26+ (j%2)*12+i*24} {46+j*10}', INK, 1.2, .4) for j in range(3) for i in range(5)), 2.8)
    gate = shape('M52 76 L52 54 C52 38 82 38 82 54 L82 76 C72 78 62 78 52 76 Z', '#2b1d12', line('M67 42 L67 77', WOOD, 1.6) + line('M54 60 L80 60', WOOD, 1.6), 2.6)
    svg('walls', 134, 86, shadow(67, 80, 60, 3.5) + wall + gate)

def snippet_castle():
    def tower(x, h, w=26):
        t = shape(f'M{x} 120 C{x+1} {120-h*.5} {x+2} {120-h*.8} {x+3} {110-h} L{x+w-3} {110-h} C{x+w-2} {120-h*.8} {x+w-1} {120-h*.5} {x+w} 120 C{x+w*.6} 124 {x+w*.4} 124 {x} 120 Z', STONE,
                  fillp(f'M{x+w*.55} {110-h} L{x+w+4} {110-h} L{x+w+4} 124 L{x+w*.55} 124 Z', '#000', .17) + line(f'M{x+2} {120-h*.45} C{x+w*.4} {124-h*.45} {x+w*.6} {124-h*.45} {x+w-2} {120-h*.45}', INK, 1.2, .4), 2.8)
        cr = shape(f'M{x-3} {112-h} L{x-3} {102-h} L{x+4} {102-h} L{x+4} {107-h} L{x+10} {107-h} L{x+10} {102-h} L{x+w-10} {102-h} L{x+w-10} {107-h} L{x+w-4} {107-h} L{x+w-4} {102-h} L{x+w+3} {102-h} L{x+w+3} {112-h} Z', STONE_L, '', 2.4)
        rf = shape(f'M{x} {104-h} C{x+5} {88-h} {x+w*.4} {70-h} {x+w/2} {50-h} C{x+w*.6} {70-h} {x+w-5} {88-h} {x+w} {104-h} C{x+w*.6} {108-h} {x+w*.4} {108-h} {x} {104-h} Z', ROOF,
                   fillp(f'M{x+w/2} {50-h} C{x+w*.7} {70-h} {x+w+2} {90-h} {x+w+2} {106-h} L{x+w/2} {108-h} Z', ROOF_D, .55) + line(f'M{x+5} {96-h} C{x+8} {84-h} {x+w*.4} {70-h} {x+w/2-2} {58-h}', ROOF_L, 2.2, .8), 2.6)
        fl = line(f'M{x+w/2} {50-h} L{x+w/2} {34-h}', INK, 2.2) + shape(f'M{x+w/2} {34-h} C{x+w/2+8} {30-h} {x+w/2+14} {38-h} {x+w/2+24} {32-h} C{x+w/2+20} {38-h} {x+w/2+20} {42-h} {x+w/2+24} {46-h} C{x+w/2+14} {42-h} {x+w/2+8} {48-h} {x+w/2} {44-h} Z', '#c0392b', '', 1.8)
        wn = shape(f'M{x+9} {112-h*.6} L{x+9} {102-h*.6} C{x+9} {96-h*.6} {x+w-9} {96-h*.6} {x+w-9} {102-h*.6} L{x+w-9} {112-h*.6} Z', '#1f1710', '', 1.8)
        return t + wn + cr + rf + fl
    keep = shape('M52 120 L52 52 L106 52 L106 120 C90 124 68 124 52 120 Z', STONE_L, fillp('M86 52 L110 52 L110 124 L86 124 Z', '#000', .15) + ''.join(line(f'M54 {66+i*14} C70 {70+i*14} 88 {70+i*14} 104 {66+i*14}', INK, 1.2, .38) for i in range(4)), 2.8)
    kcr = shape('M48 54 L48 42 L58 42 L58 48 L68 48 L68 42 L90 42 L90 48 L100 48 L100 42 L110 42 L110 54 Z', STONE_L, '', 2.6)
    kroof = shape('M52 44 C62 30 74 18 79 0 C84 18 96 30 106 44 C90 48 68 48 52 44 Z', ROOF, fillp('M79 0 C88 18 100 32 110 46 L79 48 Z', ROOF_D, .55) + line('M60 40 C68 30 74 18 78 8', ROOF_L, 2.4, .8), 2.8)
    kflag = line('M79 0 L79 -20', INK, 2.4) + shape('M79 -20 C90 -26 98 -16 110 -22 C106 -14 106 -8 110 -2 C98 -8 90 0 79 -4 Z', '#c0392b', '', 2)
    gate = shape('M68 124 L68 98 C68 82 92 82 92 98 L92 124 Z', '#2b1d12', line('M80 86 L80 124', WOOD, 1.6) + line('M68 104 L92 104', WOOD, 1.6), 2.6)
    wall = shape('M20 124 L20 78 L132 78 L132 124 C100 128 52 128 20 124 Z', STONE, fillp('M100 78 L136 78 L136 130 L100 130 Z', '#000', .13), 2.8)
    return shadow(80, 126, 70, 5), tower(0, 60) , tower(128, 60), wall, keep, kcr, kroof, kflag, gate

def snippet_castle_svg():
    sh, t1, t2, wall, keep, kcr, kroof, kflag, gate = snippet_castle()
    svg('castle', 160, 150, sh + f'<g transform="translate(0 28)">{wall}{t1}{t2}{keep}{kcr}{kroof}{kflag}{gate}</g>')

def snippet_town():
    def mini(x, y, s, roof, rd, rl):
        return f'<g transform="translate({x} {y}) scale({s})">{house_body(roof, rd, rl)}</g>'
    tw = (f'<g transform="translate(96 4) scale(.5)">'
          + shape('M16 124 C18 100 20 76 22 50 L58 50 C60 76 62 100 64 124 C52 128 28 128 16 124 Z', STONE, fillp('M42 50 L66 50 L68 128 L42 128 Z', '#000', .17), 2.8)
          + shape('M18 52 C26 36 34 20 40 -2 C46 20 54 36 62 52 C48 56 32 56 18 52 Z', ROOF, fillp('M40 -2 C48 20 56 36 64 54 L40 56 Z', ROOF_D, .55), 2.8) + '</g>')
    body = (shadow(80, 112, 70, 5, .2) + tw + mini(-2, 30, .62, ROOF, ROOF_D, ROOF_L) + mini(88, 38, .6, '#4f8a5a', '#2f6146', '#86bd86') + mini(36, 44, .7, ROOF, ROOF_D, ROOF_L) + mini(58, 14, .5, '#6f7f88', '#41525a', '#a8bbc4'))
    svg('town', 160, 124, body)

# ------------------------------------------------------------------ decoration
def snippet_ship():
    hull = shape('M10 74 C18 94 40 104 62 104 C84 104 106 94 114 74 C88 82 36 82 10 74 Z', WOOD,
                 fillp('M62 78 L120 70 L120 110 L62 110 Z', '#000', .18) + line('M20 84 C40 90 84 90 104 84', WOOD_D, 1.6) + line('M28 94 C46 98 78 98 96 94', WOOD_D, 1.4), 3)
    mast = line('M62 12 L62 78', INK, 3.4) + line('M62 16 L100 16', INK, 0)
    s1 = shape('M62 18 C40 24 34 46 38 70 C54 78 72 74 84 68 C88 44 82 22 62 18 Z', '#f6ecd0',
               fillp('M62 18 C86 24 92 46 84 70 L60 74 Z', '#000', .1) + line('M50 28 C46 42 46 56 48 70', INK, 1.2, .5) + line('M62 22 C58 40 58 56 60 72', INK, 1.2, .5) + line('M74 26 C72 42 72 56 74 70', INK, 1.2, .5)
               + shape('M56 38 C62 36 66 40 62 46 C58 48 54 44 56 38 Z', '#c0392b', '', 1.4), 2.6)
    s2 = shape('M88 40 C96 44 104 54 106 66 C100 70 92 70 88 68 C90 58 90 48 88 40 Z', '#f6ecd0', line('M96 48 C98 56 98 62 98 68', INK, 1.1, .5), 2.4)
    flag = line('M62 12 L62 -2', INK, 2.4) + shape('M62 -2 C70 -6 78 2 88 -2 C84 4 84 8 88 12 C78 8 70 14 62 10 Z', '#c0392b', '', 1.8)
    wv = (fillp('M0 98 C10 90 20 106 30 98 C40 90 50 106 60 98 C70 90 80 106 90 98 C100 90 110 106 124 98 C126 112 100 124 62 124 C24 124 -2 112 0 98 Z', WATER, .85)
          + line('M0 98 C10 90 20 106 30 98 C40 90 50 106 60 98 C70 90 80 106 90 98 C100 90 110 106 124 98', INK, 2.4)
          + line('M6 110 C16 104 26 116 36 110 C46 104 56 116 66 110', '#fff', 2, .8) + line('M70 112 C80 106 90 118 100 112 C108 108 114 112 120 110', '#fff', 2, .8))
    svg('ship', 124, 126, shadow(62, 108, 54, 4, .12) + hull + mast + s1 + s2 + flag + wv)

def snippet_serpent():
    def seg(d, w=15):
        return line(d, INK, w + 5) + line(d, '#4f9a7a', w) + line(d, '#8fd0a8', w * .3, .9, 'transform="translate(0 -3)"')
    body = (seg('M16 72 C18 46 40 46 44 72') + seg('M62 72 C64 46 86 46 90 72') + seg('M104 72 C108 48 124 42 138 46', 14))
    scales = ''.join(f'<path d="M{x} {y} q3 -4 6 0" stroke="{INK}" stroke-width="1.4" fill="none" opacity=".55"/>' for x, y in [(24, 54), (34, 54), (70, 54), (80, 54), (112, 52), (122, 48)])
    fin = shape('M28 50 C26 38 34 32 36 24 C40 34 44 42 42 52 Z', '#e0a93b', line('M32 46 C32 38 34 34 36 30', INK, 1, .5), 2.2) + shape('M72 50 C70 38 78 32 80 24 C84 34 88 42 86 52 Z', '#e0a93b', '', 2.2)
    head = (shape('M132 44 C134 30 150 26 158 36 C164 40 160 48 152 48 L146 52 C140 54 134 52 132 44 Z', '#4f9a7a', fillp('M136 46 C146 48 156 48 162 44 L162 54 L136 54 Z', '#000', .15), 2.8)
            + f'<circle cx="146" cy="38" r="2.6" fill="#fff" stroke="{INK}" stroke-width="1.4"/><circle cx="146.6" cy="38.2" r="1.1" fill="{INK}"/>'
            + line('M138 32 C134 24 138 20 142 18', INK, 2.4) + line('M158 44 L170 48 M158 46 L168 52', '#c0392b', 1.8))
    wv = (fillp('M0 72 C10 64 22 80 34 72 C46 64 56 80 68 72 C80 64 94 80 104 72 C116 64 128 80 140 72 C152 64 160 76 172 70 C176 86 140 100 86 100 C30 100 -4 88 0 72 Z', WATER, .88)
          + line('M0 72 C10 64 22 80 34 72 C46 64 56 80 68 72 C80 64 94 80 104 72 C116 64 128 80 140 72 C152 64 160 76 172 70', INK, 2.4)
          + line('M10 86 C20 80 30 92 40 86 C50 80 60 92 70 86', '#fff', 2, .8) + line('M96 88 C106 82 116 94 126 88 C134 84 142 88 150 86', '#fff', 2, .8))
    svg('serpent', 172, 102, shadow(86, 92, 70, 3, .1) + body + scales + fin + head + wv)

def snippet_dragon():
    wing = shape('M70 56 C64 34 46 14 18 6 C26 20 24 32 14 40 C28 38 36 46 34 58 C44 50 52 54 54 66 C62 58 70 62 74 74 Z', '#8c3a4a',
                 ''.join(line(f'M70 56 C{60-i*8} {40-i*5} {40-i*9} {24-i*4} {20+i*10} {10+i*10}', '#5c1f2c', 1.6, .8) for i in range(0, 4))
                 + line('M62 50 C50 36 40 28 28 22', '#d97a8e', 2, .6), 3)
    tail = shape('M70 76 C48 90 28 96 8 90 C6 86 10 84 14 84 C30 84 50 76 68 62 Z', '#4f7f4a', line('M14 88 C30 90 46 84 62 72', '#8fc27a', 2, .8), 2.8)
    spike = shape('M8 90 L0 82 L12 84 Z', '#c0392b', '', 2)
    legs = shape('M84 80 C82 90 86 96 92 98 L100 96 C96 92 96 86 98 80 Z', '#4f7f4a', '', 2.4) + shape('M104 76 C108 88 112 92 118 92 L120 88 C116 86 116 80 114 74 Z', '#4f7f4a', '', 2.4)
    body = shape('M66 62 C74 48 102 46 114 58 C120 68 104 84 84 84 C70 82 62 72 66 62 Z', '#5d9a55',
                 fillp('M70 74 C84 82 104 80 114 66 L118 80 L70 86 Z', '#e8d08a', .9) + line('M76 56 C86 52 98 52 106 56', '#a4d88a', 2.4, .8)
                 + ''.join(line(f'M{80+i*9} 76 C{82+i*9} 79 {85+i*9} 79 {87+i*9} 76', INK, 1.2, .45) for i in range(3)), 3)
    neck = line('M108 58 C118 52 124 40 126 30', INK, 20) + line('M108 58 C118 52 124 40 126 30', '#5d9a55', 15) + line('M110 60 C120 54 126 44 128 34', '#a4d88a', 3, .7)
    head = (shape('M120 32 C124 18 142 14 152 24 C158 30 154 38 146 38 L138 40 C132 44 124 42 120 32 Z', '#5d9a55', fillp('M126 38 C136 42 148 40 154 34 L154 46 L126 46 Z', '#000', .15), 2.8)
            + f'<circle cx="138" cy="26" r="2.6" fill="#ffd24a" stroke="{INK}" stroke-width="1.4"/><circle cx="138.6" cy="26.2" r="1.1" fill="{INK}"/>'
            + line('M124 22 C120 12 124 8 130 6', INK, 2.6) + line('M132 18 C130 10 134 6 138 6', INK, 2.4)
            + f'<path d="M152 36 l8 2 l-6 3z" fill="#c0392b" stroke="{INK}" stroke-width="1.4"/>' + line('M156 40 C162 44 166 42 168 38', '#f08a3a', 2.6) + line('M158 38 C166 36 170 32 170 26', '#f08a3a', 2, .8))
    svg('dragon', 172, 104, shadow(70, 100, 44, 3, .1) + tail + spike + wing + legs + body + neck + head)

def snippet_compass():
    def pt(cx, cy, r, ang):
        import math
        a = math.radians(ang); return cx + r * math.sin(a), cy - r * math.cos(a)
    cx = cy = 80
    star = ''
    for ang, r, col in [(45, 38, '#d9c391'), (135, 38, '#d9c391'), (225, 38, '#d9c391'), (315, 38, '#d9c391'), (0, 70, '#c0392b'), (90, 58, '#f3e4bd'), (180, 58, '#f3e4bd'), (270, 58, '#f3e4bd')]:
        x, y = pt(cx, cy, r, ang); xl, yl = pt(cx, cy, 9, ang - 90); xr, yr = pt(cx, cy, 9, ang + 90)
        d = f'M{xl:.1f} {yl:.1f} C{(xl+x)/2:.1f} {(yl+y)/2:.1f} {x:.1f} {y:.1f} {x:.1f} {y:.1f} C{x:.1f} {y:.1f} {(xr+x)/2:.1f} {(yr+y)/2:.1f} {xr:.1f} {yr:.1f} Z'
        star += shape(d, col, '', 2.2)
    rings = (f'<circle cx="{cx}" cy="{cy}" r="46" fill="none" stroke="{INK}" stroke-width="2.4"/><circle cx="{cx}" cy="{cy}" r="50" fill="none" stroke="{INK}" stroke-width="1.2" stroke-dasharray="2 4"/>'
             + ''.join(f'<path d="M{pt(cx,cy,46,a)[0]:.1f} {pt(cx,cy,46,a)[1]:.1f} L{pt(cx,cy,52,a)[0]:.1f} {pt(cx,cy,52,a)[1]:.1f}" stroke="{INK}" stroke-width="1.6"/>' for a in range(0, 360, 22)))
    curls = ''.join(line(f'M{pt(cx,cy,56,a)[0]:.1f} {pt(cx,cy,56,a)[1]:.1f} C{pt(cx,cy,66,a+14)[0]:.1f} {pt(cx,cy,66,a+14)[1]:.1f} {pt(cx,cy,72,a-6)[0]:.1f} {pt(cx,cy,72,a-6)[1]:.1f} {pt(cx,cy,76,a+4)[0]:.1f} {pt(cx,cy,76,a+4)[1]:.1f}', INK, 1.6, .7) for a in (45, 135, 225, 315))
    n = f'<text x="{cx}" y="10" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="16" fill="{INK}">N</text>'
    svg('compass', 160, 160, rings + curls + star + f'<circle cx="{cx}" cy="{cy}" r="5" fill="{ROOF}" stroke="{INK}" stroke-width="2"/>' + n)

# ------------------------------------------------------------------ desert, snow, swamp, ruins
SAND, SAND_D, SAND_L = '#e8cb85', '#c99a4a', '#f7e6b0'
def branch(d, w, bark='#7a6a58', hi='#b8a68e'):
    return line(d, INK, w + 3.6) + line(d, bark, w) + line(d, hi, max(1, w * .22), .8, 'transform="translate(-1 0)"')

def snippet_dune():
    d1 = 'M4 52 C18 34 40 16 64 16 C84 16 96 30 110 40 C122 48 136 50 152 52 C104 60 44 60 4 52 Z'
    sh1 = (fillp('M64 16 C84 16 96 30 110 40 C122 48 136 50 156 54 L64 60 Z', SAND_D, .7)
           + line('M20 44 C34 32 48 24 62 22', SAND_L, 2.6, .9) + line('M74 40 C88 44 100 48 116 50', INK, 1.3, .4)
           + line('M30 50 C44 46 58 46 72 48', INK, 1.3, .35))
    d2 = 'M96 56 C106 44 122 34 138 36 C150 38 156 46 168 52 C148 60 118 62 96 56 Z'
    sh2 = fillp('M138 36 C150 38 156 46 170 54 L138 62 Z', SAND_D, .7) + line('M108 50 C118 44 128 40 138 40', SAND_L, 2.2, .9)
    ripples = line('M44 56 C50 53 56 53 62 56', INK, 1.2, .35) + line('M128 58 C134 55 140 55 146 58', INK, 1.2, .35)
    svg('dune', 168, 64, shadow(84, 58, 76, 3, .12) + shape(d2, SAND, sh2, 2.8) + shape(d1, SAND, sh1, 3) + ripples)

def snippet_palm():
    leaf = 'M0 0 C14 -16 42 -16 64 8 C46 0 24 4 0 6 Z'
    def leaf_g(ang, mirror=False, scale=1):
        t = f'translate(60 34) {"scale(-1 1) " if mirror else ""}rotate({ang}) scale({scale})'
        sh = fillp('M0 0 C14 -6 42 -4 64 8 C46 4 24 8 0 6 Z', PINE_D, .6) + line('M2 2 C22 -4 42 -2 58 6', '#d3ec9a', 1.6, .8) + ''.join(line(f'M{10+i*12} {2+i*0.6} l4 7', INK, 1.2, .45) for i in range(4))
        return f'<g transform="{t}">{shape(leaf, "#5fa14f", sh, 2.6)}</g>'
    trunk = branch('M44 128 C52 100 62 76 56 38', 10, '#a87a4a', '#d6b07a')
    rings = ''.join(line(f'M{49 + i * 1.5 + (i % 2)} {118 - i * 14} l11 -2', INK, 1.4, .5) for i in range(5))
    nuts = ''.join(f'<circle cx="{x}" cy="{y}" r="4" fill="#6b4423" stroke="{INK}" stroke-width="1.6"/>' for x, y in [(52, 42), (61, 44), (57, 49)])
    leaves = leaf_g(-60, True, .9) + leaf_g(-60, False, .9) + leaf_g(-25, True) + leaf_g(-25, False) + leaf_g(22, True, .85) + leaf_g(22, False, .85) + leaf_g(-92, False, .75)
    svg('palm', 120, 146, f'<g transform="translate(0 14)">' + shadow(48, 128, 26, 3.5) + trunk + rings + leaves + nuts + '</g>')

def snippet_cactus():
    body = shape('M28 100 L28 30 C28 10 48 10 48 30 L48 100 C42 104 34 104 28 100 Z', '#6fae62',
                 fillp('M40 12 L52 12 L52 104 L40 104 Z', '#000', .17) + ''.join(line(f'M{x} 18 L{x} 100', '#a6d88e', 1.4, .8) for x in (33, 38)) + ''.join(f'<path d="M{x} {y} l3 -3 M{x} {y} l-3 -3" stroke="{INK}" stroke-width="1.1"/>' for x, y in [(43, 40), (34, 56), (43, 74), (34, 88)]), 3)
    def arm(d):
        return line(d, INK, 15.5) + line(d, '#6fae62', 11.5) + line(d, '#a6d88e', 2.2, .8, 'transform="translate(-2 0)"')
    arms = arm('M30 68 C16 68 14 62 14 48') + arm('M46 58 C60 58 62 52 62 38')
    fl = ''.join(f'<circle cx="{x}" cy="{y}" r="4" fill="#e86a8a" stroke="{INK}" stroke-width="1.4"/>' for x, y in [(38, 12), (14, 42), (62, 32)])
    svg('cactus', 76, 108, shadow(38, 104, 24, 3.5) + arms + body + fl)

def snippet_snowpine():
    tiers = ''
    for y0, w, hgt in [(8, 22, 40), (34, 30, 44), (62, 38, 48)]:
        cx = 40
        d = (f'M{cx} {y0} C{cx+4} {y0+14} {cx+w*.6} {y0+hgt*.55} {cx+w} {y0+hgt-4} C{cx+w*.7} {y0+hgt+2} {cx+w*.4} {y0+hgt-2} {cx+w*.25} {y0+hgt+3} '
             f'C{cx+w*.1} {y0+hgt-2} {cx-w*.1} {y0+hgt+2} {cx-w*.25} {y0+hgt+3} C{cx-w*.4} {y0+hgt-2} {cx-w*.7} {y0+hgt+2} {cx-w} {y0+hgt-4} C{cx-w*.6} {y0+hgt*.55} {cx-4} {y0+14} {cx} {y0} Z')
        sh = fillp(f'M{cx} {y0} C{cx+6} {y0+20} {cx+w} {y0+hgt-6} {cx+w+4} {y0+hgt+6} L{cx} {y0+hgt+6} Z', '#2f5a56', .6)
        cap = (f'M{cx} {y0} C{cx+4} {y0+14} {cx+w*.45} {y0+hgt*.4} {cx+w*.66} {y0+hgt*.55} C{cx+w*.5} {y0+hgt*.5+6} {cx+w*.32} {y0+hgt*.62} {cx+w*.14} {y0+hgt*.5+6} '
               f'C{cx} {y0+hgt*.62} {cx-w*.2} {y0+hgt*.5+6} {cx-w*.34} {y0+hgt*.62} C{cx-w*.5} {y0+hgt*.5+4} {cx-w*.56} {y0+hgt*.5} {cx-w*.66} {y0+hgt*.55} C{cx-w*.45} {y0+hgt*.4} {cx-4} {y0+14} {cx} {y0} Z')
        tiers += shape(d, '#4b7f78', sh, 2.8) + shape(cap, SNOW, fillp(f'M{cx} {y0} C{cx+8} {y0+16} {cx+w*.5} {y0+hgt*.4} {cx+w*.7} {y0+hgt*.6} L{cx} {y0+hgt*.6} Z', '#bcd0e0', .8), 2.2)
    trunk = shape('M36 104 L44 104 L45 122 L35 122 Z', WOOD, '', 2.4)
    svg('snowpine', 80, 126, shadow(40, 122, 24, 3.5, .15) + trunk + tiers + f'<ellipse cx="40" cy="122" rx="22" ry="3" fill="{SNOW}" opacity=".9"/>')

def snippet_deadtree():
    b = (branch('M48 114 C46 92 54 78 48 60 C44 46 34 40 26 26', 11) + branch('M47 70 C56 62 66 58 74 44', 6) + branch('M33 38 C26 36 18 38 12 32', 4)
         + branch('M26 26 C24 18 28 10 24 4', 3.4) + branch('M68 52 C74 54 80 52 84 46', 3.4) + branch('M74 44 C72 36 76 30 72 22', 3.4) + branch('M50 56 C44 50 44 42 38 36', 4))
    knot = f'<ellipse cx="49" cy="84" rx="3.2" ry="5" fill="#3a2a1d"/>'
    roots = branch('M44 112 C36 114 30 118 24 120', 4) + branch('M52 112 C60 114 68 116 76 120', 4)
    svg('deadtree', 96, 124, shadow(50, 120, 30, 3.5) + roots + b + knot)

def snippet_swamp():
    pond = 'M6 46 C0 30 22 22 42 24 C62 16 94 22 104 38 C110 50 82 60 54 58 C28 60 10 56 6 46 Z'
    pw = shape(pond, '#6f9a78', fillp('M60 22 C94 22 110 44 100 56 L40 60 Z', '#2f5a46', .5) + line('M16 40 C30 34 44 34 56 38', '#d3ecd0', 2.2, .7) + line('M54 50 C68 46 82 48 92 50', '#d3ecd0', 2, .6), 3)
    pad = lambda x, y, r: f'<path d="M{x} {y} m{-r} 0 a{r} {r*.55} 0 1 0 {2*r} 0 a{r} {r*.55} 0 1 0 {-2*r} 0 L{x} {y} Z" fill="#7fc06a" stroke="{INK}" stroke-width="1.8"/>'
    pads = pad(34, 46, 9) + pad(70, 42, 8) + pad(52, 52, 6) + f'<circle cx="34" cy="44" r="2.6" fill="#f6a0b8" stroke="{INK}" stroke-width="1"/>'
    def reed(x, h, lean):
        d = f'M{x} 54 C{x+lean*.3} {54-h*.5} {x+lean} {54-h*.8} {x+lean*1.2} {54-h}'
        return line(d, INK, 4.6) + line(d, '#8fb060', 2.6) + f'<ellipse cx="{x+lean*1.2}" cy="{54-h-4}" rx="3" ry="7" transform="rotate({lean*1.4} {x+lean*1.2} {54-h-4})" fill="#7b4a2a" stroke="{INK}" stroke-width="1.6"/>'
    reeds = reed(94, 42, 6) + reed(100, 32, 10) + reed(88, 28, -4) + reed(12, 34, -6) + reed(20, 24, 4)
    svg('swamp', 112, 64, shadow(56, 60, 52, 3, .1) + pw + pads + reeds)

def snippet_bridge():
    wv = (fillp('M0 50 C14 44 26 56 40 50 C54 44 66 56 80 50 C94 44 106 56 120 50 L120 64 L0 64 Z', WATER, .9)
          + line('M0 50 C14 44 26 56 40 50 C54 44 66 56 80 50 C94 44 106 56 120 50', INK, 2.2) + line('M12 58 C22 54 32 62 42 58', '#fff', 1.8, .8) + line('M70 60 C80 56 90 62 102 58', '#fff', 1.8, .8))
    body = shape('M8 34 C34 22 86 22 112 34 L112 52 L8 52 Z', STONE,
                 fillp('M70 24 L116 30 L116 56 L70 56 Z', '#000', .14) + ''.join(line(f'M{14+i*14} {30+abs(i-3.5)*2.2} l0 22', INK, 1.1, .35) for i in range(8)), 2.8)
    arches = ''.join(shape(f'M{x} 52 L{x} 44 C{x} 32 {x+22} 32 {x+22} 44 L{x+22} 52 Z', '#3f78a0', line(f'M{x+3} 46 C{x+8} 38 {x+14} 38 {x+19} 46', WATER_L, 1.6, .8), 2.4) for x in (16, 49, 82))
    deck = shape('M2 30 C32 14 88 14 118 30 L118 36 C88 20 32 20 2 36 Z', STONE_L, line('M10 30 C36 18 84 18 110 30', INK, 1.2, .4), 2.8)
    rails = ''.join(f'<path d="M{x} {y} l0 -5" stroke="{INK}" stroke-width="2.4"/>' for x, y in [(20, 25), (36, 20), (52, 18), (68, 18), (84, 20), (100, 25)])
    svg('bridge', 120, 64, shadow(60, 60, 56, 2.5, .1) + body + arches + deck + rails + wv)

def snippet_ruin():
    ivy = (line('M20 90 C14 78 24 66 16 54', '#5f9a4f', 2.6) + line('M104 92 C112 80 104 70 112 58', '#5f9a4f', 2.6)
           + ''.join(f'<ellipse cx="{x}" cy="{y}" rx="4.6" ry="2.8" transform="rotate({r} {x} {y})" fill="#79b05a" stroke="{INK}" stroke-width="1.2"/>' for x, y, r in [(14, 66, -40), (20, 76, 30), (110, 70, 40), (104, 82, -30), (16, 56, 20)]))
    def stones(d, extra=''):
        return shape(d, STONE, fillp('M0 0 L0 0', '#000', 0) + extra, 2.8)
    wall_l = shape('M8 104 L12 52 L18 46 L22 54 L30 40 L38 50 L44 104 C32 108 20 108 8 104 Z', STONE,
                   fillp('M34 40 L48 40 L48 108 L34 108 Z', '#000', .17) + ''.join(line(f'M{10+(j%2)*7} {58+j*12} C20 {56+j*12} 30 {56+j*12} 42 {58+j*12}', INK, 1.2, .4) for j in range(4)), 2.8)
    wall_m = shape('M44 104 L44 76 L52 72 L58 78 L66 66 L78 74 L88 104 C74 108 58 108 44 104 Z', STONE_L,
                   fillp('M70 66 L92 66 L92 108 L70 108 Z', '#000', .15) + line('M48 90 C60 88 72 88 84 90', INK, 1.2, .4), 2.8)
    pillar = shape('M92 104 L94 34 L100 28 L106 36 L114 30 L118 104 C108 108 100 108 92 104 Z', STONE,
                   fillp('M106 28 L122 28 L122 108 L106 108 Z', '#000', .17) + ''.join(line(f'M94 {44+j*13} C102 {42+j*13} 110 {42+j*13} 118 {44+j*13}', INK, 1.2, .4) for j in range(4)), 2.8)
    arch = shape('M76 74 C80 54 90 42 102 40 L102 54 C94 56 90 64 88 74 Z', STONE_L, '', 2.6)
    rubble = ''.join(shape(f'M{x} {y} l7 -4 l7 3 l-2 7 l-9 1 Z', '#b3a78f', '', 2) for x, y in [(46, 108), (80, 112), (60, 114), (24, 114), (104, 114)])
    svg('ruin', 130, 120, shadow(64, 112, 56, 4) + wall_l + wall_m + pillar + arch + rubble + ivy)

def snippet_tent():
    body = shape('M6 74 L50 14 L94 74 C70 80 30 80 6 74 Z', CREAM,
                 ''.join(fillp(f'M50 14 L{x0} 77 L{x1} 77 Z', ROOF, .95) for x0, x1 in [(6, 24), (42, 60), (76, 94)])
                 + fillp('M50 14 L94 74 C80 77 70 79 60 80 Z', '#000', .15), 3)
    door = shape('M38 78 C42 62 46 52 50 40 C54 52 58 62 62 78 C54 82 46 82 38 78 Z', '#2b1d12', line('M50 42 L50 80', INK, 1.4), 2.4)
    pole = line('M50 14 L50 -6', INK, 2.6) + shape('M50 -6 C60 -12 66 -4 78 -9 C74 -2 74 2 78 6 C66 2 60 8 50 4 Z', '#c0392b', line('M56 -4 C62 -6 68 -3 72 -5', '#f6b0a0', 1.4, .8), 2)
    ropes = line('M12 70 L2 80', INK, 1.4) + line('M88 70 L98 80', INK, 1.4) + ''.join(f'<path d="M{x} 79 l0 5" stroke="{INK}" stroke-width="2.4"/>' for x in (2, 98))
    svg('tent', 100, 84, shadow(50, 80, 46, 4) + ropes + body + door + pole)

def snippet_lighthouse():
    beams = (fillp('M32 24 L-18 6 L-18 40 Z', '#ffe27a', .3) + fillp('M48 24 L98 6 L98 40 Z', '#ffe27a', .3))
    rock = shape('M-2 130 C4 114 18 108 28 114 C36 104 52 104 58 114 C66 110 78 118 76 130 C50 138 20 138 -2 130 Z', STONE_D,
                 fillp('M44 106 L80 110 L80 140 L40 140 Z', '#000', .17) + line('M10 122 C18 118 26 118 34 122', STONE_L, 2.2, .8), 2.8)
    stripes = ''.join(fillp(f'M-10 {50 + i * 18} L90 {50 + i * 18} L90 {50 + (i + 1) * 18} L-10 {50 + (i + 1) * 18} Z', ROOF) for i in (0, 2, 4))
    tower = shape('M20 122 L28 46 L52 46 L60 122 C48 126 32 126 20 122 Z', CREAM, stripes + fillp('M44 46 L64 46 L66 126 L44 126 Z', '#000', .16), 2.8)
    door = shape('M34 123 L34 108 C34 100 46 100 46 108 L46 123 Z', WOOD, '', 2.2)
    gallery = shape('M22 48 L58 48 L60 42 L20 42 Z', STONE_D, '', 2.4) + line('M24 42 L24 34 M32 42 L32 34 M40 42 L40 34 M48 42 L48 34 M56 42 L56 34', INK, 1.6)
    lantern = shape('M28 42 L28 22 L52 22 L52 42 Z', '#ffe38a', line('M36 22 L36 42 M44 22 L44 42', INK, 1.4) + fillp('M40 22 L52 22 L52 42 L40 42 Z', '#f0b840', .4), 2.6)
    cap = shape('M24 22 C30 12 36 6 40 -4 C44 6 50 12 56 22 C46 26 34 26 24 22 Z', ROOF, fillp('M40 -4 C46 8 52 14 58 24 L40 26 Z', ROOF_D, .55), 2.6) + line('M40 -4 L40 -12', INK, 2.2)
    wv = line('M-4 128 C6 122 14 134 24 128 C34 122 44 134 54 128 C64 122 72 134 82 128', '#fff', 2, .8)
    svg('lighthouse', 100, 140, f'<g transform="translate(10 12)">{beams}{rock}{tower}{door}{gallery}{lantern}{cap}{wv}</g>')

def build_base():
    os.makedirs(OUT, exist_ok=True)
    for f in [snippet_mountain, snippet_range, snippet_hills, snippet_tree, snippet_pine, snippet_bush, snippet_rock, snippet_crag, snippet_waves,
              snippet_house, snippet_cottage, snippet_barn, snippet_church, snippet_windmill, snippet_tower, snippet_walls, snippet_castle_svg, snippet_town,
              snippet_ship, snippet_serpent, snippet_dragon, snippet_compass,
              snippet_dune, snippet_palm, snippet_cactus, snippet_snowpine, snippet_deadtree, snippet_swamp, snippet_bridge, snippet_ruin, snippet_tent, snippet_lighthouse]:
        f()

if __name__ == '__main__':
    import json
    build_base()
    json.dump(MANIFEST, open(os.path.join(os.path.dirname(__file__), '..', 'src', 'sprites.json'), 'w'), indent=1)
