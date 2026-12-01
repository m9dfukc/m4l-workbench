#!/usr/bin/env python3
"""Render the face preview of the variant tg B ("Step", docs/variant-b.md) to PNG without Max, Live or a browser.

Uses tg A's rasteriser (render_preview.py: write_metrics, render; imported, not copied) with B's scene script
make_preview_b.mjs, which reads the face from devices/tg/tg B.amxd and, when given, a real engine state from
the host test (build/tg/host-b/s_dev.state.f32 and s_dev.scope.f32, test/host/run_b.sh).

Usage (repo root):
  UV_CACHE_DIR=.uv-cache uv run --project tools python devices/tg/test/preview/render_preview_b.py [--out DIR]
Output: build/tg/preview-b/<scene>.png (1x) and <scene>@2x.png, light and dark. Needs node on PATH.
"""

from __future__ import annotations

import argparse
import json
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from render_preview import render, write_metrics  # noqa: E402

DEVICE = HERE.parents[1]
ROOT = DEVICE.parents[2]  # _legacy: devices/tg/_legacy


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--out", type=Path, default=ROOT / "build" / "tg" / "preview-b", help="output folder")
    ap.add_argument("--amxd", type=Path, default=DEVICE / "tg B.amxd", help="the shell to draw")
    ap.add_argument("--host", type=Path, default=ROOT / "build" / "tg" / "host-b",
                    help="host renders with s_dev.state.f32 / s_dev.scope.f32 (else the displays get zeros)")
    ap.add_argument("--node", default="node", help="node binary")
    ap.add_argument("--scales", default="1,2", help="output scales, comma-separated (default 1,2)")
    args = ap.parse_args(argv)
    args.out.mkdir(parents=True, exist_ok=True)
    metrics = args.out / "metrics.json"
    ops = args.out / "ops.json"
    write_metrics(metrics)
    cmd = [args.node, str(HERE / "make_preview_b.mjs"), str(metrics), str(ops), str(args.amxd)]
    st, sc = args.host / "s_dev.state.f32", args.host / "s_dev.scope.f32"
    if st.is_file() and sc.is_file():
        cmd += [str(st), str(sc)]
    else:
        print(f"render_preview_b: no host state in {args.host}: the displays show an empty engine")
    subprocess.run(cmd, check=True)
    for scene in json.loads(ops.read_text(encoding="utf-8"))["scenes"]:
        for s in (int(x) for x in args.scales.split(",")):
            p = args.out / (f"{scene['name']}.png" if s == 1 else f"{scene['name']}@{s}x.png")
            render(scene, s).save(p)
            print(f"wrote {p.relative_to(ROOT) if p.is_relative_to(ROOT) else p}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
