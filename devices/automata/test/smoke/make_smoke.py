#!/usr/bin/env python3
"""Smoke-test patch for standalone Max: the boxes of `Automata 10.amxd` with plugout~ replaced by a recorder, a
probe (automata_smoke_probe.js) and a timeline driven by the audio clock, after tg's test/smoke (the NonRealTime
driver blocks Max's main thread while it renders). No sound; Max quits itself. See run_smoke.sh.

Usage: make_smoke.py OUTDIR DRIVER        (DRIVER = the audio driver to restore afterwards)
"""
import json
import shutil
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
DEVICE = HERE.parent.parent
sys.path.insert(0, str(DEVICE / "scripts"))
import bootstrap_shell as bs  # noqa: E402

REC_MS = 18000
SAFETY_MS = 90000
TARGETS = ["probe", "thr", "rec", "init", "midi", "finish", "hold", "step", "reseed", "rate_mode", "rate_free", "winx", "winw", "winh",
           "pitch_mode", "settings", "direction", "palette", "seed", "gap", "pattern", "restart_seed", "tool", "brush", "picture", "width",
           "exposure", "age", "drive", "stereo", "reseed_in", "hold_in", "step_in", "pump", "boom", "image", "cell"]


def png(path: Path, w=320, h=200) -> None:
    """A test image: the left half black, the right half white (RGB PNG, no library)."""
    import struct
    import zlib
    row = b"\0" + b"\0\0\0" * (w // 2) + b"\xff\xff\xff" * (w - w // 2)
    chunk = lambda t, d: struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d))  # noqa: E731
    path.write_bytes(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0))
                     + chunk(b"IDAT", zlib.compress(row * h)) + chunk(b"IEND", b""))


def steps(out):
    S = [(0, ["rec 1", "probe boxes"]),
         (100, ["probe step init", "init bang"]),
         (1500, ["probe snap run"]),
         (100, ["probe step hold", "hold 1"]), (300, ["probe snap hold"]),
         (100, ["probe step step", "step bang"]), (300, ["probe snap step"]),
         (100, ["probe step reseed", "reseed bang"]), (400, ["probe snap reseed"]),
         (100, ["probe step seedoff", "restart_seed 0", "seed 3."]), (300, ["probe snap seed_only"]),
         (100, ["probe step seed", "restart_seed 1", "seed 5."]), (400, ["probe snap seed5"]),
         (100, ["probe step pattern", "pattern 2", "gap 14"]), (400, ["probe snap lines"]),
         (100, ["probe step draw", "tool 1", "brush 10"]), (100, ["probe boxes", "probe gen drawval 0", "probe gen drawa 12830", "probe gen drawb 12890",
                                                                      "probe gen drawreq 77"]), (400, ["probe snap draw"]),
         (100, ["probe step pubreq", "probe gen pubreq 5"]), (400, ["probe snap pubreq"]),
         (100, ["tool 0"]), (100, ["probe boxes"]),
         (100, ["probe step image", f"image droppath {out / 'test.png'}"]), (500, ["probe snap image"]),
         (100, ["probe step imgreseed", "reseed bang"]), (400, ["probe snap imgreseed"]),
         (100, ["probe step cell8", "cell 3"]), (400, ["probe snap cell8"]), (100, ["probe step cell1", "cell 0"]), (400, ["probe snap cell1"]),
         (100, ["probe step window", "winx 20", "winw 64"]), (300, ["probe snap window"]),
         (100, ["probe step dyn", "pump 60.", "boom 80."]), (200, ["probe snap dyn"]),
         (100, ["probe step free", "hold 0", "pump 0.", "boom 0.", "rate_mode 1", "rate_free 30.", "direction 3", "exposure 4", "age 8", "drive 12."]),
         (1200, ["probe snap free"]),
         (100, ["probe step settings", "settings bang"]), (300, ["probe boxes", "probe snap settings"]),
         (100, ["settings bang"]), (300, ["probe boxes"]),
         (100, ["probe step note", "midi 60 100"]), (200, ["midi 60 0"]),
         (100, ["probe step notes", "rate_mode 2", "width 100."]), (400, ["probe snap notes0"]),
         (100, ["midi 60 100"]), (100, ["midi 60 0"]), (100, ["midi 64 100"]), (100, ["midi 64 0"]), (300, ["probe snap notes2"]),
         (100, ["probe step whole", "winw 160", "winh 160"]), (400, ["probe snap whole"]),
         (100, ["probe step trig", "rate_mode 1", "hold_in 0.7"]), (300, ["probe snap held"]),
         (100, ["step_in 0.8"]), (100, ["step_in 0.1"]), (100, ["step_in 0.8"]), (300, ["probe snap stepped"]),
         (100, ["reseed_in 0.9"]), (400, ["probe snap reseeded"]), (100, ["hold_in 0.", "reseed_in 0."]),
         (100, ["stereo 1"]), (200, ["stereo 2"]), (200, ["stereo 3"]), (200, ["stereo 0"]),
         (100, ["probe step size", "pitch_mode 1"]), (300, ["pitch_mode 0", "palette 1"]),
         (600, ["probe snap end", "rec 0", "finish bang"])]
    return S


def main() -> int:
    out, driver = Path(sys.argv[1]).resolve(), sys.argv[2]
    out.mkdir(parents=True, exist_ok=True)
    if " " in str(out):
        raise SystemExit("OUTDIR must not contain spaces")
    for f in sorted(DEVICE.glob("automata_*.js")) + [DEVICE / "automata.gendsp", HERE / "automata_smoke_probe.js"]:
        shutil.copy2(f, out / f.name)
    png(out / "test.png")
    dev = bs.read_amxd(DEVICE / bs.OUT_FILE)[1]["patcher"]
    boxes = [b for b in dev["boxes"] if b["box"].get("text") != "plugout~"]
    ids = {b["box"]["id"] for b in boxes}
    lines = [ln for ln in dev["lines"] if ln["patchline"]["source"][0] in ids and ln["patchline"]["destination"][0] in ids]
    by_var = {b["box"]["varname"]: b["box"]["id"] for b in boxes if b["box"].get("varname")}

    def find(t):
        h = [b["box"]["id"] for b in boxes if str(b["box"].get("text", "")).startswith(t)]
        assert len(h) == 1, (t, h)
        return h[0]
    gen, thisdev, strip = find("gen~ "), find("live.thisdevice"), find("stripnote")
    init = next(ln["patchline"]["destination"][0] for ln in lines if ln["patchline"]["source"] == [thisdev, 0])
    n = [900]

    def add(box):
        n[0] += 1
        box = {"id": f"obj-{n[0]}", "varname": f"smk_{n[0]}", **box}
        boxes.append({"box": box})
        return box["id"]

    def obj(text, nin, outs):
        return add({"maxclass": "newobj", "text": text, "numinlets": nin, "numoutlets": len(outs), "outlettype": outs,
                    "patching_rect": [2000, 40 + 26 * n[0] % 800, 160, 22]})

    def msg(text):
        return add({"maxclass": "message", "text": text, "numinlets": 2, "numoutlets": 1, "outlettype": [""],
                    "patching_rect": [2300, 40 + 26 * n[0] % 800, 200, 22]})

    def wire(a, o, b, i):
        lines.append({"patchline": {"source": [a, o], "destination": [b, i]}})
    probe = obj("v8 automata_smoke_probe.js", 1, ["", ""])
    dsps, per = obj("dspstate~", 1, ["int", "float", "int", "int"]), obj("!/ 1000.", 2, [""])
    inc, acc = obj("sig~", 1, ["signal"]), obj("+=~", 2, ["signal"])
    for a, o, b, i in ((dsps, 1, per, 0), (per, 0, inc, 0), (inc, 0, acc, 0)):
        wire(a, o, b, i)
    buf = obj(f"buffer~ smk_rec {REC_MS} 4 @format float32", 1, ["float", "bang"])
    rec = obj("record~ smk_rec 4", 6, ["signal"])
    for o in range(4):
        wire(gen, o, rec, o)
    for b in [b["box"] for b in boxes if str(b["box"]["maxclass"]).startswith("live.") and b["box"].get("parameter_enable") == 1]:
        p = obj(f"prepend out {b['varname']}", 1, [""])
        wire(b["id"], 0, p, 0)
        wire(p, 0, probe, 0)
    S = steps(out)
    gate, edge = obj(">=~ 1000000000.", 2, ["signal"]), obj("edge~", 1, ["bang", "bang"])
    cnt = obj(f"counter 1 {len(S) + 10}", 5, ["int", "", "", "int"])
    sel = obj("sel " + " ".join(str(k) for k in range(len(S))), len(S) + 1, ["bang"] * len(S) + [""])
    route = obj("route " + " ".join(TARGETS), len(TARGETS) + 1, [""] * (len(TARGETS) + 1))
    for a, o, b, i in ((acc, 0, gate, 0), (gate, 0, edge, 0), (edge, 0, cnt, 0), (cnt, 0, sel, 0)):
        wire(a, o, b, i)
    first = None
    for k, (_, m) in enumerate(S):
        box = msg(", ".join(m + ([f"thr {S[k + 1][0]:g}"] if k + 1 < len(S) else [])))
        first = box if k == 0 else first
        if k > 0:
            wire(sel, k, box, 0)
        wire(box, 0, route, 0)
    tft, snap, plus = obj("t f b", 1, ["float", "bang"]), obj("snapshot~", 2, ["float"]), obj("+ 0.", 2, ["float"])
    for a, o, b, i in ((acc, 0, snap, 0), (tft, 1, snap, 0), (snap, 0, plus, 1), (tft, 0, plus, 0), (plus, 0, gate, 1)):
        wire(a, o, b, i)
    midi = obj("unpack i i", 1, ["int", "int"])
    wire(midi, 1, strip, 1)
    wire(midi, 0, strip, 0)
    finish = obj("t b b", 1, ["bang", "bang"])
    image = find("v8 automata_image.js")
    tgt = {"image": image, "probe": probe, "thr": tft, "rec": rec, "init": init, "midi": midi, "finish": finish, **by_var}
    for i, name in enumerate(TARGETS):
        wire(route, i, tgt[name], 0)
    lb, seq = obj("loadbang", 1, ["bang"]), obj("t b b b", 1, ["bang", "bang", "bang"])
    names, on = msg("bind ---capub ---cahead"), msg("; dsp setdriver NonRealTime; dsp start")
    wire(lb, 0, seq, 0)
    wire(seq, 2, names, 0)
    wire(names, 0, probe, 0)
    wire(seq, 1, on, 0)
    wire(seq, 0, first, 0)
    safety = obj(f"delay {SAFETY_MS}", 2, ["bang"])
    wire(lb, 0, safety, 0)
    wire(safety, 0, finish, 0)
    stop, d = msg(f'; dsp stop; dsp setdriver "{driver}"'), obj("delay 1500", 2, ["bang"])
    tb, wav, rp = obj("t b b", 1, ["bang", "bang"]), msg(f"writewave {out / 'default.wav'}"), msg(f"report {out / 'probe.json'}")
    for a, o, b, i in ((finish, 1, stop, 0), (finish, 0, d, 0), (d, 0, tb, 0), (tb, 1, wav, 0), (wav, 0, buf, 0), (tb, 0, rp, 0), (rp, 0, probe, 0)):
        wire(a, o, b, i)
    wire(probe, 1, gen, 0)
    done, quit_m, hard = obj("route done", 2, ["", ""]), msg("; max clean; max quit"), obj(f"delay {SAFETY_MS + 8000}", 2, ["bang"])
    for a, o, b, i in ((probe, 0, done, 0), (done, 0, quit_m, 0), (lb, 0, hard, 0), (hard, 0, quit_m, 0)):
        wire(a, o, b, i)
    pat = {"patcher": {**{k: v for k, v in dev.items() if k not in ("boxes", "lines", "project")}, "boxes": boxes, "lines": lines,
                       "rect": [40.0, 60.0, 944.0, 300.0], "openinpresentation": 1}}
    (out / "smoke.maxpat").write_text(json.dumps(pat, indent=1, ensure_ascii=False))
    print(f"wrote {out / 'smoke.maxpat'}: {len(boxes)} boxes, {len(S)} steps, {sum(w for w, _ in S)} ms")
    return 0


if __name__ == "__main__":
    sys.exit(main())
