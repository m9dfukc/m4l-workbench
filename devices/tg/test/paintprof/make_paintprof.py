#!/usr/bin/env python3
"""Profiling patch for tg's two displays in standalone Max (devices/tg/test/paintprof/; never Live).

The boxes of `devices/tg/tg A.amxd` (the saved shell, read as it is) without plugout~, plus:
- `gen~ @gen pp_snap` (pp_snap.genexpr): captures the engine's display buffers (tgstate, tgscope) every
  50 ms of AUDIO time into pp_cst / pp_cring: 200 states in the default state, a 3 s pause in which the
  patch switches the device to a busy state (voices 1-4 on note values, voices 5-8 at audio-rate FM, Macro
  X/Y off centre), 200 states in the busy state. The engine runs under the NonRealTime driver (no sound).
- After the 400th state: DSP off, the audio driver back; 1.5 s later the probe (tg_paintprof_probe.js)
  replays the captured states in wall time at 20 fps into the device's buffers while the displays run
  their own timers, with their profilers on (`profile 1` / `profile 0`; they post "tg_prof ..." lines).
- Then a primitive benchmark (tg_paintprof_img.js, a 160 x 157 v8ui below the face) posts "tg_pp_img ...",
  and the patch quits Max (`max clean; max quit`). A wall-clock safety quits in any case.

Why replay instead of measuring during the render: the NonRealTime driver renders on Max's main thread,
which is also where v8ui paints, so paints during the render are starved and bunched; with DSP off the
main thread is free, as in Live (audio on its own thread). The states are real engine states.

Usage: python3 devices/tg/test/paintprof/make_paintprof.py OUTDIR DRIVER [--amxd PATH]
"""

from __future__ import annotations

import argparse
import json
import shutil
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
DEVICE = HERE.parent.parent
ROOT = DEVICE.parent.parent
sys.path.insert(0, str(DEVICE / "scripts"))
import bootstrap_shell as bs  # noqa: E402

PROBE = "tg_paintprof_probe.js"
IMG = "tg_paintprof_img.js"
SAFETY_MS = 260000
BUSY = ("sync_1 7, sync_2 8, sync_3 6, sync_4 3, v_fm_5 0.85, v_fm_6 0.9, v_fm_7 0.8, v_fm_8 0.95, "
        "macx 0.6, macy 0.2")
TARGETS = ["sync_1", "sync_2", "sync_3", "sync_4", "v_fm_5", "v_fm_6", "v_fm_7", "v_fm_8", "macx", "macy"]


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("outdir", type=Path)
    ap.add_argument("driver", help="audio driver to restore at the end (e.g. 'Core Audio')")
    ap.add_argument("--amxd", type=Path, default=DEVICE / bs.OUT_FILE)
    args = ap.parse_args(argv)
    out = args.outdir.resolve()
    if " " in str(out):
        raise SystemExit(f"make_paintprof: OUTDIR must not contain spaces (Max symbols): {out}")
    out.mkdir(parents=True, exist_ok=True)
    for f in sorted(DEVICE.glob("tg_*.js")) + [DEVICE / "tg.gendsp", HERE / PROBE, HERE / IMG]:
        shutil.copy2(f, out / f.name)
    subprocess.run([sys.executable, str(ROOT / "tools/vendor/gencheck/gencheck.py"), "--max-version", "9.2.0",
                    "--write-gendsp", str(out / "pp_snap.gendsp"), str(HERE / "pp_snap.genexpr")],
                   check=True, stdout=subprocess.DEVNULL)

    _, amxd = bs.read_amxd(args.amxd)
    dev = amxd["patcher"]
    boxes = [b for b in dev["boxes"] if b["box"].get("text") != "plugout~"]
    ids = {b["box"]["id"] for b in boxes}
    lines = [ln for ln in dev["lines"]
             if ln["patchline"]["source"][0] in ids and ln["patchline"]["destination"][0] in ids]
    by_var = {b["box"]["varname"]: b["box"]["id"] for b in boxes if b["box"].get("varname")}
    thisdev = next(b["box"]["id"] for b in boxes if b["box"].get("text") == "live.thisdevice")
    init_id = next(ln["patchline"]["destination"][0] for ln in lines if ln["patchline"]["source"] == [thisdev, 0])

    n = [900]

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

    def wire(s: str, o: int, d: str, i: int) -> None:
        lines.append({"patchline": {"source": [s, o], "destination": [d, i]}})

    x0, y0 = 2000.0, 40.0
    probe = obj(f"v8 {PROBE}", x0, y0 + 600, 1, [""])
    img = add({"maxclass": "v8ui", "filename": IMG, "embed": 0, "numinlets": 1, "numoutlets": 1, "outlettype": [""],
               "parameter_enable": 0, "border": 0, "patching_rect": [x0, y0 + 700, 160.0, 157.0], "presentation": 1,
               "presentation_rect": [380.0, 175.0, 160.0, 157.0],
               "textfile": {"filename": IMG, "flags": 0, "embed": 0, "autowatch": 0}})
    snap = obj("gen~ @gen pp_snap @st ---tgstate @sc ---tgscope @cst pp_cst @cring pp_cring", x0, y0 + 300, 1,
               ["signal"])
    obj("buffer~ pp_cst @samps 19200 1", x0, y0 + 340, 1, ["float", "bang"])
    obj("buffer~ pp_cring @samps 819200 2", x0 + 250, y0 + 340, 1, ["float", "bang"])
    # sequencer in audio time: the snapper's slot count
    g1 = obj(">=~ 199.5", x0, y0 + 380, 2, ["signal"])
    e1 = obj("edge~", x0, y0 + 410, 1, ["bang", "bang"])
    busy = msg(BUSY, x0, y0 + 440)
    route = obj("route " + " ".join(TARGETS), x0, y0 + 470, len(TARGETS) + 1, [""] * (len(TARGETS) + 1))
    wire(snap, 0, g1, 0)
    wire(g1, 0, e1, 0)
    wire(e1, 0, busy, 0)
    wire(busy, 0, route, 0)
    for i, t in enumerate(TARGETS):
        wire(route, i, by_var[t], 0)
    g2 = obj(">=~ 399.5", x0 + 600, y0 + 380, 2, ["signal"])
    e2 = obj("edge~", x0 + 600, y0 + 410, 1, ["bang", "bang"])
    fin = obj("t b b", x0 + 600, y0 + 440, 1, ["bang", "bang"])
    stop_m = msg(f'; dsp stop; dsp setdriver "{args.driver}"', x0 + 600, y0 + 470)
    rep_d = obj("delay 1500", x0 + 600, y0 + 500, 2, ["bang"])
    rep_m = msg("replay", x0 + 600, y0 + 530)
    wire(snap, 0, g2, 0)
    wire(g2, 0, e2, 0)
    wire(e2, 0, fin, 0)
    wire(fin, 1, stop_m, 0)
    wire(fin, 0, rep_d, 0)
    wire(rep_d, 0, rep_m, 0)
    wire(rep_m, 0, probe, 0)
    # the probe drives the displays' profilers, then the primitive benchmark, then quit
    pr = obj("route voices scope done", x0, y0 + 640, 4, ["", "", "", ""])
    wire(probe, 0, pr, 0)
    wire(pr, 0, by_var["voices"], 0)
    wire(pr, 1, by_var["scope"], 0)
    start_m = msg("start", x0, y0 + 670)
    wire(pr, 2, start_m, 0)
    wire(start_m, 0, img, 0)
    idone = obj("route done", x0, y0 + 880, 2, ["", ""])
    quit_m = msg("; max clean; max quit", x0, y0 + 910)
    wire(img, 0, idone, 0)
    wire(idone, 0, quit_m, 0)
    # start: the device's init chain, buffer names to the probe, NonRealTime + DSP on
    lb = obj("loadbang", x0, y0, 1, ["bang"])
    seq = obj("t b b b", x0, y0 + 30, 1, ["bang", "bang", "bang"])
    names = msg("bind ---tgstate ---tgscope, cap pp_cst pp_cring", x0 + 300, y0 + 60)
    dsp_on = msg("; dsp setdriver NonRealTime; dsp start", x0 + 600, y0 + 60)
    wire(lb, 0, seq, 0)
    wire(seq, 2, init_id, 0)
    wire(seq, 1, names, 0)
    wire(names, 0, probe, 0)
    wire(seq, 0, dsp_on, 0)
    hard = obj(f"delay {SAFETY_MS}", x0 + 300, y0 + 120, 2, ["bang"])
    safety_m = msg(f'; dsp stop; dsp setdriver "{args.driver}"; max clean; max quit', x0 + 300, y0 + 150)
    wire(lb, 0, hard, 0)
    wire(hard, 0, safety_m, 0)

    pat = {"patcher": {**{k: v for k, v in dev.items() if k not in ("boxes", "lines", "project", "parameters")},
                       "parameters": dev.get("parameters", {}),
                       "boxes": boxes, "lines": lines, "rect": [40.0, 60.0, 944.0, 360.0],
                       "openinpresentation": 1}}
    (out / "paintprof.maxpat").write_text(json.dumps(pat, indent=1, ensure_ascii=False))
    print(f"wrote {out / 'paintprof.maxpat'} ({len(boxes)} boxes, {len(lines)} cords)")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
