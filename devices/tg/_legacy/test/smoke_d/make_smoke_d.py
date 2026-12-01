#!/usr/bin/env python3
"""Minimal smoke-test patch of the variant tg D "Guest" for standalone Max (docs/variant-d.md): the boxes of
`devices/tg/tg D.amxd` as saved, with plugin~ replaced by a test signal (noise bursts at 2 Hz, 0.4 peak:
`noise~ x (phasor~ 2 <~ 0.12) x 0.4` into gen~ inlets 4 and 5, where plugin~'s outlets went) and plugout~
by a recording (record~ into a float32 buffer: gen~ outs 1, 2, 3 and the test signal). A's smoke probe
(devices/tg/test/smoke/tg_smoke_probe.js, copied, unchanged) records the console-side facts: the boxes and
displays as loaded, the cords, both buffers. NonRealTime driver, no sound; Max quits itself.

What it checks (check_smoke_d.py): a clean console from the patch's load on, gen~ compiles and writes both
buffers (the state frames carry Listen's 35 %), the scripts load (displays and painters present, no console
errors), the render with the test signal is finite, not silent and below full scale.

Timeline in AUDIO ms (A's audio-clock sequencer, simplified; see devices/tg/test/smoke/make_smoke.py for why):
0 record on, probe boxes / cords / snapshot; 100 the device's init chain gets a bang (live.thisdevice does not
fire outside Live); 300 snapshot; 4000 snapshot, record off, DSP off and the driver back; then writewave,
the probe's report, quit.

Usage: python3 devices/tg/test/smoke_d/make_smoke_d.py OUTDIR DRIVER [--amxd PATH]
"""

from __future__ import annotations

import argparse
import json
import shutil
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
DEVICE = HERE.parent.parent
sys.path.insert(0, str(DEVICE / "scripts"))
from bootstrap_shell_v01 import read_amxd  # noqa: E402

PROBE_SRC = DEVICE / "test" / "smoke" / "tg_smoke_probe.js"
PROBE = PROBE_SRC.name
REC_MS = 5000
SAFETY_MS = 90000
REPORT_AFTER_MS = 1500
TARGETS = ["probe", "thr", "rec", "init", "finish"]
STEPS = [
    (0, ["rec 1", "probe boxes", "probe cords", "probe snap load"]),
    (100, ["probe step init", "init bang"]),
    (200, ["probe snap init"]),
    (3700, ["probe snap end", "probe step end", "rec 0", "finish bang"]),
]


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("outdir", type=Path)
    ap.add_argument("driver")
    ap.add_argument("--amxd", type=Path, default=DEVICE / "tg D.amxd")
    args = ap.parse_args(argv)
    out = args.outdir.resolve()
    if " " in str(out):
        raise SystemExit(f"make_smoke_d: OUTDIR must not contain spaces (Max symbols): {out}")
    out.mkdir(parents=True, exist_ok=True)
    _, amxd = read_amxd(args.amxd)
    dev = amxd["patcher"]
    code = (dev.get("project") or {}).get("contents", {}).get("code", {})
    for f in sorted(code):
        shutil.copy2(DEVICE / f, out / f)
    shutil.copy2(PROBE_SRC, out / PROBE)

    io = {b["box"]["id"]: b["box"]["text"] for b in dev["boxes"] if b["box"].get("text") in ("plugin~", "plugout~")}
    boxes = [b for b in dev["boxes"] if b["box"]["id"] not in io]
    ids = {b["box"]["id"] for b in boxes}
    plugin_dest = [ln["patchline"]["destination"] for ln in dev["lines"]
                   if io.get(ln["patchline"]["source"][0]) == "plugin~"]
    lines = [ln for ln in dev["lines"]
             if ln["patchline"]["source"][0] in ids and ln["patchline"]["destination"][0] in ids]
    for b in boxes:
        b["box"].setdefault("varname", "smk_" + b["box"]["id"])

    def find(pred) -> str:
        hits = [b["box"]["id"] for b in boxes if pred(b["box"])]
        assert len(hits) == 1, f"expected one box, found {hits}"
        return hits[0]

    gen_id = find(lambda x: str(x.get("text", "")).startswith("gen~ "))
    thisdev = find(lambda x: x.get("text") == "live.thisdevice")
    init_id = next(ln["patchline"]["destination"][0] for ln in lines if ln["patchline"]["source"] == [thisdev, 0])
    n = [900]

    def add(box: dict) -> str:
        n[0] += 1
        box = {"id": f"obj-{n[0]}", **box}
        box.setdefault("varname", f"smk_obj-{n[0]}")
        boxes.append({"box": box})
        return box["id"]

    def obj(text: str, x: float, y: float, nin: int, outs: list[str], **kw) -> str:
        return add({"maxclass": "newobj", "text": text, "numinlets": nin, "numoutlets": len(outs),
                    "outlettype": outs, "patching_rect": [x, y, max(60.0, 7.0 * len(text)), 22.0], **kw})

    def msg(text: str, x: float, y: float) -> str:
        return add({"maxclass": "message", "text": text, "numinlets": 2, "numoutlets": 1, "outlettype": [""],
                    "patching_rect": [x, y, min(400.0, max(60.0, 7.0 * len(text))), 22.0]})

    def wire(s: str, o: int, d: str, i: int) -> None:
        lines.append({"patchline": {"source": [s, o], "destination": [d, i]}})

    x0, y0 = 2000.0, 40.0
    # the test signal where plugin~ sat: noise bursts, 60 ms every 500 ms, 0.4 peak
    nz = obj("noise~", x0 + 900, y0 + 300, 0, ["signal"])
    ph = obj("phasor~ 2", x0 + 980, y0 + 300, 2, ["signal"])
    lt = obj("<~ 0.12", x0 + 980, y0 + 330, 2, ["signal"])
    gate = obj("*~", x0 + 900, y0 + 360, 2, ["signal"])
    sig = obj("*~ 0.4", x0 + 900, y0 + 390, 2, ["signal"])
    wire(ph, 0, lt, 0)
    wire(nz, 0, gate, 0)
    wire(lt, 0, gate, 1)
    wire(gate, 0, sig, 0)
    assert sorted(d[1] for d in plugin_dest) == [4, 5], plugin_dest
    for d, i in plugin_dest:
        wire(sig, 0, d, i)

    probe = obj(f"v8 {PROBE}", x0, y0 + 600, 1, [""], varname="smk_probe")
    dsps = obj("dspstate~", x0 + 400, y0 + 350, 1, ["int", "float", "int", "int"])
    per = obj("!/ 1000.", x0 + 400, y0 + 380, 2, [""])
    inc = obj("sig~", x0 + 400, y0 + 410, 1, ["signal"])
    acc = obj("+=~", x0 + 400, y0 + 440, 2, ["signal"])
    obj("buffer~ smk_clock @samps 1", x0 + 600, y0 + 440, 1, ["float", "bang"])
    poke = obj("poke~ smk_clock", x0 + 400, y0 + 470, 3, ["signal"])
    wire(dsps, 1, per, 0)
    wire(per, 0, inc, 0)
    wire(inc, 0, acc, 0)
    wire(acc, 0, poke, 0)
    buf = obj(f"buffer~ smk_rec_d {REC_MS} 4 @format float32", x0, y0 + 470, 1, ["float", "bang"])
    rec = obj("record~ smk_rec_d 4", x0, y0 + 500, 6, ["signal"], varname="smk_rec_d")
    for o in range(3):
        wire(gen_id, o, rec, o)
    wire(sig, 0, rec, 3)

    starts, t = [], 0.0
    for w, _ in STEPS:
        t += w
        starts.append(t)
    gte = obj(">=~ 1000000000.", x0 + 400, y0 + 530, 2, ["signal"])
    edge = obj("edge~", x0 + 400, y0 + 560, 1, ["bang", "bang"])
    cnt = obj(f"counter 1 {len(STEPS) + 10}", x0 + 400, y0 + 590, 5, ["int", "", "", "int"])
    sel = obj("sel " + " ".join(str(k) for k in range(len(STEPS))), x0 + 400, y0 + 620, len(STEPS) + 1,
              ["bang"] * len(STEPS) + [""])
    wire(acc, 0, gte, 0)
    wire(gte, 0, edge, 0)
    wire(edge, 0, cnt, 0)
    wire(cnt, 0, sel, 0)
    route = obj("route " + " ".join(TARGETS), x0, y0 + 650, len(TARGETS) + 1, [""] * (len(TARGETS) + 1))
    step_boxes = []
    for k, (_, msgs) in enumerate(STEPS):
        m = list(msgs) + ([f"thr {STEPS[k + 1][0]:g}"] if k + 1 < len(STEPS) else [])
        mb = msg(", ".join(m), x0 + 900, y0 + 40 + 30 * k)
        if k > 0:
            wire(sel, k, mb, 0)
        wire(mb, 0, route, 0)
        step_boxes.append(mb)
    thr_t = obj("t f b", x0 + 600, y0 + 530, 1, ["float", "bang"])
    snap = obj("snapshot~", x0 + 600, y0 + 560, 2, ["float"])
    snap_t = obj("t f f", x0 + 600, y0 + 590, 1, ["float", "float"])
    plus = obj("+ 0.", x0 + 700, y0 + 620, 2, ["float"])
    mark = obj("prepend mark", x0 + 800, y0 + 620, 1, [""])
    wire(acc, 0, snap, 0)
    wire(thr_t, 1, snap, 0)
    wire(snap, 0, snap_t, 0)
    wire(snap_t, 1, mark, 0)
    wire(mark, 0, probe, 0)
    wire(snap_t, 0, plus, 1)
    wire(thr_t, 0, plus, 0)
    wire(plus, 0, gte, 1)
    finish = obj("t b b", x0 + 300, y0 + 180, 1, ["bang", "bang"])
    tgt = {"probe": probe, "thr": thr_t, "rec": rec, "init": init_id, "finish": finish}
    for i, name in enumerate(TARGETS):
        wire(route, i, tgt[name], 0)

    lb = obj("loadbang", x0, y0, 1, ["bang"])
    seq = obj("t b b b", x0, y0 + 30, 1, ["bang", "bang", "bang"])
    names = msg("bind ---tgstate ---tgscope, clock smk_clock", x0 + 600, y0 + 60)
    dsp_on = msg("; dsp setdriver NonRealTime; dsp start", x0 + 300, y0 + 60)
    wire(lb, 0, seq, 0)
    wire(seq, 2, names, 0)
    wire(names, 0, probe, 0)
    wire(seq, 1, dsp_on, 0)
    wire(seq, 0, step_boxes[0], 0)
    safety = obj(f"delay {SAFETY_MS}", x0 + 300, y0 + 120, 2, ["bang"])
    wire(lb, 0, safety, 0)
    wire(safety, 0, finish, 0)
    stop_m = msg(f'; dsp stop; dsp setdriver "{args.driver}"', x0 + 300, y0 + 210)
    rep_d = obj(f"delay {REPORT_AFTER_MS}", x0 + 300, y0 + 240, 2, ["bang"])
    rep_t = obj("t b b", x0 + 300, y0 + 270, 1, ["bang", "bang"])
    rep_m = msg(f"report {out / 'probe.json'}", x0 + 300, y0 + 300)
    wire(finish, 1, stop_m, 0)
    wire(finish, 0, rep_d, 0)
    wire(rep_d, 0, rep_t, 0)
    w = msg(f"writewave {out / 'render.wav'}", x0 + 500, y0 + 300)
    wire(rep_t, 1, w, 0)
    wire(w, 0, buf, 0)
    wire(rep_t, 0, rep_m, 0)
    wire(rep_m, 0, probe, 0)
    done = obj("route done", x0 + 300, y0 + 330, 2, ["", ""])
    quit_m = msg("; max clean; max quit", x0 + 300, y0 + 360)
    wire(probe, 0, done, 0)
    wire(done, 0, quit_m, 0)
    hard = obj(f"delay {SAFETY_MS + 8000}", x0 + 500, y0 + 360, 2, ["bang"])
    wire(lb, 0, hard, 0)
    wire(hard, 0, quit_m, 0)

    pat = {"patcher": {**{k: v for k, v in dev.items() if k not in ("boxes", "lines", "project", "parameters")},
                       "parameters": dev.get("parameters", {}),
                       "boxes": boxes, "lines": lines, "rect": [40.0, 60.0, 944.0, 300.0],
                       "openinpresentation": 1}}
    (out / "smoke_d.maxpat").write_text(json.dumps(pat, indent=1, ensure_ascii=False))
    expected = {"amxd": str(args.amxd), "files": sorted(code), "lines": [ln["patchline"] for ln in lines],
                "varname": {b["box"]["id"]: b["box"]["varname"] for b in boxes},
                "steps": [{"planned_ms": starts[k], "messages": m} for k, (_, m) in enumerate(STEPS)]}
    (out / "smoke-expected.json").write_text(json.dumps(expected, indent=1, ensure_ascii=False))
    print(f"wrote {out / 'smoke_d.maxpat'} ({len(boxes)} boxes, {len(lines)} cords)")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
