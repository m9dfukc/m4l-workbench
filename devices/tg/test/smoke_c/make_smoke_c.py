#!/usr/bin/env python3
"""Smoke-test patch of tg C "Chord" for standalone Max (docs/variant-c.md): the boxes of `devices/tg/tg C.amxd`
(read as saved) with plugout~ replaced by a 5-channel record~ (gen~ outs 1-4 + an audio clock), plus the probe
tg_c_smoke_probe.js. A minimal copy of test/smoke/make_smoke.py (tg A's), same mechanics: the NonRealTime
driver blocks Max's main thread while audio renders, so the timeline runs in AUDIO time (a clock in ms since
DSP on -> >=~ threshold -> edge~ -> counter -> sel -> one message box per step -> route <targets>; `thr <wait>`
sets the next threshold from the clock at that moment).

Timeline: init bang (the device's t b b after live.thisdevice); MIDI fed after notein, into its `pack i i`
(notein itself cannot be reached in standalone Max); recording from the first note on. C2, E2, G2 (MIDI 48,
52, 55; Live's names) one after the other and held; snapshots of the state buffer (the envelopes, frames
48 - 55); all three released; then C3 E3 G3 B3 (60 64 67 71) in ONE scheduler tick (a chased chord): four
gates on nodes 1 - 4; E3 released and D3 pressed: node 2 again; all released; stop, DSP off, the driver
back; the probe writes probe.json and quits Max.

Usage: python3 devices/tg/test/smoke_c/make_smoke_c.py OUTDIR DRIVER
"""

from __future__ import annotations

import json
import shutil
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
DEVICE = HERE.parent.parent
sys.path.insert(0, str(DEVICE / "scripts"))
from bootstrap_shell import read_amxd  # noqa: E402

PROBE = "tg_c_smoke_probe.js"
REC_MS = 40000   # from the first note on; NonRealTime runs far ahead of the steps (run 1: 15 s of audio per step)
SAFETY_MS = 90000
REPORT_AFTER_MS = 1500
TARGETS = ["probe", "thr", "rec", "init", "midi", "finish"]
NOTES = [48, 52, 55]
CHORD = [60, 64, 67, 71]


def steps() -> list[tuple[float, list[str]]]:
    return [
        (0, ["probe boxes", "probe snap load"]),
        (200, ["probe step init", "init bang"]),
        (300, ["probe snap init", "probe step note1", "rec 1", f"midi {NOTES[0]} 100"]),
        (700, ["probe snap one", "probe step note2", f"midi {NOTES[1]} 100"]),
        (700, ["probe step note3", f"midi {NOTES[2]} 100"]),
        (900, ["probe snap held", "probe step release", *[f"midi {p} 0" for p in NOTES]]),
        # four note-ons in ONE scheduler tick (one message box), as Live sends a chased chord: four nodes,
        # the lowest free ones (1 - 4, although 1 - 3 still ring)
        (600, ["probe snap released", "probe step chord4", *[f"midi {p} 100" for p in CHORD]]),
        # release the second key and press another: it takes node 2 again
        (700, ["probe snap chord4", "probe step reuse", f"midi {CHORD[1]} 0", "midi 62 100"]),
        (500, ["probe snap reuse", "probe step alloff", *[f"midi {p} 0" for p in (CHORD[0], 62, CHORD[2], CHORD[3])]]),
        (1500, ["probe snap end", "probe step end", "rec 0", "finish bang"]),
    ]


def main(argv: list[str]) -> int:
    if len(argv) != 2:
        print(__doc__)
        return 2
    out, driver = Path(argv[0]).resolve(), argv[1]
    if " " in str(out):
        raise SystemExit(f"make_smoke_c: OUTDIR must not contain spaces (Max symbols): {out}")
    out.mkdir(parents=True, exist_ok=True)
    _, amxd = read_amxd(DEVICE / "tg C.amxd")
    dev = amxd["patcher"]
    need = sorted(((dev.get("project") or {}).get("contents") or {}).get("code") or {})
    for f in need:
        shutil.copy2(DEVICE / f, out / f)
    shutil.copy2(HERE / PROBE, out / PROBE)

    boxes = [b for b in dev["boxes"] if b["box"].get("text") != "plugout~"]
    ids = {b["box"]["id"] for b in boxes}
    lines = [ln for ln in dev["lines"] if ln["patchline"]["source"][0] in ids and ln["patchline"]["destination"][0] in ids]

    def find(pred) -> str:
        hits = [b["box"]["id"] for b in boxes if pred(b["box"])]
        assert len(hits) == 1, f"expected one box, found {hits}"
        return hits[0]

    gen_id = find(lambda x: str(x.get("text", "")).startswith("gen~ "))
    thisdev = find(lambda x: x.get("text") == "live.thisdevice")
    init_id = next(ln["patchline"]["destination"][0] for ln in lines if ln["patchline"]["source"] == [thisdev, 0])
    alloc = find(lambda x: x.get("text") == "v8 tg_c_alloc.js")
    notein = find(lambda x: x.get("text") == "notein")
    pack = next(ln["patchline"]["destination"][0] for ln in lines if ln["patchline"]["source"] == [notein, 0])
    voices = find(lambda x: x.get("varname") == "voices")
    scope = find(lambda x: x.get("varname") == "scope")

    n = [900]

    def obj(text: str, x: float, y: float, nin: int, outs: list[str], **kw) -> str:
        n[0] += 1
        box = {"id": f"obj-{n[0]}", "maxclass": "newobj", "text": text, "numinlets": nin, "numoutlets": len(outs),
               "outlettype": outs, "patching_rect": [x, y, max(60.0, 7.0 * len(text)), 22.0], **kw}
        boxes.append({"box": box})
        return box["id"]

    def msg(text: str, x: float, y: float) -> str:
        n[0] += 1
        box = {"id": f"obj-{n[0]}", "maxclass": "message", "text": text, "numinlets": 2, "numoutlets": 1,
               "outlettype": [""], "patching_rect": [x, y, min(400.0, max(60.0, 7.0 * len(text))), 22.0]}
        boxes.append({"box": box})
        return box["id"]

    def wire(s: str, o: int, d: str, i: int) -> None:
        lines.append({"patchline": {"source": [s, o], "destination": [d, i]}})

    x0, y0 = 2000.0, 40.0
    probe = obj(f"v8 {PROBE}", x0, y0 + 600, 1, [""], varname="smk_probe")
    dsps = obj("dspstate~", x0 + 400, y0 + 350, 1, ["int", "float", "int", "int"])
    per = obj("!/ 1000.", x0 + 400, y0 + 380, 2, [""])
    inc = obj("sig~", x0 + 400, y0 + 410, 1, ["signal"])
    acc = obj("+=~", x0 + 400, y0 + 440, 2, ["signal"])
    obj("buffer~ smkc_clock @samps 1", x0 + 600, y0 + 440, 1, ["float", "bang"])
    pk = obj("poke~ smkc_clock", x0 + 400, y0 + 470, 3, ["signal"])
    wire(dsps, 1, per, 0)
    wire(per, 0, inc, 0)
    wire(inc, 0, acc, 0)
    wire(acc, 0, pk, 0)
    buf = obj(f"buffer~ smkc_rec {REC_MS} 5 @format float32", x0, y0 + 470, 1, ["float", "bang"])
    rec = obj("record~ smkc_rec 5", x0, y0 + 500, 7, ["signal"])
    for o in range(4):
        wire(gen_id, o, rec, o)
    wire(acc, 0, rec, 4)
    # what the probe hears: the display outlets that exist, live.thisdevice
    for disp, name, nout in ((voices, "voices", 4), (scope, "scope", 3)):
        for o in range(nout):
            p = obj(f"prepend disp {name}{o}", x0 + 600 + 160 * o, y0 + 1100 + (40 if name == "scope" else 0), 1, [""])
            wire(disp, o, p, 0)
            wire(p, 0, probe, 0)
    # the allocator's decisions: "alloc <node> <pitch> <velocity>"
    pa = obj("prepend alloc", x0 + 900, y0 + 1200, 1, [""])
    wire(alloc, 0, pa, 0)
    wire(pa, 0, probe, 0)
    p = obj("prepend thisdevice", x0 + 600, y0 + 1200, 1, [""])
    wire(thisdev, 0, p, 0)
    wire(p, 0, probe, 0)

    S = steps()
    gate = obj(">=~ 1000000000.", x0 + 400, y0 + 530, 2, ["signal"])
    edge = obj("edge~", x0 + 400, y0 + 560, 1, ["bang", "bang"])
    cnt = obj(f"counter 1 {len(S) + 10}", x0 + 400, y0 + 590, 5, ["int", "", "", "int"])
    sel = obj("sel " + " ".join(str(k) for k in range(len(S))), x0 + 400, y0 + 620, len(S) + 1, ["bang"] * len(S) + [""])
    wire(acc, 0, gate, 0)
    wire(gate, 0, edge, 0)
    wire(edge, 0, cnt, 0)
    wire(cnt, 0, sel, 0)
    route = obj("route " + " ".join(TARGETS), x0, y0 + 650, len(TARGETS) + 1, [""] * (len(TARGETS) + 1))
    step_boxes = []
    for k, (_, msgs) in enumerate(S):
        m = list(msgs) + ([f"thr {S[k + 1][0]:g}"] if k + 1 < len(S) else [])
        mb = msg(", ".join(m), x0 + 900, y0 + 40 + 30 * k)
        if k > 0:
            wire(sel, k, mb, 0)
        wire(mb, 0, route, 0)
        step_boxes.append(mb)
    thr_t = obj("t f b", x0 + 600, y0 + 530, 1, ["float", "bang"])
    snap = obj("snapshot~", x0 + 600, y0 + 560, 2, ["float"])
    snap_t = obj("t f f", x0 + 600, y0 + 590, 1, ["float", "float"])
    plus = obj("+ 0.", x0 + 700, y0 + 620, 2, ["float"])
    wire(acc, 0, snap, 0)
    wire(thr_t, 1, snap, 0)
    wire(snap, 0, snap_t, 0)
    wire(snap_t, 0, plus, 1)
    wire(thr_t, 0, plus, 0)
    wire(plus, 0, gate, 1)
    midi = obj("unpack i i", x0 + 300, y0 + 700, 1, ["int", "int"])  # right to left, as notein: velocity, pitch
    wire(midi, 1, pack, 1)
    wire(midi, 0, pack, 0)
    finish = obj("t b b", x0 + 300, y0 + 180, 1, ["bang", "bang"])
    tgt = {"probe": probe, "thr": thr_t, "rec": rec, "init": init_id, "midi": midi, "finish": finish}
    for i, name in enumerate(TARGETS):
        wire(route, i, tgt[name], 0)

    lb = obj("loadbang", x0, y0, 1, ["bang"])
    seq = obj("t b b b", x0, y0 + 30, 1, ["bang", "bang", "bang"])
    names = msg("bind ---tgstate ---tgscope, clock smkc_clock", x0 + 600, y0 + 60)
    dsp_on = msg("; dsp setdriver NonRealTime; dsp start", x0 + 300, y0 + 60)
    wire(lb, 0, seq, 0)
    wire(seq, 2, names, 0)
    wire(names, 0, probe, 0)
    wire(seq, 1, dsp_on, 0)
    wire(seq, 0, step_boxes[0], 0)
    safety = obj(f"delay {SAFETY_MS}", x0 + 300, y0 + 120, 2, ["bang"])
    wire(lb, 0, safety, 0)
    wire(safety, 0, finish, 0)
    stop_m = msg(f'; dsp stop; dsp setdriver "{driver}"', x0 + 300, y0 + 210)
    rep_d = obj(f"delay {REPORT_AFTER_MS}", x0 + 300, y0 + 240, 2, ["bang"])
    rep_t = obj("t b b", x0 + 300, y0 + 270, 1, ["bang", "bang"])
    rep_m = msg(f"report {out / 'probe.json'}", x0 + 300, y0 + 300)
    wav_m = msg(f"writewave {out / 'smoke.wav'}", x0 + 500, y0 + 300)
    wire(finish, 1, stop_m, 0)
    wire(finish, 0, rep_d, 0)
    wire(rep_d, 0, rep_t, 0)
    wire(rep_t, 1, wav_m, 0)
    wire(wav_m, 0, buf, 0)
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
                       "parameters": dev.get("parameters", {}), "boxes": boxes, "lines": lines,
                       "rect": [40.0, 60.0, 1000.0, 300.0], "openinpresentation": 1}}
    (out / "smoke_c.maxpat").write_text(json.dumps(pat, indent=1, ensure_ascii=False))
    starts, t = [], 0.0
    for w, _ in S:
        t += w
        starts.append(t)
    (out / "smoke-expected.json").write_text(json.dumps({"notes": NOTES, "runtime": need, "cords": len(lines),
                                                         "steps": [{"planned_ms": starts[k], "messages": m}
                                                                   for k, (_, m) in enumerate(S)]}, indent=1))
    print(f"wrote {out / 'smoke_c.maxpat'} ({len(boxes)} boxes, {len(lines)} cords, {len(S)} steps over {starts[-1]:.0f} ms)")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
