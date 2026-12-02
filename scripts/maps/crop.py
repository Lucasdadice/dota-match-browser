"""Cuts the map pictures in public/maps from sikleq/Oldgrowth's renders.

    # download versions/<version>/map.webp of each version below from
    # https://github.com/sikleq/Oldgrowth into one folder, then (needs Pillow):
    python scripts/maps/crop.py <that folder> public/maps

Each picture is the world square MAP_WORLD in src/utils/mapCoords.ts at 2048 x 2048, so keep the
two in step. Add a patch: its last map version here, and its OpenDota patch id in mapCoords.ts.
"""
import sys
from PIL import Image

src, dst = sys.argv[1], sys.argv[2]
# Oldgrowth's 4096 x 4096 map.webp is its 2-units-per-pixel render squeezed into a square:
# world x -9990 .. 9990.288 left to right, y 10127 .. -10768.744 top to bottom.
X0, W, TOP, H = -9990.0, 19980.288, 10127.0, 20895.744
# MAP_WORLD: the walkable area of 7.40-7.42 plus 128 units
MIN_X, MAX_X, MIN_Y, MAX_Y = -8896, 8960, -8960, 8896
# the last map file of each patch -> our name
VERSIONS = [('7.40c', '7.40'), ('7.41f-v2', '7.41'), ('7.42-v3', '7.42')]

for version, name in VERSIONS:
    im = Image.open(f'{src}/{version}.webp').convert('RGB')
    s = im.size[0]
    box = ((MIN_X - X0) / W * s, (TOP - MAX_Y) / H * s, (MAX_X - X0) / W * s, (TOP - MIN_Y) / H * s)
    im.resize((2048, 2048), Image.LANCZOS, box=box).save(f'{dst}/{name}.webp', quality=80, method=6)
    print(name, [round(b) for b in box])
