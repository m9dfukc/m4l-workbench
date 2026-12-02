#!/usr/bin/env python3
"""Render the face of Automata 10 to PNG without Max, Live or a browser (README images until Live screenshots replace them).

1. The boxes, their rects and the defaults are read from `Automata 10.amxd`; the picture is the engine's own, after
   --seconds of the default sound (test/host: the text of gen/automata.genexpr translated to C++).
2. make_preview.mjs: the real painters and the real picture script draw into a recording mgraphics.
3. Pillow rasterises the recording (tg's render_preview.py): shapes 4x supersampled, text at the output scale.

With --readme DIR: the 2x images as DIR/automata-10-light.png and DIR/automata-10-dark.png (mark them as preview renders in the
README). For the layout only: Pillow's rasteriser differs from Live's, and Live's background colours are approximate.

Usage (repo root):
  UV_CACHE_DIR=.uv-cache uv run --project tools python devices/automata/test/preview/render_preview.py [--out DIR] [--readme DIR]
Needs node on PATH (the repo's Node 24) and clang++.
"""

from __future__ import annotations

import argparse
import ctypes as C
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
DEVICE = HERE.parents[1]
ROOT = DEVICE.parents[1]
HOST = DEVICE / "test" / "host"
sys.path.insert(0, str(DEVICE / "scripts"))
from bootstrap_shell import read_amxd  # noqa: E402

FONTS = Path("/Applications/Max.app/Contents/Resources/C74/fonts")
FONT_FILES = {False: FONTS / "AbletonSans-Medium.otf", True: FONTS / "AbletonSans-Bold.otf"}
SS = 4
SR = 48000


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
        if t == "image":
            # ARGB, one pixel per cell, hard edges
            px = bytes(v for q in range(0, len(op["argb"]), 4) for v in op["argb"][q + 1 : q + 4])
            im = Image.frombytes("RGB", (op["w"], op["h"]), px).resize((op["w"] * k, op["h"] * k), Image.NEAREST)
            img.paste(im, (int(op["x"] * k), int(op["y"] * k)))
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


def picture(out: Path, seconds: float) -> tuple[list[float], list[float]]:
    """What the engine publishes after `seconds` of its defaults, at 8 generations per second (1/16 at 120 BPM)."""
    subprocess.run([sys.executable, str(HOST / "genexpr2cpp.py"), str(DEVICE / "gen/automata.genexpr"), str(out / "engine.h")], check=True)
    lib = out / "engine.dylib"
    subprocess.run(["clang++", "-std=c++17", "-O2", "-shared", "-fPIC", f"-I{out}", f"-I{HOST}", "-o", str(lib), str(HOST / "glue.cpp")], check=True)
    L = C.CDLL(str(lib))
    L.eng_new.restype = C.c_void_p
    e = C.c_void_p(L.eng_new(C.c_double(SR)))
    for k, v in (("ratemode", 1), ("ratehz", 8)):
        assert L.eng_set(e, k.encode(), C.c_double(v)) == 0, k
    n = int(SR * seconds)
    a, o = np.zeros((4, n)), np.empty((4, n))
    L.eng_run(e, a.ctypes.data_as(C.c_void_p), o.ctypes.data_as(C.c_void_p), C.c_long(n))
    pub, head = np.empty(76800, np.float32), np.empty(16, np.float32)
    L.eng_pub(e, pub.ctypes.data_as(C.c_void_p))
    L.eng_head(e, head.ctypes.data_as(C.c_void_p))
    L.eng_free(e)
    return pub.tolist(), head.tolist()


def face() -> tuple[list[dict], dict[str, float], float]:
    """The boxes that are shown when the device has just been loaded, back to front."""
    pat = read_amxd(DEVICE / "Automata 10.amxd")[1]["patcher"]
    boxes, window = [], {}
    for b in (x["box"] for x in pat["boxes"]):
        if not b.get("presentation") or b.get("hidden"):
            continue
        rect, painter = b["presentation_rect"], b.get("jspainterfile")
        if b["maxclass"] == "panel":
            boxes.append((0, {"kind": "panel", "rect": rect, "color": b["bgfillcolor"], "rounded": b["rounded"]}))
        elif b.get("filename") == "automata_picture.js":
            boxes.append((1, {"kind": "picture", "rect": rect}))
        elif painter:
            vo = (b.get("saved_attribute_attributes") or {}).get("valueof", {})
            val = (vo.get("parameter_initial") or [0])[0]
            if b.get("varname") in ("winx", "winy", "winw", "winh"):
                window[b["varname"]] = val
            attrs = {"text": b.get("text", ""), "active": b.get("active", 1), "_parameter_type": vo.get("parameter_type", 0),
                     "_parameter_range": vo.get("parameter_enum") if vo.get("parameter_type") == 2 else [vo.get("parameter_mmin", 0), vo.get("parameter_mmax", 1)],
                     "_parameter_shortname": vo.get("parameter_shortname", ""), "_parameter_unitstyle": vo.get("parameter_unitstyle", 1),
                     "_parameter_units": vo.get("parameter_units", ""), "_parameter_exponent": vo.get("parameter_exponent", 1)}
            boxes.append((1, {"kind": "painter", "painter": painter, "maxclass": b["maxclass"], "rect": rect, "value": val, "attrs": attrs}))
    # the panels lie in the background layer
    return [b for _, b in sorted(boxes, key=lambda t: t[0])], window, pat["devicewidth"]


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--out", type=Path, default=ROOT / "build" / "automata" / "preview", help="output folder (default build/automata/preview)")
    ap.add_argument("--node", default="node", help="node binary")
    ap.add_argument("--seconds", type=float, default=5.0, help="length of the sound before the picture is taken (default 5)")
    ap.add_argument("--readme", type=Path, default=None, help="also write the README images (2x) here")
    args = ap.parse_args(argv)
    out = args.out
    out.mkdir(parents=True, exist_ok=True)
    boxes, window, w = face()
    pub, head = picture(out, args.seconds)
    write_metrics(out / "metrics.json")
    (out / "scene.json").write_text(json.dumps({"w": int(w), "h": 169, "boxes": boxes, "window": window, "pub": pub, "head": head}))
    subprocess.run([args.node, str(HERE / "make_preview.mjs"), str(out / "metrics.json"), str(out / "scene.json"), str(out / "ops.json")], check=True)
    for sc in json.loads((out / "ops.json").read_text(encoding="utf-8"))["scenes"]:
        targets = [(1, out / f"{sc['name']}.png"), (2, out / f"{sc['name']}@2x.png")]
        if args.readme:
            args.readme.mkdir(parents=True, exist_ok=True)
            targets.append((2, args.readme / f"automata-10-{sc['name']}.png"))
        for scale, path in targets:
            render(sc, scale).save(path, optimize=True)
            print(f"wrote {path}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
