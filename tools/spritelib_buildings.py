"""Parametric buildings in the shared hand-inked style (own work, CC0).
One front-elevation generator, many looks: wall material, roof form, storeys, openings and props are parameters."""
import math
from make_sprites import (shape, line, fillp, shadow, INK, WOOD, WOOD_D, STONE, STONE_D, STONE_L, ROOF, ROOF_D, ROOF_L,
                          CREAM, CREAM_D, THATCH, THATCH_D, THATCH_L, SNOW, LEAF, LEAF_D, LEAF_L)

WALL = {'plaster': '#f3e4bd', 'stone': '#c4b8a3', 'brick': '#cf8566', 'wood': '#b98a55', 'adobe': '#ead19c', 'log': '#a9703c',
        'white': '#efece2', 'dark': '#8d8576', 'elf': '#efe6c8', 'blue': '#a9bfd0', 'sand': '#e2c487', 'dstone': '#9a917f', 'ochre': '#e0b36a', 'rose': '#e9c4b0'}
ROOFS = {'red': (ROOF, ROOF_D, ROOF_L), 'slate': ('#6f7f88', '#41525a', '#a8bbc4'), 'brown': ('#8b5a3a', '#5b3a24', '#c08a5c'), 'green': ('#4f8a5a', '#2f6146', '#86bd86'),
         'blue': ('#4a6fa5', '#2f4a78', '#86a8d6'), 'thatch': (THATCH, THATCH_D, THATCH_L), 'purple': ('#7a4f9a', '#523370', '#b48ad4'), 'copper': ('#5fa08e', '#3a7364', '#9ad4c0'),
         'turf': ('#7fae5a', '#527b3a', '#b4dc86'), 'sand': ('#e4b36e', '#b8844a', '#f6d49a'), 'wood': ('#a8743e', '#744a24', '#d29a5c'), 'gold': ('#e0b13c', '#a87b1e', '#f6dc7a'),
         'white': ('#e9eef2', '#aab8c4', '#ffffff'), 'leaf': ('#6fae58', '#3f7c3a', '#b4e08a'), 'orange': ('#d9803a', '#a1521f', '#f4b068'), 'black': ('#4a4650', '#2a2630', '#7e7888')}

def wall_deco(kind, x0, y0, x1, y1):
    w, h, s = x1 - x0, y1 - y0, ''
    if kind == 'plaster':
        n = max(1, int(w // 22))
        s += line(f'M{x0} {y0+h*.42} L{x1} {y0+h*.42}', WOOD, 2.4, .9)
        for k in range(n + 1): vx = x0 + k * w / n; s += line(f'M{vx} {y0} L{vx} {y1}', WOOD, 2.4, .9)
        s += line(f'M{x0+w/n} {y0+h*.42} L{x0+2*w/n} {y1}', WOOD, 2, .55) if n > 1 else ''
    elif kind in ('stone', 'dark', 'dstone', 'white', 'blue'):
        for j in range(1, int(h // 9) + 1):
            yy = y0 + j * 9; s += line(f'M{x0} {yy} C{x0+w*.3} {yy+1.4} {x0+w*.7} {yy-1.4} {x1} {yy}', INK, 1.1, .38)
            for i in range(int(w // 14) + 1): xx = x0 + 7 * (j % 2) + i * 14; s += line(f'M{xx} {yy-9} L{xx} {yy}', INK, 1, .3) if x0 < xx < x1 else ''
    elif kind == 'brick':
        for j in range(1, int(h // 6) + 1):
            yy = y0 + j * 6; s += line(f'M{x0} {yy} L{x1} {yy}', '#8e4a34', 1, .55)
            for i in range(int(w // 10) + 1): xx = x0 + 5 * (j % 2) + i * 10; s += line(f'M{xx} {yy-6} L{xx} {yy}', '#8e4a34', 1, .45) if x0 < xx < x1 else ''
    elif kind in ('wood',):
        for i in range(1, int(w // 7) + 1): s += line(f'M{x0+i*7} {y0} L{x0+i*7} {y1}', '#7a5530', 1.3, .6)
    elif kind == 'log':
        for j in range(0, int(h // 7) + 1):
            yy = y0 + 3.5 + j * 7; s += line(f'M{x0} {yy} L{x1} {yy}', '#6b4423', 1.4, .75) + f'<circle cx="{x0}" cy="{yy}" r="3" fill="#c28a50" stroke="{INK}" stroke-width="1.2"/><circle cx="{x1}" cy="{yy}" r="3" fill="#c28a50" stroke="{INK}" stroke-width="1.2"/>'
    elif kind in ('adobe', 'sand', 'ochre', 'rose'):
        s += line(f'M{x0+w*.2} {y0+4} C{x0+w*.25} {y0+h*.3} {x0+w*.15} {y0+h*.5} {x0+w*.22} {y0+h*.7}', INK, 1.1, .25)
        s += line(f'M{x0+w*.7} {y0+h*.2} C{x0+w*.74} {y0+h*.4} {x0+w*.66} {y0+h*.6} {x0+w*.72} {y0+h*.8}', INK, 1.1, .22)
        s += line(f'M{x0} {y1-4} C{x0+w*.3} {y1-1} {x0+w*.7} {y1-6} {x1} {y1-3}', INK, 1, .25)
    elif kind == 'elf':
        for i in range(3): s += line(f'M{x0+4} {y1-3-i*9} C{x0+w*.3} {y1-14-i*9} {x0+w*.6} {y1+4-i*9} {x1-4} {y1-10-i*9}', '#9bb87a', 1.6, .7)
    return s

def sym(kind, cx, cy, s=1.0):
    """Little pictogram for hanging shop signs, drawn in a ~16 px box around (cx, cy)."""
    g = lambda d, fill, sw=1.4: f'<path d="{d}" fill="{fill}" stroke="{INK}" stroke-width="{sw}" stroke-linejoin="round"/>'
    o = f'<g transform="translate({cx} {cy}) scale({s})">'
    if kind == 'star': o += g('M0 -8 L2.4 -2.6 L8 -2.2 L3.6 1.6 L5 7.4 L0 4.2 L-5 7.4 L-3.6 1.6 L-8 -2.2 L-2.4 -2.6 Z', '#f6d24a')
    elif kind == 'potion': o += g('M-2 -8 L2 -8 L2 -3 C8 0 8 8 0 8 C-8 8 -8 0 -2 -3 Z', '#8a5ac8') + line('M-3 -8 L3 -8', INK, 1.6) + fillp('M-4 3 C-2 5 2 5 4 3 C4 7 -4 7 -4 3 Z', '#d9b4ff', .8)
    elif kind == 'anvil': o += g('M-8 -3 L6 -3 C8 -3 8 0 5 1 L3 1 L3 3 L6 6 L-6 6 L-3 3 L-3 1 C-6 1 -8 -1 -8 -3 Z', '#5a5f66')
    elif kind == 'mug': o += g('M-5 -5 L4 -5 L3 6 L-4 6 Z', '#e0b13c') + line('M4 -2 C9 -2 9 3 3 3', INK, 1.6) + fillp('M-5 -5 C-3 -9 3 -9 4 -5 Z', '#fbf8ef')
    elif kind == 'bread': o += g('M-8 2 C-8 -6 8 -6 8 2 C8 6 -8 6 -8 2 Z', '#d9a04a') + line('M-4 -2 L-2 2 M0 -3 L2 1 M4 -2 L5 1', INK, 1.1, .7)
    elif kind == 'book': o += g('M-7 -6 L6 -6 L6 6 L-7 6 Z', '#8e3a2b') + line('M-5 -6 L-5 6', '#f3e4bd', 1.2) + line('M-2 -2 L3 -2 M-2 1 L3 1', '#f3e4bd', 1.1)
    elif kind == 'scissors': o += line('M-6 6 L5 -6 M6 6 L-5 -6', '#5a5f66', 2.2) + f'<circle cx="-5" cy="6" r="2" fill="none" stroke="{INK}" stroke-width="1.4"/><circle cx="5" cy="6" r="2" fill="none" stroke="{INK}" stroke-width="1.4"/>'
    elif kind == 'coin': o += f'<circle r="7" fill="#f6d24a" stroke="{INK}" stroke-width="1.5"/>' + line('M0 -4 L0 4 M-2.4 -2 C0 -4 3 -3 2.4 -1 C1 1 -2 0 -2.4 2 C-2 4 1 4 2.4 2', INK, 1.1)
    elif kind == 'herb': o += line('M0 8 C0 2 0 -2 0 -8', '#3f7c3a', 1.6) + g('M0 -2 C-8 -4 -8 -9 0 -8 Z', LEAF) + g('M0 2 C8 0 8 -5 0 -4 Z', LEAF) + g('M0 5 C-7 4 -7 0 0 0 Z', LEAF_L)
    elif kind == 'cross': o += g('M-2.5 -8 L2.5 -8 L2.5 -2.5 L8 -2.5 L8 2.5 L2.5 2.5 L2.5 8 L-2.5 8 L-2.5 2.5 L-8 2.5 L-8 -2.5 L-2.5 -2.5 Z', '#d9483b')
    elif kind == 'horseshoe': o += line('M-5 7 C-9 -4 -4 -9 0 -9 C4 -9 9 -4 5 7', '#6c7078', 3.4) + line('M-5 7 C-9 -4 -4 -9 0 -9 C4 -9 9 -4 5 7', '#a6abb3', 1.4)
    elif kind == 'shield': o += g('M-6 -7 L6 -7 L6 0 C6 5 2 7 0 8 C-2 7 -6 5 -6 0 Z', '#4a6fa5') + line('M0 -7 L0 8 M-6 -1 L6 -1', '#f3e4bd', 1.4)
    elif kind == 'key': o += f'<circle cx="-4" cy="-3" r="3.4" fill="none" stroke="{INK}" stroke-width="1.8"/>' + line('M-1.5 -1 L7 7 M4 4 L6 2 M6 6 L8 4', INK, 1.8)
    elif kind == 'sword': o += line('M-6 6 L6 -6', '#cfd5da', 3) + line('M-6 6 L6 -6', INK, 1) + line('M-7 1 L-1 7', INK, 2.4) + line('M-8 8 L-5 5', WOOD_D, 2.4)
    elif kind == 'hammer': o += line('M-5 7 L3 -3', WOOD, 2.6) + g('M-1 -8 L8 -3 L5 2 L-4 -3 Z', '#6c7078')
    elif kind == 'fish': o += g('M-8 0 C-3 -7 4 -6 7 0 C4 6 -3 7 -8 0 Z', '#7fb4d0') + g('M7 0 L11 -4 L11 4 Z', '#7fb4d0') + f'<circle cx="-4" cy="-1" r="1.1" fill="{INK}"/>'
    elif kind == 'hat': o += g('M-8 5 C-3 3 3 3 8 5 C4 7 -4 7 -8 5 Z', '#5a3a8a') + g('M-4 4 L-1 -8 C0 -9 2 -8 2 -6 L4 4 Z', '#6a46a0') + f'<path d="M-3.4 1 L3.8 1" stroke="#f6d24a" stroke-width="1.6"/>'
    elif kind == 'wheel': o += f'<circle r="7" fill="none" stroke="{WOOD_D}" stroke-width="2.4"/>' + line('M-7 0 L7 0 M0 -7 L0 7 M-5 -5 L5 5 M5 -5 L-5 5', WOOD_D, 1.3)
    elif kind == 'fruit': o += f'<circle cx="-2" cy="1" r="5" fill="#d9483b" stroke="{INK}" stroke-width="1.4"/><circle cx="4" cy="2" r="4" fill="#f4a63a" stroke="{INK}" stroke-width="1.4"/>' + line('M-2 -4 L-1 -7', INK, 1.4)
    elif kind == 'bow': o += line('M-4 -8 C8 -4 8 4 -4 8', WOOD, 2.4) + line('M-4 -8 L-4 8', INK, 1) + line('M-7 0 L8 0', INK, 1.1)
    elif kind == 'skull': o += g('M-6 0 C-6 -8 6 -8 6 0 C6 3 4 4 3 5 L3 7 L-3 7 L-3 5 C-4 4 -6 3 -6 0 Z', '#f3efe2') + f'<circle cx="-2.4" cy="-1" r="1.6" fill="{INK}"/><circle cx="2.4" cy="-1" r="1.6" fill="{INK}"/>'
    elif kind == 'ham': o += g('M-7 -3 C-7 -9 3 -9 5 -3 C7 2 3 6 -2 6 C-6 6 -7 2 -7 -3 Z', '#d9786a') + f'<circle cx="6" cy="2" r="2.4" fill="#f3efe2" stroke="{INK}" stroke-width="1.2"/>'
    elif kind == 'tooth': o += g('M-5 -6 C-8 2 -4 8 -2 8 L0 2 L2 8 C4 8 8 2 5 -6 Z', '#f3efe2')
    elif kind == 'feather': o += g('M-6 7 C-8 -4 2 -9 8 -8 C8 -2 4 6 -6 7 Z', '#7fb4d0') + line('M-6 7 L5 -6', INK, 1.2)
    elif kind == 'moon': o += g('M2 -8 C-6 -6 -6 6 2 8 C-2 4 -2 -4 2 -8 Z', '#f6d24a') + g('M5 -4 L6 -2 L8 -2 L6.4 -.6 L7 2 L5 .6 L3 2 L3.6 -.6 L2 -2 L4 -2 Z', '#f6d24a', 1)
    return o + '</g>'

def flame(cx, cy, s=1.0):
    return (f'<g transform="translate({cx} {cy}) scale({s})"><path d="M0 -10 C6 -4 8 2 4 8 C0 10 -6 8 -6 2 C-6 -2 -2 -4 0 -10 Z" fill="#f08a3a" stroke="{INK}" stroke-width="1.3"/>'
            f'<path d="M0 -3 C3 0 4 4 1 7 C-2 7 -3 3 0 -3 Z" fill="#ffe27a"/></g>')

def _rtex(cols):
    if cols[0] == THATCH: return 'thatch'
    if cols[0] in (ROOFS['wood'][0],): return 'planks'
    if cols[0] in (ROOFS['turf'][0], ROOFS['leaf'][0]): return None
    return 'tiles'
def _wtex(k): return {'stone': 'stone', 'dstone': 'stone', 'brick': 'brick', 'wood': 'planks', 'log': 'planks', 'dark': 'stone', 'white': None}.get(k)

def roof_shape(kind, xl, xr, ye, rh, cols, snow=False):
    c, cd, cl = cols; xm = (xl + xr) / 2; w = xr - xl
    if kind == 'gable':
        d = (f'M{xl} {ye} C{xl+w*.17} {ye-rh*.35} {xm-w*.17} {ye-rh*.8} {xm} {ye-rh} C{xm+w*.17} {ye-rh*.8} {xr-w*.17} {ye-rh*.35} {xr} {ye} C{xm+w*.2} {ye+3} {xm-w*.2} {ye+3} {xl} {ye} Z')
        sh = fillp(f'M{xm} {ye-rh} C{xm+w*.17} {ye-rh*.8} {xr-w*.17} {ye-rh*.35} {xr+3} {ye} L{xm} {ye+3} Z', cd, .6)
        for k in range(1, 4):
            t = k / 4.4; lx = xl + w * .5 * (1 - (1 - t) * 1.0) * 0 + (xm - xl) * t * .92; sh += line(f'M{lx+3} {ye-rh*t} C{xm-w*.1} {ye-rh*t+3} {xm+w*.1} {ye-rh*t+3} {xr-(lx-xl)-3} {ye-rh*t}', cd, 1.2, .5)
        sh += line(f'M{xl+w*.12} {ye-rh*.2} C{xl+w*.2} {ye-rh*.5} {xm-w*.2} {ye-rh*.8} {xm-3} {ye-rh+4}', cl, 2.6, .8)
        out = shape(d, c, sh, 3, tex=_rtex(cols))
        if snow: out += shape(f'M{xl+w*.1} {ye-rh*.38} C{xm-w*.2} {ye-rh*.9} {xm-6} {ye-rh+2} {xm} {ye-rh} C{xm+6} {ye-rh+2} {xr-w*.2} {ye-rh*.9} {xr-w*.1} {ye-rh*.38} C{xr-w*.2} {ye-rh*.3} {xm+w*.1} {ye-rh*.6} {xm} {ye-rh*.5} C{xm-w*.1} {ye-rh*.6} {xl+w*.2} {ye-rh*.3} {xl+w*.1} {ye-rh*.38} Z', SNOW, '', 1.8)
        return out
    if kind == 'hip':
        rw = w * .2
        d = f'M{xl} {ye} C{xl+w*.1} {ye-rh*.5} {xm-rw-w*.06} {ye-rh*.9} {xm-rw} {ye-rh} L{xm+rw} {ye-rh} C{xm+rw+w*.06} {ye-rh*.9} {xr-w*.1} {ye-rh*.5} {xr} {ye} C{xm+w*.2} {ye+3} {xm-w*.2} {ye+3} {xl} {ye} Z'
        sh = fillp(f'M{xm+rw} {ye-rh} C{xm+rw+w*.06} {ye-rh*.9} {xr-w*.1} {ye-rh*.5} {xr+3} {ye} L{xm+rw*.4} {ye+3} Z', cd, .55) + line(f'M{xl+w*.1} {ye-rh*.2} C{xl+w*.2} {ye-rh*.55} {xm-rw-4} {ye-rh*.85} {xm-rw+3} {ye-rh+4}', cl, 2.6, .8)
        for k in range(1, 4): sh += line(f'M{xl+w*.06+k*w*.03} {ye-rh*k/4.2} C{xm-w*.1} {ye-rh*k/4.2+3} {xm+w*.1} {ye-rh*k/4.2+3} {xr-w*.06-k*w*.03} {ye-rh*k/4.2}', cd, 1.2, .5)
        return shape(d, c, sh, 3, tex=_rtex(cols))
    if kind == 'cone':
        d = f'M{xl} {ye} C{xl+w*.1} {ye-rh*.4} {xm-w*.05} {ye-rh*.8} {xm} {ye-rh} C{xm+w*.05} {ye-rh*.8} {xr-w*.1} {ye-rh*.4} {xr} {ye} C{xm+w*.2} {ye+4} {xm-w*.2} {ye+4} {xl} {ye} Z'
        sh = fillp(f'M{xm} {ye-rh} C{xm+w*.05} {ye-rh*.8} {xr-w*.1} {ye-rh*.4} {xr+3} {ye} L{xm} {ye+4} Z', cd, .6) + line(f'M{xm-w*.2} {ye-rh*.15} C{xm-w*.15} {ye-rh*.4} {xm-w*.06} {ye-rh*.65} {xm-2} {ye-rh*.9}', cl, 2.4, .8)
        for k in (.3, .55, .78): sh += line(f'M{xm-w*(.5-k*.5)*.95} {ye-rh*k} C{xm-w*.1} {ye-rh*k+3} {xm+w*.1} {ye-rh*k+3} {xm+w*(.5-k*.5)*.95} {ye-rh*k}', cd, 1.1, .45)
        return shape(d, c, sh, 3, tex=_rtex(cols))
    if kind == 'dome':
        r = w / 2
        d = (f'M{xl} {ye} C{xl-r*.25} {ye-rh*.4} {xm-r*.5} {ye-rh*.62} {xm-r*.12} {ye-rh*.8} C{xm-r*.05} {ye-rh*.88} {xm-r*.03} {ye-rh*.94} {xm} {ye-rh} '
             f'C{xm+r*.03} {ye-rh*.94} {xm+r*.05} {ye-rh*.88} {xm+r*.12} {ye-rh*.8} C{xm+r*.5} {ye-rh*.62} {xr+r*.25} {ye-rh*.4} {xr} {ye} C{xm+r*.4} {ye+4} {xm-r*.4} {ye+4} {xl} {ye} Z')
        sh = fillp(f'M{xm} {ye-rh} C{xm+r*.3} {ye-rh*.7} {xr+r*.25} {ye-rh*.4} {xr+3} {ye} L{xm} {ye+4} Z', cd, .55) + line(f'M{xm-r*.5} {ye-rh*.3} C{xm-r*.45} {ye-rh*.5} {xm-r*.3} {ye-rh*.62} {xm-r*.12} {ye-rh*.74}', cl, 2.6, .85)
        sh += line(f'M{xm} {ye-rh*.9} L{xm} {ye}', cd, 1.1, .45) + line(f'M{xm-r*.5} {ye-rh*.5} C{xm-r*.4} {ye-rh*.2} {xm-r*.3} {ye-rh*.1} {xm-r*.2} {ye}', cd, 1.1, .4) + line(f'M{xm+r*.5} {ye-rh*.5} C{xm+r*.4} {ye-rh*.2} {xm+r*.3} {ye-rh*.1} {xm+r*.2} {ye}', cd, 1.1, .4)
        return shape(d, c, sh, 3, tex=_rtex(cols)) + line(f'M{xm} {ye-rh} L{xm} {ye-rh-9}', INK, 2) + f'<circle cx="{xm}" cy="{ye-rh-10}" r="2.4" fill="#f6d24a" stroke="{INK}" stroke-width="1.2"/>'
    if kind == 'flat':
        d = f'M{xl} {ye} L{xl} {ye-rh} L{xl+w*.12} {ye-rh} L{xl+w*.12} {ye-rh-3} L{xl+w*.26} {ye-rh-3} L{xl+w*.26} {ye-rh} L{xr-w*.26} {ye-rh} L{xr-w*.26} {ye-rh-3} L{xr-w*.12} {ye-rh-3} L{xr-w*.12} {ye-rh} L{xr} {ye-rh} L{xr} {ye} C{xm+w*.2} {ye+2} {xm-w*.2} {ye+2} {xl} {ye} Z'
        return shape(d, c, fillp(f'M{xm+w*.2} {ye-rh-3} L{xr+2} {ye-rh-3} L{xr+2} {ye+2} L{xm+w*.2} {ye+2} Z', cd, .4) + line(f'M{xl+2} {ye-rh*.4} L{xr-2} {ye-rh*.4}', cd, 1.2, .5), 2.8)
    if kind == 'turf':
        out = roof_shape('gable', xl, xr, ye, rh, ROOFS['turf'])
        out += ''.join(f'<path d="M{xl+w*i/8.0} {ye+1} c1 -4 3 -4 4 0" fill="none" stroke="#3f6a2c" stroke-width="1.6"/>' for i in range(0, 9))
        return out
    return ''

def building(W=60, sh=30, stories=1, wall='plaster', roof='gable', rcol='red', rh=None, oh=7, doorx=.5, door='arch', wins=2, chim=1, props=(), sign=None, snow=False,
             jetty=4, glow=False, awning=None, upper_wall=None, base=None, smoke=True, door_col=None, extra_top='', roof_w=None):
    """Returns (svg_body, width, height) of one building in a local box; origin top-left, baseline at the bottom."""
    cols = ROOFS[rcol]; rh = rh if rh is not None else {'gable': W * .68, 'hip': W * .5, 'cone': W * 1.0, 'dome': W * .85, 'flat': 5, 'turf': W * .45}[roof]
    top_pad = 22 + (14 if chim else 0)
    H_walls = sh * stories
    Hroof = rh + (10 if roof == 'dome' else 0)
    height = Hroof + H_walls + top_pad + 14
    yb = height - 12                            # baseline (ground line)
    x0 = jetty * (stories - 1) if stories > 1 else 0; xs0, xs1 = 0, W
    total_w = W + 2 * jetty * (stories - 1) + 2 * oh
    ox = oh + (jetty * (stories - 1))           # x offset of the ground storey
    body = shadow(total_w / 2, yb + 5, total_w * .46, 5, .2)
    # chimney behind roof
    ye = yb - H_walls
    if chim:
        cx = ox + W * (.7 if doorx < .6 else .25)
        ch = shape(f'M{cx} {ye-rh*.35+4} L{cx+9} {ye-rh*.35+4} L{cx+9} {ye-rh-chim*8} L{cx} {ye-rh-chim*8} Z', STONE if wall not in ('adobe', 'sand') else '#e0b36a', line(f'M{cx} {ye-rh-chim*8+6} L{cx+9} {ye-rh-chim*8+6}', INK, 1.1, .5) + fillp(f'M{cx+5} {ye-rh-chim*8} L{cx+10} {ye-rh-chim*8} L{cx+10} {ye-rh*.35+4} L{cx+5} {ye-rh*.35+4} Z', '#000', .17), 2.2)
        body += ch
        if smoke: body += line(f'M{cx+4.5} {ye-rh-chim*8-3} C{cx-2} {ye-rh-chim*8-10} {cx+10} {ye-rh-chim*8-16} {cx+3} {ye-rh-chim*8-24}', '#9a948a', 3, .6)
    # storeys, top storey first drawn last so the jettied ones overlap
    ws = []
    for i in range(stories):
        j = jetty * i; xa = ox - j + (0); xb = ox + W + j; ya = yb - (i + 1) * sh; yz = yb - i * sh
        wk = wall if (i == 0 or not upper_wall) else upper_wall
        deco = wall_deco(wk, xa, ya, xb, yz) + fillp(f'M{xa+(xb-xa)*.7} {ya} L{xb+2} {ya} L{xb+2} {yz+3} L{xa+(xb-xa)*.7} {yz+3} Z', '#000', .14)
        d = f'M{xa} {ya} L{xb} {ya} L{xb} {yz} C{xa+(xb-xa)*.7} {yz+3} {xa+(xb-xa)*.3} {yz+3} {xa} {yz} Z'
        ws.append((i, xa, xb, ya, yz, shape(d, WALL[wk], deco, 2.8, tex=_wtex(wk))))
    for i, xa, xb, ya, yz, s in ws: body += s
    # base course
    if base: body += fillp(f'M{ox-1} {yb-6} L{ox+W+1} {yb-6} L{ox+W+1} {yb+1} L{ox-1} {yb+1} Z', base, .9)
    # windows
    for i, xa, xb, ya, yz, s in ws:
        n = wins if i else max(wins - (1 if door else 0), 0)
        span = xb - xa
        for k in range(n):
            wx = xa + span * (k + 1) / (n + 1) + (span * .13 if (i == 0 and door and n >= 1) else 0) * (1 if k >= n / 2 else -1) * 0
            if i == 0 and door: wx = xa + span * ((k + .5) / max(n, 1)) * (.42 if doorx > .5 else .42) + (0 if doorx > .5 else span * .58)
            wy = ya + sh * .22; ww = 8 + (sh > 34) * 2; wh = sh * .42
            fillc = '#f2cf7a' if glow else '#a9d3e8'
            body += shape(f'M{wx-ww/2} {wy+wh} L{wx-ww/2} {wy+3} C{wx-ww/2} {wy-2} {wx+ww/2} {wy-2} {wx+ww/2} {wy+3} L{wx+ww/2} {wy+wh} Z', fillc, line(f'M{wx} {wy} L{wx} {wy+wh} M{wx-ww/2} {wy+wh*.5} L{wx+ww/2} {wy+wh*.5}', INK, 1, .7), 1.8)
            body += fillp(f'M{wx-ww/2-2} {wy+wh+1} L{wx+ww/2+2} {wy+wh+1} L{wx+ww/2+2} {wy+wh+3.4} L{wx-ww/2-2} {wy+wh+3.4} Z', WOOD, .95)
    # door
    if door:
        dw = 11 if sh < 36 else 13; dh = min(sh * .78, 26); dx = ox + W * doorx
        dc = door_col or WOOD
        body += shape(f'M{dx-dw/2} {yb} L{dx-dw/2} {yb-dh+5} C{dx-dw/2} {yb-dh-2} {dx+dw/2} {yb-dh-2} {dx+dw/2} {yb-dh+5} L{dx+dw/2} {yb} Z', dc,
                      line(f'M{dx} {yb-dh} L{dx} {yb}', WOOD_D, 1.2) + f'<circle cx="{dx+dw*.25}" cy="{yb-dh*.4}" r="1.1" fill="#f6d24a"/>', 2.2)
        if door == 'stone': body += line(f'M{dx-dw/2-3} {yb} L{dx-dw/2-3} {yb-dh+3} C{dx-dw/2-3} {yb-dh-5} {dx+dw/2+3} {yb-dh-5} {dx+dw/2+3} {yb-dh+3} L{dx+dw/2+3} {yb}', INK, 2.4, .8)
    if awning:
        a1, a2 = awning; ay = yb - H_walls / stories * .98 + 4; ax = ox + 2; aw = W - 4
        stripes = ''.join(fillp(f'M{ax+k*aw/6} {ay} L{ax+(k+1)*aw/6} {ay} L{ax+(k+1)*aw/6+1} {ay+9} C{ax+(k+.5)*aw/6} {ay+12} {ax+k*aw/6} {ay+9} {ax+k*aw/6-1} {ay+9} Z', a1 if k % 2 == 0 else a2) for k in range(6))
        body += f'<g>{stripes}</g>' + line(f'M{ax} {ay} L{ax+aw} {ay}', INK, 2) + line(f'M{ax-1} {ay+9} C{ax+aw*.3} {ay+12} {ax+aw*.7} {ay+12} {ax+aw+1} {ay+9}', INK, 1.4, .8)
    # roof
    xl, xr = ox - jetty * (stories - 1) - oh, ox + W + jetty * (stories - 1) + oh
    if roof_w: xl, xr = ox - roof_w, ox + W + roof_w
    body += roof_shape(roof, xl, xr, ye + 2, rh, cols, snow)
    body += extra_top
    # props & signs
    for p in props:
        if p == 'barrel': bx = ox + W + 4; body += shape(f'M{bx-5} {yb-12} C{bx-8} {yb-6} {bx-5} {yb} {bx-4} {yb} L{bx+4} {yb} C{bx+5} {yb} {bx+8} {yb-6} {bx+5} {yb-12} Z', WOOD, line(f'M{bx-6} {yb-8} L{bx+6} {yb-8} M{bx-6} {yb-3} L{bx+6} {yb-3}', INK, 1.3, .7), 1.8)
        elif p == 'crate': bx = ox - 8; body += shape(f'M{bx-5} {yb-9} L{bx+5} {yb-9} L{bx+5} {yb} L{bx-5} {yb} Z', '#b98a55', line(f'M{bx-5} {yb-9} L{bx+5} {yb} M{bx+5} {yb-9} L{bx-5} {yb}', INK, 1, .6), 1.8)
        elif p == 'anvil': bx = ox + W + 5; body += shape(f'M{bx-7} {yb-8} L{bx+5} {yb-8} C{bx+8} {yb-8} {bx+8} {yb-5} {bx+5} {yb-4} L{bx+3} {yb-4} L{bx+3} {yb-2} L{bx+6} {yb} L{bx-6} {yb} L{bx-3} {yb-2} L{bx-3} {yb-4} C{bx-6} {yb-4} {bx-8} {yb-6} {bx-7} {yb-8} Z', '#5a5f66', '', 1.8)
        elif p == 'cauldron': bx = ox + W + 5; body += shape(f'M{bx-7} {yb-9} L{bx+7} {yb-9} C{bx+9} {yb-3} {bx+5} {yb} {bx} {yb} C{bx-5} {yb} {bx-9} {yb-3} {bx-7} {yb-9} Z', '#3b3f46', '', 1.8) + f'<ellipse cx="{bx}" cy="{yb-9}" rx="7" ry="2.2" fill="#7ad06a" stroke="{INK}" stroke-width="1.3"/>'
        elif p == 'lantern': bx = ox + W * doorx + 12; body += line(f'M{bx} {yb-sh*.8} L{bx} {yb-sh*.8+5}', INK, 1.4) + shape(f'M{bx-2.6} {yb-sh*.8+5} L{bx+2.6} {yb-sh*.8+5} L{bx+2.6} {yb-sh*.8+11} L{bx-2.6} {yb-sh*.8+11} Z', '#f6d24a', '', 1.3)
        elif p == 'banner': bx = ox + W + 2; body += line(f'M{bx} {yb-sh*stories+4} L{bx} {yb-sh*stories+30}', INK, 1.6) + shape(f'M{bx} {yb-sh*stories+6} L{bx+10} {yb-sh*stories+6} L{bx+10} {yb-sh*stories+24} L{bx+5} {yb-sh*stories+20} L{bx} {yb-sh*stories+24} Z', '#c0392b', '', 1.5)
        elif p == 'bench': bx = ox - 4; body += fillp(f'M{bx-9} {yb-4} L{bx+3} {yb-4} L{bx+3} {yb-2} L{bx-9} {yb-2} Z', WOOD, 1) + line(f'M{bx-7} {yb-2} L{bx-7} {yb} M{bx+1} {yb-2} L{bx+1} {yb}', INK, 1.4)
        elif p == 'hay': bx = ox + W + 5; body += shape(f'M{bx-8} {yb} C{bx-8} {yb-11} {bx+8} {yb-11} {bx+8} {yb} Z', THATCH, line(f'M{bx-4} {yb-3} L{bx+4} {yb-8}', THATCH_D, 1.2), 1.8)
        elif p == 'stairs': bx = ox + W * doorx - 9; body += ''.join(shape(f'M{bx-4*k} {yb-3*(k+1)} L{bx+18+4*k} {yb-3*(k+1)} L{bx+18+4*k} {yb-3*k} L{bx-4*k} {yb-3*k} Z', STONE_L, '', 1.4) for k in (0, 1))
        elif p == 'bush': bx = ox - 6; body += shape(f'M{bx-7} {yb} C{bx-9} {yb-8} {bx-2} {yb-12} {bx+2} {yb-9} C{bx+8} {yb-11} {bx+10} {yb-3} {bx+7} {yb} Z', LEAF, '', 1.8)
        elif p == 'fence': body += line(f'M{ox-14} {yb-3} L{ox-2} {yb-3} M{ox-12} {yb-7} L{ox-12} {yb} M{ox-8} {yb-7} L{ox-8} {yb} M{ox-4} {yb-7} L{ox-4} {yb}', WOOD_D, 1.8)
        elif p == 'smoke2': pass
    if sign:
        sx = ox + W * (doorx + (.28 if doorx < .6 else -.28)); sy = yb - sh * .66
        body += line(f'M{sx-9} {sy-6} L{sx+9} {sy-6}', INK, 2) + line(f'M{sx-7} {sy-6} L{sx-7} {sy-2} M{sx+7} {sy-6} L{sx+7} {sy-2}', INK, 1.2) + shape(f'M{sx-10} {sy-2} L{sx+10} {sy-2} L{sx+10} {sy+16} C{sx+4} {sy+18} {sx-4} {sy+18} {sx-10} {sy+16} Z', '#f3e4bd', '', 2) + sym(sign, sx, sy+7, .8)
    return body, total_w + (6 if 'barrel' in props or 'anvil' in props or 'cauldron' in props or 'hay' in props else 0), height
