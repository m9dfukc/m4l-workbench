#!/usr/bin/env python3
"""Bootstrap of Hocket's shell `Hocket.amxd` (devices/hocket), copied 2026-12-01 from tg's variant generator
devices/tg/_legacy/scripts/bootstrap_shell_b.py (tg B "Step", docs/variant-b.md) and so far unchanged in what it
builds: tg A's v0.1 generator (shell_v01.py, a copy in this folder) with B's engine and face. Hocket's own names:
the file Hocket.amxd, the engine `gen~ @gen hocket` (gen/hocket.genexpr -> hocket.gendsp), the scripts
hocket_voices.js, hocket_scope.js and hocket_paint_*.js (renamed in build() below, so the runtime files never
collide with tg's).

What tg B changed against tg A v0.1 (kept here):

What differs from tg A v0.1 (bootstrap_shell_v01.py builds everything else exactly as for A):
- the face, 894 x 169 (2026-12-04: no meter, Live's device title bar shows the output level; the Out panel 58
  wide, 4-px margins all round): the Perform panel three dial columns wide (X · Y · Step / FM · Read · Pluck; on the
  bottom line Scale · Root · Glide), Sync Length and Sync Phase off the face and out of the parameters (the
  engine keeps them at their defaults: Sync Length only scales the tempo-derived FM value, which B's
  note-value voices do not use), Reverb and Out moved 54 px to the right;
- five new parameters (Step, Step Decay = "Pluck" on the face, Scale, Root, Glide) with info texts for
  users; the FM and Sync info texts say what they do in B;
- B's default state (DEFAULT below): voices on 1/16 · 1/8 · 1/8T · 1/4 · 1/16 · 1/2 · 1/8 · Man, FM values
  in the tone range, reads spread; the init chain bangs the Sync menus and the Step controls so that the
  engine gets them at load even where they differ from its Param defaults;
- the development switch `xsyncfm` loads as 1 (A: 2), so grid steps do not reset the fast oscillators and the
  patterns keep changing; a third switch `stepfm` (patching view only): 0 = note-value voices keep their own
  FM value (B), 1 = the tempo-derived one (A);
- Push banks: Main with Step and Step Decay in place of Sync Length / Phase, and a bank "Step".

Usage: python3 devices/hocket/scripts/bootstrap_shell.py [--template PATH] [--out PATH] [--force]
       python3 devices/hocket/scripts/bootstrap_shell.py --list-params
"""

from __future__ import annotations

import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import shell_v01 as A  # noqa: E402  (tg A's v0.1 generator, a copy in this folder)

DX = 54.0             # Reverb and Out move right by one dial column
X_SHIFT_FROM = 662.0  # everything of A's face from the Reverb panel on
WIDTH = 894.0  # 832 + 58 + 4 (2026-12-04: no meter; was 918 with an 8-px strip on the right)

# ---- B's default state (variants-ideas.md §2 "Face"; check with test/host/run_b.sh BDEF) ----------------
# per voice 1 .. 8; FM 0.62 .. 0.8 = about 50 .. 600 Hz at the default FM Curve (the top of each voice's
# range; voice 8 on Man is the bass the keyboard plays)
DEFAULT = {
    "fm": [0.62, 0.74, 0.68, 0.8, 0.71, 0.66, 0.77, 0.7],
    "bd": [0.66, 0.71, 0.69, 0.74, 0.7, 0.68, 0.72, 0.75],
    # reads: a ring. Voice k reads its frequency from voice k + 1 and its amplitude from voice k + 3 (slot
    # positions 1 .. 7, 0 through the default Read Curve; the NET view draws it as a ring)
    "fr": [0.0038, 0.0605, 0.2945, 0.5869, 0.749, 0.8552, 0.9352, 0.0],
    "ar": [0.3107, 0.597, 0.7539, 0.8576, 0.9362, 0.0, 0.004, 0.0645],
    # sync choice index (A.SYNC_VALUES + Man): 1/16 1/8 1/8T 1/4 1/16 1/2 1/8 Man
    "sync": [7, 8, 2, 9, 7, 10, 8, 15],
}
SCALES = ["Off", "Harm", "Chrom", "Major", "Minor", "Pent", "Whole"]
ROOTS = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"]


def decay_items() -> list[str]:
    """Step Decay (short name Pluck: the reverb has a "Decay" dial already): index 0 .. 14 = 20 ms .. 10 s on
    an exponential law (tg_b.genexpr: 20 * 500^(i/14)), 15 = Off."""
    out = []
    for i in range(15):
        ms = 20.0 * 500.0 ** (i / 14.0)
        out.append(f"{ms:.0f} ms" if ms < 1000 else f"{ms / 1000:.1f} s".replace(".0 s", " s"))
    return out + ["Off"]


DECAY_DEFAULT = 15    # Off: the steps are legato; stopped transport = a sounding chord (docs/variant-b.md, decision B4)

STEP_CONTROLS = [
    # var, class, Long, Short, rect, gen~ Param, scale, valueof factory
    ("step", "live.dial", [658, 6, 52, 48], "stepamt", 0.01, lambda: A.flt(
        "Step", "Step", 0.0, 100.0, 100.0,
        "How strictly the voices keep to Live's grid. At 100 % every voice on a note value or Man listens to "
        "the others only on its own beat and holds the pitch and level it heard until the next one: the drone "
        "becomes a pattern. At 0 % the voices listen all the time: a free-running drone. Voices on Off always run freely.",
        unitstyle=A.U_PCT)),
    ("pluck", "live.dial", [658, 58, 52, 48], "stepdecay", None, lambda: A.enm(
        "Step Decay", "Pluck", decay_items(), DECAY_DEFAULT,
        "Every beat of a stepping voice restarts a fade of its sound, from 20 ms (clicks) to 10 s; fully "
        "right (Off) a voice sounds on until its next beat. Only what you hear fades: the voices keep "
        "influencing each other at full strength. Step sets how deep the fade goes.")),
    ("scale", "live.menu", [550, 147, 52, 15], "stepscale", None, lambda: A.enm(
        "Scale", "Scale", SCALES, 1,
        "The scale the held pitches snap to. Harm: the overtone series of Root in a low octave, so the voices "
        "always form one harmonic chord. Chrom, Major, Minor, Pent (minor pentatonic) and Whole (whole tone) "
        "use Root as their key. Off: no snapping. Rhythms below 20 Hz are never snapped.")),
    ("root", "live.numbox", [604, 147, 52, 15], "steproot", None, lambda: A.enm(
        "Root", "Root", ROOTS, 0,
        "The key of the scale, C to B; with Harm the fundamental of the overtone series (in the lowest "
        "octave, C = 33 Hz).")),
    ("glide", "live.numbox", [658, 147, 52, 15], "stepglide", None, lambda: A.flt(
        "Glide", "Glide", 0.0, 500.0, 15.0,
        "How a stepping voice moves to its next pitch: 0 jumps, longer times slur the pattern.",
        unitstyle=A.U_MS, exponent=2.0)),
]

FM_INFO = ("The FM rate of voice {k}, the top of its pitch range: on every step the voice picks a pitch between "
           "this rate and 0 Hz from what it hears. Below the 20 Hz line in the display it pulses as a rhythm, "
           "above it sounds as a tone.")
SYNC_INFO = ("When voice {k} takes a step: on a note value at Live's tempo (while the transport runs), Off (it "
             "never steps and runs freely), or Man: the MIDI note {note} in any octave, the note A or "
             "the Trig button. On a step the voice holds a new pitch and level and its oscillator restarts. The "
             "outline flashes on every step.")
SYNC_LABEL = ("Sync", "When each voice takes a step: a note value at Live's tempo, Off, or Man (MIDI notes C to G, "
                      "A or Trig). The outline flashes on every step.")
DEVICE_INFO = ("Hocket: eight voices in a ring of mutual modulation, sampled on Live's grid. Each voice writes "
               "its output into a shared table and reads its pitch and level from other slots; a voice on a note "
               "value (or on Man: MIDI notes C to G, A for all) hears the others only on its own beat and holds what "
               "it heard until the next one, snapped to a scale. The drone becomes an eight-part pattern that "
               "almost repeats. Step blends back to the free-running network, Pluck turns the steps into plucks. "
               "Inspired by the Reaktor ensemble TG-1S.")
XSYNCFM_SWITCH = ("xsyncfm", 1, [0, 1, 2],
                  "xsyncfm: what a sync pulse resets besides the slow oscillator. 0 = as the original, 1 = Trig / "
                  "MIDI pulses also reset the fast one (tg B's default: grid steps keep the phases running, so the "
                  "patterns keep changing), 2 = every pulse does (tg A's default: the patterns lock into short loops). "
                  "Click to A/B (docs/variant-b.md).")
STEPFM_SWITCH = ("stepfm", 0, [0, 1],
                 "stepfm: the FM rate of a voice on a note value. 0 = its own FM value (tg B), 1 = derived from "
                 "Live's tempo as in tg A (Sync Length then applies). Click to A/B (docs/variant-b.md).")

_orig_controls = A.controls
_orig_labels = A.labels
_orig_banks = A.banks
_orig_build = A.build


def shifted(rect: list[float]) -> list[float]:
    return [rect[0] + DX, *rect[1:]] if rect[0] >= X_SHIFT_FROM else list(rect)


def controls() -> list[A.Ctl]:
    out: list[A.Ctl] = []
    for c in _orig_controls():
        if c.var in ("synclen", "syncphase"):
            continue
        if c.rect is not None:
            c.rect = shifted(c.rect)
        key = c.var.split("_")[1] if c.var.startswith("v_") else None
        if key in DEFAULT:
            k = int(c.var.rsplit("_", 1)[1]) - 1
            c.vo["parameter_initial"] = [DEFAULT[key][k]]
        if c.var.startswith("sync_"):
            k = int(c.var.split("_")[1]) - 1
            c.vo["parameter_initial"] = [DEFAULT["sync"][k]]
            c.vo["parameter_info"] = SYNC_INFO.format(k=k + 1, note=A.NOTES[k])
        out.append(c)
    # the new Step controls, in the perform panel's reading order
    at = next(i for i, c in enumerate(out) if c.var == "readcurve") + 1
    for var, cls, rect, gen, scale, vo in STEP_CONTROLS:
        extra = {"tricolor": list(A.FLASH_OFF)} if cls == "live.menu" else {}
        out.insert(at, A.Ctl(cls, var, A.r(*rect), vo(), gen=gen, scale=scale, extra=extra))
        at += 1
    return out


def labels(by_var: dict) -> list[A.Label]:
    orig = {c.var: c for c in _orig_controls()}
    out = []
    for lb in _orig_labels(orig):
        if lb.var in ("lbl_synclen", "lbl_syncphase"):
            continue
        if lb.var == "lbl_sync":
            lb.tip = SYNC_LABEL
        lb.rect = shifted(lb.rect)
        out.append(lb)

    def tip(var: str) -> tuple[str, str]:
        vo = by_var[var].vo
        return vo["parameter_longname"], vo["parameter_info"]
    for text, x, var in (("Scale", 550, "scale"), ("Root", 604, "root"), ("Glide", 658, "glide")):
        out.append(A.Label(text, A.r(x, 128, 52, A.LABEL_H), f"lbl_{var}", 1, tip(var)))
    return out


def banks() -> list[tuple[str, list[str], list[str]]]:
    out = []
    for name, enc, btn in _orig_banks():
        if name == "Main":
            enc = ["Step", "Step Decay", "Macro X", "Macro Y", "FM Curve", "Read Curve", "Damping", "Output"]
        out.append((name, enc, btn))
        if name == "Main":
            out.append(("Step", ["Step", "Step Decay", "Scale", "Root", "Glide", "Macro X", "Macro Y", "Output"], []))
    return out


def build(template: dict) -> dict:
    doc = _orig_build(template)
    pat = doc["patcher"]
    boxes = [b["box"] for b in pat["boxes"]]
    by_var = {b.get("varname"): b["id"] for b in boxes if b.get("varname")}
    by_id = {b["id"]: b for b in boxes}
    # the init chain: live.thisdevice -> t b b; its left outlet bangs the controls the displays draw. B also
    # bangs the Sync menus and the Step controls (their defaults differ from the engine's Param defaults;
    # a live.menu / live.dial / live.numbox outputs its value on a bang; never a live.text).
    td = next(b["id"] for b in boxes if b.get("text") == "live.thisdevice")
    init = next(ln["patchline"]["destination"][0] for ln in pat["lines"]
                if ln["patchline"]["source"] == [td, 0] and str(by_id[ln["patchline"]["destination"][0]].get("text", "")) == "t b b")
    have = {tuple(ln["patchline"]["destination"]) for ln in pat["lines"] if ln["patchline"]["source"] == [init, 0]}
    for var in [f"sync_{k + 1}" for k in range(A.NV)] + [v[0] for v in STEP_CONTROLS]:
        bid = by_var[var]
        assert by_id[bid]["maxclass"] != "live.text"
        if (bid, 0) not in have:
            pat["lines"].append({"patchline": {"source": [init, 0], "destination": [bid, 0]}})
    # G126 (automata evaluation-2026-12-02.md, as tg): hocket_modbase.js carries each painted parameter's base value
    # (Live's, without an LFO) to its painter; `ready` from the init's right outlet
    n = max(int(b["id"][4:]) for b in boxes if b["id"][4:].isdigit())
    mb, mr = f"obj-{n + 1}", f"obj-{n + 2}"
    pat["boxes"].append({"box": {"id": mb, "maxclass": "newobj", "text": "v8 hocket_modbase.js", "numinlets": 1,
                                 "numoutlets": 0, "outlettype": [], "patching_rect": [1550.0, 420.0, 130.0, 22.0],
                                 "saved_object_attributes": {"embed": 0, "parameter_enable": 0},
                                 "textfile": {"filename": "hocket_modbase.js", "flags": 0, "embed": 0, "autowatch": 0}}})
    pat["boxes"].append({"box": {"id": mr, "maxclass": "message", "text": "ready", "numinlets": 2, "numoutlets": 1,
                                 "outlettype": [""], "patching_rect": [1550.0, 390.0, 40.0, 22.0]}})
    pat["lines"].append({"patchline": {"source": [init, 1], "destination": [mr, 0]}})
    pat["lines"].append({"patchline": {"source": [mr, 0], "destination": [mb, 0]}})
    # Hocket's runtime file names (never tg's: same-named files of two devices collide in Live's search path)
    for b in boxes:
        for key in ("filename", "jspainterfile"):
            if isinstance(b.get(key), str):
                b[key] = rename_runtime(b[key])
        if isinstance(b.get("textfile"), dict) and isinstance(b["textfile"].get("filename"), str):
            b["textfile"]["filename"] = rename_runtime(b["textfile"]["filename"])
    pat["project"] = A.with_runtime_files(pat.get("project") or {}, pat["boxes"])
    return doc


def rename_runtime(name: str) -> str:
    """tg's display and painter scripts -> Hocket's (tg_voices.js -> hocket_voices.js, tg_paint_dial.js -> ...)."""
    return "hocket_" + name[3:] if name.startswith("tg_") and name.endswith(".js") else name


def install() -> None:
    """Point shell_v01's module globals at Hocket (its functions read them at call time)."""
    A.OUT_FILE = "Hocket.amxd"
    A.TITLE = "Hocket"
    A.GEN = "hocket"
    A.WIDTH = WIDTH
    A.DEVICE_INFO = DEVICE_INFO
    A.CHANNELS = [(key, long, short, FM_INFO if key == "fm" else info) for key, long, short, info in A.CHANNELS]
    A.DEV_SWITCHES = [XSYNCFM_SWITCH if d[0] == "xsyncfm" else d for d in A.DEV_SWITCHES] + [STEPFM_SWITCH]
    A.PANELS = [(A.r(4, 4, 370, 161), "panel_voices"), (A.r(378, 4, 164, 161), "panel_scope"),
                (A.r(546, 4, 166, 161), "panel_perform"), (A.r(716, 4, 112, 161), "panel_reverb"),
                (A.r(832, 4, 58, 161), "panel_out")]
    A.METERS = []  # 2026-12-04: no meter on the face (Live's device title bar shows the output level)
    A.controls = controls
    A.labels = labels
    A.banks = banks
    A.build = build


install()

if __name__ == "__main__":
    sys.exit(A.main())
