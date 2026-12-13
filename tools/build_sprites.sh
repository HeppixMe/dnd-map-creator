#!/bin/sh
# Rebuilds all sprites in both looks:
#   vector drawings (tools/_svg) -> public/sprites/vector/*.svg   (high-detail vector look: grain, relief, contact shadow)
#                                -> 2x raster (tools/_hires) -> public/sprites/pixel/*.png   (pixel-art look)
# Needs Python 3 with Pillow and node with playwright (npm i --no-save playwright).
set -e
cd "$(dirname "$0")/.."
rm -rf tools/_svg tools/_hires public/sprites; mkdir -p public/sprites/vector public/sprites/pixel
python3 tools/make_sprites_ext.py
python3 tools/enhance_svgs.py tools/_svg public/sprites/vector
node tools/rasterize_svgs.cjs tools/_svg tools/_hires
PIXEL_F=${PIXEL_F:-2.4} PIXEL_COLORS=${PIXEL_COLORS:-96} python3 tools/pixelize.py tools/_hires public/sprites/pixel
