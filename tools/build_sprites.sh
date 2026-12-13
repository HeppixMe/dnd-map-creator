#!/bin/sh
# Rebuilds all sprites: vector drawings (tools/_svg) -> 2x raster (tools/_hires) -> pixel art PNGs in public/sprites.
# Needs Python 3 with Pillow and node with playwright (npm i --no-save playwright).
set -e
cd "$(dirname "$0")/.."
rm -rf tools/_svg tools/_hires public/sprites; mkdir -p public/sprites
python3 tools/make_sprites_ext.py
node tools/rasterize_svgs.cjs tools/_svg tools/_hires
PIXEL_F=${PIXEL_F:-2.4} PIXEL_COLORS=${PIXEL_COLORS:-96} python3 tools/pixelize.py tools/_hires public/sprites
