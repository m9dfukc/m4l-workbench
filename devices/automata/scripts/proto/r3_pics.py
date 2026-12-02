"""Round-3 pictures: exact-pixel PNGs (1 px per cell, or an integer nearest-neighbour scale) and
contact sheets with small labels, written with Pillow (no resampling, no smoothing)."""

from __future__ import annotations

import numpy as np
from PIL import Image, ImageDraw, ImageFont

GAP = 4
GAP_COLOUR = (128, 128, 128)
LABEL_W = 44
HEAD_H = 26


def scale_img(img: np.ndarray, k: int) -> np.ndarray:
    return img if k == 1 else np.repeat(np.repeat(img, k, axis=0), k, axis=1)


def save(path, img: np.ndarray, k: int = 1) -> None:
    Image.fromarray(scale_img(img.astype(np.uint8), k)).save(path, optimize=False)


def sheet(path, grid: list[list[np.ndarray]], row_labels: list[str], col_labels: list[str], k: int, title: str) -> None:
    """grid[r][c] = an RGB tile (h, w, 3) uint8; tiles of one sheet share a size."""
    th, tw = grid[0][0].shape[:2]
    th, tw = th * k, tw * k
    R, Cn = len(grid), len(grid[0])
    W = LABEL_W + Cn * (tw + GAP) + GAP
    H = HEAD_H + R * (th + GAP) + GAP
    canvas = Image.new("RGB", (W, H), GAP_COLOUR)
    dr = ImageDraw.Draw(canvas)
    font = ImageFont.load_default()
    dr.text((4, 2), title, fill=(255, 255, 255), font=font)
    for c, lab in enumerate(col_labels):
        dr.text((LABEL_W + GAP + c * (tw + GAP), 14), lab, fill=(255, 255, 255), font=font)
    for r, row in enumerate(grid):
        y = HEAD_H + GAP + r * (th + GAP)
        dr.text((4, y + 2), row_labels[r], fill=(255, 255, 255), font=font)
        for c, tile in enumerate(row):
            x = LABEL_W + GAP + c * (tw + GAP)
            canvas.paste(Image.fromarray(scale_img(tile.astype(np.uint8), k)), (x, y))
    canvas.save(path, optimize=False)


def count_runs(cls: np.ndarray, skip: int = 0) -> int:
    """Horizontal runs of equal value per row, not counting runs of value `skip` (the background)."""
    total = 0
    for row in cls:
        d = np.flatnonzero(np.diff(row) != 0)
        starts = np.concatenate([[0], d + 1])
        total += int(np.sum(row[starts] != skip))
    return total


def grey_age(age: np.ndarray, K: int, alive: np.ndarray) -> np.ndarray:
    """Black/white variant with age as grey: dead white; alive cells from light grey (just born) to
    black (alive for >= K generations)."""
    a = np.clip(age / float(K), 0.0, 1.0)
    v = np.where(alive, 200 * (1 - a), 255).astype(np.uint8)
    return np.stack([v, v, v], -1)


def history(lines: np.ndarray, kind: str = "bbw", stretch: int = 1) -> np.ndarray:
    """A space-time picture of a 1-D line (time down, position across). bbw: the artwork's colours
    along the line (left neighbour = previous cell on the line); bw: alive black."""
    g = lines.astype(np.uint8)
    if kind == "bw":
        v = np.where(g == 1, 0, 255).astype(np.uint8)
        img = np.stack([v, v, v], -1)
    else:
        left = np.zeros_like(g)
        left[:, 1:] = g[:, :-1]
        cls = np.zeros_like(g)
        cls[g == 1] = 1
        cls[(g == 1) & (left == 1)] = 2
        pal = np.array([[255, 255, 255], [0, 0, 0], [0, 0, 255]], dtype=np.uint8)
        img = pal[cls]
    if stretch > 1:
        img = np.repeat(img, stretch, axis=1)
    return img


def stretch_to(img: np.ndarray, width: int) -> np.ndarray:
    """Nearest-neighbour stretch of the columns to `width` pixels (cells of 2 or 3 px)."""
    w = img.shape[1]
    idx = np.minimum((np.arange(width) * w) // width, w - 1)
    return img[:, idx]
