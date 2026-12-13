"""High-detail vector look (own work, CC0): wraps every sprite drawing (which already carries its own volume shading and textures from tools/make_sprites.py) in a shared filter
that adds fine paper grain and a faint contact shadow. Usage: python3 tools/enhance_svgs.py <plain-svg-dir> <out-dir>"""
import os, re, sys
SRC, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
FILTER = ('<defs><filter id="hd" x="-6%" y="-6%" width="112%" height="112%" color-interpolation-filters="sRGB">'
  '<feTurbulence type="fractalNoise" baseFrequency="0.55" numOctaves="3" seed="7" result="n"/>'
  '<feColorMatrix in="n" type="matrix" values="0 0 0 0 .22  0 0 0 0 .14  0 0 0 0 .07  0 0 0 -.5 .26" result="grain"/>'
  '<feComposite in="grain" in2="SourceAlpha" operator="in" result="g"/>'
  '<feTurbulence type="fractalNoise" baseFrequency="0.032" numOctaves="3" seed="3" result="m"/>'
  '<feColorMatrix in="m" type="matrix" values="0 0 0 0 .1  0 0 0 0 .06  0 0 0 0 .02  0 0 0 -1.1 .52" result="mot"/>'
  '<feComposite in="mot" in2="SourceAlpha" operator="in" result="mo"/>'
  '<feGaussianBlur in="SourceAlpha" stdDeviation="2.4" result="b"/>'
  '<feSpecularLighting in="b" surfaceScale="3.4" specularConstant=".7" specularExponent="16" lighting-color="#fff4d2" result="sp"><feDistantLight azimuth="235" elevation="50"/></feSpecularLighting>'
  '<feComposite in="sp" in2="SourceAlpha" operator="in" result="sp2"/>'
  '<feGaussianBlur in="SourceAlpha" stdDeviation="2.2" result="sb"/><feOffset in="sb" dx="1.5" dy="2.5" result="so"/>'
  '<feFlood flood-color="#3a2a1d" flood-opacity=".28"/><feComposite in2="so" operator="in" result="sh"/>'
  '<feMerge><feMergeNode in="sh"/><feMergeNode in="SourceGraphic"/><feMergeNode in="mo"/><feMergeNode in="g"/></feMerge></filter></defs>')
n = 0
for f in sorted(os.listdir(SRC)):
    if not f.endswith('.svg'): continue
    t = open(os.path.join(SRC, f)).read(); i = t.index('>') + 1
    if f.startswith('deko_'): open(os.path.join(OUT, f), 'w').write(t); n += 1; continue      # ornaments: plain art, no drop shadow (they lie on the ground)
    open(os.path.join(OUT, f), 'w').write(t[:i] + FILTER + '<g filter="url(#hd)">' + t[i:t.rindex('</svg>')] + '</g></svg>'); n += 1
print('enhanced', n)
