#!/usr/bin/env python3
"""Smoke-test patch for standalone Max: one face's own boxes (v0.4: hybrid = aliasing-a.amxd, r =
aliasing-r.amxd, from scripts/bootstrap_shell.py) with plugout~ replaced by sfrecord~, plus a runner that
switches to the NonRealTime driver, records a few seconds while it pages through the face, flips modes,
write shapes and states, section switches, the strip target (face r) and a few matrix cells (Voice /
Read Osc / Env feedback), drops a test file on the sample drop (D50-D54: hybrid FIT with drop_fit.wav, r 1:1
with drop_one.wav, through the live.drop's set + bang), writes the table to OUTDIR/atab_after_drop.wav
(check_drop.py compares it), restores the audio driver and quits Max. Written to OUTDIR/smoke.maxpat next
to copies of the runtime files and the two test files.

Never Live, never the user's patches, no sound (NonRealTime driver). See run_smoke.sh.

Usage: python3 devices/aliasing/test/smoke/make_smoke.py OUTDIR DRIVER [hybrid|r]
       DRIVER = the audio driver to restore afterwards (e.g. "Core Audio")
"""

from __future__ import annotations

import json
import math
import shutil
import struct
import sys
import wave
from pathlib import Path

HERE = Path(__file__).resolve().parent
DEVICE = HERE.parent.parent
sys.path.insert(0, str(DEVICE / "scripts"))
import bootstrap_shell as bs  # noqa: E402


def write_wav(path: Path, sr: int, chans: list[list[float]]) -> None:
    """16-bit PCM test file (buffer~ reads v / 32768: 0.25 and -0.5 stay exact)."""
    data = bytearray()
    for i in range(len(chans[0])):
        for c in chans:
            data += struct.pack("<h", max(-32768, min(32767, round(c[i] * 32767))))
    with wave.open(str(path), "wb") as w:
        w.setnchannels(len(chans))
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes(bytes(data))


def drop_files(out: Path) -> tuple[Path, Path]:
    """drop_fit.wav: 4096 frames, stereo 48 kHz, 4 cycles at 0.5 per channel (FIT: 4 cycles over the row);
    drop_one.wav: 1000 frames, mono 44.1 kHz, 500 x 0.25 then 500 x -0.5 (1:1: cells 0.75, 0, then 0.5)."""
    a = [0.5 * math.sin(2 * math.pi * 4 * k / 4096) for k in range(4096)]
    write_wav(out / "drop_fit.wav", 48000, [a, a])
    write_wav(out / "drop_one.wav", 44100, [[0.25 if k < 500 else -0.5 for k in range(1000)]])
    return out / "drop_fit.wav", out / "drop_one.wav"


def main(argv: list[str]) -> int:
    if len(argv) not in (2, 3):
        print(__doc__)
        return 2
    out = Path(argv[0]).resolve()
    driver = argv[1]
    face = argv[2] if len(argv) == 3 else "hybrid"
    out.mkdir(parents=True, exist_ok=True)
    for f in list(DEVICE.glob("aliasing*.js")) + [DEVICE / "aliasing.gendsp",
                                                    DEVICE / "test" / "probe-ui" / "probe_dial_painter.js"]:
        shutil.copy2(f, out / f.name)

    fit_wav, one_wav = drop_files(out)

    _, tmpl = bs.read_amxd(bs.TEMPLATE)
    dev = bs.build(tmpl, face)["patcher"]
    boxes = [b for b in dev["boxes"] if b["box"]["id"] != "obj-plugout"]
    ids = {b["box"]["id"] for b in boxes}
    lines = [l for l in dev["lines"] if l["patchline"]["destination"][0] in ids]
    by_var = {b["box"].get("varname"): b["box"]["id"] for b in boxes if b["box"].get("varname")}
    gen_id = next(b["box"]["id"] for b in boxes if str(b["box"].get("text", "")).startswith("gen~ "))

    n = [900]

    def add(box: dict) -> str:
        n[0] += 1
        box = {"id": f"obj-{n[0]}", **box}
        boxes.append({"box": box})
        return box["id"]

    def obj(text: str, x: float, y: float, nin: int, outs: list[str]) -> str:
        return add({"maxclass": "newobj", "text": text, "numinlets": nin, "numoutlets": len(outs),
                    "outlettype": outs, "patching_rect": [x, y, max(60.0, 7.0 * len(text)), 22.0]})

    def msg(text: str, x: float, y: float) -> str:
        return add({"maxclass": "message", "text": text, "numinlets": 2, "numoutlets": 1, "outlettype": [""],
                    "patching_rect": [x, y, max(60.0, 7.0 * len(text)), 22.0]})

    def wire(s: str, o: int, d: str, i: int) -> None:
        lines.append({"patchline": {"source": [s, o], "destination": [d, i]}})

    x0, y0 = 1500.0, 40.0
    rec = obj("sfrecord~ 2", x0, y0 + 400, 2, ["signal"])
    wire(gen_id, 0, rec, 0)
    wire(gen_id, 1, rec, 1)
    # a probe painter on one extra dial: posts which JS engine runs jspainter scripts (G-UI1)
    add({"maxclass": "live.dial", "numinlets": 1, "numoutlets": 2, "outlettype": ["", "float"],
         "parameter_enable": 1, "jspainterfile": "probe_dial_painter.js", "varname": "smoke_probe",
         "patching_rect": [x0 + 300, y0, 96.0, 92.0], "presentation": 1, "presentation_rect": [8.0, 175.0, 96.0, 92.0],
         "saved_attribute_attributes": {"valueof": bs.valueof("Smoke Probe", "Probe", bs.T_FLOAT, mmin=0.0, mmax=1.0,
                                                              initial=0.5)}})
    lb = obj("loadbang", x0, y0, 1, ["bang"])
    seq = obj("t b b b", x0, y0 + 30, 1, ["bang", "bang", "bang"])
    start = msg("; dsp setdriver NonRealTime; dsp start", x0, y0 + 60)
    open_ = msg(f"open {out / 'smoke.wav'}, 1", x0 + 300, y0 + 60)
    init_bufs = msg("buffers ---atab ---aheads ---atable ---adrop", x0 + 600, y0 + 60)
    wire(lb, 0, seq, 0)
    wire(seq, 2, init_bufs, 0)
    wire(init_bufs, 0, by_var["display"], 0)
    wire(seq, 1, start, 0)
    wire(seq, 0, open_, 0)
    wire(open_, 0, rec, 0)
    # timeline (scheduler time): page / mode flips while recording, then stop, restore, quit
    common = [
        (1200, "w_mode", "1"), (1500, "r_mode", "1"), (2600, "w_mode", "0"), (2800, "r_mode", "0"),
        (3000, "out_gate", "1"), (3300, "out_gate", "0"),
        # write shapes (D34) and states, feedback sources in the matrix (D36)
        (900, "w_shape", "2"), (1300, "w_shape", "4"), (1600, "w_active", "2"), (2000, "w_active", "1"),
        (1100, "mod_vo_wp", "50"), (1400, "mod_ro_sz", "60"), (1900, "mod_en_ou", "-50"), (2200, "mod_l1_sy", "-80"),
        # sample drop (D50-D54): LFO 1 > Write Sym off again; the drop's Freeze keeps the table; the
        # live.drop gets the file by set, then bang (whichever of the two outputs, the result is the same)
        (3500, "mod_l1_sy", "0"),
        (3600, "sample_drop", f"set {fit_wav if face == 'hybrid' else one_wav}"), (3700, "sample_drop", "bang"),
        (4300, "atab_buffer", f"writewave {out / 'atab_after_drop.wav'}"),
    ]
    if face == "hybrid":
        steps = common + [
            (800, "page", "2"), (1800, "page", "3"), (2100, "lfo_l1mode", "1"), (2300, "page", "0"),
            (3500, "page", "1"), (3700, "tone_res_track", "0"), (1000, "tone_res_on", "1"), (1700, "out_lim_on", "0"),
            (2400, "out_lim_on", "1"), (2500, "tone_band_on", "0"), (2700, "out_syncrate", "6"),
        ]
    else:
        steps = common + [
            (800, "page", "3"), (1000, "page", "4"), (1800, "page", "6"), (2100, "lfo1_l1mode", "1"),
            (2300, "page", "0"), (3500, "page", "5"), (3700, "res_res_track", "0"), (1050, "res_res_on", "1"),
            (1700, "lim_lim_on", "0"), (2400, "lim_lim_on", "1"), (2500, "band_band_on", "0"),
            (1150, "mod_target", "6"), (2250, "mod_target", "13"), (2700, "out_syncrate", "6"), (3100, "page", "2"),
            # D48/D49: the cells set above mark Write Pitch, Write Sym, Size and Level in the menu (D60 order); Clear at
            # 1.65 s, with Size shown (1.15 s), resets mod_ro_sz (set at 1.4 s): the Size dot goes
            (1650, "pages_script", "clearmod"), (2350, "mod_ve_ou", "40"),
            (3450, "drop_fit", "1"),  # 1:1 in face r
        ]
    # D49: a button-mode live.text cannot be clicked by a message (build/aliasing/btnprobe), so the step
    # sends the button's message, clearmod, straight to the pages script
    pages_id = next(b["box"]["id"] for b in boxes if str(b["box"].get("text", "")).startswith("v8 aliasing_pages.js"))
    by_var["pages_script"] = pages_id
    by_var["atab_buffer"] = next(b["box"]["id"] for b in boxes if str(b["box"].get("text", "")).startswith("buffer~ ---atab"))
    for k, (t, var, val) in enumerate(steps):
        d = obj(f"delay {t}", x0, y0 + 120 + 30 * k, 2, ["bang"])
        m = msg(val, x0 + 120, y0 + 120 + 30 * k)
        wire(lb, 0, d, 0)
        wire(d, 0, m, 0)
        wire(m, 0, by_var[var], 0)
    stop = obj("delay 4500", x0 + 300, y0 + 120, 2, ["bang"])
    stop_t = obj("t b b", x0 + 300, y0 + 150, 1, ["bang", "bang"])
    stop_rec = msg("0", x0 + 400, y0 + 180)
    stop_dsp = msg(f'; dsp stop; dsp setdriver "{driver}"', x0 + 300, y0 + 210)
    quit_d = obj("delay 1500", x0 + 300, y0 + 240, 2, ["bang"])
    quit_m = msg("; max clean; max quit", x0 + 300, y0 + 270)
    wire(lb, 0, stop, 0)
    wire(stop, 0, stop_t, 0)
    wire(stop_t, 1, stop_rec, 0)
    wire(stop_rec, 0, rec, 0)
    wire(stop_t, 0, stop_dsp, 0)
    wire(stop_t, 0, quit_d, 0)
    wire(quit_d, 0, quit_m, 0)

    pat = {"patcher": {**{k: v for k, v in dev.items() if k not in ("boxes", "lines")},
                       "boxes": boxes, "lines": lines, "rect": [40.0, 60.0, 1000.0, 320.0],
                       "openinpresentation": 1}}
    (out / "smoke.maxpat").write_text(json.dumps(pat, indent=1, ensure_ascii=False))
    print(f"wrote {out / 'smoke.maxpat'}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
