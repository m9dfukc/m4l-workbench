#!/usr/bin/env python3
"""Display probe patch for automaton in standalone Max (devices/automata/test/display/; never Live).
See docs/display-probe.md for what it measures and how to read the output.

Writes OUTDIR/display_probe.maxpat, one OUTDIR/probe_engine_v<k>.gendsp per engine copy (ENGINES: the three
seed triggers set as Param defaults), one OUTDIR/probe_fact_<name>.gendsp per fact box (FACTS), each after
gencheck --strict for 9.1.5 and 9.2.0 (--write-gendsp for 9.2.0), and, when OUTDIR is not this folder,
copies of the scripts. Run with
no OUTDIR it rewrites the reference copy in this folder (parsed by tools/check.sh). The runner
(run_display_probe.sh) generates a fresh copy into build/automata/display-probe/<tag>/ and opens that one.

The display frames (generations 1000..1239) are computed in Max by ad_probe.js's copy of the kernel (since
r3; r2's `buffer~ read` of a WAV never finished). Two slot sums from the Python model (probe_model.expected:
round 3b fixA2 on round 3's jittered lattice, rule NW6) go into the patch, so the controller can tell
whether that copy and Buffer.poke produced the model's frames.

The patch (ad_probe.js drives the phases; see its header):
- loadbang -> seed lines, buffer names, pubinfo/pubsum to the controller, then `start`. No DSP at load.
- Display candidates side by side in presentation: (a) v8ui ad_disp_runs.js, (b1) v8ui ad_disp_image.js
  in mode setpixel, (b2) the same file in mode matrix, (c) v8 ad_disp_matrix.js -> jit.pwindow @interp 0.
- Painted rows: a live.numbox and a live.text, 112 x 16, jspainterfile ad_paint_row.js.
- Four engine copies `gen~ @gen probe_engine_v<k> @seedl ad_seed @pub ad_eng<k> @head ad_eh<k>` (65 slots
  each) run side by side in the engine check; the controller polls their headers. Since r5 they differ in
  the seed trigger (first-sample History, sample counter, request message, all three); the route word
  `eng` reaches all four (`seedreq`).
- r7: copies 0..2 are the fixed engine (three triggers / counter / request), copy 3 the fixed engine with
  the constants first put back; seven boxes `gen~ @gen probe_bis_<name> @fb ad_b<k>` (buffer~ ad_b<k>
  @samps 32 1) test the r6 rule (b4/b5/s1 controls; b6/s3 without the constant first; b7/s4 with a
  comparison); probe_engine_export.gendsp (copy 0 with Data for Buffer) is for tools/gen-export.sh only.
- Six fact boxes `gen~ @gen probe_fact_<name> @fb ad_f<k>` (buffer~ ad_f<k> @samps 32 1), one gen~ semantic
  each; route words `f3` (Param p) and `f5` (Param req) reach the two that take messages. dspstate~ -> `dspstate`, `dspsr`. The driver change and `dsp start` are two messages
  (`dspdriver`, `dspstart`, 500 ms apart).
- --engine-only: the controller gets `engineonly 1` and runs only the export check and the engine check
  (about 30 s instead of about 2.5 min).
- A wall-clock safety: `safety` to the controller (it posts the phase it was stuck in), then DSP off,
  the driver back, `max clean; max quit`.

Usage: UV_CACHE_DIR=.uv-cache uv run --project tools python devices/automata/test/display/make_display_probe.py
           [OUTDIR] [DRIVER] [--dist 27] [--seed 1] [--engine-only]
"""

from __future__ import annotations

import argparse
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
sys.path.insert(0, str(HERE))
import probe_model as M  # noqa: E402

SCRIPTS = ["ad_probe.js", "ad_disp_runs.js", "ad_disp_image.js", "ad_disp_matrix.js", "ad_paint_row.js"]
SAFETY_MS = 230000
PUB_WARM = 1000
PUB_SLOTS = 240
SUM_SLOTS = [0, PUB_SLOTS - 1]
ENG_SLOTS = 65         # = probe_engine's Param defaults (warm 0, slots 65, maxgen 64): slot = generation
# engine copies: (k, tstart, tcount, treq, preinit) = ad_probe.js ENGINES. r7: copies 0..2 are the fixed engine
# (no constant first for the top-level-only variables, every if a comparison) with all three / the counter /
# the request trigger; copy 3 puts the constants first back but keeps the comparisons.
ENGINES = [(0, 1, 1, 1, False), (1, 0, 1, 0, False), (2, 0, 0, 1, False), (3, 1, 1, 1, True)]
# bisection boxes: (k, name) = ad_probe.js BISECT (probe_bis_<name>.genexpr)
BISECT = [(1, "b4"), (2, "b5"), (3, "b6"), (4, "b7"), (5, "s1"), (6, "s3"), (7, "s4")]
PREINIT = "seed = 0;\ntick = 0;\nctick = 0;\ngnew = 0;\ninc = 0;\npubnow = 0;\n"


def bare_ifs_on_constants(src: str) -> list[str]:
    """`if (v)` on a variable that was first set to a constant at the top level: r6's exported C++ shows
    gen~ compiles such an if with that constant (`if (((int)0))`) and drops the block without a message."""
    import re
    first_const = {}
    hits = []
    depth = 0
    for i, line in enumerate(src.split("\n"), 1):
        code = line.split("//")[0]
        m = re.match(r"^(\w+)\s*=\s*-?[\d.]+\s*;\s*$", code)
        if depth == 0 and m:
            first_const.setdefault(m.group(1), i)
        for mm in re.finditer(r"\bif\s*\(\s*(\w+)\s*\)", code):
            if mm.group(1) in first_const:
                hits.append(f"line {i}: if ({mm.group(1)}) after `{mm.group(1)} = <constant>` on line {first_const[mm.group(1)]}")
        depth += code.count("{") - code.count("}")
    return hits
# fact boxes: (k, name) = ad_probe.js FACTS
FACTS = [(1, "history"), (2, "firstblock"), (3, "param"), (4, "elapsed"), (5, "request"), (6, "nested")]
ROUTE = ["runs", "setpixel", "matrix", "pwindow", "numbox", "text", "dspdriver", "dspstart", "dspoff", "done",
         "eng", "f3", "f5"]


def variant_text(tstart: int, tcount: int, treq: int, preinit: bool = False) -> str:
    """probe_engine.genexpr with the defaults of the three seed triggers replaced, and (preinit) the constants
    first put back for seed, tick, ctick, gnew, inc and pubnow (r7 copy 3: is the comparison form enough?)."""
    src = (HERE / "probe_engine.genexpr").read_text()
    if preinit:
        anchor = "nslot = max(1, floor(slots));\n"
        assert anchor in src, "probe_engine.genexpr: the preinit anchor line changed"
        src = src.replace(anchor, anchor + PREINIT)
    bad = bare_ifs_on_constants(src)
    assert not bad, "bare if on a constant-initialised variable: " + "; ".join(bad)
    for name, val, default in (("tstart", tstart, 1), ("tcount", tcount, 0), ("treq", treq, 0)):
        a = f"Param {name}({default}, min = 0, max = 1);"
        assert a in src, f"probe_engine.genexpr: the Param line of {name} changed; update variant_text"
        src = src.replace(a, f"Param {name}({val}, min = 0, max = 1);")
    return src


def export_text() -> str:
    """Engine copy 0 for tools/gen-export.sh: the exporter refuses Buffer ("Buffer is not supported for code
    export. Use Data instead.", Max.log 2026-12-01), so the three Buffers become Data of the same size.
    The control structure, which the C++ is read for, is unchanged."""
    src = variant_text(1, 1, 1)
    for a, b in (('Buffer seedl("ad_seed_unbound");', "Data seedl(160, 2);"),
                 ('Buffer pub("ad_eng_unbound");', f"Data pub({ENG_SLOTS * 25600}, 1);"),
                 ('Buffer head("ad_eh_unbound");', "Data head(16, 1);")):
        assert a in src, a
        src = src.replace(a, b)
    return src


def pub_sums(dist: int, seed: int) -> list[int]:
    """Sums of the model's classes in the display slots SUM_SLOTS (generations PUB_WARM + k)."""
    e = M.expected([PUB_WARM + k for k in SUM_SLOTS], 0, 6, dist, seed)
    return [int(e[PUB_WARM + k].sum()) for k in SUM_SLOTS]


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("outdir", type=Path, nargs="?", default=HERE)
    ap.add_argument("driver", nargs="?", default="Core Audio", help="audio driver to restore at the end")
    ap.add_argument("--dist", type=int, default=27, help="jittered lattice mean spacing, default 27")
    ap.add_argument("--seed", type=int, default=1, help="jittered lattice random seed, default 1")
    ap.add_argument("--engine-only", action="store_true", help="only the export check and the engine check")
    args = ap.parse_args(argv)
    out = args.outdir.resolve()
    if " " in str(out):
        raise SystemExit(f"make_display_probe: OUTDIR must not contain spaces (Max symbols): {out}")
    out.mkdir(parents=True, exist_ok=True)
    reference = out == HERE
    # per engine copy: gencheck --strict for both Max versions (as tools/check.sh), then the .gendsp exactly
    # as check.sh writes one: gencheck for 9.2.0, into a fresh path, then moved
    gc = str(ROOT / "tools/vendor/gencheck/gencheck.py")
    with tempfile.TemporaryDirectory() as td:
        jobs = []
        for k, ts, tc, tq, pre in ENGINES:
            src = Path(td) / f"probe_engine_v{k}.genexpr"
            src.write_text(variant_text(ts, tc, tq, pre))
            jobs.append((src, f"probe_engine_v{k}"))
        src = Path(td) / "probe_engine_export.genexpr"
        src.write_text(export_text())
        jobs.append((src, "probe_engine_export"))
        jobs += [(HERE / f"probe_fact_{name}.genexpr", f"probe_fact_{name}") for _, name in FACTS]
        jobs += [(HERE / f"probe_bis_{name}.genexpr", f"probe_bis_{name}") for _, name in BISECT]
        for src, stem in jobs:
            for v in ("9.1.5", "9.2.0"):
                subprocess.run([sys.executable, gc, "--max-version", v, "--strict", str(src)], check=True)
            tmp = Path(td) / f"{stem}.gendsp"
            subprocess.run([sys.executable, gc, "--max-version", "9.2.0", "--write-gendsp", str(tmp), str(src)],
                           check=True, stdout=subprocess.DEVNULL)
            shutil.move(str(tmp), str(out / f"{stem}.gendsp"))
    rows, cols = M.seed_lines(args.dist, args.seed)
    sums = pub_sums(args.dist, args.seed)
    if not reference:
        for f in SCRIPTS:
            shutil.copy2(HERE / f, out / f)

    boxes: list[dict] = []
    lines: list[dict] = []
    n = [0]

    def add(box: dict) -> str:
        n[0] += 1
        box = {"id": f"obj-{n[0]}", **box}
        boxes.append({"box": box})
        return box["id"]

    def obj(text: str, x: float, y: float, nin: int, outs: list[str], **kw) -> str:
        return add({"maxclass": "newobj", "text": text, "numinlets": nin, "numoutlets": len(outs),
                    "outlettype": outs, "patching_rect": [x, y, max(60.0, 7.0 * len(text)), 22.0], **kw})

    def msg(text: str, x: float, y: float) -> str:
        return add({"maxclass": "message", "text": text, "numinlets": 2, "numoutlets": 1, "outlettype": [""],
                    "patching_rect": [x, y, min(500.0, max(60.0, 7.0 * len(text))), 22.0]})

    def v8(fname: str, x: float, y: float) -> str:
        return obj(f"v8 {fname}", x, y, 1, [""], filename=fname,
                   saved_object_attributes={"embed": 0, "parameter_enable": 0},
                   textfile={"filename": fname, "flags": 0, "embed": 0, "autowatch": 0})

    def v8ui(fname: str, x: float, y: float, px: float) -> str:
        return add({"maxclass": "v8ui", "filename": fname, "embed": 0, "border": 0, "numinlets": 1, "numoutlets": 1,
                    "outlettype": [""], "parameter_enable": 0, "patching_rect": [x, y, 160.0, 160.0],
                    "presentation": 1, "presentation_rect": [px, 30.0, 160.0, 160.0],
                    "textfile": {"filename": fname, "flags": 0, "embed": 0, "autowatch": 0}})

    def label(text: str, px: float, py: float = 8.0, w: float = 160.0) -> str:
        return add({"maxclass": "comment", "text": text, "numinlets": 1, "numoutlets": 0,
                    "patching_rect": [px, 800.0 + py, w, 20.0], "presentation": 1,
                    "presentation_rect": [px, py, w, 20.0]})

    def wire(s: str, o: int, d: str, i: int) -> None:
        lines.append({"patchline": {"source": [s, o], "destination": [d, i]}})

    # the displays and the painted rows first (front of the z-order)
    pos = {"runs": 10.0, "setpixel": 180.0, "matrix": 350.0, "pwindow": 520.0}
    d_runs = v8ui("ad_disp_runs.js", 600.0, 400.0, pos["runs"])
    d_setp = v8ui("ad_disp_image.js", 780.0, 400.0, pos["setpixel"])
    d_matx = v8ui("ad_disp_image.js", 960.0, 400.0, pos["matrix"])
    pwin = add({"maxclass": "jit.pwindow", "numinlets": 1, "numoutlets": 2, "outlettype": ["jit_matrix", ""],
                "patching_rect": [1140.0, 440.0, 160.0, 160.0], "presentation": 1,
                "presentation_rect": [pos["pwindow"], 30.0, 160.0, 160.0], "interp": 0, "sync": 1})
    # live.numbox / live.text modelled on tg.amxd's Max-saved painted boxes (v_fm_1, hard_sync)
    numbox = add({"maxclass": "live.numbox", "varname": "probe_rate", "fontname": "Ableton Sans Medium",
                  "fontsize": 9.5, "numinlets": 1, "numoutlets": 2, "outlettype": ["", "float"],
                  "parameter_enable": 1, "patching_rect": [600.0, 640.0, 112.0, 16.0], "presentation": 1,
                  "presentation_rect": [10.0, 200.0, 112.0, 16.0], "jspainterfile": "ad_paint_row.js",
                  "saved_attribute_attributes": {"valueof": {
                      "parameter_longname": "Probe Rate", "parameter_shortname": "Rate", "parameter_type": 0,
                      "parameter_initial_enable": 1, "parameter_initial": [8.0], "parameter_unitstyle": 1,
                      "parameter_modmode": 2, "parameter_linknames": 0, "parameter_mmin": 0.0,
                      "parameter_mmax": 100.0, "parameter_info": "Display probe: a painted value row.",
                      "parameter_annotation_name": "Probe Rate"}},
                  "annotation": "Display probe: a painted value row.", "annotation_name": "Probe Rate"})
    textbox = add({"maxclass": "live.text", "varname": "probe_clock", "fontname": "Ableton Sans Medium",
                   "fontsize": 9.5, "numinlets": 1, "numoutlets": 2, "outlettype": ["", ""], "parameter_enable": 1,
                   "patching_rect": [600.0, 670.0, 112.0, 16.0], "presentation": 1,
                   "presentation_rect": [10.0, 216.0, 112.0, 16.0], "jspainterfile": "ad_paint_row.js",
                   "outputmode": 1, "mode": 1, "text": "Free", "texton": "Sync",
                   "saved_attribute_attributes": {"valueof": {
                       "parameter_longname": "Probe Clock", "parameter_shortname": "Clock", "parameter_type": 2,
                       "parameter_initial_enable": 1, "parameter_initial": [0], "parameter_unitstyle": 1,
                       "parameter_modmode": 4, "parameter_linknames": 0, "parameter_enum": ["Off", "On"],
                       "parameter_mmax": 1, "parameter_info": "Display probe: a painted two-state word.",
                       "parameter_annotation_name": "Probe Clock"}},
                   "annotation": "Display probe: a painted two-state word.", "annotation_name": "Probe Clock"})
    for name, text in (("runs", "(a) v8ui runs"), ("setpixel", "(b1) v8ui Image setpixel"),
                       ("matrix", "(b2) v8ui Image from matrix"), ("pwindow", "(c) jit.pwindow")):
        label(text, pos[name])
    label("painted rows (live.numbox, live.text)", 130.0, 207.0, 300.0)

    # buffers
    obj("buffer~ ad_seed @samps 160 2", 420.0, 300.0, 1, ["float", "bang"])
    obj(f"buffer~ ad_pub @samps {PUB_SLOTS * 25600} 1", 420.0, 330.0, 1, ["float", "bang"])
    obj("buffer~ ad_head @samps 16 1", 420.0, 360.0, 1, ["float", "bang"])
    for k, _ in BISECT:
        obj(f"buffer~ ad_b{k} @samps 32 1", 1200.0, 390.0 + 30.0 * k, 1, ["float", "bang"])
    for k, *_ in ENGINES:
        obj(f"buffer~ ad_eng{k} @samps {ENG_SLOTS * 25600} 1", 420.0, 390.0 + 60.0 * k, 1, ["float", "bang"])
        obj(f"buffer~ ad_eh{k} @samps 16 1", 420.0, 420.0 + 60.0 * k, 1, ["float", "bang"])
    for k, _ in FACTS:
        obj(f"buffer~ ad_f{k} @samps 32 1", 800.0, 390.0 + 30.0 * k, 1, ["float", "bang"])

    # controller and routing
    probe = v8("ad_probe.js", 30.0, 520.0)
    route = obj("route " + " ".join(ROUTE), 30.0, 560.0, len(ROUTE) + 1, [""] * (len(ROUTE) + 1))
    wire(probe, 0, route, 0)
    v8m = v8("ad_disp_matrix.js", 1140.0, 400.0)
    engs = [obj(f"gen~ @gen probe_engine_v{k} @seedl ad_seed @pub ad_eng{k} @head ad_eh{k}", 30.0,
                300.0 + 30.0 * k, 1, ["signal", "signal"]) for k, *_ in ENGINES]
    facts = {k: obj(f"gen~ @gen probe_fact_{name} @fb ad_f{k}", 1000.0, 390.0 + 30.0 * k, 1, ["signal"])
             for k, name in FACTS}
    for k, name in BISECT:
        extra = " @seedl ad_seed" if name.startswith("b") else ""
        obj(f"gen~ @gen probe_bis_{name} @fb ad_b{k}{extra}", 1400.0, 390.0 + 30.0 * k, 1, ["signal"])
    dsp_drv = msg("; dsp setdriver NonRealTime", 30.0, 620.0)
    dsp_go = msg("; dsp start", 200.0, 620.0)
    dsp_off = msg(f'; dsp stop; dsp setdriver "{args.driver}"', 300.0, 650.0)
    quit_m = msg(f'; dsp stop; dsp setdriver "{args.driver}"; max clean; max quit', 30.0, 660.0)
    for k, dest in enumerate([d_runs, d_setp, d_matx, v8m, numbox, textbox, dsp_drv, dsp_go, dsp_off, quit_m]):
        wire(route, k, dest, 0)
    for e in engs:
        wire(route, ROUTE.index("eng"), e, 0)
    wire(route, ROUTE.index("f3"), facts[3], 0)
    wire(route, ROUTE.index("f5"), facts[5], 0)
    wire(v8m, 0, pwin, 0)

    # DSP state to the controller
    dst = obj("dspstate~", 200.0, 460.0, 1, ["int", "float", "int", "int"])
    pr_d = obj("prepend dspstate", 200.0, 490.0, 1, [""])
    pr_s = obj("prepend dspsr", 330.0, 490.0, 1, [""])
    wire(dst, 0, pr_d, 0)
    wire(dst, 1, pr_s, 0)
    wire(pr_d, 0, probe, 0)
    wire(pr_s, 0, probe, 0)

    # start: seed lines, names, the file's facts, then `start` (no DSP at load)
    lb = obj("loadbang", 30.0, 30.0, 1, ["bang"])
    seq = obj("t b b", 30.0, 60.0, 1, ["bang", "bang"])
    init_txt = ("seedrows " + " ".join(map(str, rows)) + ", seedcols " + " ".join(map(str, cols))
                + ("" if reference else f", outdir {out}")
                + f", pubinfo {PUB_WARM} {PUB_SLOTS}"
                + "".join(f", pubsum {k} {s}" for k, s in zip(SUM_SLOTS, sums))
                + (", engineonly 1" if args.engine_only else "")
                + ", names ad_pub ad_head ad_seed")
    init_m = msg(init_txt, 300.0, 100.0)
    start_m = msg("start", 30.0, 100.0)
    wire(lb, 0, seq, 0)
    wire(seq, 1, init_m, 0)
    wire(init_m, 0, probe, 0)
    wire(seq, 0, start_m, 0)
    wire(start_m, 0, probe, 0)

    # wall-clock safety: the controller posts where it was stuck, then the patch quits Max
    hard = obj(f"delay {SAFETY_MS}", 600.0, 30.0, 2, ["bang"])
    hard_t = obj("t b b", 600.0, 60.0, 1, ["bang", "bang"])
    safety_m = msg("safety", 700.0, 90.0)
    wire(lb, 0, hard, 0)
    wire(hard, 0, hard_t, 0)
    wire(hard_t, 1, safety_m, 0)
    wire(safety_m, 0, probe, 0)
    wire(hard_t, 0, quit_m, 0)

    pat = {"patcher": {"fileversion": 1,
                       "appversion": {"major": 9, "minor": 2, "revision": 0, "architecture": "x64", "modernui": 1},
                       "classnamespace": "box", "rect": [40.0, 80.0, 700.0, 250.0], "openinpresentation": 1,
                       "boxes": boxes, "lines": lines}}
    (out / "display_probe.maxpat").write_text(json.dumps(pat, indent=1, ensure_ascii=False) + "\n")
    print(f"wrote {out / 'display_probe.maxpat'} ({len(boxes)} boxes, {len(lines)} cords; seed jit{args.dist} "
          f"seed {args.seed}: {len(rows)} row lines, {len(cols)} column lines)"
          + f"; display slot sums {sums}" + ("; ENGINE ONLY" if args.engine_only else ""))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
