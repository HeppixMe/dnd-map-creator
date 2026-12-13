#!/bin/sh
# Rebuilds all sprites: vector drawings (tools/_svg) -> public/sprites/*.svg (volume shading, textures, grain, contact shadow) and src/sprites.json.
# Needs Python 3 only.
set -e
cd "$(dirname "$0")/.."
rm -rf tools/_svg public/sprites; mkdir -p public/sprites
python3 tools/make_sprites_ext.py
python3 tools/enhance_svgs.py tools/_svg public/sprites
