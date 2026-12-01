#!/usr/bin/env python3
"""Render tg C "Chord"'s face preview to PNG without Max, Live or a browser (docs/variant-c.md).

The rasteriser and the font metrics of render_preview.py (tg A's, imported), with the scenes of
make_preview_c.mjs; output build/tg/preview-c/<scene>.png and <scene>@2x.png. For layout review only.

Usage (repo root):
  UV_CACHE_DIR=.uv-cache uv run --project tools python devices/tg/test/preview/render_preview_c.py [--out DIR]
Needs node on PATH (the repo's Node 24).
"""

from __future__ import annotations

import argparse
import json
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import render_preview as rp  # noqa: E402


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--out", type=Path, default=rp.ROOT / "build" / "tg" / "preview-c", help="output folder")
    ap.add_argument("--node", default="node", help="node binary")
    ap.add_argument("--scales", default="1,2", help="output scales, comma-separated (default 1,2)")
    args = ap.parse_args(argv)
    args.out.mkdir(parents=True, exist_ok=True)
    metrics = args.out / "metrics.json"
    ops = args.out / "ops.json"
    rp.write_metrics(metrics)
    subprocess.run([args.node, str(HERE / "make_preview_c.mjs"), str(metrics), str(ops)], check=True)
    for sc in json.loads(ops.read_text(encoding="utf-8"))["scenes"]:
        for s in (int(x) for x in args.scales.split(",")):
            p = args.out / (f"{sc['name']}.png" if s == 1 else f"{sc['name']}@{s}x.png")
            rp.render(sc, s).save(p)
            print(f"wrote {p.relative_to(rp.ROOT) if p.is_relative_to(rp.ROOT) else p}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
