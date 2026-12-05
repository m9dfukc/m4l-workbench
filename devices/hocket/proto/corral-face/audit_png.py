#!/usr/bin/env python3
"""Measure a rendered face on its PNG: the paper, and every word of the text column (ink boxes in face pixels).

    python3 devices/hocket/proto/corral-face/audit_png.py <face@1x.png> <face@2x.png> [--col X0]

Reads plain 8-bit RGB/RGBA PNGs with the standard library only. For each picture it prints the paper's box (the
biggest block of the paper colour), then, right of --col (default: 16 px right of the paper), each line of text with
its ink rows and each word's ink columns. A summary lists the left and right ink edges that occur, so edges that do
not share a line show up as extra values. Coordinates are face pixels (2x values are halved).
"""
import struct
import sys
import zlib
from collections import Counter


def read_png(path):
    data = open(path, "rb").read()
    assert data[:8] == b"\x89PNG\r\n\x1a\n", path
    pos, idat = 8, b""
    while pos < len(data):
        n, kind = struct.unpack(">I4s", data[pos:pos + 8])
        body = data[pos + 8:pos + 8 + n]
        if kind == b"IHDR":
            w, h, depth, ctype, _, _, lace = struct.unpack(">IIBBBBB", body)
            assert depth == 8 and ctype in (2, 6) and lace == 0, "plain 8-bit RGB(A) only"
        elif kind == b"IDAT":
            idat += body
        pos += 12 + n
    bpp = 3 if ctype == 2 else 4
    raw = zlib.decompress(idat)
    stride = w * bpp
    rows, prev = [], bytearray(stride)
    for y in range(h):
        f = raw[y * (stride + 1)]
        line = bytearray(raw[y * (stride + 1) + 1:(y + 1) * (stride + 1)])
        for i in range(stride):
            a = line[i - bpp] if i >= bpp else 0
            b = prev[i]
            c = prev[i - bpp] if i >= bpp else 0
            if f == 1:
                line[i] = (line[i] + a) & 255
            elif f == 2:
                line[i] = (line[i] + b) & 255
            elif f == 3:
                line[i] = (line[i] + ((a + b) >> 1)) & 255
            elif f == 4:
                p = a + b - c
                pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
                line[i] = (line[i] + (a if pa <= pb and pa <= pc else b if pb <= pc else c)) & 255
        rows.append(line)
        prev = line
    px = lambda x, y: tuple(rows[y][x * bpp:x * bpp + 3])
    return w, h, px


def measure(path, col):
    w, h, px = read_png(path)
    s = max(1, w // 720)  # faces are 720 px wide
    bg = px(1, 1)
    # the paper's colour: bottom left of the picture, under the lanes, where nothing is drawn
    sx, sy = int(5 * s), int(162 * s)
    paper = px(sx, sy)
    xs = [x for x in range(w) if px(x, sy) == paper]
    ys = [y for y in range(h) if px(sx, y) == paper]
    box = (xs[0] / s, ys[0] / s, (xs[-1] + 1) / s, (ys[-1] + 1) / s)
    print(f"{path}\n  scale {s}x, background {bg}, paper {box[0]:g}, {box[1]:g} to {box[2]:g}, {box[3]:g}  ({box[2] - box[0]:g} x {box[3] - box[1]:g})")
    x_from = int((col if col is not None else box[2] + 12) * s)
    ink = lambda x, y: sum(abs(a - b) for a, b in zip(px(x, y), bg)) > 60
    lines, run = [], None
    for y in range(h):
        any_ink = any(ink(x, y) for x in range(x_from, w))
        if any_ink and run is None:
            run = y
        if not any_ink and run is not None:
            lines.append((run, y))
            run = None
    lefts, rights, out = Counter(), Counter(), []
    for y0, y1 in lines:
        cols = [any(ink(x, y) for y in range(y0, y1)) for x in range(x_from, w)]
        words, start, gap = [], None, 0
        for i, c in enumerate(cols + [False] * int(4 * s + 1)):
            if c:
                if start is None:
                    start = i
                gap = 0
            elif start is not None:
                gap += 1
                if gap > 3.5 * s:
                    words.append((start + x_from, i - gap + 1 + x_from))
                    start = None
        out.append((y0 / s, y1 / s, [(a / s, b / s) for a, b in words]))
        if words:
            lefts[words[0][0] / s] += 1
            rights[words[-1][1] / s] += 1
    for y0, y1, words in out:
        print(f"  rows {y0:6g}..{y1:<6g} h {y1 - y0:<5g} " + "  ".join(f"[{a:g}..{b:g}]" for a, b in words))
    print("  leftmost ink edges:  " + ", ".join(f"{k:g} (x{n})" for k, n in sorted(lefts.items())))
    print("  rightmost ink edges: " + ", ".join(f"{k:g} (x{n})" for k, n in sorted(rights.items())))


if __name__ == "__main__":
    args = sys.argv[1:]
    col = None
    if "--col" in args:
        col = float(args[args.index("--col") + 1])
        del args[args.index("--col"):args.index("--col") + 2]
    if not args:
        sys.exit(__doc__)
    for p in args:
        measure(p, col)
