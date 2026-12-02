#!/usr/bin/env python3
"""Summarise one display-probe run (docs/display-probe.md): read OUTDIR/Max.log and OUTDIR/cpu.tsv and write
OUTDIR/results.json and OUTDIR/summary.md.

From Max.log: "ad_phase" (every phase with its wall-clock time), "ad_fail" (why a phase failed), "ad_env",
"ad_pubcheck" (the JS-filled display frames), "ad_seedcheck", "ad_api" (which image and matrix calls exist), "ad_cell start|end" (wall-clock limits of each
measured cell), "ad_prof <candidate>" (the candidate's own timing), "ad_export", "ad_paint" /
"ad_paint_export" (the row painter), "ad_progress" / "ad_engine" (the gen~ check), and Max's own error and
warning lines (gen~ compile errors land there).
From cpu.tsv (cpu_sampler.py): Max's cumulative CPU time; per cell the % of one core between the first and
the last sample inside the cell. "display CPU" = the cell's CPU minus the replay-only cell ("none") at the
same generations per second, i.e. what the candidate added.
If OUTDIR/frames.json exists (check_frames.py), its verdict is appended.

Usage: python3 summarize.py OUTDIR
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path


def parse_log(text: str) -> dict:
    res: dict = {"env": None, "capture": None, "api": [], "cells": {}, "prof": {}, "exports": [], "dumpLines": 0,
                 "phases": [], "fails": [], "pubcheck": None, "paint": [], "paintExports": [], "progress": [],
                 "engine": None, "summary": None, "seedcheck": None, "exportcheck": None, "engvars": [], "engpoll": [], "facts": [], "bisect": [],
                 "consoleErrors": []}
    noise = ("Node for Max", "nodescript", "incorrect architecture", "rnbo")
    for line in text.splitlines():
        m = re.search(r"\[[^\]]* (error|warning)\] \[\d+\] (.*)", line)
        if m and m.group(2).strip() and not m.group(2).startswith("ad_") and not any(k in line for k in noise):
            res["consoleErrors"].append(f"{m.group(1)}: {m.group(2).strip()[:300]}")
        for key, tag in (("phases", "ad_phase"), ("fails", "ad_fail"), ("paint", "ad_paint"),
                         ("paintExports", "ad_paint_export"), ("progress", "ad_progress"), ("engvars", "ad_engvar"),
                         ("engpoll", "ad_engpoll"), ("facts", "ad_fact"), ("bisect", "ad_bisect")):
            m = re.search(tag + r" (?:(\w+) )?(\{.*\})", line)
            if m and (tag != "ad_paint" or "ad_paint_export" not in line):
                d = json.loads(m.group(2)) if m.group(2).startswith('{"') else {"raw": m.group(2)}
                if m.group(1):
                    d["name"] = m.group(1)
                res[key].append(d)
        for key, tag in (("pubcheck", "ad_pubcheck"), ("engine", "ad_engine"), ("summary", "ad_summary"),
                         ("seedcheck", "ad_seedcheck"), ("exportcheck", "ad_exportcheck")):
            m = re.search(tag + r" (\{.*\})", line)
            if m:
                res[key] = json.loads(m.group(1))
        m = re.search(r"ad_env (\{.*\})", line)
        if m:
            res["env"] = json.loads(m.group(1))
            continue
        m = re.search(r"ad_api (\{.*\})", line)
        if m:
            res["api"].append(json.loads(m.group(1)))
            continue
        m = re.search(r"ad_cell (start|end) (\{.*\})", line)
        if m:
            d = json.loads(m.group(2))
            res["cells"].setdefault(d["id"], {"id": d["id"]})[m.group(1)] = d["t"]
            if m.group(1) == "start":
                res["cells"][d["id"]].update({"cand": d["cand"], "gps": d["gps"], "fps": d["fps"]})
            continue
        m = re.search(r"ad_prof (\w+) (\{.*\})", line)
        if m:
            d = json.loads(m.group(2))
            res["prof"][d["cell"]] = {"cand": m.group(1), **d}
            continue
        m = re.search(r"ad_export (\w+) (\{.*\})", line)
        if m:
            res["exports"].append({"cand": m.group(1), **json.loads(m.group(2))})
            continue
        if "ad_dump " in line:
            res["dumpLines"] += 1
    return res


def read_cpu(path: Path) -> list[tuple[int, float]]:
    if not path.exists():
        return []
    out = []
    for ln in path.read_text().splitlines():
        p = ln.split("\t")
        if len(p) == 2:
            out.append((int(p[0]), float(p[1])))
    return out


def cell_cpu(samples: list[tuple[int, float]], t0: int, t1: int) -> float | None:
    inside = [s for s in samples if t0 <= s[0] <= t1]
    if len(inside) < 2 or inside[-1][0] <= inside[0][0]:
        return None
    return 100.0 * (inside[-1][1] - inside[0][1]) / ((inside[-1][0] - inside[0][0]) / 1000.0)


def fmt(v, nd=2) -> str:
    return "-" if v is None else f"{v:.{nd}f}"


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("outdir", type=Path)
    a = ap.parse_args(argv)
    log = (a.outdir / "Max.log").read_text(encoding="utf-8", errors="replace")
    res = parse_log(log)
    cpu = read_cpu(a.outdir / "cpu.tsv")
    for c in res["cells"].values():
        c["cpuPct"] = cell_cpu(cpu, c.get("start", 0), c.get("end", 0)) if "start" in c and "end" in c else None
    base = {c["gps"]: c["cpuPct"] for c in res["cells"].values() if c.get("cand") == "none"}
    for c in res["cells"].values():
        if c.get("cand") not in ("none", "idle") and c["cpuPct"] is not None and base.get(c["gps"]) is not None:
            c["displayCpuPct"] = c["cpuPct"] - base[c["gps"]]
    frames = None
    if (a.outdir / "frames.json").exists():
        frames = json.loads((a.outdir / "frames.json").read_text())
    res["cpuSamples"] = len(cpu)
    (a.outdir / "results.json").write_text(json.dumps({**res, "frames": frames}, indent=1))

    md = [f"# Display probe: {a.outdir.name}", "", "## What happened", ""]
    t_first = res["phases"][0]["t"] if res["phases"] and "t" in res["phases"][0] else None
    for p in res["phases"]:
        rel = f"+{(p['t'] - t_first) / 1000:.1f} s" if t_first and "t" in p else ""
        extra = {k: v for k, v in p.items() if k not in ("t", "name")}
        md.append(f"- phase **{p.get('name')}** {rel} {json.dumps(extra) if extra else ''}")
    if not res["phases"]:
        md.append("- **no ad_phase line at all**: the controller never started (see the console lines below)")
    for f in res["fails"]:
        md.append(f"- **FAILED** in {f.get('phase')}: {f.get('reason')}")
    if res["engine"]:
        md.append(f"- engine check: {json.dumps(res['engine'])}")
    if res["engvars"]:
        md += ["", "| Engine copy | Seed trigger | Samples computed | Generation | Seeds | Ring cell 0 dead (samples) "
               "| Seed-loop iterations | Readback cell 0 ch 0 / ch 1 / ch cur, cell (20,20), next sample | Verdict |",
               "|---|---|---|---|---|---|---|---|---|"]
        for e in res["engvars"]:
            md.append(f"| {e.get('k')} | {e.get('trig')} | {e.get('samples')} "
                      f"| {e.get('gen')} | {e.get('seeds')} | {e.get('lostSamples')} | {e.get('seedIters')} "
                      f"| {e.get('rbCell0Ch0')} / {e.get('rbCell0Ch1')} / {e.get('rbCell0ChCur')}, {e.get('rbCell2020')}, "
                      f"{e.get('nextCell0')} | {e.get('verdict')} |")
        md.append("")
    if res["bisect"]:
        md += ["", "Bisection (r6): each box adds one thing to the one before; the first that fails is the cause.", "",
               "| Box | Adds | Verdict |", "|---|---|---|"]
        md += [f"| {b.get('name')} | {b.get('what')} | {b.get('verdict')} |" for b in res["bisect"]]
        md.append("")
    if res["facts"]:
        md += ["", "Fact boxes (one gen~ semantic each):", ""]
        md += [f"- fact {f.get('k')} ({f.get('name')}): {f.get('verdict')}" for f in res["facts"]]
        md.append("")
    if res["engpoll"]:
        md.append(f"- engine polls (ms, then per copy [samples, generation, seeds, ring-dead samples]): "
                  + "; ".join(f"{p.get('ms')}: {p.get('v')}" for p in res["engpoll"][:12]))
    if res["exportcheck"]:
        md.append(f"- export check (bytes read back before `exportimage`): {json.dumps(res['exportcheck'])}")
    if res["progress"]:
        pg = res["progress"]
        md.append(f"- gen~ progress: {len(pg)} reports, last generation {pg[-1].get('gen')} at +{pg[-1].get('inPhaseMs', 0) / 1000:.1f} s into the phase")
    if res["seedcheck"]:
        md.append(f"- seed lines as gen~ reads them: {json.dumps(res['seedcheck'])}")
    if res["pubcheck"]:
        md.append(f"- display frames (JS kernel) vs the model's slot sums: {json.dumps(res['pubcheck'])}")
    md += ["", "## Max console errors and warnings (not from the probe)", ""]
    md += [f"- {e}" for e in res["consoleErrors"][:40]] or ["- none"]
    md += ["", "## Painted rows (ad_paint_row.js)", ""]
    md += [f"- {json.dumps(p)}" for p in res["paint"]] or ["- no ad_paint line: the painter was never called"]
    md += [f"- export: {json.dumps(p)}" for p in res["paintExports"]]
    md.append("")
    if res["env"]:
        md.append(f"Environment: {json.dumps(res['env'])}")
    md.append(f"CPU samples: {len(cpu)} (cpu.tsv); dump lines: {res['dumpLines']}")
    md += ["", "## API found in v8 / v8ui", ""]
    for x in res["api"]:
        md.append(f"- {json.dumps(x)}")
    md += ["", "## Cells", "",
           "ms/s = time inside the candidate's script per second of wall time (10 ms/s = 1 % of one core). "
           "Process CPU = Max's whole process in % of one core (cpu_sampler.py); display CPU = minus the "
           "replay-only cell at the same gen/s.", "",
           "| Candidate | gen/s | fps cap | paints/s | skipped gens | read mean ms | build mean ms | paint mean / p95 / max ms "
           "| script ms/s | process CPU % | display CPU % | failed |",
           "|---|---|---|---|---|---|---|---|---|---|---|---|"]
    order = {"idle": 0, "none": 1, "runs": 2, "setpixel": 3, "matrix": 4, "pwindow": 5}
    for c in sorted(res["cells"].values(), key=lambda c: (order.get(c.get("cand"), 9), c.get("gps", 0), c.get("fps", 0))):
        p = res["prof"].get(c["id"], {})
        s = p.get("sections", {})
        draw = s.get("paint") or s.get("send") or {}
        md.append("| " + " | ".join([
            str(c.get("cand")), str(c.get("gps")), str(c.get("fps")) if c.get("fps") else "-",
            fmt(p.get("paintsPerSec")), str(p.get("skippedGens", "-")),
            fmt(s.get("read", {}).get("mean"), 3), fmt(s.get("build", {}).get("mean"), 3),
            f"{fmt(draw.get('mean'), 3)} / {fmt(draw.get('p95'), 3)} / {fmt(draw.get('max'), 3)}" if draw else "-",
            fmt(p.get("msPerSec")), fmt(c.get("cpuPct"), 1), fmt(c.get("displayCpuPct"), 1),
            str(p.get("failed") or ""),
        ]) + " |")
    md += ["", "Paint column: for `pwindow` it is the `outlet` call that hands the matrix over (`send`); the pwindow's "
           "own drawing is only in the process CPU. For `runs` the mean runs per paint are in results.json.", ""]
    md += ["## Exports", ""] + [f"- {e['cand']} gen {e['gen']}: {e['result']} ({e['path']})" for e in res["exports"]]
    if frames:
        md += ["", "## Frame check (check_frames.py)", ""] + [f"- {ln}" for ln in frames.get("lines", [])]
    (a.outdir / "summary.md").write_text("\n".join(md) + "\n")
    print("\n".join(md))
    return 0 if res["prof"] and not res["fails"] else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
