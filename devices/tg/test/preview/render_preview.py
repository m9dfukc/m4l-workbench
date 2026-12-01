#!/usr/bin/env python3
"""Render tg's face preview (face revision 5, as built) to PNG without Max, Live or a browser.

1. Writes the advance widths of Ableton Sans Medium / Bold (from the local Max install) to
   <out>/metrics.json, so the scripts measure text as they would in Max.
2. Runs make_preview.mjs: the real painter and display bundles (devices/tg/tg_*.js) draw into a
   recording mgraphics; their ops land in <out>/ops.json.
3. Rasterises each scene with Pillow: shapes 4x supersampled and box-filtered, text afterwards at the
   output scale (the method of the approved mock-up, build/tg/design/mocklib.py), one PNG per scene and
   scale: <out>/<scene>.png (1x) and <out>/<scene>@2x.png.
4. With --readme DIR: the default scene (FM page, scope view, every switch at its default) at 2x as
   DIR/tg-a-dark.png and DIR/tg-a-light.png, the README images until Live screenshots replace them
   (as aliasing's readme_images.py; mark them as preview renders in the README).

For layout review only: Pillow's rasteriser differs from Live's, kerning is ignored.

Usage (repo root):
  UV_CACHE_DIR=.uv-cache uv run --project tools python devices/tg/test/preview/render_preview.py [--out DIR]
Needs node on PATH (the repo's Node 24).
"""

from __future__ import annotations

import argparse
import json
import subprocess
import sys
from pathlib import Path

from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
DEVICE = HERE.parents[1]
ROOT = DEVICE.parents[1]
FONTS = Path("/Applications/Max.app/Contents/Resources/C74/fonts")
FONT_FILES = {False: FONTS / "AbletonSans-Medium.otf", True: FONTS / "AbletonSans-Bold.otf"}
SS = 4


def write_metrics(path: Path) -> None:
    out = {}
    for bold, f in FONT_FILES.items():
        tt = TTFont(str(f))
        upm = tt["head"].unitsPerEm
        hmtx = tt["hmtx"]
        adv = {str(cp): hmtx[g][0] for cp, g in tt.getBestCmap().items()}
        out["bold" if bold else "medium"] = {"upm": upm, "adv": adv, "dflt": hmtx[".notdef"][0] if ".notdef" in hmtx.metrics else upm // 2}
    path.write_text(json.dumps(out), encoding="utf-8")


def rgba(c) -> tuple[tuple[int, int, int], float]:
    r, g, b = (max(0, min(255, int(round(x * 255)))) for x in c[:3])
    a = max(0.0, min(1.0, float(c[3]) if len(c) > 3 else 1.0))
    return (r, g, b), a


def composite(img: Image.Image, mask: Image.Image, box: tuple[int, int], color, alpha: float) -> None:
    if alpha <= 0:
        return
    if alpha < 1:
        mask = mask.point(lambda v: int(v * alpha + 0.5))
    solid = Image.new("RGB", mask.size, color)
    region = img.crop((box[0], box[1], box[0] + mask.size[0], box[1] + mask.size[1]))
    region.paste(solid, (0, 0), mask)
    img.paste(region, box)


def bbox(points: list[tuple[float, float]], pad: float, w: int, h: int):
    xs = [p[0] for p in points]
    ys = [p[1] for p in points]
    x0 = max(0, int(min(xs) - pad) - 1)
    y0 = max(0, int(min(ys) - pad) - 1)
    x1 = min(w, int(max(xs) + pad) + 2)
    y1 = min(h, int(max(ys) + pad) + 2)
    return (x0, y0, x1, y1) if x1 > x0 and y1 > y0 else None


def render(scene: dict, scale: int) -> Image.Image:
    k = SS * scale
    W, H = scene["w"] * k, scene["h"] * k
    img = Image.new("RGB", (W, H), (0, 0, 0))
    texts = []
    for op in scene["ops"]:
        t = op["t"]
        if t == "text":
            texts.append(op)
            continue
        color, alpha = rgba(op["c"])
        if t == "fill":
            polys = [[(x * k, y * k) for x, y in p] for p in op["polys"] if len(p) >= 3]
            if not polys:
                continue
            bb = bbox([pt for p in polys for pt in p], 0, W, H)
            if not bb:
                continue
            mask = Image.new("L", (bb[2] - bb[0], bb[3] - bb[1]), 0)
            d = ImageDraw.Draw(mask)
            for p in polys:
                d.polygon([(x - bb[0], y - bb[1]) for x, y in p], fill=255)
            composite(img, mask, bb[:2], color, alpha)
        elif t == "stroke":
            lw = max(1, int(round(op["w"] * k)))
            lines = [([(x * k, y * k) for x, y in ln["pts"]], ln["closed"]) for ln in op["lines"] if len(ln["pts"]) >= 2]
            if not lines:
                continue
            bb = bbox([pt for ln, _ in lines for pt in ln], lw, W, H)
            if not bb:
                continue
            mask = Image.new("L", (bb[2] - bb[0], bb[3] - bb[1]), 0)
            d = ImageDraw.Draw(mask)
            for pts, closed in lines:
                q = [(x - bb[0], y - bb[1]) for x, y in pts]
                if closed:
                    q.append(q[0])
                d.line(q, fill=255, width=lw, joint="curve" if op.get("join") == "round" or len(q) > 2 else None)
                if op.get("cap") == "round":
                    for px, py in (q[0], q[-1]):
                        d.ellipse([px - lw / 2, py - lw / 2, px + lw / 2, py + lw / 2], fill=255)
            composite(img, mask, bb[:2], color, alpha)
    out = img.resize((scene["w"] * scale, scene["h"] * scale), Image.BOX)
    fonts: dict[tuple[float, bool], ImageFont.FreeTypeFont] = {}
    for op in texts:
        key = (op["size"] * scale, bool(op["bold"]))
        if key not in fonts:
            fonts[key] = ImageFont.truetype(str(FONT_FILES[key[1]]), key[0])
        color, alpha = rgba(op["c"])
        f = fonts[key]
        x, y = op["x"] * scale, op["y"] * scale
        l, tp, r, b = f.getbbox(op["s"], anchor="ls")
        mw, mh = int(r - l) + 4, int(b - tp) + 4
        if mw <= 0 or mh <= 0:
            continue
        ox, oy = int(x + l) - 2, int(y + tp) - 2
        mask = Image.new("L", (mw, mh), 0)
        ImageDraw.Draw(mask).text((x - ox, y - oy), op["s"], font=f, fill=255, anchor="ls")
        # clip to the image
        if ox < 0 or oy < 0 or ox + mw > out.size[0] or oy + mh > out.size[1]:
            cx0, cy0 = max(0, -ox), max(0, -oy)
            cx1, cy1 = min(mw, out.size[0] - ox), min(mh, out.size[1] - oy)
            if cx1 <= cx0 or cy1 <= cy0:
                continue
            mask = mask.crop((cx0, cy0, cx1, cy1))
            ox, oy = ox + cx0, oy + cy0
        composite(out, mask, (ox, oy), color, alpha)
    return out


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--out", type=Path, default=ROOT / "build" / "tg" / "preview", help="output folder (default build/tg/preview)")
    ap.add_argument("--node", default="node", help="node binary")
    ap.add_argument("--scales", default="1,2", help="output scales, comma-separated (default 1,2)")
    ap.add_argument("--readme", type=Path, default=None, help="also write the README images tg-a-<theme>.png (2x) here")
    args = ap.parse_args(argv)
    args.out.mkdir(parents=True, exist_ok=True)
    metrics = args.out / "metrics.json"
    ops = args.out / "ops.json"
    write_metrics(metrics)
    subprocess.run([args.node, str(HERE / "make_preview.mjs"), str(metrics), str(ops)], check=True)
    scenes = json.loads(ops.read_text(encoding="utf-8"))["scenes"]
    for sc in scenes:
        for s in (int(x) for x in args.scales.split(",")):
            p = args.out / (f"{sc['name']}.png" if s == 1 else f"{sc['name']}@{s}x.png")
            render(sc, s).save(p)
            print(f"wrote {p.relative_to(ROOT) if p.is_relative_to(ROOT) else p}")
    if args.readme:
        args.readme.mkdir(parents=True, exist_ok=True)
        for sc in scenes:
            if sc["name"] in ("tg-dark", "tg-light"):
                p = args.readme / f"tg-a-{sc['name'][3:]}.png"
                render(sc, 2).save(p)
                print(f"wrote {p.relative_to(ROOT) if p.is_relative_to(ROOT) else p}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
