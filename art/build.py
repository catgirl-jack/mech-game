#!/usr/bin/env python3
"""Builds the game's pictures from the models in this folder. Needs gcc, numpy and Pillow.

    python3 art/build.py            everything
    python3 art/build.py maps       only the fields
    python3 art/build.py mechs      only the mechs
"""
import json, subprocess, sys, tempfile
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
OUT = ROOT / 'public' / 'art'
KEY, AO, EM, MET, NX, NY, NZ, OBJ, PID, DEPTH, EDGE, PART, CH = range(4, 17)
WATER = 16
PIXEL = 1 / 101.8234
# Depth along the view, for a whole field and for one mech around its own feet.
NEAR, FAR = 25.0, 35.5
MECH_DEPTH = 1.3
CELLS = {'S': (72, 80), 'M': (96, 112), 'L': (176, 160)}
FRAMES = 8


def shift(a, dy, dx, fill):
    out = np.full_like(a, fill)
    h, w = a.shape
    out[max(0, -dy):h - max(0, dy), max(0, -dx):w - max(0, dx)] = a[max(0, dy):h + min(0, dy), max(0, dx):w + min(0, dx)]
    return out


def byte(x):
    return np.clip(np.asarray(x) * 255 + 0.5, 0, 255).astype(np.uint8)


def edges(g, mech):
    """Dark outlines where one thing stands in front of another, and light along edges that catch the sun."""
    obj, pid, t = g[..., OBJ].astype(int), g[..., PID].astype(int), g[..., DEPTH]
    void = pid == -2
    t = np.where(void, 99.0, t)
    ground = (obj < 100) & ~void
    outer = np.zeros(obj.shape, bool)
    inner = outer.copy()
    for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
        o2, t2, p2 = shift(obj, dy, dx, -9), shift(t, dy, dx, 99.0), shift(pid, dy, dx, -9)
        behind = t2 > t + 0.05
        outer |= (o2 != obj) & behind & ~(ground & (o2 < 100) & (o2 >= 0) & (t2 - t < 0.12))
        inner |= (o2 == obj) & (p2 != pid) & (t2 > t + 0.022)
    light = (g[..., EDGE] < PIXEL * 0.95) & ~ground & ~void
    edge = np.full(obj.shape, 128, np.uint8)
    edge[light] = 192
    if mech:
        edge[inner] = 80
        edge[outer] = 12
    else:
        edge[outer & ~void] = 60
    return edge, void


def save(array, path):
    path.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(array.astype(np.uint8), 'RGB').save(path, lossless=True, quality=100, method=6)
    print(f'{path.relative_to(ROOT)}  {path.stat().st_size // 1024} KB')


def layers(g, mech):
    edge, void = edges(g, mech)
    metal = (g[..., MET] > 0.2).astype(int)
    if mech:
        code = 8 + g[..., PART].astype(int) * 2 + metal
        depth = np.dstack([byte((g[..., DEPTH] - 30) / (2 * MECH_DEPTH) + 0.5), byte(g[..., AO]), 0 * edge])
        normal = np.dstack([byte(g[..., NX] / 2 + 0.5), byte(g[..., NY] / 2 + 0.5), 0 * edge])
    else:
        code = np.where((g[..., 0] == WATER) & (g[..., NZ] > 0.5), 3, 1 + metal)
        d = np.round((np.where(void, FAR, g[..., DEPTH]) - NEAR) / (FAR - NEAR) * 65535).astype(int)
        depth = np.dstack([d >> 8, d & 255, byte(g[..., AO])])
        normal = np.dstack([byte(g[..., NX] / 2 + 0.5), byte(g[..., NY] / 2 + 0.5), byte(g[..., KEY])])
    colour = byte(np.sqrt(np.clip(g[..., 1:4], 0, 1)))
    material = np.dstack([code, byte(np.clip(g[..., EM], 0, 1.3) / 1.3), edge])
    for a in (colour, material, normal):
        a[void] = 0
    if mech:
        depth[void] = 0
    return {'colour': colour, 'normal': normal, 'depth': depth, 'material': material}


def main():
    want = sys.argv[1] if len(sys.argv) > 1 else 'all'
    with tempfile.TemporaryDirectory() as folder:
        tmp = Path(folder)
        tool = str(tmp / 'render')
        subprocess.run(['gcc', '-O3', '-march=native', '-ffast-math', '-o', tool, str(HERE / 'render.c'), '-lm', '-lpthread'], check=True)

        def render(*args, size):
            raw = tmp / 'out.raw'
            subprocess.run([tool, *map(str, args), str(raw)], check=True)
            return np.fromfile(raw, np.float32).reshape(size[1], size[0], CH)

        if want in ('all', 'maps'):
            for field in json.loads((ROOT / 'src/content/fields.json').read_text()):
                plan = tmp / 'plan.txt'
                rows, heights = field['tiles'], field['heights']
                plan.write_text(f'{len(rows[0])} {len(rows)}\n' + '\n'.join(rows + heights) + '\n')
                place = OUT / 'fields' / field['id']
                for turn in range(4):
                    for name, picture in layers(render('map', plan, turn, size=(960, 600)), False).items():
                        save(picture, place / f'{turn}-{name}.webp')
                raw = tmp / 'tops.raw'
                subprocess.run([tool, 'tops', str(plan), str(raw)], check=True)
                tops = np.fromfile(raw, np.float32).reshape(len(rows) * 16, len(rows[0]) * 16)
                save(np.repeat(byte(np.clip(tops, 0, 2.55) / 2.55)[..., None], 3, 2), place / 'tops.webp')
                lamps = subprocess.run([tool, 'lamps', str(plan)], check=True, capture_output=True, text=True).stdout
                (place / 'lamps.json').write_text(json.dumps([[float(n) for n in row.split()] for row in lamps.splitlines()]) + '\n')
        if want in ('all', 'mechs'):
            for size, (w, h) in CELLS.items():
                sheets = {}
                for team in (1, 2):
                    for turn in range(8):
                        for frame in range(FRAMES):
                            for name, picture in layers(render('mech', size, team, turn, frame, size=(w, h)), True).items():
                                border = picture[0].any() or picture[:, 0].any() or picture[:, -1].any() or picture[-1].any()
                                if name == 'material' and border:
                                    print(f'warning: {size} touches the edge of its cell, direction {turn} frame {frame}')
                                key = name if name != 'colour' else f'colour-{team}'
                                sheet = sheets.setdefault(key, np.zeros((h * FRAMES, w * 8, 3), np.uint8))
                                sheet[frame * h:(frame + 1) * h, turn * w:(turn + 1) * w] = picture
                for name, sheet in sheets.items():
                    save(sheet, OUT / 'mechs' / f'{size.lower()}-{name}.webp')


if __name__ == '__main__':
    main()
