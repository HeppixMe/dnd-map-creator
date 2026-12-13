"""Extended sprite set: residential houses for five cultures, shops, landmarks, trees, mountains, dragons, desert and ice items.
Everything is original vector art in the same inked style as make_sprites.py (CC0). Writes public/sprites/*.svg and src/sprites.json.
Run: python3 tools/make_sprites_ext.py"""
import os, sys, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import make_sprites as ms
from make_sprites import *
os.makedirs(ms.OUT, exist_ok=True)
ms.build_base()                      # the original 32 sprites come first; recoloured variants below are derived from them
from spritelib_buildings import building, sym, flame, roof_shape, ROOFS, WALL, wall_deco

META = {}
def put(name, label, group, body, w, h, world, zmin=0, zmax=99):
    """Register one sprite: body is SVG in a w x h box; world = width on the map in world units."""
    ms.WORLD_WIDTH[name] = world
    ms.svg(name, w, h, body)
    META[name] = {'label': label, 'group': group, 'min': zmin, 'max': zmax}

def bput(name, label, group, spec, k=.44, zmin=.9, zmax=99, **kw):
    body, w, h = building(**spec)
    put(name, label, group, body, int(w) + 2, int(h) + 2, round((w + 4) * k), zmin, zmax)

# ================================================================== residential houses
G_RES = {'m': 'Wohnhäuser Menschen', 'z': 'Wohnhäuser Zwerge', 'w': 'Wohnhäuser Wüste', 'n': 'Wohnhäuser Nord', 'e': 'Wohnhäuser Elfen'}
HUMAN = [
    dict(W=60, sh=28, stories=2, wall='plaster', roof='gable', rcol='red', wins=2, doorx=.35, props=('bush',)),
    dict(W=64, sh=34, stories=1, wall='stone', roof='hip', rcol='slate', wins=2, doorx=.6, props=('barrel',)),
    dict(W=52, sh=30, stories=2, wall='brick', roof='gable', rcol='brown', wins=2, doorx=.5, chim=2),
    dict(W=46, sh=24, stories=3, wall='plaster', roof='gable', rcol='blue', wins=2, doorx=.5, jetty=5, rh=34),
    dict(W=72, sh=28, stories=1, wall='wood', roof='gable', rcol='thatch', wins=3, doorx=.3, props=('hay', 'fence')),
    dict(W=66, sh=30, stories=2, wall='plaster', roof='hip', rcol='red', wins=3, doorx=.65, upper_wall='plaster', base=STONE_D),
    dict(W=44, sh=30, stories=2, wall='stone', roof='gable', rcol='slate', wins=1, doorx=.5, chim=2, rh=40),
    dict(W=62, sh=30, stories=2, wall='brick', roof='hip', rcol='orange', wins=2, doorx=.4, props=('fence', 'crate')),
    dict(W=58, sh=26, stories=3, wall='plaster', roof='gable', rcol='green', wins=2, doorx=.5, jetty=5, props=('barrel',), rh=34),
    dict(W=88, sh=32, stories=2, wall='rose', roof='hip', rcol='red', wins=4, doorx=.5, chim=2, props=('lantern',), upper_wall='plaster', base=STONE_D),
]
DWARF = [
    dict(W=56, sh=32, stories=1, wall='dstone', roof='hip', rcol='copper', wins=1, doorx=.5, door='stone', chim=2, props=('anvil',), rh=18),
    dict(W=50, sh=28, stories=2, wall='dark', roof='cone', rcol='slate', wins=1, doorx=.5, door='stone', chim=1, rh=34),
    dict(W=66, sh=34, stories=1, wall='stone', roof='flat', rcol='gold', wins=2, doorx=.5, door='stone', chim=2, props=('barrel',)),
    dict(W=46, sh=26, stories=3, wall='dstone', roof='gable', rcol='black', wins=1, doorx=.5, door='stone', rh=30, chim=2),
    dict(W=62, sh=32, stories=2, wall='dark', roof='hip', rcol='copper', wins=2, doorx=.35, door='stone', chim=2, glow=True, props=('lantern',)),
    dict(W=54, sh=30, stories=2, wall='stone', roof='gable', rcol='slate', wins=1, doorx=.6, door='stone', chim=2, rh=26, props=('crate',)),
    dict(W=70, sh=36, stories=1, wall='dstone', roof='gable', rcol='brown', wins=2, doorx=.5, door='stone', chim=2, rh=24, props=('anvil', 'barrel')),
    dict(W=48, sh=30, stories=2, wall='dark', roof='flat', rcol='copper', wins=1, doorx=.5, door='stone', chim=1),
    dict(W=58, sh=30, stories=2, wall='dstone', roof='dome', rcol='gold', wins=2, doorx=.5, door='stone', chim=0, rh=26),
    dict(W=76, sh=34, stories=2, wall='stone', roof='hip', rcol='black', wins=3, doorx=.5, door='stone', chim=2, props=('banner',), glow=True),
]
DESERT = [
    dict(W=52, sh=34, stories=1, wall='adobe', roof='flat', rcol='sand', wins=1, doorx=.5, chim=0, rh=4),
    dict(W=46, sh=28, stories=2, wall='sand', roof='flat', rcol='sand', wins=2, doorx=.35, chim=0, rh=4, props=('crate',)),
    dict(W=56, sh=34, stories=1, wall='ochre', roof='dome', rcol='copper', wins=2, doorx=.5, chim=0, rh=30),
    dict(W=44, sh=26, stories=3, wall='adobe', roof='flat', rcol='sand', wins=2, doorx=.5, chim=0, rh=4, jetty=0),
    dict(W=64, sh=30, stories=1, wall='rose', roof='flat', rcol='sand', wins=3, doorx=.65, chim=0, rh=4, awning=('#d9483b', '#f3e4bd'), props=('barrel',)),
    dict(W=50, sh=30, stories=2, wall='white', roof='dome', rcol='blue', wins=2, doorx=.5, chim=0, rh=26, jetty=0),
    dict(W=60, sh=32, stories=2, wall='ochre', roof='flat', rcol='sand', wins=2, doorx=.4, chim=0, rh=4, awning=('#3f78a0', '#f3e4bd'), jetty=0),
    dict(W=42, sh=34, stories=2, wall='adobe', roof='dome', rcol='orange', wins=1, doorx=.5, chim=0, rh=22, jetty=0),
    dict(W=70, sh=30, stories=1, wall='sand', roof='flat', rcol='sand', wins=3, doorx=.5, chim=0, rh=5, props=('crate', 'barrel')),
    dict(W=54, sh=28, stories=3, wall='rose', roof='dome', rcol='gold', wins=2, doorx=.5, chim=0, rh=26, jetty=0),
]
NORD = [
    dict(W=70, sh=28, stories=1, wall='log', roof='turf', rcol='turf', wins=2, doorx=.3, chim=1, props=('hay',), rh=34),
    dict(W=56, sh=26, stories=2, wall='wood', roof='gable', rcol='wood', wins=2, doorx=.5, snow=True, rh=40, jetty=3),
    dict(W=96, sh=28, stories=1, wall='log', roof='turf', rcol='turf', wins=4, doorx=.5, chim=2, rh=38, props=('barrel',)),
    dict(W=48, sh=26, stories=2, wall='log', roof='gable', rcol='thatch', wins=1, doorx=.5, rh=42, snow=True),
    dict(W=62, sh=28, stories=1, wall='wood', roof='gable', rcol='slate', wins=2, doorx=.6, snow=True, rh=34, props=('crate',)),
    dict(W=52, sh=26, stories=2, wall='plaster', roof='gable', rcol='brown', wins=2, doorx=.4, snow=True, rh=44, chim=2),
    dict(W=66, sh=30, stories=1, wall='log', roof='gable', rcol='wood', wins=2, doorx=.5, rh=40, glow=True, props=('lantern', 'hay')),
    dict(W=58, sh=26, stories=2, wall='wood', roof='turf', rcol='turf', wins=2, doorx=.5, rh=36, props=('fence',)),
    dict(W=44, sh=24, stories=3, wall='log', roof='gable', rcol='white', wins=1, doorx=.5, rh=42, jetty=3, snow=True),
    dict(W=80, sh=30, stories=1, wall='wood', roof='gable', rcol='brown', wins=3, doorx=.4, snow=True, rh=38, props=('banner',)),
]
ELF = [
    dict(W=48, sh=30, stories=1, wall='elf', roof='cone', rcol='leaf', wins=1, doorx=.5, chim=0, rh=36, glow=True, props=('bush',)),
    dict(W=42, sh=26, stories=2, wall='white', roof='dome', rcol='green', wins=1, doorx=.5, chim=0, rh=26, glow=True),
    dict(W=60, sh=30, stories=1, wall='elf', roof='hip', rcol='leaf', wins=2, doorx=.4, chim=0, rh=30, props=('bush',)),
    dict(W=40, sh=24, stories=3, wall='white', roof='cone', rcol='copper', wins=1, doorx=.5, chim=0, rh=38, jetty=0),
    dict(W=54, sh=28, stories=2, wall='elf', roof='gable', rcol='green', wins=2, doorx=.5, chim=0, rh=32, glow=True),
    dict(W=46, sh=30, stories=1, wall='wood', roof='cone', rcol='leaf', wins=1, doorx=.5, chim=0, rh=34, props=('lantern',)),
    dict(W=64, sh=28, stories=2, wall='white', roof='hip', rcol='white', wins=3, doorx=.5, chim=0, rh=26, glow=True),
    dict(W=44, sh=28, stories=2, wall='elf', roof='dome', rcol='leaf', wins=2, doorx=.5, chim=0, rh=28, props=('bush',)),
    dict(W=52, sh=26, stories=2, wall='white', roof='cone', rcol='green', wins=2, doorx=.5, chim=0, rh=40, jetty=0, glow=True),
    dict(W=58, sh=30, stories=1, wall='elf', roof='gable', rcol='copper', wins=2, doorx=.6, chim=0, rh=28, props=('bush', 'lantern')),
]
for key, specs, names in (('m', HUMAN, 'Bürgerhaus'), ('z', DWARF, 'Zwergenhaus'), ('w', DESERT, 'Wüstenhaus'), ('n', NORD, 'Nordhaus'), ('e', ELF, 'Elfenhaus')):
    for i, sp in enumerate(specs, 1): bput(f'wohn_{key}{i}', f'{names} {i}', G_RES[key], sp)

# ================================================================== shops and public buildings
G_SHOP = 'Läden und Gewerbe'
SHOPS = [
    ('zaubershop', 'Zaubershop', dict(W=52, sh=30, stories=2, wall='blue', roof='cone', rcol='purple', rh=40, sign='hat', glow=True, props=('lantern',), doorx=.4)),
    ('alchemist', 'Alchemist', dict(W=54, sh=30, stories=2, wall='stone', roof='hip', rcol='green', sign='potion', props=('cauldron',), chim=2, glow=True, doorx=.4)),
    ('schmiede', 'Schmiede', dict(W=60, sh=32, stories=1, wall='stone', roof='gable', rcol='slate', sign='anvil', props=('anvil',), chim=3, glow=True, doorx=.35)),
    ('taverne', 'Taverne', dict(W=78, sh=30, stories=2, wall='plaster', roof='gable', rcol='brown', sign='mug', props=('barrel', 'lantern'), glow=True, wins=3, doorx=.4, upper_wall='plaster')),
    ('baecker', 'Bäckerei', dict(W=52, sh=30, stories=1, wall='plaster', roof='gable', rcol='red', sign='bread', awning=('#e08a3a', '#f3e4bd'), chim=2, doorx=.5)),
    ('metzger', 'Metzgerei', dict(W=52, sh=30, stories=1, wall='brick', roof='gable', rcol='red', sign='ham', awning=('#d9483b', '#f3e4bd'), doorx=.5)),
    ('kraeuter', 'Kräuterhaus', dict(W=48, sh=28, stories=2, wall='wood', roof='turf', rcol='turf', sign='herb', props=('bush',), doorx=.5)),
    ('buchladen', 'Buchladen', dict(W=46, sh=26, stories=2, wall='stone', roof='gable', rcol='blue', sign='book', doorx=.4, rh=38)),
    ('schneider', 'Schneider', dict(W=50, sh=30, stories=1, wall='plaster', roof='hip', rcol='red', sign='scissors', awning=('#7a4f9a', '#f3e4bd'), doorx=.5)),
    ('haendler', 'Händler', dict(W=60, sh=30, stories=1, wall='wood', roof='gable', rcol='brown', sign='coin', props=('crate', 'barrel'), awning=('#3f78a0', '#f3e4bd'), doorx=.5)),
    ('gilde', 'Gildehaus', dict(W=82, sh=32, stories=2, wall='stone', roof='hip', rcol='slate', sign='shield', props=('banner',), wins=3, doorx=.5, upper_wall='plaster')),
    ('bank', 'Bank', dict(W=76, sh=34, stories=2, wall='white', roof='hip', rcol='gold', sign='coin', door='stone', wins=3, base=STONE_D, doorx=.5)),
    ('heiler', 'Heilerhaus', dict(W=50, sh=30, stories=1, wall='white', roof='gable', rcol='red', sign='cross', props=('bush',), doorx=.5)),
    ('stall', 'Stall', dict(W=84, sh=32, stories=1, wall='wood', roof='gable', rcol='thatch', props=('hay', 'crate'), wins=2, doorx=.5, chim=0, rh=36)),
    ('gerber', 'Gerberei', dict(W=54, sh=28, stories=1, wall='wood', roof='gable', rcol='brown', sign='tooth', props=('barrel',), doorx=.4)),
    ('weber', 'Weberei', dict(W=60, sh=28, stories=2, wall='plaster', roof='gable', rcol='green', sign='wheel', doorx=.5)),
    ('toepfer', 'Töpferei', dict(W=52, sh=28, stories=1, wall='adobe', roof='hip', rcol='orange', sign='potion', props=('barrel',), chim=2, doorx=.4)),
    ('bogner', 'Bogenbauer', dict(W=48, sh=28, stories=1, wall='wood', roof='gable', rcol='green', sign='bow', doorx=.5)),
    ('ruestung', 'Rüstungsschmied', dict(W=58, sh=32, stories=1, wall='dstone', roof='gable', rcol='slate', sign='shield', props=('anvil',), chim=3, glow=True, doorx=.4)),
    ('juwelier', 'Juwelier', dict(W=44, sh=28, stories=2, wall='white', roof='dome', rcol='blue', sign='star', rh=28, door='stone', doorx=.5)),
    ('waffen', 'Waffenhändler', dict(W=54, sh=30, stories=1, wall='stone', roof='hip', rcol='black', sign='sword', props=('crate',), doorx=.5)),
    ('fischer', 'Fischhändler', dict(W=52, sh=28, stories=1, wall='wood', roof='gable', rcol='blue', sign='fish', props=('barrel',), awning=('#3f78a0', '#f3e4bd'), doorx=.5)),
    ('badehaus', 'Badehaus', dict(W=64, sh=30, stories=1, wall='white', roof='hip', rcol='copper', sign='herb', chim=2, door='stone', doorx=.5)),
    ('theater', 'Theater', dict(W=80, sh=34, stories=2, wall='plaster', roof='hip', rcol='red', sign='star', props=('banner',), wins=3, doorx=.5)),
    ('bibliothek', 'Bibliothek', dict(W=56, sh=26, stories=3, wall='stone', roof='hip', rcol='green', sign='book', wins=2, doorx=.5)),
    ('post', 'Botenhaus', dict(W=50, sh=28, stories=1, wall='plaster', roof='gable', rcol='blue', sign='feather', doorx=.5)),
    ('wachhaus', 'Wachhaus', dict(W=58, sh=30, stories=2, wall='stone', roof='hip', rcol='slate', props=('banner', 'bench'), doorx=.5)),
    ('gefaengnis', 'Gefängnis', dict(W=58, sh=30, stories=1, wall='dark', roof='hip', rcol='black', wins=2, door='stone', doorx=.5, chim=0)),
    ('apotheke', 'Apotheke', dict(W=50, sh=28, stories=2, wall='plaster', roof='gable', rcol='green', sign='potion', props=('bush',), doorx=.4)),
    ('gewuerz', 'Gewürzhändler', dict(W=56, sh=30, stories=1, wall='ochre', roof='flat', rcol='sand', sign='fruit', awning=('#d9803a', '#f3e4bd'), chim=0, rh=4, doorx=.5, props=('crate',))),
    ('nekro', 'Totenhaus', dict(W=50, sh=30, stories=2, wall='dark', roof='cone', rcol='black', sign='skull', rh=38, doorx=.5, chim=0)),
    ('elfenladen', 'Elfenmarkt', dict(W=50, sh=28, stories=1, wall='elf', roof='cone', rcol='leaf', sign='feather', glow=True, rh=36, chim=0, doorx=.5)),
    ('zwergenschmiede', 'Zwergenschmiede', dict(W=64, sh=34, stories=1, wall='dstone', roof='flat', rcol='copper', sign='hammer', props=('anvil',), chim=3, glow=True, door='stone', doorx=.4)),
    ('nordhalle', 'Nord-Schenke', dict(W=88, sh=30, stories=1, wall='log', roof='turf', rcol='turf', sign='mug', props=('barrel', 'lantern'), glow=True, wins=3, rh=40, doorx=.5)),
    ('wuestenbasar', 'Basarladen', dict(W=62, sh=30, stories=1, wall='rose', roof='flat', rcol='sand', sign='coin', awning=('#7a4f9a', '#e0b13c'), chim=0, rh=4, props=('crate', 'barrel'), doorx=.5)),
]
for sid, label, sp in SHOPS: bput(f'laden_{sid}', label, G_SHOP, sp)

# ---- huts
for i, (w, rc, props) in enumerate([(40, 'thatch', ('hay',)), (50, 'turf', ('bush',)), (36, 'wood', ('barrel',))], 1):
    bput(f'huette{i}', f'Holzhütte {i}', 'Hütten und Höfe', dict(W=w, sh=24, stories=1, wall='log', roof='gable', rcol=rc, wins=1, doorx=.5, chim=1, props=props, rh=30, oh=6), zmin=.5)

# ================================================================== landmarks
G_LM = 'Wahrzeichen und Burgen'
def tower(cx, yb, w, h, wall=STONE_L, cols=None, roof='cone', rh=None, wins=1, glow=False, crown=False, flag=None, wk='stone', taper=0):
    cols = cols or ROOFS['red']; x0, x1, yt = cx - w / 2, cx + w / 2, yb - h
    tp = w * taper
    d = f'M{x0} {yb} C{x0+tp*.2} {yb-h*.5} {x0+tp*.6} {yt+h*.2} {x0+tp} {yt} L{x1-tp} {yt} C{x1-tp*.6} {yt+h*.2} {x1-tp*.2} {yb-h*.5} {x1} {yb} C{cx+w*.2} {yb+4} {cx-w*.2} {yb+4} {x0} {yb} Z'
    out = shape(d, WALL.get(wk, wk) if wk in WALL else wall, wall_deco(wk, x0, yt, x1, yb) + fillp(f'M{cx+w*.2} {yt} L{x1+3} {yt} L{x1+3} {yb+4} L{cx+w*.2} {yb+4} Z', '#000', .16), 2.8)
    for k in range(wins):
        wy = yt + h * (k + 1) / (wins + 1) - 6
        out += shape(f'M{cx-3.5} {wy+12} L{cx-3.5} {wy+3} C{cx-3.5} {wy-2} {cx+3.5} {wy-2} {cx+3.5} {wy+3} L{cx+3.5} {wy+12} Z', '#f6d24a' if glow else '#2b2118', '', 1.6)
    if crown:
        n = max(3, int(w // 9)); cw = (w + 8) / (2 * n - 1)
        out += shape(f'M{x0-4} {yt+3} L{x0-4} {yt-6} ' + ''.join(f'L{x0-4+i*2*cw} {yt-6} L{x0-4+i*2*cw} {yt-11} L{x0-4+i*2*cw+cw} {yt-11} L{x0-4+i*2*cw+cw} {yt-6} ' for i in range(n)) + f'L{x1+4} {yt+3} Z', STONE_L, '', 2.2)
    if roof:
        rr = rh or w * 1.15; out += roof_shape(roof, x0 - 4, x1 + 4, yt + 2, rr, cols)
        if flag: out += line(f'M{cx} {yt-rr} L{cx} {yt-rr-16}', INK, 1.8) + shape(f'M{cx} {yt-rr-16} C{cx+7} {yt-rr-20} {cx+11} {yt-rr-13} {cx+19} {yt-rr-17} C{cx+16} {yt-rr-12} {cx+16} {yt-rr-9} {cx+19} {yt-rr-6} C{cx+11} {yt-rr-9} {cx+7} {yt-rr-3} {cx} {yt-rr-8} Z', flag, '', 1.5)
    return out

def crystal(cx, cy, s=1.0, col='#7fe0ff', glow=True):
    o = f'<g transform="translate({cx} {cy}) scale({s})">'
    if glow: o += f'<circle r="34" fill="{col}" opacity=".22"/><circle r="22" fill="#fff" opacity=".35"/>' + ''.join(line(f'M0 0 L{math.cos(a)*44} {math.sin(a)*44}', col, 1.6, .7) for a in [i * math.pi / 4 for i in range(8)])
    o += shape('M0 -16 L9 -4 L5 14 L0 18 L-5 14 L-9 -4 Z', col, fillp('M0 -16 L9 -4 L5 14 L0 18 Z', '#fff', .35) + line('M0 -16 L0 18 M-9 -4 L9 -4', INK, 1, .4), 2.2)
    return o + '</g>'

import math
def rocks_base(w, y, h=22, col='#a89a86'):
    d = f'M0 {y} C{w*.05} {y-h*.6} {w*.2} {y-h} {w*.35} {y-h*.9} C{w*.5} {y-h*1.15} {w*.75} {y-h} {w*.9} {y-h*.6} C{w*.97} {y-h*.4} {w} {y-h*.1} {w} {y} C{w*.7} {y+6} {w*.3} {y+6} 0 {y} Z'
    return shape(d, col, fillp(f'M{w*.55} {y-h*1.2} L{w+2} {y-h} L{w+2} {y+6} L{w*.45} {y+6} Z', '#000', .18) + line(f'M{w*.1} {y-h*.3} C{w*.25} {y-h*.6} {w*.4} {y-h*.5} {w*.5} {y-h*.7}', '#f4efe2', 2.2, .7) + line(f'M{w*.6} {y-h*.2} C{w*.7} {y-h*.4} {w*.8} {y-h*.4} {w*.9} {y-h*.2}', INK, 1.2, .4), 2.8)

def archmage():
    W, H = 250, 360; cx = 125
    b = rocks_base(250, 345, 34, '#9d8f7c')
    side = tower(48, 300, 34, 120, STONE_L, ROOFS['purple'], 'cone', 48, wins=2, glow=True, flag='#f6d24a') + tower(202, 300, 34, 120, STONE_L, ROOFS['purple'], 'cone', 48, wins=2, glow=True, flag='#f6d24a')
    wall = shape('M62 322 L62 262 L188 262 L188 322 C150 330 100 330 62 322 Z', STONE, wall_deco('stone', 62, 262, 188, 322), 2.8)
    arch = shape('M108 326 L108 296 C108 276 142 276 142 296 L142 326 Z', '#1f1710', line('M125 280 L125 326', WOOD, 1.6), 2.6) + sym('star', 125, 272, .9)
    t1 = tower(cx, 300, 92, 112, STONE_L, None, None, wins=2, glow=True, taper=.04)
    ring1 = f'<ellipse cx="{cx}" cy="196" rx="70" ry="13" fill="#c9bda8" stroke="{INK}" stroke-width="2.6"/>' + f'<ellipse cx="{cx}" cy="193" rx="62" ry="9" fill="#e6dcc8" stroke="{INK}" stroke-width="1.4"/>'
    t2 = tower(cx, 196, 66, 100, STONE_L, None, None, wins=3, glow=True, taper=.05)
    ring2 = f'<ellipse cx="{cx}" cy="102" rx="52" ry="10" fill="#c9bda8" stroke="{INK}" stroke-width="2.6"/>' + f'<ellipse cx="{cx}" cy="100" rx="45" ry="7" fill="#e6dcc8" stroke="{INK}" stroke-width="1.4"/>'
    t3 = tower(cx, 102, 46, 62, STONE_L, ROOFS['purple'], 'cone', 96, wins=1, glow=True, crown=False, taper=.04)
    spiral = ''.join(line(f'M{cx-33+i*2} {290-i*26} C{cx-10} {282-i*26} {cx+14} {300-i*26} {cx+33-i*2} {292-i*26}', '#8a5ac8', 3, .85) for i in range(4))
    orbit = f'<ellipse cx="{cx}" cy="70" rx="64" ry="14" fill="none" stroke="#7fe0ff" stroke-width="2" stroke-dasharray="5 4" opacity=".9" transform="rotate(-12 {cx} 70)"/>'
    stars = ''.join(sym('star', x, y, s) for x, y, s in [(cx - 22, 150, .6), (cx + 24, 226, .6), (cx - 20, 268, .55), (cx + 4, 80, .5)])
    cry = crystal(cx, -4, 1.2)
    body = b + side + wall + arch + t1 + spiral + ring1 + t2 + ring2 + t3 + stars + orbit + cry
    put('erzmagierturm', 'Erzmagierturm', G_LM, f'<g transform="translate(0 74)">{body}</g>', W, H + 74, 190, 0, 99)

archmage()

def magetower():
    b = rocks_base(110, 156, 16)
    t = tower(55, 148, 48, 110, STONE_L, ROOFS['purple'], 'cone', 62, wins=3, glow=True, taper=.05)
    ring = f'<ellipse cx="55" cy="84" rx="36" ry="7" fill="#c9bda8" stroke="{INK}" stroke-width="2.2"/>'
    body = b + t + ring + sym('moon', 55, 66, .8) + crystal(55, 16, .7)
    put('magierturm', 'Magierturm', G_LM, f'<g transform="translate(0 60)">{body}</g>', 110, 220, 72, .12, 99)
magetower()

def academy():
    t1 = tower(34, 130, 36, 90, STONE_L, ROOFS['blue'], 'cone', 44, wins=2, glow=True) + tower(176, 130, 36, 90, STONE_L, ROOFS['blue'], 'cone', 44, wins=2, glow=True)
    hall = shape('M30 130 L30 74 L180 74 L180 130 C140 136 70 136 30 130 Z', STONE_L, wall_deco('stone', 30, 74, 180, 130), 2.8)
    roof = roof_shape('hip', 24, 186, 78, 36, ROOFS['blue'])
    t0 = tower(105, 90, 44, 70, STONE_L, ROOFS['purple'], 'cone', 60, wins=1, glow=True, flag='#f6d24a')
    door = shape('M92 134 L92 106 C92 90 118 90 118 106 L118 134 Z', '#2b1d12', line('M105 94 L105 134', WOOD, 1.6), 2.6)
    wins_ = ''.join(shape(f'M{x} 112 L{x} 98 C{x} 92 {x+10} 92 {x+10} 98 L{x+10} 112 Z', '#f6d24a', '', 1.8) for x in (50, 66, 136, 152))
    put('akademie', 'Magierakademie', G_LM, shadow(105, 136, 90, 5) + f'<g transform="translate(0 84)">{hall}{wins_}{t1}{roof}{t0}{door}</g>', 210, 230, 110, .3, 99)
academy()

def palace():
    cols = ROOFS['blue']
    t = [tower(22, 140, 34, 100, '#efece2', cols, 'cone', 48, wins=2, wk='white'), tower(188, 140, 34, 100, '#efece2', cols, 'cone', 48, wins=2, wk='white'),
         tower(62, 140, 30, 120, '#efece2', cols, 'cone', 52, wins=3, wk='white', flag='#c0392b'), tower(148, 140, 30, 120, '#efece2', cols, 'cone', 52, wins=3, wk='white', flag='#c0392b')]
    hall = shape('M36 140 L36 80 L174 80 L174 140 C140 146 70 146 36 140 Z', '#efece2', wall_deco('white', 36, 80, 174, 140), 2.8)
    mid = tower(105, 100, 52, 90, '#efece2', ROOFS['gold'], 'dome', 54, wins=2, glow=True, wk='white')
    gate = shape('M92 144 L92 116 C92 98 118 98 118 116 L118 144 Z', '#2b1d12', line('M105 102 L105 144', WOOD, 1.6), 2.6)
    put('schloss', 'Schloss', G_LM, shadow(105, 146, 95, 5) + f'<g transform="translate(0 84)">{hall}{t[0]}{t[1]}{t[2]}{t[3]}{mid}{gate}</g>', 210, 238, 128, 0, 99)
palace()

def fortress():
    wall = shape('M6 134 L6 84 L18 84 L18 76 L32 76 L32 84 L46 84 L46 76 L60 76 L60 84 L150 84 L150 76 L164 76 L164 84 L178 84 L178 76 L192 76 L192 84 L204 84 L204 134 C150 142 60 142 6 134 Z', STONE, wall_deco('stone', 6, 84, 204, 134), 2.8)
    t = tower(20, 140, 40, 110, STONE, ROOFS['slate'], 'cone', 44, wins=1, crown=True) + tower(190, 140, 40, 110, STONE, ROOFS['slate'], 'cone', 44, wins=1, crown=True)
    keep = tower(105, 120, 70, 120, STONE_L, ROOFS['slate'], 'hip', 42, wins=2, crown=True, flag='#c0392b')
    gate = shape('M85 140 L85 108 C85 88 125 88 125 108 L125 140 Z', '#1f1710', ''.join(line(f'M{x} 94 L{x} 140', WOOD, 1.4) for x in (95, 105, 115)), 2.6)
    put('festung', 'Festung', G_LM, shadow(105, 142, 98, 5) + f'<g transform="translate(0 64)">{wall}{t}{keep}{gate}</g>', 210, 224, 124, 0, 99)
fortress()

def cathedral():
    nave = shape('M24 130 L24 80 L124 80 L124 130 C90 136 54 136 24 130 Z', STONE_L, wall_deco('stone', 24, 80, 124, 130), 2.8)
    nroof = roof_shape('gable', 18, 130, 84, 38, ROOFS['slate'])
    t1 = tower(34, 132, 40, 132, STONE_L, ROOFS['slate'], 'cone', 62, wins=2) + tower(114, 132, 40, 132, STONE_L, ROOFS['slate'], 'cone', 62, wins=2)
    rose = f'<circle cx="74" cy="104" r="14" fill="#e08a62" stroke="{INK}" stroke-width="2.6"/><circle cx="74" cy="104" r="6" fill="#f6d24a" stroke="{INK}" stroke-width="1.4"/>' + ''.join(line(f'M74 104 L{74+math.cos(a)*14} {104+math.sin(a)*14}', INK, 1.2) for a in [i * math.pi / 3 for i in range(6)])
    door = shape('M62 136 L62 120 C62 112 86 112 86 120 L86 136 Z', WOOD, line('M74 114 L74 136', WOOD_D, 1.3), 2.4)
    put('kathedrale', 'Kathedrale', G_LM, shadow(74, 134, 70, 5) + f'<g transform="translate(0 74)">{nave}{nroof}{t1}{rose}{door}</g>', 148, 224, 92, .3, 99)
cathedral()

def gatehouse():
    wall = shape('M4 96 L4 52 L14 52 L14 44 L26 44 L26 52 L130 52 L130 44 L142 44 L142 52 L152 52 L152 96 C110 102 46 102 4 96 Z', STONE, wall_deco('stone', 4, 52, 152, 96), 2.8)
    tw = tower(26, 100, 40, 80, STONE_L, ROOFS['slate'], 'cone', 36, wins=1, crown=True) + tower(130, 100, 40, 80, STONE_L, ROOFS['slate'], 'cone', 36, wins=1, crown=True)
    gate = shape('M52 100 L52 66 C52 44 104 44 104 66 L104 100 C86 103 70 103 52 100 Z', '#1f1710', ''.join(line(f'M{x} 48 L{x} 100', '#7a5530', 1.6) for x in (62, 72, 82, 92)) + line('M54 78 L102 78', '#7a5530', 1.6), 2.8)
    put('torhaus', 'Torhaus', G_LM, shadow(78, 100, 70, 4) + f'<g transform="translate(0 36)">{wall}{tw}{gate}</g>', 156, 144, 96, .4, 99)
gatehouse()

def watchtower():
    put('wachturm', 'Wachturm', G_LM, shadow(30, 122, 24, 4) + f'<g transform="translate(0 34)">{tower(30, 116, 38, 100, STONE_L, ROOFS["red"], "cone", 34, wins=2, crown=True, flag="#c0392b")}</g>', 60, 166, 34, .3, 99)
watchtower()

def townhall():
    hall = shape('M16 112 L16 62 L128 62 L128 112 C96 118 48 118 16 112 Z', '#efece2', wall_deco('stone', 16, 62, 128, 112), 2.8)
    roof = roof_shape('hip', 10, 134, 66, 34, ROOFS['slate'])
    tw = tower(72, 70, 36, 74, '#efece2', ROOFS['copper'], 'cone', 44, wins=0, wk='white', flag='#c0392b')
    clock = f'<circle cx="72" cy="36" r="9" fill="#fbf8ef" stroke="{INK}" stroke-width="2"/>' + line('M72 36 L72 30 M72 36 L77 38', INK, 1.5)
    door = shape('M60 116 L60 94 C60 84 84 84 84 94 L84 116 Z', WOOD, line('M72 86 L72 116', WOOD_D, 1.3), 2.4)
    wins_ = ''.join(shape(f'M{x} 90 L{x} 76 C{x} 70 {x+9} 70 {x+9} 76 L{x+9} 90 Z', '#a9d3e8', '', 1.8) for x in (30, 44, 100, 114))
    put('rathaus', 'Rathaus', G_LM, shadow(72, 116, 62, 4) + f'<g transform="translate(0 56)">{hall}{wins_}{roof}{tw}{clock}{door}</g>', 144, 180, 80, .6, 99)
townhall()

def temple():
    base = fillp('M6 116 L114 116 L114 124 L6 124 Z', STONE_D, 1)
    cols = ''.join(shape(f'M{x-6} 116 L{x-5} 62 L{x+5} 62 L{x+6} 116 Z', '#efece2', line(f'M{x-2} 64 L{x-2} 116', INK, 1, .3) + fillp(f'M{x+1} 62 L{x+7} 62 L{x+7} 116 L{x+1} 116 Z', '#000', .13), 2.2) for x in (22, 46, 70, 94))
    ped = shape('M2 62 L60 20 L118 62 C80 66 40 66 2 62 Z', '#efece2', fillp('M60 20 L120 64 L60 66 Z', '#000', .12), 2.8) + sym('star', 60, 46, 1.2)
    put('tempel', 'Tempel', G_LM, shadow(60, 122, 56, 4) + f'<g transform="translate(0 8)">{base}{cols}{ped}</g>', 120, 138, 80, .6, 99)
temple()

# ---------------------------------------------------------------- rock mounds (dwarf halls, caves) and helpers
def mound(w, h, y, col='#aa9f8c', dark='#6e6354', snow=False):
    d = f'M0 {y} C{w*.07} {y-h*.55} {w*.2} {y-h*.82} {w*.36} {y-h*.94} C{w*.45} {y-h*1.02} {w*.56} {y-h*1.02} {w*.64} {y-h*.92} C{w*.8} {y-h*.76} {w*.93} {y-h*.45} {w} {y} C{w*.7} {y+8} {w*.3} {y+8} 0 {y} Z'
    sh = (fillp(f'M{w*.55} {y-h} C{w*.75} {y-h*.8} {w*.92} {y-h*.45} {w+3} {y} L{w*.5} {y+8} Z', dark, .55) + line(f'M{w*.28} {y-h*.78} C{w*.2} {y-h*.55} {w*.12} {y-h*.35} {w*.06} {y-h*.12}', INK, 1.5, .45)
          + line(f'M{w*.42} {y-h*.9} C{w*.38} {y-h*.62} {w*.3} {y-h*.4} {w*.2} {y-h*.18}', INK, 1.4, .4) + line(f'M{w*.18} {y-h*.62} C{w*.24} {y-h*.8} {w*.3} {y-h*.88} {w*.36} {y-h*.9}', '#f4efe2', 2.4, .7))
    out = shape(d, col, sh, 3)
    if snow: out += shape(f'M{w*.2} {y-h*.82} C{w*.3} {y-h*.95} {w*.45} {y-h*1.02} {w*.5} {y-h*1.01} C{w*.6} {y-h*1.02} {w*.72} {y-h*.88} {w*.8} {y-h*.7} C{w*.7} {y-h*.78} {w*.66} {y-h*.7} {w*.6} {y-h*.78} C{w*.52} {y-h*.7} {w*.44} {y-h*.78} {w*.36} {y-h*.7} C{w*.3} {y-h*.78} {w*.26} {y-h*.72} {w*.2} {y-h*.82} Z', SNOW, '', 2)
    return out

def brazier(x, y):
    return shape(f'M{x-5} {y-10} L{x+5} {y-10} L{x+3} {y} L{x-3} {y} Z', '#4a4650', '', 1.6) + flame(x, y-14, .9)

def smoke(x, y):
    return line(f'M{x} {y} C{x-7} {y-8} {x+7} {y-14} {x} {y-24}', '#9a948a', 3.4, .6)

def zhalle():
    body = mound(200, 130, 150, '#a79c89')
    gate = (shape('M70 152 L70 100 C70 70 130 70 130 100 L130 152 Z', '#2b1d12', line('M100 76 L100 152', '#c9a24a', 2) + line('M72 112 L128 112', '#c9a24a', 2), 3)
            + shape('M62 152 L62 98 C62 62 138 62 138 98 L138 152 L130 152 L130 100 C130 70 70 70 70 100 L70 152 Z', '#c4b8a3', wall_deco('stone', 62, 62, 138, 152), 2.6))
    runes = ''.join(line(f'M{x} 62 L{x+3} 70 L{x} 74 M{x+8} 62 L{x+8} 74', '#c9a24a', 1.6) for x in (78, 98, 118))
    steps = ''.join(shape(f'M{62-6*k} {152+k*0} L{138+6*k} {152} L{138+6*k} {152} Z', '#c4b8a3', '', 1) for k in range(0))
    chim = shape('M30 66 L42 66 L42 46 L30 46 Z', STONE, '', 2.2) + shape('M150 58 L164 58 L164 36 L150 36 Z', STONE, '', 2.2) + smoke(36, 44) + smoke(157, 34)
    put('zwergenhalle', 'Zwergenhalle', G_LM, f'<g transform="translate(0 40)">{body}{chim}{gate}{runes}{brazier(52,152)}{brazier(148,152)}</g>', 200, 200, 120, 0, 99)
zhalle()

def zmine():
    body = mound(130, 86, 100, '#a79c89')
    beams = shape('M44 102 L44 62 L86 62 L86 102 Z', '#1f1710', '', 2.4) + line('M40 102 L40 56 M90 102 L90 56 M38 58 L92 58', WOOD, 5) + line('M40 102 L40 56 M90 102 L90 56 M38 58 L92 58', WOOD_D, 1.4)
    cart = shape('M52 104 L78 104 L74 92 L56 92 Z', '#6c7078', line('M54 96 L76 96', INK, 1, .5), 2) + ''.join(f'<circle cx="{x}" cy="106" r="3" fill="#3a2a1d"/>' for x in (58, 72)) + shape('M56 92 C58 84 66 82 72 86 C76 88 76 90 74 92 Z', '#7a7f88', '', 1.6)
    put('zwergenmine', 'Zwergenmine', G_LM, f'<g transform="translate(0 20)">{body}{beams}{cart}{brazier(26,100)}</g>', 130, 130, 76, .3, 99)
zmine()

def zfestung():
    body = mound(240, 160, 176, '#9a8f7c')
    wall = shape('M40 178 L40 122 L52 122 L52 114 L66 114 L66 122 L174 122 L174 114 L188 114 L188 122 L200 122 L200 178 C160 186 80 186 40 178 Z', STONE, wall_deco('dstone', 40, 122, 200, 178), 2.8)
    t = tower(44, 176, 36, 100, STONE, ROOFS['copper'], 'cone', 46, wins=1, wk='dstone', crown=True) + tower(196, 176, 36, 100, STONE, ROOFS['copper'], 'cone', 46, wins=1, wk='dstone', crown=True)
    keep = tower(120, 140, 76, 100, STONE, ROOFS['copper'], 'hip', 44, wins=2, glow=True, wk='dstone', crown=True, flag='#c9a24a')
    gate = shape('M98 180 L98 148 C98 128 142 128 142 148 L142 180 Z', '#2b1d12', line('M120 132 L120 180', '#c9a24a', 2), 2.8)
    put('zwergenfestung', 'Zwergenfestung', G_LM, shadow(120, 180, 100, 5) + f'<g transform="translate(0 56)">{body}{wall}{t}{keep}{gate}{brazier(86,178)}{brazier(154,178)}</g>', 240, 262, 150, .2, 99)
zfestung()

# ---------------------------------------------------------------- elven
def leafblob(cx, cy, rx, ry, col, hi, n=9):
    pts = []
    for i in range(n):
        a = i * 2 * math.pi / n; pts.append((cx + math.cos(a) * rx, cy + math.sin(a) * ry))
    d = f'M{(pts[0][0]+pts[-1][0])/2} {(pts[0][1]+pts[-1][1])/2} '
    for i in range(n):
        p = pts[i]; q = pts[(i + 1) % n]; m = ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)
        d += f'Q{p[0]+(p[0]-cx)*.18} {p[1]+(p[1]-cy)*.18} {m[0]} {m[1]} '
    d += 'Z'
    return shape(d, col, fillp(f'M{cx} {cy-ry} C{cx+rx} {cy-ry*.6} {cx+rx*1.1} {cy+ry*.4} {cx+rx*.3} {cy+ry} L{cx} {cy+ry} Z', '#000', .15) + line(f'M{cx-rx*.6} {cy-ry*.2} C{cx-rx*.5} {cy-ry*.6} {cx-rx*.2} {cy-ry*.8} {cx+rx*.1} {cy-ry*.8}', hi, 3, .8), 3)

def worldtree():
    trunk = shape('M92 300 C100 250 104 210 98 160 C96 130 104 110 108 96 L146 96 C150 110 158 130 154 160 C148 210 152 250 160 300 C176 304 200 308 210 316 C180 318 160 312 126 312 C92 312 72 318 42 316 C52 308 76 304 92 300 Z', '#e9dcc0',
                  fillp('M130 96 L150 96 C154 130 156 160 152 190 C148 230 154 270 164 304 L130 306 Z', '#000', .15) + line('M112 120 C108 160 116 200 108 250', INK, 1.5, .35) + line('M136 130 C140 170 132 220 140 270', INK, 1.5, .3), 3)
    door = shape('M116 312 L116 280 C116 262 138 262 138 280 L138 312 Z', '#2b1d12', '', 2.4) + shape('M122 236 L122 220 C122 212 132 212 132 220 L132 236 Z', '#f6d24a', '', 1.8) + shape('M118 180 L118 166 C118 160 126 160 126 166 L126 180 Z', '#f6d24a', '', 1.8)
    can = leafblob(60, 96, 52, 40, '#5f9f57', '#b9e48e') + leafblob(194, 96, 52, 40, '#5f9f57', '#b9e48e') + leafblob(126, 46, 84, 46, '#6fae58', '#c6ef9a') + leafblob(90, 60, 56, 40, '#79b95f', '#d1f4a6') + leafblob(168, 62, 56, 40, '#79b95f', '#d1f4a6') + leafblob(126, 18, 52, 26, '#86c46a', '#d8f8ae')
    lights = ''.join(f'<circle cx="{x}" cy="{y}" r="3" fill="#ffe27a" stroke="{INK}" stroke-width="1"/>' for x, y in [(60, 120), (100, 100), (150, 112), (196, 122), (126, 70), (80, 82), (176, 84)])
    plat = shape('M58 220 L112 222 L112 230 L58 228 Z', WOOD, '', 2) + tower(76, 222, 22, 38, '#efece2', ROOFS['leaf'], 'cone', 24, wins=1, glow=True, wk='white')
    put('weltenbaum', 'Elfen-Weltenbaum', G_LM, f'<g transform="translate(0 20)">{trunk}{door}{plat}{can}{lights}</g>', 252, 350, 170, 0, 99)
worldtree()

def treehouse(n):
    trunk = shape('M44 118 C48 96 50 80 46 62 L70 62 C66 80 68 96 72 118 C62 122 54 122 44 118 Z', '#d8c8a4', fillp('M60 62 L72 62 L72 120 L60 120 Z', '#000', .15), 2.8)
    can = leafblob(58, 40, 44, 30, '#5f9f57', '#b9e48e') + leafblob(30, 52, 28, 22, '#79b95f', '#d1f4a6') + leafblob(88, 52, 28, 22, '#79b95f', '#d1f4a6')
    if n == 1:
        house, _, _ = building(W=34, sh=22, stories=1, wall='elf', roof='cone', rcol='leaf', rh=24, glow=True, chim=0, wins=1, oh=4)
        hs = f'<g transform="translate(40 14) scale(.6)">{house}</g>' + shape('M30 76 L90 76 L90 82 L30 82 Z', WOOD, '', 2)
    else:
        hs = shape('M32 74 L84 74 L84 80 L32 80 Z', WOOD, '', 2) + tower(58, 76, 30, 36, '#efece2', ROOFS['leaf'], 'dome', 24, wins=1, glow=True, wk='white') 
    ladder = line('M96 120 L84 82 M104 118 L92 80', WOOD_D, 2) + ''.join(line(f'M{98-k*3} {110-k*10} L{105-k*3} {108-k*10}', WOOD_D, 1.6) for k in range(3))
    put(f'baumhaus{n}', f'Baumhaus {n}', G_LM, shadow(58, 120, 32, 4) + trunk + ladder + can + hs + (can if False else ''), 116, 128, 74, .5, 99)
treehouse(1); treehouse(2)

def eltower():
    body = tower(30, 190, 26, 160, '#efece2', ROOFS['leaf'], 'cone', 70, wins=4, glow=True, wk='white', taper=.15)
    ring = f'<ellipse cx="30" cy="96" rx="22" ry="5" fill="#efece2" stroke="{INK}" stroke-width="2.2"/>'
    put('elfenturm', 'Elfenturm', G_LM, shadow(30, 192, 22, 4) + f'<g transform="translate(0 30)">{body}{ring}{sym("moon", 30, 46, .9)}</g>', 60, 232, 44, .3, 99)
eltower()

# ================================================================== nature: firs, woods, trees
G_NAT = 'Bäume und Wälder'
FIRS = {'dark': ('#2f6146', '#1d4632', '#4f8a5a'), 'green': ('#4f8a5a', '#2f6146', '#86bd86'), 'blue': ('#4f7f8a', '#2f5a68', '#8fc2cc'), 'gold': ('#c9a23a', '#8e6f1e', '#efd27a'), 'snow': ('#4f8a5a', '#2f6146', '#86bd86')}
def fir_body(tiers=4, w=46, h=116, pal='green', snow=False, trunk=True):
    """Pointed conifer: stacked, scalloped skirts that narrow to a sharp tip. Returns (body, w, h)."""
    c, cd, cl = FIRS[pal]; cx = w / 2; out = ''
    th = (h - 16) / (tiers * .62 + .38)        # tier height; tiers overlap by ~40 %
    step = th * .62
    if trunk: out += shape(f'M{cx-3.5} {h-4} L{cx-3} {h-18} L{cx+3} {h-18} L{cx+3.5} {h-4} Z', WOOD, '', 2)
    for k in range(tiers - 1, -1, -1):
        y0 = 2 + k * step; y1 = y0 + th; hw = w / 2 * (.34 + .66 * (k + 1) / tiers)
        d = (f'M{cx} {y0} C{cx+hw*.2} {y0+th*.3} {cx+hw*.6} {y0+th*.62} {cx+hw} {y1-3} C{cx+hw*.78} {y1+3} {cx+hw*.55} {y1-1} {cx+hw*.4} {y1+3} '
             f'C{cx+hw*.2} {y1-1} {cx+hw*.08} {y1+3} {cx} {y1} C{cx-hw*.08} {y1+3} {cx-hw*.2} {y1-1} {cx-hw*.4} {y1+3} C{cx-hw*.55} {y1-1} {cx-hw*.78} {y1+3} {cx-hw} {y1-3} '
             f'C{cx-hw*.6} {y0+th*.62} {cx-hw*.2} {y0+th*.3} {cx} {y0} Z')
        sh = (fillp(f'M{cx} {y0} C{cx+hw*.25} {y0+th*.3} {cx+hw*.7} {y0+th*.65} {cx+hw+3} {y1+2} L{cx} {y1+3} Z', cd, .6)
              + line(f'M{cx-hw*.55} {y0+th*.72} C{cx-hw*.4} {y0+th*.5} {cx-hw*.22} {y0+th*.32} {cx-hw*.06} {y0+th*.18}', cl, 2.2, .85))
        out += shape(d, c, sh, 2.6)
        needles = ''.join(line(f'M{cx+(i/6-.5)*2*hw*.92} {y1+1-abs(i/6-.5)*th*.28} l{(i/6-.5)*3.2} {5.5}', cd, 1.3, .85) + line(f'M{cx+(i/6-.5)*2*hw*.92+2.2} {y1-1-abs(i/6-.5)*th*.28} l{(i/6-.5)*2.2} {4}', cl, 1, .6) for i in range(1, 6))
        out += needles + line(f'M{cx} {y0+th*.18} L{cx-hw*.5} {y1-th*.22} M{cx} {y0+th*.18} L{cx+hw*.5} {y1-th*.22}', cd, 1, .35)
        if snow: out += shape(f'M{cx} {y0} C{cx+hw*.18} {y0+th*.28} {cx+hw*.4} {y0+th*.45} {cx+hw*.55} {y0+th*.55} C{cx+hw*.4} {y0+th*.5} {cx+hw*.3} {y0+th*.62} {cx+hw*.15} {y0+th*.5} C{cx+hw*.05} {y0+th*.62} {cx-hw*.1} {y0+th*.5} {cx-hw*.2} {y0+th*.6} C{cx-hw*.3} {y0+th*.5} {cx-hw*.42} {y0+th*.55} {cx-hw*.55} {y0+th*.55} C{cx-hw*.4} {y0+th*.45} {cx-hw*.18} {y0+th*.28} {cx} {y0} Z', SNOW, '', 1.6)
    return shadow(cx, h - 3, w * .38, 3.5) + out, w, h
def fput(name, label, world, **kw):
    b, w, h = fir_body(**kw); put(name, label, G_NAT, b, w, h, world, .26, 99)
fput('tanne', 'Tanne (spitz)', 26, tiers=4, w=44, h=118, pal='green')
fput('tanne_hoch', 'Tanne (hoch)', 24, tiers=5, w=40, h=140, pal='dark')
fput('tanne_breit', 'Tanne (breit)', 32, tiers=3, w=58, h=104, pal='green')
fput('tanne_dunkel', 'Tanne (dunkel)', 26, tiers=4, w=44, h=118, pal='dark')
fput('tanne_blau', 'Blaufichte', 26, tiers=4, w=44, h=118, pal='blue')
fput('tanne_jung', 'Junge Tanne', 16, tiers=3, w=30, h=70, pal='green')
fput('tanne_schnee', 'Schneetanne (spitz)', 26, tiers=4, w=44, h=118, pal='dark', snow=True)
fput('tanne_schnee_hoch', 'Schneetanne (hoch)', 24, tiers=5, w=40, h=140, pal='blue', snow=True)
fput('laerche', 'Lärche (gold)', 26, tiers=4, w=44, h=118, pal='gold')

def cluster(name, label, world, parts, w=260, h=170, zmax=.26):
    """Low-zoom stand-in for a stretch of forest: many trees in one sprite."""
    body = ''
    for kind, x, y, sc in sorted(parts, key=lambda p: p[2]):
        b, bw, bh = (fir_body(**kind) if isinstance(kind, dict) else kind)
        body += f'<g transform="translate({x-bw*sc/2} {y-bh*sc}) scale({sc})">{b}</g>'
    put(name, label, G_NAT, body, w, h, world, 0, zmax)
import random
def forest_parts(kinds, n, w, h, seed, smin=.8, smax=1.1):
    r = random.Random(seed); out = []
    for i in range(n):
        out.append((r.choice(kinds), 44 + r.random() * (w - 88), 130 + r.random() * (h - 134), smin + r.random() * (smax - smin)))
    return out
FK = [dict(tiers=4, w=44, h=118, pal='green'), dict(tiers=5, w=40, h=140, pal='dark'), dict(tiers=3, w=58, h=104, pal='dark')]
cluster('wald_tanne', 'Tannenwald (Fernsicht)', 150, forest_parts(FK, 22, 260, 210, 3), h=210)
cluster('wald_tanne_dicht', 'Tannenwald dicht (Fernsicht)', 110, forest_parts(FK, 16, 190, 190, 9, .8, 1.0), w=190, h=190)
cluster('wald_schnee', 'Schneewald (Fernsicht)', 150, forest_parts([dict(tiers=4, w=44, h=118, pal='dark', snow=True), dict(tiers=5, w=40, h=140, pal='blue', snow=True)], 22, 260, 210, 5), h=210)
leaf_tree = open(os.path.join(ms.OUT, 'tree.svg')).read()
def svg_inner(name):
    t = open(os.path.join(ms.OUT, name + '.svg')).read(); i = t.index('<g transform'); return t[i:t.rindex('</svg>')], int(t.split('width="')[1].split('"')[0]), int(t.split('height="')[1].split('"')[0])
def recolor(name, new, label, group, repl, world, zmin=0, zmax=99, src=None):
    inner, w, h = svg_inner(src or name.split('__')[0]); 
    for a, b in repl.items(): inner = inner.replace(a, b)
    ms.WORLD_WIDTH[new] = world
    open(os.path.join(ms.OUT, new + '.svg'), 'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">{inner}</svg>')
    ms.MANIFEST[new] = {'w': w, 'h': h, 'world': world}; META[new] = {'label': label, 'group': group, 'min': zmin, 'max': zmax}
LEAFS = {'#79a95a': '#e0903a', '#4a7c3f': '#b8602a', '#b4d98a': '#f6c35a'}
recolor('x', 'baum_herbst', 'Herbstbaum', G_NAT, LEAFS, 34, .26, 99, src='tree')
recolor('x', 'baum_bluete', 'Blütenbaum', G_NAT, {'#79a95a': '#f0a8c4', '#4a7c3f': '#c9709a', '#b4d98a': '#fde0ea'}, 34, .25, 99, src='tree')
recolor('x', 'baum_dunkel', 'Eiche (dunkel)', G_NAT, {'#79a95a': '#5b8f48', '#4a7c3f': '#33602c', '#b4d98a': '#8fc070'}, 38, .25, 99, src='tree')
recolor('x', 'baum_elfen', 'Elfenbaum', G_NAT, {'#79a95a': '#8fd0b8', '#4a7c3f': '#4f9a88', '#b4d98a': '#d4f6e4', '#9a6638': '#e9dcc0', '#6b4423': '#b8a888'}, 36, .25, 99, src='tree')
recolor('x', 'gebuesch_dunkel', 'Dornbusch', G_NAT, {'#79a95a': '#6b8a4a', '#4a7c3f': '#3f5a2e', '#b4d98a': '#a4c27a', '#c2402f': '#7a2f4a'}, 26, 1.0, 99, src='bush')
cluster('wald_laub', 'Laubwald (Fernsicht)', 150, [(svg_inner('tree'), x, y, sc) for (_, x, y, sc) in forest_parts([0], 16, 260, 210, 6, .8, 1.05)], 260, 210)
# fix: cluster() unpacks (body,w,h) tuples; svg_inner returns the same shape
cluster('wald_misch', 'Mischwald (Fernsicht)', 150, [((svg_inner('tree') if i % 3 == 0 else fir_body(tiers=4, w=44, h=118, pal='green')), x, y, sc) for i, (_, x, y, sc) in enumerate(forest_parts([0], 20, 260, 210, 8, .8, 1.05))], 260, 210)

def birch():
    trunk = shape('M42 118 C44 96 44 80 42 56 L52 56 C50 80 52 96 54 118 Z', '#f3efe2', ''.join(f'<path d="M{43+(i%2)*6} {64+i*14} l4 0" stroke="{INK}" stroke-width="2.2" stroke-linecap="round"/>' for i in range(4)), 2.4)
    can = leafblob(48, 38, 34, 30, '#a7c75a', '#e0f08a') + leafblob(30, 56, 20, 16, '#8fb84a', '#d0e87a') + leafblob(66, 56, 20, 16, '#8fb84a', '#d0e87a')
    put('birke', 'Birke', G_NAT, shadow(48, 118, 22, 3.5) + trunk + can, 96, 124, 32, .25, 99)
birch()
def willow():
    trunk = shape('M40 118 C44 100 46 86 44 70 L58 70 C56 86 58 100 62 118 Z', '#8a6a48', '', 2.4)
    can = leafblob(52, 44, 44, 26, '#7fb472', '#c0e8a8')
    drops = ''.join(line(f'M{x} 56 C{x-3} 74 {x+3} 88 {x-1} 104', '#6fa062', 3.4, .95) + line(f'M{x+1} 60 C{x-2} 76 {x+3} 88 {x} 100', '#c0e8a8', 1.2, .8) for x in range(16, 92, 10))
    put('trauerweide', 'Trauerweide', G_NAT, shadow(52, 118, 30, 4) + trunk + drops + can, 104, 124, 40, .3, 99)
willow()
def mushroom():
    stem = shape('M40 96 C38 80 40 66 42 56 L58 56 C60 66 62 80 60 96 C54 100 46 100 40 96 Z', '#f3efe2', fillp('M52 56 L60 56 L62 98 L52 98 Z', '#000', .12), 2.4)
    cap = shape('M6 62 C6 30 30 10 50 10 C70 10 94 30 94 62 C74 70 28 70 6 62 Z', '#c0392b', fillp('M50 10 C70 10 94 30 96 64 L50 70 Z', '#000', .18) + ''.join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="#fbf8ef"/>' for x, y, r in [(30, 40, 6), (56, 28, 5), (70, 48, 7), (42, 54, 4)]), 3)
    put('riesenpilz', 'Riesenpilz', G_NAT, shadow(50, 98, 30, 4) + stem + cap, 100, 106, 34, .4, 99)
mushroom()
def reeds():
    r = ''.join(line(f'M{x} 60 C{x+(i%3-1)*4} 40 {x+(i%3-1)*8} 22 {x+(i%3-1)*10} 6', '#6b8a3a', 2.6) + shape(f'M{x+(i%3-1)*10-2} 14 L{x+(i%3-1)*10+2} 14 L{x+(i%3-1)*10+2} 2 L{x+(i%3-1)*10-2} 2 Z', '#7a5a3a', '', 1.4) for i, x in enumerate(range(10, 64, 8)))
    put('schilf', 'Schilf', G_NAT, f'<g transform="translate(6 6)">{r}</g>' + f'<ellipse cx="38" cy="68" rx="30" ry="5" fill="#5a8fb0" opacity=".5"/>', 76, 76, 26, .8, 99)
reeds()
def stump():
    put('baumstumpf', 'Baumstumpf', G_NAT, shadow(30, 40, 22, 3.5) + shape('M10 36 C8 26 12 18 18 16 L42 16 C48 18 52 26 50 36 C40 42 20 42 10 36 Z', '#a9703c', fillp('M36 16 L52 16 L52 42 L36 42 Z', '#000', .15), 2.6) + f'<ellipse cx="30" cy="17" rx="13" ry="5" fill="#d6a56a" stroke="{INK}" stroke-width="2"/><ellipse cx="30" cy="17" rx="7" ry="2.6" fill="none" stroke="#a9703c" stroke-width="1.2"/>', 60, 48, 18, 1.0, 99)
stump()
def flowers():
    fl = ''.join(f'<circle cx="{x}" cy="{y}" r="3.4" fill="{c}" stroke="{INK}" stroke-width="1.2"/>' + line(f'M{x} {y+3} L{x} {y+9}', '#4a7c3f', 1.6) for x, y, c in [(10, 12, '#f0a8c4'), (24, 8, '#f6d24a'), (36, 14, '#fbf8ef'), (18, 20, '#c8a4e8'), (44, 6, '#f08a6a')])
    put('blumen', 'Blumenwiese', G_NAT, f'<g transform="translate(4 4)">{fl}</g>', 60, 38, 24, 1.2, 99)
flowers()

# ================================================================== mountains, hills, dragons
G_MT = 'Berge und Hügel'
MT = {'#c2b7a2': None}
def mt_variant(new, label, base, shade, snow_c=None, src='mountain', world=None, zmax=3):
    repl = {'#c2b7a2': base, '#6e6354': shade}
    if snow_c: repl.update({'#fbf8ef': snow_c[0], '#bcd0e0': snow_c[1]})
    recolor('x', new, label, G_MT, repl, world or ms.WORLD_WIDTH[src], 0, zmax if src == 'mountain' else 1.5, src=src)
for src, suf, world, zmax in (('mountain', '', 120, 3), ('range', '_kette', 270, 1.5)):
    mt_variant('berg_dunkel' + suf, 'Dunkler Berg' + (' (Kette)' if suf else ''), '#8d8374', '#453d33', src=src, world=world)
    mt_variant('berg_eis' + suf, 'Eisberg' + (' (Kette)' if suf else ''), '#b6cde0', '#5f84ab', ('#ffffff', '#cfe4f4'), src=src, world=world)
    mt_variant('berg_wueste' + suf, 'Wüstenberg' + (' (Kette)' if suf else ''), '#dca868', '#8a5a30', ('#e8c283', '#c99458'), src=src, world=world)
    mt_variant('berg_rot' + suf, 'Roter Berg' + (' (Kette)' if suf else ''), '#bb6c4c', '#6e3624', ('#e9b89a', '#a05a40'), src=src, world=world)
    mt_variant('berg_gruen' + suf, 'Grüner Berg' + (' (Kette)' if suf else ''), '#93b06c', '#4a6a3a', ('#eef5e0', '#b8cfa0'), src=src, world=world)
HILL = {'#9cc16c': '#e1c27a', '#86b25c': '#d4b06a', '#a9cb78': '#ebd08c', '#e8f2c0': '#f8ecc0'}
recolor('x', 'huegel_sand', 'Sandhügel', G_MT, HILL, 110, 0, 2.5, src='hills')
recolor('x', 'huegel_schnee', 'Schneehügel', G_MT, {'#9cc16c': '#e8f0f4', '#86b25c': '#d3e2ea', '#a9cb78': '#f6fafc', '#e8f2c0': '#ffffff'}, 110, 0, 2.5, src='hills')
recolor('x', 'huegel_moor', 'Moorhügel', G_MT, {'#9cc16c': '#8f9a6a', '#86b25c': '#7a8458', '#a9cb78': '#a5ae7e', '#e8f2c0': '#d0d6a8'}, 110, 0, 2.5, src='hills')

def volcano():
    d = 'M4 114 C22 100 32 82 44 60 C52 46 60 30 66 22 L84 22 C90 30 98 46 106 60 C118 82 128 100 142 114 C104 121 42 121 4 114 Z'
    sh = (fillp('M84 22 C92 40 100 60 106 74 C112 90 122 104 144 120 L90 124 Z', '#000', .3) + line('M62 40 C52 58 44 74 28 96', INK, 1.7, .5) + line('M70 38 C66 56 62 76 56 100', INK, 1.5, .45))
    base = shape(d, '#7a6a5a', sh, 3.2)
    lava = shape('M66 22 L84 22 C82 30 80 36 78 46 C76 38 72 36 70 44 C68 36 66 30 66 22 Z', '#f08a3a', fillp('M70 24 L80 24 L76 34 Z', '#ffe27a', .9), 2.4)
    streams = line('M74 40 C72 54 80 62 74 78 C70 90 78 100 72 112', '#f08a3a', 4, .95) + line('M74 40 C72 54 80 62 74 78 C70 90 78 100 72 112', '#ffe27a', 1.4, .9)
    smoke_ = ''.join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="#8a847c" opacity="{o}"/>' for x, y, r, o in [(72, 10, 7, .8), (78, 0, 9, .7), (70, -12, 11, .55), (80, -26, 12, .4)])
    put('vulkan', 'Vulkan', G_MT, shadow(72, 118, 58, 5, .2) + f'<g transform="translate(0 40)">{smoke_}{base}{lava}{streams}</g>', 146, 164, 120, 0, 3)
volcano()

def mesa():
    d = 'M6 100 L12 52 C14 44 22 40 30 40 L90 40 C98 40 106 44 108 52 L114 100 C84 108 36 108 6 100 Z'
    strata = ''.join(shape(f'M{6+i*1.2} {100-i*14} L{12+i*1.4} {86-i*14} C{50} {90-i*14} {80} {90-i*14} {110-i*1.4} {86-i*14} L{114-i*1.2} {100-i*14} C{80} {106-i*14} {36} {106-i*14} {6+i*1.2} {100-i*14} Z', c, '', 0) for i, c in enumerate(['#d98a52', '#e2a06a', '#c9733f', '#e6b27e']))
    base = shape(d, '#d98a52', strata + fillp('M80 40 L114 52 L116 104 L80 108 Z', '#000', .22) + line('M26 46 C40 44 70 44 92 46', '#f6d4a4', 2.4, .8), 3)
    put('mesa', 'Tafelberg', G_MT, shadow(60, 104, 52, 4, .18) + base, 120, 112, 100, 0, 3)
mesa()

def arch():
    d = 'M4 100 C6 70 14 44 34 36 C48 30 72 30 86 36 C106 44 114 70 116 100 L92 100 C92 80 86 66 60 66 C34 66 28 80 28 100 Z'
    put('felsbogen', 'Felsbogen', G_MT, shadow(60, 102, 50, 4, .18) + shape(d, '#d98a52', fillp('M70 34 L118 70 L118 104 L92 104 C92 82 86 70 70 66 Z', '#000', .22) + line('M20 56 C30 44 46 38 62 38', '#f6d4a4', 2.4, .8) + line('M12 80 C16 70 22 62 28 56', INK, 1.4, .4), 3), 120, 108, 76, .4, 99)
arch()

# ---- dragons: same pose, recoloured bodies
def dragon_variant(new, label, repl, world=108, group='Drachen und Ungeheuer', zmax=99):
    recolor('x', new, label, group, repl, world, 0, zmax, src='dragon')
G_DR = 'Drachen und Ungeheuer'
dragon_variant('drache_rot', 'Roter Drache', {'#5d9a55': '#c0453a', '#4f7f4a': '#a3362d', '#a4d88a': '#ef8a7a', '#e8d08a': '#f0d9a0', '#8c3a4a': '#6b3a2a', '#5c1f2c': '#3e1f14', '#d97a8e': '#c98a5a', '#8fc27a': '#f0907a', '#c0392b': '#3a2a1d', '#f08a3a': '#ffb040'})
dragon_variant('drache_eis', 'Eisdrache', {'#5d9a55': '#7fb4d8', '#4f7f4a': '#5c92b8', '#a4d88a': '#d6f0ff', '#e8d08a': '#eef7ff', '#8c3a4a': '#a9c8e6', '#5c1f2c': '#6e8fb8', '#d97a8e': '#f4fbff', '#8fc27a': '#d6f0ff', '#c0392b': '#3f78a0', '#f08a3a': '#9fe3ff'})
dragon_variant('drache_schwarz', 'Schwarzer Drache', {'#5d9a55': '#4a4650', '#4f7f4a': '#34303a', '#a4d88a': '#8d8798', '#e8d08a': '#7a6a5a', '#8c3a4a': '#2d2a36', '#5c1f2c': '#16141c', '#d97a8e': '#6a5f86', '#8fc27a': '#8d8798', '#c0392b': '#c0392b', '#f08a3a': '#b07af0'})
dragon_variant('drache_gold', 'Goldener Drache', {'#5d9a55': '#d8a93a', '#4f7f4a': '#b8861f', '#a4d88a': '#f8e08a', '#e8d08a': '#f6e8b8', '#8c3a4a': '#b34a2f', '#5c1f2c': '#7a2b1a', '#d97a8e': '#f2a05a', '#8fc27a': '#f8e08a', '#c0392b': '#8a2a1a'})
dragon_variant('wyrmling', 'Jungdrache', {'#5d9a55': '#d0833a', '#4f7f4a': '#a8602a', '#a4d88a': '#f6c27a', '#e8d08a': '#f6e8b8', '#8c3a4a': '#7a4f9a', '#5c1f2c': '#523370', '#d97a8e': '#b48ad4', '#8fc27a': '#f6c27a'}, world=62)
META['dragon'] = {'label': 'Grüner Drache', 'group': G_DR, 'min': 0, 'max': 99}

def hoard():
    body = mound(150, 96, 112, '#8f8576', '#453d33')
    mouth = shape('M44 114 L44 80 C44 56 106 56 106 80 L106 114 Z', '#1b1410', '', 3)
    gold = ''.join(f'<ellipse cx="{x}" cy="{y}" rx="{r}" ry="{r*.5}" fill="#f6d24a" stroke="{INK}" stroke-width="1.2"/>' for x, y, r in [(54, 112, 9), (68, 110, 8), (82, 113, 10), (96, 111, 8), (62, 104, 6), (88, 104, 6), (75, 100, 7)])
    eyes = f'<circle cx="68" cy="84" r="3.2" fill="#ffd24a" stroke="{INK}" stroke-width="1"/><circle cx="82" cy="84" r="3.2" fill="#ffd24a" stroke="{INK}" stroke-width="1"/>' + line('M66 84 L70 84 M80 84 L84 84', INK, 1.4)
    gl = ''.join(sym('star', x, y, .45) for x, y in [(60, 96), (92, 98), (76, 90)])
    put('drachenhort', 'Drachenhort', G_DR, f'<g transform="translate(0 16)">{body}{mouth}{eyes}{gold}{gl}</g>', 150, 136, 86, .2, 99)
hoard()
def cave():
    body = mound(120, 80, 96, '#a79c89')
    put('hoehle', 'Höhle', G_MT, f'<g transform="translate(0 14)">{body}' + shape('M40 98 L40 68 C40 50 80 50 80 68 L80 98 Z', '#1b1410', fillp('M40 98 L40 90 C54 86 66 86 80 90 L80 98 Z', '#3a2a1d', .6), 2.6) + '</g>', 120, 116, 66, .4, 99)
cave()

# ================================================================== desert and ice
G_DE = 'Wüste und Eis'
def pyramid():
    put('pyramide', 'Pyramide', G_DE, shadow(80, 112, 70, 5, .2) + shape('M6 112 L72 14 L154 112 C110 120 50 120 6 112 Z', '#e8c27a', fillp('M72 14 L156 114 L100 120 L72 100 Z', '#000', .22) + ''.join(line(f'M{14+i*4} {104-i*14} C50 {108-i*14} 100 {108-i*14} {146-i*4} {104-i*14}', INK, 1.3, .4) for i in range(6)) + line('M72 14 L72 102', INK, 1.4, .3), 3)
        + shape('M62 114 L62 96 C62 86 84 86 84 96 L84 114 Z', '#2b1d12', '', 2.2), 160, 128, 100, .2, 99)
pyramid()
def obelisk():
    put('obelisk', 'Obelisk', G_DE, shadow(26, 120, 20, 3.5) + shape('M16 118 L20 30 L26 14 L32 30 L36 118 C30 122 22 122 16 118 Z', '#d9c391', fillp('M26 14 L36 118 L26 122 Z', '#000', .2) + ''.join(line(f'M{20} {40+i*16} L{32} {44+i*16}', INK, 1.4, .5) for i in range(5)), 2.8) + shape('M20 30 L26 14 L32 30 Z', '#f6d24a', '', 2.2), 52, 130, 26, .5, 99)
obelisk()
def oasis():
    water = f'<ellipse cx="60" cy="86" rx="48" ry="16" fill="#6fa8c9" stroke="{INK}" stroke-width="2.6"/><ellipse cx="54" cy="83" rx="26" ry="7" fill="#b9dcee" opacity=".7"/>'
    def palm(x, y, s):
        return f'<g transform="translate({x} {y}) scale({s})">' + line('M0 0 C-4 -20 4 -36 0 -52', WOOD, 5) + line('M0 0 C-4 -20 4 -36 0 -52', '#c28a50', 1.6) + ''.join(shape(f'M0 -52 C{dx*.5} {-62} {dx} {-56} {dx*1.4} {-42} C{dx*.8} {-50} {dx*.4} {-52} 0 -52 Z', '#5f9f57', '', 1.8) for dx in (-26, -16, 16, 26)) + '</g>'
    grass = ''.join(f'<path d="M{x} 86 c0 -6 3 -8 4 -12 M{x} 86 c-2 -5 -5 -6 -6 -10" stroke="#4a7c3f" stroke-width="2" fill="none"/>' for x in (18, 98, 24, 92))
    put('oase', 'Oase', G_DE, water + grass + palm(26, 80, .9) + palm(96, 78, 1.0) + palm(62, 70, .8), 124, 104, 88, .4, 99)
oasis()
def bones():
    ribs = ''.join(line(f'M{14+i*10} 48 C{10+i*10} 28 {20+i*10} 14 {26+i*10} 14', '#f3efe2', 4) + line(f'M{14+i*10} 48 C{10+i*10} 28 {20+i*10} 14 {26+i*10} 14', INK, 1, .5) for i in range(5)) + line('M8 52 C30 56 60 56 74 50', '#f3efe2', 4)
    skull = shape('M72 40 C72 28 90 26 94 38 C96 46 90 52 84 52 L78 52 C74 50 72 46 72 40 Z', '#f3efe2', '', 2.2) + f'<circle cx="82" cy="40" r="3" fill="{INK}"/>'
    put('knochen', 'Drachenskelett', G_DE, ribs + skull, 104, 64, 56, .6, 99)
bones()
def iceberg():
    d = 'M2 64 C10 50 14 34 24 26 L34 10 L44 22 L54 6 L66 30 C76 34 86 48 94 64 C64 72 32 72 2 64 Z'
    put('eisberg', 'Eisberg (Meer)', G_DE, shape(d, '#e6f3fa', fillp('M54 6 L66 30 C76 34 86 48 96 66 L50 72 Z', '#8fbbd8', .5) + line('M34 10 L30 40 M54 6 L48 44', '#8fbbd8', 1.4, .8), 3) + f'<path d="M0 66 C30 76 64 76 96 66 C70 84 26 84 0 66 Z" fill="#5a8fb0" opacity=".45"/>', 98, 86, 70, 0, 3)
iceberg()
def icespikes():
    sp = ''.join(shape(f'M{x-8} 70 L{x-2} {y} L{x} {y-6} L{x+3} {y} L{x+9} 70 Z', '#cfe8f6', fillp(f'M{x} {y-6} L{x+3} {y} L{x+9} 70 L{x} 70 Z', '#6e9fc4', .5) + line(f'M{x-2} {y+4} L{x-3} 60', '#fff', 1.4, .8), 2.4) for x, y in [(22, 26), (40, 10), (58, 30), (74, 20)])
    put('eisspitzen', 'Eiskristalle', G_DE, shadow(48, 72, 38, 4, .15) + sp, 96, 78, 44, .3, 99)
icespikes()
def igloo():
    blocks = ''.join(line(f'M{8+i*3} {60-i*14} C30 {58-i*14} 60 {58-i*14} {82-i*3} {60-i*14}', '#8fbbd8', 1.3, .8) for i in range(4)) + ''.join(line(f'M{x} 60 L{x+2} 44', '#8fbbd8', 1.2, .8) for x in (24, 40, 56, 70))
    put('iglu', 'Iglu', G_DE, shadow(45, 66, 38, 4, .2) + shape('M6 64 C6 30 28 10 45 10 C62 10 84 30 84 64 C60 70 30 70 6 64 Z', '#f1f8fc', fillp('M45 10 C62 10 84 30 86 66 L45 70 Z', '#8fbbd8', .45) + blocks, 3) + shape('M34 66 L34 50 C34 40 56 40 56 50 L56 66 Z', '#2b3a48', '', 2.4), 90, 80, 40, .6, 99)
igloo()

# ================================================================== desert and north landmarks, props, boats
def desert_palace():
    cols = ROOFS['gold']
    hall = shape('M20 132 L20 74 L190 74 L190 132 C140 138 70 138 20 132 Z', WALL['ochre'], wall_deco('ochre', 20, 74, 190, 132) + ''.join(shape(f'M{x} 132 L{x} 104 C{x} 90 {x+18} 90 {x+18} 104 L{x+18} 132 Z', '#3a2a1d', '', 2) for x in (36, 66, 126, 156)), 2.8)
    t1 = tower(105, 100, 60, 100, WALL['ochre'], cols, 'dome', 52, wins=2, glow=True, wk='ochre')
    t2 = tower(28, 120, 34, 84, WALL['ochre'], ROOFS['blue'], 'dome', 34, wins=1, wk='ochre') + tower(182, 120, 34, 84, WALL['ochre'], ROOFS['blue'], 'dome', 34, wins=1, wk='ochre')
    gate = shape('M92 134 L92 108 C92 92 118 92 118 108 L118 134 Z', '#2b1d12', '', 2.6)
    flag = line('M105 -10 L105 -26', INK, 2) + shape('M105 -26 C112 -30 118 -22 126 -26 C124 -20 124 -16 126 -12 C118 -16 112 -8 105 -12 Z', '#c0392b', '', 1.5)
    put('wuestenpalast', 'Wüstenpalast', G_LM, shadow(105, 134, 90, 5) + f'<g transform="translate(0 54)">{hall}{t2}{t1}{gate}</g>', 210, 206, 124, .2, 99)
desert_palace()
def minaret():
    body = tower(24, 180, 26, 140, WALL['ochre'], ROOFS['blue'], 'dome', 34, wins=3, glow=True, wk='ochre', taper=.08)
    ring = f'<ellipse cx="24" cy="92" rx="19" ry="4.5" fill="#e0b36a" stroke="{INK}" stroke-width="2.2"/>'
    put('minarett', 'Minarett', G_LM, shadow(24, 182, 20, 4) + f'<g transform="translate(0 28)">{body}{ring}</g>', 48, 214, 36, .3, 99)
minaret()
def bazaar():
    def tent(x, y, w, h, c1, c2):
        stripes = ''.join(fillp(f'M{x+w/2} {y} L{x+w*k/6} {y+h} L{x+w*(k+1)/6} {y+h} Z', c1 if k % 2 == 0 else c2) for k in range(6))
        return shape(f'M{x+w/2} {y} L{x+w} {y+h} C{x+w*.7} {y+h+5} {x+w*.3} {y+h+5} {x} {y+h} Z', c2, stripes, 2.6) + line(f'M{x+w/2} {y} L{x+w/2} {y-12}', INK, 1.8) + shape(f'M{x+w/2} {y-12} L{x+w/2+10} {y-9} L{x+w/2} {y-5} Z', '#c0392b', '', 1.2)
    crates = shape('M96 110 L114 110 L114 124 L96 124 Z', '#b98a55', line('M96 110 L114 124 M114 110 L96 124', INK, 1, .6), 2) + shape('M4 112 L20 112 L20 126 L4 126 Z', '#b98a55', '', 2)
    put('basar', 'Basar', G_DE, shadow(64, 126, 60, 4) + tent(10, 40, 56, 76, '#d9483b', '#f3e4bd') + tent(62, 52, 54, 68, '#3f78a0', '#f3e4bd') + tent(34, 66, 48, 58, '#e0b13c', '#f3e4bd') + crates, 128, 138, 80, .6, 99)
bazaar()
def methalle():
    body, w, h = building(W=130, sh=30, stories=1, wall='log', roof='turf', rcol='turf', rh=46, wins=4, doorx=.5, chim=2, props=('banner', 'barrel'), glow=True, oh=10)
    horns = ''.join(f'<path d="M{x} {h-12-30-46+4} c{d*4} -10 {d*10} -12 {d*14} -20" fill="none" stroke="{INK}" stroke-width="3.2" stroke-linecap="round"/>' for x, d in ((22, -1), (w - 22, 1)))
    put('methalle', 'Nord-Methalle', G_LM, body, int(w) + 2, int(h) + 2, round(w * .55), .5, 99)
methalle()
def holzburg():
    pal = ''.join(shape(f'M{x} 100 L{x} 56 L{x+6} 46 L{x+12} 56 L{x+12} 100 Z', '#a8743e', line(f'M{x+6} 50 L{x+6} 100', WOOD_D, 1.2, .6), 2.2) for x in range(6, 150, 12))
    t = tower(26, 104, 36, 96, '#a8743e', ROOFS['wood'], 'cone', 40, wins=1, wk='log', crown=False) + tower(134, 104, 36, 96, '#a8743e', ROOFS['wood'], 'cone', 40, wins=1, wk='log')
    gate = shape('M64 104 L64 70 C64 58 96 58 96 70 L96 104 Z', '#2b1d12', line('M80 60 L80 104', '#7a5530', 1.5), 2.6)
    hall, hw, hh = building(W=60, sh=26, stories=1, wall='log', roof='turf', rcol='turf', rh=34, wins=2, chim=1, doorx=.5, oh=6)
    put('holzburg', 'Holzburg', G_LM, shadow(80, 134, 74, 5) + f'<g transform="translate(0 30)">{pal}<g transform="translate(34 -4) scale(.8)">{hall}</g>{t}{gate}</g>', 160, 164, 100, .3, 99)
holzburg()
def well():
    put('brunnen', 'Brunnen', 'Plätze und Stadtmöbel', shadow(32, 62, 24, 4) + shape('M10 62 L10 36 C10 28 54 28 54 36 L54 62 C40 66 24 66 10 62 Z', STONE_L, wall_deco('stone', 10, 36, 54, 62), 2.6) + f'<ellipse cx="32" cy="36" rx="22" ry="6" fill="#6fa8c9" stroke="{INK}" stroke-width="2.4"/>' + line('M14 36 L14 14 M50 36 L50 14', WOOD, 4) + roof_shape('gable', 8, 56, 18, 16, ROOFS['red']), 64, 72, 30, 1.0, 99)
well()
def statue():
    ped = shape('M14 70 L14 52 L46 52 L46 70 C36 74 24 74 14 70 Z', STONE_L, wall_deco('stone', 14, 52, 46, 70), 2.4)
    fig = shape('M22 52 C22 40 24 32 26 26 C26 20 34 20 34 26 C36 32 38 40 38 52 Z', '#a8b0b8', '', 2.2) + f'<circle cx="30" cy="20" r="6" fill="#a8b0b8" stroke="{INK}" stroke-width="2.2"/>' + line('M40 30 L48 12', '#cfd5da', 3) + line('M40 30 L48 12', INK, 1)
    put('statue', 'Statue', 'Plätze und Stadtmöbel', shadow(30, 72, 22, 3.5) + ped + fig, 60, 78, 26, .8, 99)
statue()
for i, (c1, c2, goods) in enumerate([('#d9483b', '#f3e4bd', 'fruit'), ('#3f78a0', '#f3e4bd', 'fish'), ('#5a9a4a', '#f3e4bd', 'herb')], 1):
    stripes = ''.join(fillp(f'M{8+k*12} 18 L{20+k*12} 18 L{22+k*12} 30 L{10+k*12} 30 Z', c1 if k % 2 == 0 else c2) for k in range(5))
    body = (shadow(36, 56, 30, 3.5) + line('M10 30 L10 54 M62 30 L62 54', WOOD_D, 3.4) + shape('M8 46 L64 46 L64 54 L8 54 Z', WOOD, '', 2.2) + stripes + line('M8 18 L72 18', INK, 2.4) + line('M8 30 C26 34 50 34 70 30', INK, 1.4, .8) + sym(goods, 36, 40, .9))
    put(f'stand{i}', f'Marktstand {i}', 'Plätze und Stadtmöbel', body, 80, 62, 30, 1.0, 99)
def graveyard():
    gs = ''.join(shape(f'M{x} 38 L{x} 22 C{x} 14 {x+12} 14 {x+12} 22 L{x+12} 38 Z', '#b8b2a4', line(f'M{x+6} 20 L{x+6} 30 M{x+2} 25 L{x+10} 25', INK, 1.2, .6), 2.2) for x in (6, 30, 54)) + shape('M84 38 L84 8 L90 8 L90 38 Z M78 16 L96 16 L96 22 L78 22 Z', '#b8b2a4', '', 2.2)
    fence = line('M0 42 L110 42', WOOD_D, 2) + ''.join(line(f'M{x} 36 L{x} 46', WOOD_D, 2.2) for x in range(2, 112, 10))
    put('friedhof', 'Friedhof', 'Plätze und Stadtmöbel', shadow(54, 42, 52, 3.5) + gs + fence, 110, 52, 54, .8, 99)
graveyard()
def menhirs():
    def st(x, h, w=16): return shape(f'M{x} 50 L{x+2} {50-h*.7} C{x+3} {50-h} {x+w-3} {50-h} {x+w-2} {50-h*.7} L{x+w} 50 Z', '#a8a29a', fillp(f'M{x+w*.55} {50-h} L{x+w+2} 50 L{x+w*.5} 50 Z', '#000', .18) + line(f'M{x+w*.4} {50-h*.7} L{x+w*.5} {50-h*.5} L{x+w*.4} {50-h*.3}', '#7fb4d0', 1.6, .9), 2.4)
    put('steinkreis', 'Menhire', G_DE, shadow(40, 50, 36, 4, .18) + st(4, 40) + st(30, 52) + st(54, 36), 76, 56, 42, .6, 99)
menhirs()
def farm():
    house, hw, hh = building(W=54, sh=26, stories=1, wall='plaster', roof='gable', rcol='thatch', wins=2, doorx=.35, rh=34, chim=1, oh=6)
    barn, bw, bh = building(W=64, sh=30, stories=1, wall='wood', roof='gable', rcol='brown', wins=0, door='arch', doorx=.5, rh=36, chim=0, props=('hay',), oh=6)
    field = ''.join(line(f'M{8+i*12} 116 C{22+i*12} 108 {30+i*12} 100 {40+i*12} 92', '#a9803c', 2.2, .8) for i in range(8))
    put('bauernhof', 'Bauernhof', 'Hütten und Höfe', shadow(100, 120, 90, 4) + f'<path d="M0 118 L60 86 L200 86 L196 120 Z" fill="#cfae5a" stroke="{INK}" stroke-width="2.4"/>' + field + f'<g transform="translate(6 {120-hh*.8}) scale(.8)">{house}</g><g transform="translate(86 {120-bh*.8}) scale(.8)">{barn}</g>' + line('M0 124 L200 124', WOOD_D, 2), 204, 132, 110, .6, 99)
farm()
def watermill():
    house, hw, hh = building(W=60, sh=30, stories=2, wall='wood', roof='gable', rcol='brown', wins=2, doorx=.65, rh=36, chim=1, oh=6)
    wheel = f'<circle cx="26" cy="86" r="22" fill="none" stroke="{INK}" stroke-width="3"/><circle cx="26" cy="86" r="18" fill="none" stroke="{WOOD}" stroke-width="5"/>' + ''.join(line(f'M26 86 L{26+math.cos(a)*20} {86+math.sin(a)*20}', WOOD_D, 3) for a in [i * math.pi / 4 for i in range(8)]) + f'<circle cx="26" cy="86" r="4" fill="{WOOD_D}"/>'
    water = f'<path d="M0 118 C16 110 36 110 52 118 C70 126 90 112 120 116 L120 128 L0 128 Z" fill="#6fa8c9" stroke="{INK}" stroke-width="2.2"/>' + line('M8 120 C20 116 34 118 48 122', '#fff', 1.6, .7)
    put('wassermuehle', 'Wassermühle', 'Hütten und Höfe', f'<g transform="translate(40 0)">{house}</g>' + wheel + water, 128, int(hh) + 8, 70, .6, 99)
watermill()
def pier():
    pl = ''.join(f'<path d="M{x} 6 L{x+10} 6 L{x+10} 92 L{x} 92 Z" fill="#b98a55" stroke="{INK}" stroke-width="1.8"/>' for x in range(0, 40, 10)) + ''.join(line(f'M{x} 6 L{x} 92', INK, 1, .3) for x in (10, 20, 30))
    posts = ''.join(shape(f'M{x-3} {y} L{x+3} {y} L{x+3} {y+16} L{x-3} {y+16} Z', '#7a5530', '', 1.8) for x in (-2, 42) for y in (6, 40, 76))
    put('steg', 'Steg', 'Hafen und Schiffe', posts + pl, 46, 100, 22, .6, 99)
pier()
def crane():
    put('hafenkran', 'Hafenkran', 'Hafen und Schiffe', shadow(40, 96, 30, 4) + shape('M30 98 L36 20 L44 20 L50 98 Z', WOOD, line('M34 80 L46 60 M33 58 L47 38', WOOD_D, 1.6), 2.6) + line('M10 24 L76 20 L76 26 L10 30 Z', WOOD_D, 5) + line('M18 27 L18 60', INK, 1.6) + shape('M12 60 L24 60 L24 72 L12 72 Z', '#b98a55', line('M12 60 L24 72 M24 60 L12 72', INK, 1, .5), 1.8), 88, 104, 34, .6, 99)
crane()
# ---- ships
G_SH = 'Hafen und Schiffe'
def boat(name, label, hull_c, sail_c, kind='fisher', world=60):
    hull = shape('M8 66 C16 86 40 94 60 94 C80 94 104 86 112 66 C86 72 34 72 8 66 Z', hull_c, fillp('M60 70 L116 64 L116 98 L60 98 Z', '#000', .18) + line('M18 76 C40 82 80 82 102 76', INK, 1.4, .5), 2.8)
    parts = hull
    if kind == 'fisher':
        parts += line('M60 20 L60 70', INK, 3) + shape('M60 22 C44 30 40 48 44 66 L60 68 Z', sail_c, line('M52 30 C48 44 48 56 50 66', INK, 1, .5), 2.4) + f'<path d="M30 70 L10 54 M36 72 L96 56" stroke="{INK}" stroke-width="1.4" fill="none"/>'
    elif kind == 'viking':
        parts += line('M60 16 L60 70', INK, 3.4) + shape('M60 18 L96 22 L98 56 L60 60 Z', sail_c, ''.join(fillp(f'M{60+i*9.4} 18 L{69.4+i*9.4} {19} L{70+i*9.4} {58} L{60+i*9.4} {60} Z', '#f3e4bd', .8) for i in (0, 2, 4)) if False else ''.join(fillp(f'M{60+i*7.6} {18+i*.4} L{67.6+i*7.6} {18.4+i*.4} L{68+i*7.6} {58-i*.4} L{60.4+i*7.6} {59-i*.4} Z', '#f3e4bd', 1) for i in (0, 2, 4)), 2.4)
        parts += shape('M4 66 C0 50 4 40 12 36 C10 44 14 48 18 52 L22 68 Z', hull_c, '', 2.4) + line('M6 44 C2 38 6 32 12 30', INK, 2.4) + shape('M114 66 C118 56 116 48 110 44 L108 66 Z', hull_c, '', 2.4)
        parts += ''.join(f'<circle cx="{x}" cy="78" r="6" fill="{c}" stroke="{INK}" stroke-width="1.6"/>' for x, c in ((30, '#c0392b'), (46, '#e0b13c'), (62, '#3f78a0'), (78, '#c0392b'), (94, '#e0b13c')))
    elif kind == 'galleon':
        for x, hgt in ((30, 54), (58, 66), (88, 48)):
            parts += line(f'M{x} {70-hgt} L{x} 70', INK, 3) + shape(f'M{x} {72-hgt} C{x-18} {80-hgt} {x-20} {60-hgt//4} {x-16} 64 L{x} 66 Z', '#f6ecd0', line(f'M{x-8} {80-hgt} L{x-8} 64', INK, 1, .4), 2.2) + shape(f'M{x} {72-hgt} C{x+18} {80-hgt} {x+20} {60-hgt//4} {x+16} 64 L{x} 66 Z', '#f6ecd0', '', 2.2)
        parts += shape('M96 66 L116 54 L116 70 Z', '#6b4423', '', 2) + shape(f'M54 {70-66} L66 {70-66} L60 {64-66} Z', '#c0392b', '', 1.4)
    elif kind == 'war':
        parts += ''.join(line(f'M{x} 78 L{x-10} 96', '#7a5530', 2.4) for x in range(24, 100, 12))
        parts += line('M60 18 L60 70', INK, 3.2) + shape('M60 20 C40 28 38 50 42 66 L60 68 Z', '#c0392b', fillp('M42 40 L60 40 L60 48 L42 48 Z', '#f3e4bd'), 2.4) + shape('M60 20 C80 28 82 50 78 66 L60 68 Z', '#c0392b', fillp('M60 40 L78 40 L78 48 L60 48 Z', '#f3e4bd'), 2.4)
        parts += shape('M104 66 L124 60 L124 72 L110 74 Z', '#6c7078', '', 2)
    put(name, label, G_SH, shadow(60, 98, 54, 4, .12) + parts + f'<path d="M0 92 C20 100 40 100 60 94 C80 100 100 100 120 92 C100 106 80 106 60 100 C40 106 20 106 0 92 Z" fill="#fff" opacity=".55"/>', 124, 112, world, 0, 99)
boat('fischerboot', 'Fischerboot', '#9a6638', '#f6ecd0', 'fisher', 54)
boat('drachenboot', 'Drachenboot', '#8b5a3a', '#c0392b', 'viking', 74)
boat('galeone', 'Galeone', '#7a4a2a', '#f6ecd0', 'galleon', 92)
boat('kriegsschiff', 'Kriegsgaleere', '#5b4a3a', '#c0392b', 'war', 84)
def kraken():
    tent = ''.join(line(f'M{x} 70 C{x-10} 50 {x+14} 40 {x+4} 16 C{x+2} 10 {x+8} 6 {x+12} 10', '#8a4a9a', 9) + line(f'M{x} 70 C{x-10} 50 {x+14} 40 {x+4} 16', '#c58ad4', 2.6, .8) for x in (14, 40, 70, 96)) + ''.join(f'<circle cx="{x}" cy="{y}" r="2" fill="#f3e4bd"/>' for x, y in [(8, 52), (20, 38), (36, 54), (50, 40), (66, 54), (78, 40), (94, 54), (104, 40)])
    head = shape('M30 70 C30 40 50 22 62 22 C74 22 92 40 92 70 C72 78 50 78 30 70 Z', '#8a4a9a', fillp('M62 22 C74 22 92 40 94 72 L62 78 Z', '#000', .22), 3) + f'<circle cx="50" cy="52" r="6" fill="#ffe27a" stroke="{INK}" stroke-width="2"/><circle cx="74" cy="52" r="6" fill="#ffe27a" stroke="{INK}" stroke-width="2"/><circle cx="50" cy="52" r="2.2" fill="{INK}"/><circle cx="74" cy="52" r="2.2" fill="{INK}"/>'
    water = f'<path d="M0 76 C20 68 40 82 62 74 C84 66 100 80 120 74 L120 96 L0 96 Z" fill="#5a8fb0" stroke="{INK}" stroke-width="2.4"/>' + line('M8 82 C24 78 40 86 54 82', '#fff', 1.6, .7)
    put('kraken', 'Kraken', G_DR, tent + head + water, 124, 104, 92, 0, 99)
kraken()
def whale():
    body = shape('M4 56 C4 34 30 22 62 24 C94 26 112 40 116 58 C96 70 40 72 4 56 Z', '#5a7fa8', fillp('M30 56 C60 64 96 62 116 58 C100 72 44 74 12 62 Z', '#e6eef4', .9) + line('M30 36 C46 28 66 28 82 32', '#9ab8d4', 2.6, .8), 3) + shape('M114 50 C122 40 130 40 134 34 C132 46 130 56 134 62 C126 60 118 62 114 58 Z', '#5a7fa8', '', 2.6) + f'<circle cx="26" cy="44" r="2.4" fill="{INK}"/>'
    spout = line('M60 24 C58 12 52 6 46 2 M60 24 C62 12 68 6 74 2', '#cfe8f6', 3.4) + line('M60 24 L60 4', '#cfe8f6', 3)
    water = f'<path d="M0 62 C20 56 40 68 62 62 C84 56 100 68 120 62 L140 62 L140 80 L0 80 Z" fill="#5a8fb0" opacity=".8"/>' + line('M8 68 C24 64 40 72 54 68', '#fff', 1.6, .7)
    put('wal', 'Wal', G_DR, spout + body + water, 140, 84, 80, 0, 99)
whale()

# ================================================================== decorations: small ornaments that the map draws into the background
# (grass, flowers, ripples, waves ...) and that can also be placed by hand as sprites
G_DEC = 'Verzierungen'
GR, GRD, GRL = '#6a9c46', '#3f6b2e', '#9acb62'
def _blade(x, y, dx, bend, h, c=GR, w=2.2):
    d = f'M{x} {y} C{x + bend * .3} {y - h * .45} {x + dx * .7 + bend} {y - h * .75} {x + dx} {y - h}'
    return line(d, GRD, w + 1.5) + line(d, c, w)
def tuft(x, y, h=20, c=GR):
    return ''.join(_blade(x + ox, y, dx, bd, h * k, c) for ox, dx, bd, k in ((-5, -6, -2, .8), (-2, -2, -1, 1), (1, 3, 2, .92), (4, 7, 3, .7), (7, 10, 4, .5)))
def flower(x, y, c, r=2.6):
    return (line(f'M{x} {y} L{x} {y + 9}', GRD, 1.6) + ''.join(f'<circle cx="{x + math.cos(a) * r:.1f}" cy="{y + math.sin(a) * r:.1f}" r="{r * .75:.1f}" fill="{c}" stroke="{INK}" stroke-width=".7"/>' for a in [i * 1.2566 for i in range(5)])
            + f'<circle cx="{x}" cy="{y}" r="{r * .55:.1f}" fill="#f2c94c" stroke="{INK}" stroke-width=".6"/>')
def _ell(x, y, rx, ry, fill, op=1, sw=1.4):
    return f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}" fill="{fill}" fill-opacity="{op}" stroke="{INK}" stroke-width="{sw}"/>'
import math
put('deko_gras', 'Grasbüschel', G_DEC, tuft(16, 34, 24) + tuft(38, 30, 18) + tuft(50, 36, 14, GRL), 64, 40, 30, .5)
put('deko_blumen', 'Blumenwiese', G_DEC, tuft(14, 34, 16) + tuft(44, 34, 14, GRL) + flower(24, 18, '#f6f1e6') + flower(34, 12, '#e86a8a') + flower(46, 20, '#f2c94c') + flower(12, 22, '#b48be0'), 62, 42, 30, .6)
def frond(ax, ay, ang, ln):
    ex, ey = ax + math.cos(ang) * ln, ay + math.sin(ang) * ln
    s = line(f'M{ax} {ay} Q{(ax + ex) / 2 + 3} {(ay + ey) / 2 - 3} {ex} {ey}', GRD, 2)
    for i in range(1, 7):
        t = i / 7; px, py = ax + (ex - ax) * t, ay + (ey - ay) * t - 1.5 * math.sin(t * 3.14)
        l = (1 - t * .7) * 7
        s += line(f'M{px:.1f} {py:.1f} l{-math.sin(ang) * l:.1f} {math.cos(ang) * l:.1f}', GR, 2.1) + line(f'M{px:.1f} {py:.1f} l{math.sin(ang) * l:.1f} {-math.cos(ang) * l:.1f}', GR, 2.1)
    return s
put('deko_farn', 'Farn', G_DEC, ''.join(frond(30, 38, -math.pi / 2 + a, 26) for a in (-1.0, -.5, 0, .5, 1.0)), 60, 42, 32, .6)
put('deko_pilze', 'Pilze', G_DEC, ''.join(
    f'<path d="M{x - 2.4} {y} L{x - 2} {y - 7} L{x + 2} {y - 7} L{x + 2.4} {y} Z" fill="#efe3c8" stroke="{INK}" stroke-width="1.1"/>'
    f'<path d="M{x - r} {y - 6} C{x - r} {y - 6 - r} {x + r} {y - 6 - r} {x + r} {y - 6} C{x} {y - 4} {x} {y - 4} {x - r} {y - 6} Z" fill="{c}" stroke="{INK}" stroke-width="1.2"/>'
    f'<circle cx="{x - r * .3:.1f}" cy="{y - 9}" r="1.1" fill="#fff"/><circle cx="{x + r * .4:.1f}" cy="{y - 8}" r=".9" fill="#fff"/>'
    for x, y, r, c in ((14, 30, 7, '#c4452f'), (28, 34, 5, '#d98a3a'), (38, 28, 6, '#c4452f'))) + tuft(8, 34, 10), 48, 40, 26, .7)
put('deko_baumstamm', 'Baumstamm', G_DEC, shape('M8 20 L50 18 C54 18 56 30 50 32 L8 34 C3 34 2 21 8 20 Z', '#9a6f45', fillp('M8 30 L50 28 L50 32 L8 34Z', '#000', .18), 2.2)
    + _ell(8, 27, 4.6, 7, '#d8b27a', 1, 1.6) + line('M5 27 a3 4 0 1 0 6 0 a2 2.6 0 1 0 -4 0', '#8a6234', 1) + line('M20 22 C30 21 40 21 48 22', '#6a4a2a', 1.2, .7) + tuft(40, 36, 9) + tuft(54, 36, 7, GRL), 62, 42, 30, .8)
def pebble(x, y, rx, ry, c='#a39a8a'):
    return shape(f'M{x - rx} {y} C{x - rx} {y - ry * 1.3} {x + rx} {y - ry * 1.3} {x + rx} {y} C{x + rx} {y + ry * .8} {x - rx} {y + ry * .8} {x - rx} {y} Z', c, fillp(f'M{x} {y - ry * 1.2} C{x + rx * 1.2} {y - ry} {x + rx * 1.1} {y + ry * .8} {x} {y + ry * .8} Z', '#000', .16) + line(f'M{x - rx * .5} {y - ry * .5} C{x - rx * .2} {y - ry * .9} {x + rx * .2} {y - ry * .9} {x + rx * .4} {y - ry * .6}', '#f4efe2', 1.4, .8), 1.8)
put('deko_geroell', 'Geröll', G_DEC, pebble(14, 30, 7, 5) + pebble(28, 34, 5, 3.6, '#b5ab98') + pebble(40, 28, 8, 6, '#968c7c') + pebble(52, 34, 4, 3, '#a39a8a') + pebble(22, 40, 3.4, 2.4, '#b5ab98'), 62, 46, 30, .5)
put('deko_felsbrocken', 'Felsbrocken', G_DEC, shape('M6 36 L10 20 L22 10 L36 12 L46 24 L48 36 Z', '#8d8576', fillp('M30 12 L46 24 L48 36 L24 36 Z', '#000', .2) + fillp('M10 20 L22 10 L28 14 L16 26 Z', '#fff', .28), 2.4)
    + line('M24 14 L22 24 L28 30', INK, 1.4, .6) + line('M34 18 L38 26', INK, 1.2, .5) + pebble(54, 36, 4, 3), 62, 44, 34, .5)
_rp = lambda y, c, w=2.4, o=1: line(f'M4 {y} C14 {y - 7} 22 {y - 7} 32 {y} C42 {y + 7} 50 {y + 7} 60 {y}', c, w, o)
put('deko_riffel', 'Sandriffel', G_DEC, _rp(10, '#a9823f', 3.2, .8) + _rp(10, '#f3e0a6', 1.8) + _rp(22, '#a9823f', 3.2, .8) + _rp(22, '#f3e0a6', 1.8) + _rp(34, '#a9823f', 3.2, .8) + _rp(34, '#f3e0a6', 1.8), 64, 44, 36, .5)
def twig(x, y, ang, ln, d=0):
    ex, ey = x + math.cos(ang) * ln, y + math.sin(ang) * ln
    s = line(f'M{x} {y} L{ex:.1f} {ey:.1f}', '#6a4a2a', 2.2)
    if d < 2:
        for da in (-.6, .5): s += twig(x + (ex - x) * .6, y + (ey - y) * .6, ang + da, ln * .55, d + 1)
    return s + (f'<circle cx="{ex:.1f}" cy="{ey:.1f}" r="1.3" fill="#c9a24a" stroke="{INK}" stroke-width=".5"/>' if d == 2 else '')
put('deko_dornbusch', 'Dornbusch', G_DEC, ''.join(twig(30, 40, -math.pi / 2 + a, 22) for a in (-1.1, -.55, 0, .55, 1.1)) + _ell(30, 41, 9, 2.4, '#000', .14, 0), 60, 46, 28, .5)
put('deko_schneewehe', 'Schneewehe', G_DEC, shape('M4 30 C10 14 26 12 34 18 C44 10 56 16 60 30 C44 34 20 34 4 30 Z', '#f6fafc', fillp('M34 18 C44 10 56 16 60 30 C50 33 40 33 30 32 Z', '#7fa4c4', .4), 2)
    + line('M10 27 C18 20 24 20 30 24', '#9ab8d4', 1.6, .8) + line('M40 22 C46 19 52 21 55 26', '#9ab8d4', 1.4, .7), 66, 40, 36, .5)
def spark(x, y, s, c='#fff'):
    return f'<path d="M{x} {y - s} L{x + s * .28} {y - s * .28} L{x + s} {y} L{x + s * .28} {y + s * .28} L{x} {y + s} L{x - s * .28} {y + s * .28} L{x - s} {y} L{x - s * .28} {y - s * .28} Z" fill="{c}" stroke="#7fa4c4" stroke-width="1.1"/>'
put('deko_funkeln', 'Eiskristalle', G_DEC, spark(14, 22, 8) + spark(34, 12, 5, '#e4f1fa') + spark(44, 30, 7) + spark(26, 36, 3.4, '#e4f1fa'), 56, 44, 26, .5)
def reed(x, y, h, lean):
    s = line(f'M{x} {y} C{x + lean * .3} {y - h * .5} {x + lean} {y - h * .8} {x + lean * 1.2} {y - h}', GRD, 3.4) + line(f'M{x} {y} C{x + lean * .3} {y - h * .5} {x + lean} {y - h * .8} {x + lean * 1.2} {y - h}', '#8cb25a', 1.8)
    return s + f'<ellipse cx="{x + lean * 1.1:.1f}" cy="{y - h * .86:.1f}" rx="2.2" ry="5" fill="#7a4a24" stroke="{INK}" stroke-width=".9" transform="rotate({lean * 2.2:.0f} {x + lean * 1.1:.1f} {y - h * .86:.1f})"/>'
put('deko_schilf', 'Schilf', G_DEC, _ell(30, 40, 22, 4.6, '#7fa8b8', .55, 0) + ''.join(reed(x, 40, h, l) for x, h, l in ((14, 30, -5), (22, 38, -2), (30, 28, 3), (38, 36, 5), (46, 26, 7))), 62, 46, 30, .5)
put('deko_pfuetze', 'Pfütze', G_DEC, _ell(30, 24, 24, 10, '#6fa0bf', .95, 1.8) + _ell(30, 24, 17, 6, '#8fc0da', .9, 0) + line('M16 22 C22 19 30 19 36 21', '#fff', 2, .85) + tuft(10, 30, 9) + tuft(52, 30, 8, GRL), 60, 38, 32, .6)
def wave(x, y, w, c, sw=2.6):
    d = f'M{x} {y}'; n = max(1, int(w / 28))
    for _ in range(n): d += ' c4 -9 12 -9 14 0 c2 8 10 8 14 -2'
    return line(d, c, sw, .95)
put('deko_welle1', 'Wellen klein', G_DEC, wave(6, 12, 34, WATER_D) + wave(14, 24, 28, '#fff'), 54, 34, 34, .4)
put('deko_welle2', 'Wellen mittel', G_DEC, wave(4, 8, 60, WATER_D) + wave(14, 19, 50, '#fff') + wave(2, 30, 44, WATER_D), 76, 38, 52, .4)
put('deko_welle3', 'Wellenkamm', G_DEC, line('M6 30 C14 8 36 4 52 20 C40 14 28 18 24 28 C20 24 12 24 6 30 Z', WATER_D, 2.2) + fillp('M6 30 C14 8 36 4 52 20 C40 14 28 18 24 28 C20 24 12 24 6 30 Z', '#d9eef8', .75) + line('M14 20 C22 12 34 10 44 17', '#fff', 2.2, .9), 60, 40, 36, .4)
put('deko_seerose', 'Seerosen', G_DEC, ''.join(
    f'<path d="M{x} {y} L{x + r * math.cos(.5):.1f} {y + r * math.sin(.5) * .55:.1f} A{r} {r * .55} 0 1 1 {x + r * math.cos(-.5):.1f} {y + r * math.sin(-.5) * .55:.1f} Z" fill="#5f9a4a" stroke="{INK}" stroke-width="1.3"/>' for x, y, r in ((18, 26, 13), (40, 20, 10), (36, 34, 8)))
    + ''.join(f'<ellipse cx="{x + math.cos(a) * 3.4:.1f}" cy="{y + math.sin(a) * 2:.1f}" rx="2.8" ry="1.6" fill="#f6c6d6" stroke="{INK}" stroke-width=".7" transform="rotate({math.degrees(a):.0f} {x + math.cos(a) * 3.4:.1f} {y + math.sin(a) * 2:.1f})"/>' for x, y in ((40, 18),) for a in (0, 1.26, 2.5, 3.8, 5.0)) + f'<circle cx="40" cy="18" r="1.8" fill="#f2c94c" stroke="{INK}" stroke-width=".6"/>', 60, 44, 34, .5)
put('deko_strudel', 'Strudel', G_DEC, line('M30 20 C36 20 38 26 32 28 C24 30 18 24 22 16 C28 8 42 10 44 22 C46 34 32 40 20 34 C8 28 10 12 24 6', WATER_D, 2.4) + line('M30 20 C36 20 38 26 32 28 C24 30 18 24 22 16 C28 8 42 10 44 22', '#fff', 1.6, .9), 58, 46, 34, .4)
def fish(x, y, s, a):
    return (f'<g transform="translate({x} {y}) rotate({a}) scale({s})"><path d="M-9 0 C-4 -6 4 -6 9 0 C4 6 -4 6 -9 0 Z M9 0 L15 -5 L15 5 Z" fill="#3e6f93" stroke="{INK}" stroke-width="1.1"/>'
            f'<path d="M-6 0 C-2 -3 3 -3 6 -1" fill="none" stroke="#bfe0f2" stroke-width="1.2"/><circle cx="-5.5" cy="-1" r="1" fill="#fff"/></g>')
put('deko_fischschwarm', 'Fischschwarm', G_DEC, fish(16, 14, 1, -14) + fish(34, 24, .8, -8) + fish(22, 34, .7, -18) + wave(6, 42, 28, '#fff', 2), 60, 48, 36, .5)
put('deko_eisscholle', 'Eisscholle', G_DEC, shape('M6 26 L14 14 L34 10 L52 16 L58 28 L44 38 L20 38 Z', '#eaf5fb', fillp('M34 10 L52 16 L58 28 L44 38 L30 38 Z', '#7fa4c4', .4) + fillp('M14 14 L34 10 L30 16 L18 22 Z', '#fff', .7), 2.2) + line('M20 24 L30 28 L38 24', '#9ab8d4', 1.4, .8) + wave(6, 44, 40, '#fff', 2), 66, 50, 38, .4)

DECOR = ['deko_gras', 'deko_blumen', 'deko_farn', 'deko_pilze', 'deko_baumstamm', 'deko_geroell', 'deko_felsbrocken', 'deko_riffel', 'deko_dornbusch', 'deko_schneewehe', 'deko_funkeln', 'deko_schilf', 'deko_pfuetze', 'deko_welle1', 'deko_welle2', 'deko_welle3', 'deko_seerose', 'deko_strudel', 'deko_fischschwarm', 'deko_eisscholle']

# ================================================================== metadata for the original sprites, manifest
BASE = {  # id: (label, group, min zoom, max zoom)
 'mountain': ('Berg', G_MT, 0, 3), 'range': ('Gebirgskette', G_MT, 0, 1.5), 'hills': ('Hügel', G_MT, 0, 2.5), 'crag': ('Felsmassiv', G_MT, 0, 2.5), 'rock': ('Fels', G_MT, .8, 99),
 'tree': ('Laubbaum', G_NAT, .26, 99), 'pine': ('Nadelbaum (rund)', G_NAT, .26, 99), 'bush': ('Busch', G_NAT, 1.2, 99), 'waves': ('Wellen', 'Hafen und Schiffe', .2, 99),
 'town': ('Dorf (Symbol)', G_LM, 0, 0.8), 'castle': ('Burg', G_LM, 0, 99), 'tower': ('Turm', G_LM, .5, 99), 'walls': ('Stadtmauer (Stück)', G_LM, .8, 99), 'church': ('Kirche', G_LM, 1.0, 99),
 'windmill': ('Windmühle', 'Hütten und Höfe', .8, 99), 'house': ('Haus (einfach)', 'Hütten und Höfe', 1.2, 99), 'cottage': ('Kate', 'Hütten und Höfe', 1.2, 99), 'barn': ('Scheune', 'Hütten und Höfe', 1.2, 99),
 'ship': ('Segelschiff', G_SH, 0, 99), 'serpent': ('Seeschlange', G_DR, 0, 99), 'dragon': ('Grüner Drache', G_DR, 0, 99), 'compass': ('Kompassrose', 'Plätze und Stadtmöbel', 0, 99),
 'dune': ('Düne', G_DE, 0, 2.5), 'palm': ('Palme', G_DE, .26, 99), 'cactus': ('Kaktus', G_DE, .4, 99), 'snowpine': ('Schneetanne (rund)', G_NAT, .26, 99), 'deadtree': ('Toter Baum', G_NAT, .4, 99),
 'swamp': ('Sumpf', G_NAT, .3, 99), 'bridge': ('Brücke', G_SH, .8, 99), 'ruin': ('Ruine', G_LM, .5, 99), 'tent': ('Zelt', 'Hütten und Höfe', .8, 99), 'lighthouse': ('Leuchtturm', G_LM, .3, 99),
}
for k, (label, group, mn, mx) in BASE.items(): META[k] = {'label': label, 'group': group, 'min': mn, 'max': mx}
missing = [k for k in ms.MANIFEST if k not in META]
assert not missing, missing
out = {k: {**ms.MANIFEST[k], **{'label': META[k]['label'], 'group': META[k]['group'], 'min': META[k]['min'], 'max': META[k]['max']}} for k in ms.MANIFEST}
json.dump(out, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'sprites.json'), 'w'), indent=1, ensure_ascii=False)
print(len(out), 'sprites written')
