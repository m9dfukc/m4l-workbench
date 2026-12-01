#!/usr/bin/env python3
"""Render the face of the variant tg D "Guest" to PNG without Max, Live or a browser (docs/variant-d.md).

1. Reads the presentation boxes of `devices/tg/tg D.amxd` (the generated shell) into <out>/face.json: panels,
   labels, every live.* painter with its parameter attributes, the two displays, the meter area.
2. Writes the font metrics and rasterises with A's render_preview.py (imported, unchanged).
3. Runs make_preview_d.mjs: the real painter and display bundles (tg_paint_*.js, tg_d_voices.js, tg_d_scope.js)
   draw into a recording mgraphics, scene by scene, light and dark.
Output: <out>/<scene>.png (1x) and <scene>@2x.png. For layout review only (Pillow, not Live).

Usage (repo root):
  UV_CACHE_DIR=.uv-cache uv run --project tools python devices/tg/test/preview/render_preview_d.py [--out DIR]
Needs node on PATH (the repo's Node 24).
"""

from __future__ import annotations

import argparse
import json
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
DEVICE = HERE.parents[1]
ROOT = DEVICE.parents[2]  # _legacy: devices/tg/_legacy
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(DEVICE / "scripts"))
import render_preview as rp  # noqa: E402  (A's rasteriser, unchanged)
from bootstrap_shell_v01 import read_amxd  # noqa: E402

DIM_LABELS = {"lbl_xy"}


def face(amxd: Path) -> dict:
    _, doc = read_amxd(amxd)
    out: list[dict] = []
    meters: list[list[float]] = []
    for b in (x["box"] for x in doc["patcher"]["boxes"]):
        if not b.get("presentation") or not b.get("presentation_rect"):
            continue
        rect = [float(v) for v in b["presentation_rect"]]
        cls = b["maxclass"]
        var = b.get("varname", "")
        if cls == "panel":
            out.append({"kind": "panel", "rect": rect, "varname": var, "z": 0})
        elif cls == "live.comment":
            out.append({"kind": "comment", "rect": rect, "text": b.get("text", ""), "varname": var,
                        "center": b.get("textjustification") == 1, "dim": var in DIM_LABELS, "z": 2})
        elif cls == "v8ui":
            out.append({"kind": "voices" if var == "voices" else "scope", "rect": rect, "varname": var, "z": 1})
        elif cls == "live.meter~":
            meters.append(rect)
        elif b.get("jspainterfile"):
            vo = b["saved_attribute_attributes"]["valueof"]
            ptype = vo["parameter_type"]
            rng = vo["parameter_enum"] if "parameter_enum" in vo else [vo.get("parameter_mmin", 0), vo.get("parameter_mmax", 1)]
            attrs = {"_parameter_type": ptype, "_parameter_range": rng, "_parameter_shortname": vo["parameter_shortname"],
                     "_parameter_unitstyle": vo.get("parameter_unitstyle", 1),
                     "_parameter_exponent": vo.get("parameter_exponent", 1)}
            if "parameter_units" in vo:
                attrs["_parameter_units"] = vo["parameter_units"]
            for k in ("num_lines_presentation", "multiline", "text", "texton"):
                if k in b:
                    attrs[k] = b[k]
            out.append({"kind": "painter", "file": b["jspainterfile"], "rect": rect, "varname": var,
                        "value": (vo.get("parameter_initial") or [0])[0], "hidden": bool(b.get("hidden")),
                        "attrs": attrs, "z": 1})
    if meters:
        x0 = min(m[0] for m in meters)
        x1 = max(m[0] + m[2] for m in meters)
        out.append({"kind": "meter", "rect": [x0, meters[0][1], x1 - x0, meters[0][3]], "z": 1})
    out.sort(key=lambda b: b["z"])  # panels first, then controls, labels on top
    return {"width": doc["patcher"].get("devicewidth"), "boxes": out}


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--out", type=Path, default=ROOT / "build" / "tg" / "preview-d", help="output folder")
    ap.add_argument("--amxd", type=Path, default=DEVICE / "tg D.amxd", help="the shell to draw")
    ap.add_argument("--node", default="node", help="node binary")
    ap.add_argument("--scales", default="1,2", help="output scales, comma-separated (default 1,2)")
    args = ap.parse_args(argv)
    args.out.mkdir(parents=True, exist_ok=True)
    fpath = args.out / "face.json"
    fpath.write_text(json.dumps(face(args.amxd)), encoding="utf-8")
    metrics = args.out / "metrics.json"
    ops = args.out / "ops.json"
    rp.write_metrics(metrics)
    subprocess.run([args.node, str(HERE / "make_preview_d.mjs"), str(fpath), str(metrics), str(ops)], check=True)
    for sc in json.loads(ops.read_text(encoding="utf-8"))["scenes"]:
        for s in (int(x) for x in args.scales.split(",")):
            p = args.out / (f"{sc['name']}.png" if s == 1 else f"{sc['name']}@{s}x.png")
            rp.render(sc, s).save(p)
            print(f"wrote {p.relative_to(ROOT) if p.is_relative_to(ROOT) else p}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
