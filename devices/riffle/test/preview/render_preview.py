#!/usr/bin/env python3
"""Render the faces of Riffle and Riffle Port to PNG without Max, Live or a browser.

1. Writes the advance widths of Ableton Sans (from the local Max install), so that the scripts measure text as in Max.
2. Runs make_preview.mjs: the real bundles draw into a recording mgraphics, laid out after the two .amxd files.
3. Rasterises each scene at 1x and 2x: <out>/<scene>@1x.png and <out>/<scene>@2x.png. Rectangles stay on whole pixels.
4. With --readme DIR: the images of the README.

For layout review only: Live's own text rendering differs a little.

Usage (repo root):
  UV_CACHE_DIR=.uv-cache uv run --project tools python devices/riffle/test/preview/render_preview.py [--out DIR] [--readme DIR]
"""

from __future__ import annotations

import argparse
import base64
import json
import subprocess
import sys
from pathlib import Path

from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
FONTS = Path("/Applications/Max.app/Contents/Resources/C74/fonts")
FILES = {False: FONTS / "AbletonSans-Medium.otf", True: FONTS / "AbletonSans-Bold.otf"}


def write_metrics(path: Path) -> None:
    out = {}
    for bold, f in FILES.items():
        tt = TTFont(str(f))
        hm = tt["hmtx"]
        out["bold" if bold else "medium"] = {"upm": tt["head"].unitsPerEm, "adv": {str(c): hm[g][0] for c, g in tt.getBestCmap().items()},
                                             "dflt": hm[".notdef"][0]}
    path.write_text(json.dumps(out), encoding="utf-8")


def rgb(c) -> tuple[int, int, int]:
    return tuple(max(0, min(255, round(x * 255))) for x in c[:3])


def render(scene: dict, k: int) -> Image.Image:
    img = Image.new("RGB", (int(scene["w"] * k), int(scene["h"] * k)))
    d = ImageDraw.Draw(img)
    fonts: dict = {}
    for op in scene["ops"]:
        t = op["t"]
        if t == "rects":
            for x, y, w, h in op["r"]:
                assert all(float(v) == int(v) for v in (x, y, w, h)), f"not on whole pixels: {x, y, w, h}"
                if w > 0 and h > 0:
                    d.rectangle([x * k, y * k, (x + w) * k - 1, (y + h) * k - 1], fill=rgb(op["c"]))
        elif t == "poly":
            m = Image.new("L", (img.width * 4, img.height * 4))
            ImageDraw.Draw(m).polygon([(x * k * 4, y * k * 4) for x, y in op["p"]], fill=255)
            img.paste(rgb(op["c"]), (0, 0), m.resize(img.size, Image.BOX))
        elif t == "image":
            raw = base64.b64decode(op["data"])
            pic = Image.frombytes("RGBA", (op["iw"], op["ih"]), raw)  # bytes are A R G B
            a, r, g, b = pic.split()
            pic = Image.merge("RGB", (r, g, b))
            size = (int(op["w"] * k), int(op["h"] * k))
            img.paste(pic if pic.size == size else pic.resize(size, Image.BOX), (int(op["x"] * k), int(op["y"] * k)))
        elif t == "text":
            key = (op["size"] * k, op["bold"])
            f = fonts.setdefault(key, ImageFont.truetype(str(FILES[op["bold"]]), key[0]))
            d.text((op["x"] * k, op["y"] * k), op["s"], font=f, fill=rgb(op["c"]), anchor="ls")
    return img


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--out", type=Path, default=ROOT / "build" / "riffle" / "preview", help="output folder")
    ap.add_argument("--node", default="node", help="node binary")
    ap.add_argument("--readme", type=Path, default=None, help="also write the README images here")
    args = ap.parse_args(argv)
    args.out.mkdir(parents=True, exist_ok=True)
    write_metrics(args.out / "metrics.json")
    subprocess.run([args.node, str(HERE / "make_preview.mjs"), str(args.out / "metrics.json"), str(args.out / "ops.json")], check=True)
    scenes = json.loads((args.out / "ops.json").read_text(encoding="utf-8"))["scenes"]
    for s in scenes:
        for k in (1, 2):
            render(s, k).save(args.out / f"{s['name']}@{k}x.png")
    print(f"wrote {2 * len(scenes)} images to {args.out}")
    if args.readme:
        args.readme.mkdir(parents=True, exist_ok=True)
        by = {s["name"]: s for s in scenes}
        for src, dst in (("face-default-dark", "riffle-dark"), ("face-default-light", "riffle-light"), ("port-sound-dark", "port-dark"),
                         ("port-sound-light", "port-light")):
            render(by[src], 2).save(args.readme / f"{dst}.png")
        print(f"wrote the README images to {args.readme}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
