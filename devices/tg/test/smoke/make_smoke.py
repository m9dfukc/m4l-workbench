#!/usr/bin/env python3
"""Smoke-test patch for standalone Max: the boxes of `devices/tg/tg A.amxd` (face r2c; the saved shell, read as it is,
not regenerated) with plugout~ replaced by two 5-channel record~ recordings (gen~ outs 1-4 + clock), plus the probe
tg_smoke_probe.js, which runs the timeline in AUDIO time and then quits Max (NonRealTime driver, no sound).

Why the scheduler and an audio clock: with the NonRealTime driver Max's main thread (where v8 and the UI
run) is blocked for seconds up to minutes while audio renders (runs 1 and 2, 2026-12-01: wall-clock
delays bunched up with no audio in between; a v8 Task as sequencer got a slice only every ~100 s). The
scheduler keeps running between signal vectors, so the timeline is driven by audio: a clock in ms since DSP
on (dspstate~ sample rate -> !/ 1000. -> sig~ -> +=~, also poked into `buffer~ smk_clock` for the probe and
recorded as channel 5) -> `>=~ <threshold>` -> edge~ -> counter -> sel -> one message box per step, which
sends its messages through `route <targets>` and sets the next threshold (`thr <wait ms>` = the clock at
that moment, read by snapshot~, + wait; the clock reading also goes to the probe as the step's `mark`).
The probe only logs.

Recordings: record~ into float32 buffers (gen~ outs 1-4 + the clock), written with writewave after DSP off
(sfrecord~ throttles the NonRealTime render, see the recorder comment below).

Timeline (audio ms): steps() below. In short: record default.wav; boxes, cords, buffer snapshot; a bang into
the device's init chain (the `t b b` after live.thisdevice); Edit Channel 1, 2, 3, 0 with the hidden
twins read after each; stop default.wav (default state, Run on); record pulses.wav; Sync 1..8 to 21
(Man); MIDI note-on / note-off pairs into stripnote (notein cannot be reached in standalone Max), pitches
60 .. 72 and 57 (A fires every voice on Man: face r2c has no Trig button); Sync 1 to 17 (1/4D, a dotted
value); Reverb On 0, then 1 (`rvon`); a `bang` into each die (Values on the FM page, Levels, Syncs: only
voice 1 is on a note value then); Macro X to 0; `bang` into every live.* parameter object; stop
pulses.wav, DSP off, the audio driver back to DRIVER; 1.5 s later the probe writes probe.json and answers
`done`, which quits Max (`max clean; max quit`). A wall-clock safety (SAFETY_MS) finishes and quits if the
clock stalls.

tg B is tested with the frozen v0.1 machinery: a shell whose engine is not `gen~ @gen tg` (tg B's `tg_b`) is
handed to make_smoke_v01.py (decision R2 of docs/face-r2-2026-12-01.md), so test/smoke_b/run_smoke_b.sh runs
unchanged.

The probe records every live.* output (`prepend out <varname>`, the dice included), every display outlet (`prepend disp
voices<k>` / `disp scope<k>`), the trg1..8 counter messages and live.thisdevice, straight into the
probe (v8 queues them in arrival order); check_smoke.py evaluates it with Max.log and the
recordings. Every box without a scripting name gets one (`smk_<id>`) so that the probe can name both ends
of each cord.

Written to OUTDIR/smoke.maxpat (+ OUTDIR/smoke-expected.json for the checker) next to copies of the runtime files and the probe.
Never Live, never the user's patches. See run_smoke.sh.

Usage: python3 devices/tg/test/smoke/make_smoke.py OUTDIR DRIVER [--amxd PATH]
       DRIVER = the audio driver to restore afterwards (e.g. "Core Audio")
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
import bootstrap_shell as bs  # noqa: E402

PROBE = "tg_smoke_probe.js"
NOTES = [60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 57]  # C4 .. B4, C5, A3
REC_MS = {"default": 5000, "pulses": 30000}  # buffer lengths (ms of audio); steps may run late, so generous
SAFETY_MS = 110000  # wall clock: finish and quit even if the audio clock stalls (run_smoke.sh waits 150 s)
REPORT_AFTER_MS = 1500  # wall clock after DSP off: the main thread catches up, then the probe reports
DICE = ["dice_value", "dice_level", "dice_sync"]  # button-mode live.text without a parameter (decision R6)
MAN, DOTTED = 21, 17  # Sync choices (decision R1): Man = 21, 17 = 1/4D
TARGETS = ["probe", "thr", "rec1", "rec2", "init", "midi", "bangall", "finish", "edit_channel", "macx", "reverb_on",
           *DICE, *[f"sync_{k}" for k in range(1, 9)]]


def steps(out: Path) -> list[tuple[float, list[str]]]:
    """(audio ms after the previous step, messages "<target> <atoms>"); every wait > 0 (edge~ needs a rise)."""
    S: list[tuple[float, list[str]]] = [
        (0, ["rec1 1", "probe boxes", "probe cords", "probe snap load"]),
        (100, ["probe step init", "init bang"]),
        (100, ["probe snap init", "probe rows init"]),
    ]
    for ch in (1, 2, 3, 0):
        S += [(50, [f"probe step channel{ch}", f"edit_channel {ch}"]), (50, [f"probe rows channel{ch}"])]
    S += [(600, ["probe snap default_end", "rec1 0", "probe step man", "rec2 1",
                 *[f"sync_{k} {MAN}" for k in range(1, 9)]])]
    # trigger windows: each opens with a snapshot of the engine's reset counters (tgstate 36-43), so the
    # difference to the next window's snapshot counts the sync pulses of this window (in order; the probe
    # reads late but in order, always after the audio of the previous window has rendered)
    first = True
    for p in NOTES:
        S += [(250 if first else 150, [f"probe snap pre_midi_{p}", f"probe step midi_{p}", f"midi {p} 100"]),
              (40, [f"midi {p} 0"])]
        first = False
    # face r2c: a dotted Sync value, Reverb On off and on (`rvon`), the three dice (the voices display rolls and
    # writes: outlet 0 to gen~, outlet 1 once into each live.* object)
    S += [(110, ["probe snap pre_dotted", "probe step dotted", f"sync_1 {DOTTED}"]),
          (300, ["probe snap pre_rv_off", "probe step rv_off", "reverb_on 0"]),
          (300, ["probe snap pre_rv_on", "probe step rv_on", "reverb_on 1"]),
          (300, ["probe snap pre_dice_value", "probe step dice_value", "dice_value bang"]),
          (200, ["probe step dice_level", "dice_level bang"]),
          (200, ["probe step dice_sync", "dice_sync bang"])]
    S += [(200, ["probe snap pre_macx", "probe step macx", "macx 0."]),
          (300, ["probe snap pre_bangall", "probe step bangall", "bangall bang"]),
          (150, ["probe snap end", "probe step end", "rec2 0", "finish bang"])]
    return S


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("outdir", type=Path)
    ap.add_argument("driver", help="audio driver to restore at the end (e.g. 'Core Audio')")
    ap.add_argument("--amxd", type=Path, default=DEVICE / bs.OUT_FILE, help="the shell to load (default: tg A.amxd)")
    args = ap.parse_args(argv)
    if not any(str(b["box"].get("text", "")).startswith("gen~ @gen tg ") for b in bs.read_amxd(args.amxd)[1]["patcher"]["boxes"]):
        import make_smoke_v01  # noqa: E402  (tg B: the frozen v0.1 smoke machinery, decision R2)
        return make_smoke_v01.main(argv)
    out = args.outdir.resolve()
    out.mkdir(parents=True, exist_ok=True)
    for f in sorted(DEVICE.glob("tg_*.js")) + [DEVICE / "tg.gendsp", HERE / PROBE]:
        shutil.copy2(f, out / f.name)

    _, amxd = bs.read_amxd(args.amxd)
    dev = amxd["patcher"]
    boxes = [b for b in dev["boxes"] if b["box"].get("text") != "plugout~"]
    ids = {b["box"]["id"] for b in boxes}
    lines = [ln for ln in dev["lines"]
             if ln["patchline"]["source"][0] in ids and ln["patchline"]["destination"][0] in ids]
    for b in boxes:  # scripting names for the probe's cord list
        b["box"].setdefault("varname", "smk_" + b["box"]["id"])
    by_var = {b["box"]["varname"]: b["box"]["id"] for b in boxes}

    def find(pred) -> str:
        hits = [b["box"]["id"] for b in boxes if pred(b["box"])]
        assert len(hits) == 1, f"expected one box, found {hits}"
        return hits[0]

    def text_is(t: str):
        return lambda x: x.get("text") == t

    gen_id = find(lambda x: str(x.get("text", "")).startswith("gen~ "))
    thisdev = find(text_is("live.thisdevice"))
    init_id = next(ln["patchline"]["destination"][0] for ln in lines if ln["patchline"]["source"] == [thisdev, 0])
    strip = find(text_is("stripnote"))
    trg_ids = [find(text_is(f"prepend trg{k}")) for k in range(1, 9)]
    voices, scope = by_var["voices"], by_var["scope"]
    live_boxes = [b["box"] for b in boxes if str(b["box"]["maxclass"]).startswith("live.")
                  and b["box"].get("parameter_enable") == 1]
    dice_boxes = [b["box"] for b in boxes if b["box"].get("varname") in DICE]
    assert len(dice_boxes) == len(DICE), "the shell has no dice (face r2c)"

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
    probe = obj(f"v8 {PROBE}", x0, y0 + 600, 1, [""], varname="smk_probe")
    # the audio clock in ms since DSP on: dspstate~ sample rate -> !/ 1000. -> sig~ -> +=~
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
    # recorders: gen~ outs 1..4 (out3 = voice sum tap, out4 = sync pulse mask) + the clock into float32
    # buffers (record~, in memory), written as WAV after DSP off. Not sfrecord~: under the NonRealTime
    # driver the DSP runs on the main thread and sfrecord~ sleeps there waiting for its disk writer (run 3,
    # 2026-12-01: `sample` showed 289 of 320 main-thread samples in sfrecord_dowrite/usleep; the render
    # crawled and the timeline stalled)
    recs, bufs = {}, {}
    for name, ms, x in (("default", REC_MS["default"], x0), ("pulses", REC_MS["pulses"], x0 + 200)):
        bufs[name] = obj(f"buffer~ smk_rec_{name} {ms} 5 @format float32", x, y0 + 470, 1, ["float", "bang"])
        rec = obj(f"record~ smk_rec_{name} 5", x, y0 + 500, 7, ["signal"], varname=f"smk_rec_{name}")
        for o in range(4):
            wire(gen_id, o, rec, o)
        wire(acc, 0, rec, 4)
        recs[name] = rec
    # instrumentation: every live.* parameter's outlet 0, the display outlets, the counters, thisdevice
    for i, b in enumerate(live_boxes + dice_boxes):
        p = obj(f"prepend out {b['varname']}", x0 + 600 + 160 * (i % 8), y0 + 700 + 30 * (i // 8), 1, [""])
        wire(b["id"], 0, p, 0)
        wire(p, 0, probe, 0)
    for disp, name, nout, xo in ((voices, "voices", 4, 0), (scope, "scope", 3, 4)):
        for o in range(nout):
            p = obj(f"prepend disp {name}{o}", x0 + 600 + 160 * (xo + o), y0 + 1100, 1, [""])
            wire(disp, o, p, 0)
            wire(p, 0, probe, 0)
    for t in trg_ids:
        wire(t, 0, probe, 0)
    p = obj("prepend thisdevice", x0 + 600, y0 + 1150, 1, [""])
    wire(thisdev, 0, p, 0)
    wire(p, 0, probe, 0)

    # the sequencer: clock >= threshold -> edge~ -> counter -> sel -> step k's message box -> route <targets>
    S = steps(out)
    assert all(w > 0 for w, _ in S[1:]), "every step after the first needs a wait > 0"
    starts = []
    t = 0.0
    for w, _ in S:
        t += w
        starts.append(t)
    gate = obj(">=~ 1000000000.", x0 + 400, y0 + 530, 2, ["signal"])
    edge = obj("edge~", x0 + 400, y0 + 560, 1, ["bang", "bang"])
    cnt = obj(f"counter 1 {len(S) + 10}", x0 + 400, y0 + 590, 5, ["int", "", "", "int"])
    sel = obj("sel " + " ".join(str(k) for k in range(len(S))), x0 + 400, y0 + 620, len(S) + 1,
              ["bang"] * len(S) + [""])  # Max 9: select with N arguments has N + 1 inlets
    wire(acc, 0, gate, 0)
    wire(gate, 0, edge, 0)
    wire(edge, 0, cnt, 0)
    wire(cnt, 0, sel, 0)
    route = obj("route " + " ".join(TARGETS), x0, y0 + 650, len(TARGETS) + 1, [""] * (len(TARGETS) + 1))
    step_boxes = []
    for k, (_, msgs) in enumerate(S):
        m = list(msgs) + ([f"thr {S[k + 1][0]:g}"] if k + 1 < len(S) else [])
        mb = msg(", ".join(m), x0 + 900 + 420 * (k // 30), y0 + 40 + 30 * (k % 30))
        if k > 0:
            wire(sel, k, mb, 0)
        wire(mb, 0, route, 0)
        step_boxes.append(mb)
    # `thr <wait>`: the next threshold = the clock NOW + wait (steps run late against the clock: NonRealTime
    # renders many vectors per scheduler pass, run 4 2026-12-01), and the clock now goes to the probe as
    # `mark <ms>`, the measured start of the step that sent it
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
    wire(plus, 0, gate, 1)
    tgt = {"probe": probe, "thr": thr_t, "rec1": recs["default"], "rec2": recs["pulses"], "init": init_id, **by_var}
    tgt_inlet: dict[str, int] = {}
    midi = obj("unpack i i", x0 + 300, y0 + 700, 1, ["int", "int"])  # right to left, as notein
    wire(midi, 1, strip, 1)
    wire(midi, 0, strip, 0)
    tgt["midi"] = midi
    finish = obj("t b b", x0 + 300, y0 + 180, 1, ["bang", "bang"])
    tgt["finish"] = finish
    for i, name in enumerate(TARGETS):
        if name == "bangall":  # route passes `bang` on: every live.* parameter object (not the dice)
            for b in live_boxes:
                wire(route, i, b["id"], 0)
        else:
            wire(route, i, tgt[name], tgt_inlet.get(name, 0))

    # start: buffer and clock names to the probe, NonRealTime + DSP on, then step 0
    lb = obj("loadbang", x0, y0, 1, ["bang"])
    seq = obj("t b b b", x0, y0 + 30, 1, ["bang", "bang", "bang"])
    names = msg("bind ---tgstate ---tgscope, clock smk_clock", x0 + 600, y0 + 60)
    dsp_on = msg("; dsp setdriver NonRealTime; dsp start", x0 + 300, y0 + 60)
    wire(lb, 0, seq, 0)
    wire(seq, 2, names, 0)
    wire(names, 0, probe, 0)
    wire(seq, 1, dsp_on, 0)
    # step 0 straight from loadbang (after DSP on); the counter's first output (1) comes with the first edge
    wire(seq, 0, step_boxes[0], 0)
    # finish (last step, or the wall-clock safety): DSP off and driver back; later report, then quit
    safety = obj(f"delay {SAFETY_MS}", x0 + 300, y0 + 120, 2, ["bang"])
    wire(lb, 0, safety, 0)
    wire(safety, 0, finish, 0)
    stop_m = msg(f'; dsp stop; dsp setdriver "{args.driver}"', x0 + 300, y0 + 210)
    rep_d = obj(f"delay {REPORT_AFTER_MS}", x0 + 300, y0 + 240, 2, ["bang"])
    rep_t = obj("t b b b", x0 + 300, y0 + 270, 1, ["bang", "bang", "bang"])
    rep_m = msg(f"report {out / 'probe.json'}", x0 + 300, y0 + 300)
    wire(finish, 1, stop_m, 0)
    wire(finish, 0, rep_d, 0)
    wire(rep_d, 0, rep_t, 0)
    for i, name in ((2, "default"), (1, "pulses")):  # right to left: both WAVs, then the report
        w = msg(f"writewave {out / (name + '.wav')}", x0 + 500 + 300 * (2 - i), y0 + 300)
        wire(rep_t, i, w, 0)
        wire(w, 0, bufs[name], 0)
    wire(rep_t, 0, rep_m, 0)
    wire(rep_m, 0, probe, 0)
    done = obj("route done", x0 + 300, y0 + 330, 2, ["", ""])
    quit_m = msg("; max clean; max quit", x0 + 300, y0 + 360)
    wire(probe, 0, done, 0)
    wire(done, 0, quit_m, 0)
    hard = obj(f"delay {SAFETY_MS + 8000}", x0 + 500, y0 + 300, 2, ["bang"])  # quit even without `done`
    wire(lb, 0, hard, 0)
    wire(hard, 0, quit_m, 0)

    if " " in str(out):
        raise SystemExit(f"make_smoke: OUTDIR must not contain spaces (Max symbols): {out}")
    for _, msgs in S:
        for m in msgs:
            assert m.split()[0] in TARGETS, m
    pat = {"patcher": {**{k: v for k, v in dev.items() if k not in ("boxes", "lines", "project", "parameters")},
                       "parameters": dev.get("parameters", {}),
                       "boxes": boxes, "lines": lines, "rect": [40.0, 60.0, 944.0, 300.0],
                       "openinpresentation": 1}}
    (out / "smoke.maxpat").write_text(json.dumps(pat, indent=1, ensure_ascii=False))
    by_var_id = {b["box"]["id"]: b["box"]["varname"] for b in boxes}
    expected = {"face": "r2c", "amxd": str(args.amxd), "notes": NOTES, "man": MAN, "dotted": DOTTED, "dice": DICE,
                "lines": [ln["patchline"] for ln in lines],
                "varname": by_var_id, "live": [b["varname"] for b in live_boxes], "driver": args.driver,
                "init_targets": [by_var_id[ln["patchline"]["destination"][0]] for ln in dev["lines"]
                                 if ln["patchline"]["source"] == [init_id, 0]],
                "steps_named": [m.split()[2] for _, ms in S for m in ms if m.startswith("probe step ")],
                "steps": [{"planned_ms": starts[k], "messages": m} for k, (_, m) in enumerate(S)],
                "painters": {b["box"]["varname"]: [b["box"]["maxclass"], b["box"]["jspainterfile"]] for b in boxes
                             if b["box"].get("jspainterfile")}}
    (out / "smoke-expected.json").write_text(json.dumps(expected, indent=1, ensure_ascii=False))
    print(f"wrote {out / 'smoke.maxpat'} ({len(boxes)} boxes, {len(lines)} cords; {len(live_boxes)} live.* "
          f"parameters instrumented; {len(S)} steps over {starts[-1]:.0f} ms of audio)")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
