#!/usr/bin/env python3
"""Summarise a paintprof run: the displays' "tg_prof <display> <json>" posts per replay phase and the
"tg_pp_img" primitive benchmark from OUTDIR/Max.log into OUTDIR/profile.json and a Markdown table
OUTDIR/profile.md. With --compare OTHER_DIR the table puts OTHER (before) next to OUTDIR (after).

Usage: python3 devices/tg/test/paintprof/summarize.py OUTDIR [--compare BEFORE_DIR]
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path


def parse(d: Path) -> dict:
    log = (d / "Max.log").read_text(encoding="utf-8", errors="replace")
    phase = None
    res: dict = {"phases": {}, "img": None, "notes": []}
    for line in log.splitlines():
        m = re.search(r"tg_pp: phase (\w+) start", line)
        if m:
            phase = m.group(1)
            res["phases"].setdefault(phase, {})
            continue
        m = re.search(r"tg_pp: (phase \w+: .*)", line)
        if m:
            res["notes"].append(m.group(1))
        m = re.search(r"tg_prof (\w+) (\{.*\})", line)
        if m and phase:
            res["phases"][phase][m.group(1)] = json.loads(m.group(2))
        m = re.search(r"tg_pp_img (\{.*\})", line)
        if m:
            res["img"] = json.loads(m.group(1))
    return res


def row(name: str, phase: str, disp: str, r: dict) -> list[str]:
    p = r["phases"].get(phase, {}).get(disp)
    if not p:
        return ["-"] * 6
    s = p["sections"]
    paint = s.get("paint", {})
    tick = s.get("tick", {})
    total = paint.get("msPerSec", 0) + tick.get("msPerSec", 0)
    return [f"{paint.get('rate', 0):.1f}", f"{paint.get('mean', 0):.2f}", f"{paint.get('p95', 0):.2f}",
            f"{tick.get('mean', 0):.3f}" + (f" (ring {s['ring']['mean']:.3f})" if "ring" in s else ""),
            f"{total:.1f}", p.get("clock", "")]


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("outdir", type=Path)
    ap.add_argument("--compare", type=Path)
    args = ap.parse_args(argv)
    after = parse(args.outdir)
    (args.outdir / "profile.json").write_text(json.dumps(after, indent=1))
    runs = [("this run", after)]
    if args.compare:
        runs.insert(0, ("before", parse(args.compare)))
    md = ["| Run | Phase | Display | paints/s | paint mean ms | paint p95 ms | tick mean ms | ms/s (paint + tick) | clock |",
          "|---|---|---|---|---|---|---|---|---|"]
    for label, r in runs:
        for phase in ("default", "busy"):
            for disp in ("voices", "scope"):
                md.append("| " + " | ".join([label, phase, disp, *row(label, phase, disp, r)]) + " |")
    for label, r in runs:
        if r["img"]:
            md.append("")
            md.append(f"Primitives ({label}, offscreen {r['img']['offscreen']}, {r['img']['clock']}): " + ", ".join(
                f"{k} {v['mean']:.3f}/{v['p95']:.3f} ms" if isinstance(v, dict) else f"{k}: {v}"
                for k, v in r["img"]["results"].items()))
        for n in r["notes"]:
            md.append(f"- {label}: {n}")
    (args.outdir / "profile.md").write_text("\n".join(md) + "\n")
    print("\n".join(md))
    return 0 if after["phases"] else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
