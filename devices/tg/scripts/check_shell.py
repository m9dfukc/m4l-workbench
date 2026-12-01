#!/usr/bin/env python3
"""Structural checks of the shell of Tangled Geometry (`tg.amxd`, face revision 5) without Max, against docs/gui.md,
docs/engine-interface.md and docs/shell-interface.md (face decisions: docs/face-r2-2026-12-01.md,
face-r3-2026-12-01.md, face-r4-2026-12-01.md F1-F10). The expectations below are written from those documents, not imported from the
generator (except the reverb's working ranges, which bootstrap_shell.REVERB holds in one table on purpose); they
are the built truth for the shell. The v0.1 checker of the legacy variants is frozen in
_legacy/scripts/check_shell_v01.py.

- device: an instrument .amxd, 852 px wide, openinpresentation 1, a description
- parameters: exactly the 67 automatable + 3 stored-only (Edit Channel, Edit Mode, Display View: Scope / Net /
  L/R) of gui.md §3, each with its class, Long / Short name, type, range or items, default, visibility and
  rect; unique scripting and long names; info texts in all four places, user-facing (no decision IDs);
  live.text values named (automation / automationon); toggles on mouse-up; vertical tabs with multiline 1;
  48-px dials with name and value, Tiny Level dials; no Trig
- face: panels, displays, meters, the five labels and the three captions (Sync Len, Lo Cut, Hi Cut: painter
  live.texts "~<text>", ignoreclick, active 1) at gui.md's rects; panels first in the box order; every face
  object inside the device and inside a panel; no overlaps in any Edit Channel state (only the selected
  channel's Value row visible); a label's or caption's hover zone (ubutton, hilite 0) right before it
- box order = z-order (the first box frontmost): each row reset before its label's hover zone (F2), Reverb On
  before Size (F1)
- the power glyphs Sync On (536 112) and Reverb On (652 112) and what they dim (DIM_GROUPS): the controls with
  tricolor saved as 0 1 1 0 and glyph -> !- 1. -> tricolor 0. 1. 1. $1 into each, the captions through
  glyph -> active $1; Hard Sync (592 128) -> + 1. -> prepend xsyncfm; AA an enum number box at 770 147, DC at 770 128
- engine: the gen~ box text and inlet count, the two buffer~s (tgstate 49 frames, tgscope 4 channels: the L/R
  ring), every gen~ Param driven (the boost development switch and DEV_PARAMS excepted), every prepend into gen~
  names a Param, tempo / transport wired exactly as engine-interface.md §2, outs 1/2 to plugout~ and the meters;
  the init chain bangs every Sync menu and never a live.text
- MIDI: notein -> stripnote -> % 12 -> sel 0 1 2 3 4 5 6 7 9 -> counters -> prepend trg1..8 -> gen~; A fires
  all eight counters
- displays (shell-interface.md §7): `buffers`, `xyinside 1`, `rewire 1`, `contrast 1`, `trail 1`, `lrswitch 1`
  at load; every display outlet routed as documented (outlet 1 into the 32 twins, 8 Level dials and 8 Sync
  menus; outlet 3 into the flash and `route dicesync` -> active $1 -> the Sync die), the Sync choices into the
  voices display; the three dice and three row resets (no parameter, toggle painter, `dice <n>` / `reset <n>`
  into the voices display; the Value die and reset through t b b -> modifiers (Shift) -> i -> `… 0 $1`); the
  Sync menus' tricolor saved as 1 0 1 0; Damping's scripting name
- Push banks of gui.md §8; the device project lists every runtime file; every referenced file exists

Usage: python3 devices/tg/scripts/check_shell.py [AMXD ...]   (default: devices/tg/tg.amxd)
Exit 0 when all checks pass, 1 otherwise.
"""

from __future__ import annotations

import itertools
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
DEVICE = HERE.parent
sys.path.insert(0, str(HERE))
from bootstrap_shell import REVERB, read_amxd, runtime_files  # noqa: E402

WIDTH, HEIGHT = 852.0, 169.0
NV = 8
A, S = "A", "S"
F, I, E = 0, 1, 2  # parameter types

# ---- expectations from gui.md §3 ----------------------------------------------------------------------
# decision R1: by family (triplets, straight, dotted), Off = 20, Man = 21
SYNC = ["1/32T", "1/16T", "1/8T", "1/4T", "1/2T", "1/1T", "1/32", "1/16", "1/8", "1/4", "1/2", "1/1", "2/1", "4/1",
        "1/32D", "1/16D", "1/8D", "1/4D", "1/2D", "1/1D", "Off"]
NOTES = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G"]


def cx(k: int) -> float:
    return 48.0 + 36.0 * k


# long name -> (class, short, type, (min, max) or items, default or None, visibility, rect or None, gen~ Param)
EXPECT: dict[str, tuple] = {}
EXPECT["Edit Channel"] = ("live.tab", "Channel", E, ["FM", "Freq", "Amp", "Band"], 0, S, [8, 35, 38, 60], None)
for key, long, short in (("fm", "FM", "FM"), ("fr", "Freq Read", "FreqRd"), ("ar", "Amp Read", "AmpRd"),
                         ("bd", "Band", "Band")):
    for k in range(NV):
        EXPECT[f"{k + 1} {long}"] = ("live.numbox", f"{k + 1} {short}", F, (0, 1), 0.5, A, [cx(k), 104, 34, 15],
                                     f"{key}{k + 1}")
for k in range(NV):
    EXPECT[f"{k + 1} Level"] = ("live.dial", f"{k + 1} Level", F, (0, 1), 1, A, [cx(k) + 4, 121, 25, 23], f"lvl{k + 1}")
    EXPECT[f"{k + 1} Sync"] = ("live.menu", f"{k + 1} Sync", E, SYNC + [f"Man {NOTES[k]}"], 20, A, [cx(k), 147, 34, 15],
                               f"sync{k + 1}")
EXPECT["Edit Mode"] = ("live.tab", "Edit Mode", E, ["Draw", "Morph", "Rand"], 0, S, [340, 7, 18, 49], None)
EXPECT["Display View"] = ("live.tab", "View", E, ["Scope", "Net", "L/R"], 0, S, None, None)  # r3: L/R
EXPECT["Macro X"] = ("live.dial", "X", F, (0, 0.7), 0.35355, A, [538, 6, 52, 48], "macx")
EXPECT["Macro Y"] = ("live.dial", "Y", F, (0, 0.7), 0.35355, A, [592, 6, 52, 48], "macy")
EXPECT["FM Curve"] = ("live.dial", "FM", F, (0, 1), 0.504, A, [538, 58, 52, 48], "power")
EXPECT["Read Curve"] = ("live.dial", "Read", F, (0, 1), 0.504, A, [592, 58, 52, 48], "alt")
EXPECT["Sync Length"] = ("live.numbox", "Sync Len", E, ["×8", "×4", "×2", "×1", "×½", "×¼", "×⅛"], 3, A,
                         [538, 147, 52, 15], "synclen")
EXPECT["Sync Phase"] = ("live.numbox", "Phase", F, (-1, 1), 0, A, [592, 147, 52, 15], "syncphase")
EXPECT["Sync On"] = ("live.text", "Sync", E, ["Off", "On"], 1, A, [536, 112, 15, 15], "syncon")  # r4 (F5): power glyph
EXPECT["Hard Sync"] = ("live.text", "Hard", E, ["Off", "On"], 0, A, [592, 128, 52, 15], "xsyncfm")  # r5 (F10): + 1, above Phase
# reverb: names and rects from gui.md §3.4, ranges = the original's (gui.md), defaults = decision N13
# (reverb.md §10 RV14); unit styles: Size / Decay / Mod plain (Float), Mix %, the cuts dB
for _var, long, short, lo, hi, _init, _us, _u, gen, _sc, _info, rect in REVERB:
    EXPECT[long] = ("live.dial" if rect[3] == 48 else "live.numbox", short, F, (lo, hi), None, A, rect, gen)
GUI_REVERB = {"Reverb Size": ("Size", (-48, 60), [654, 6, 52, 48], 12, 9),  # 9 = Custom "%0.0f": whole numbers
              "Reverb Decay": ("Decay", (0, 120), [708, 6, 52, 48], 36, 9),
              "Reverb Mod": ("Mod", (0, 2), [654, 58, 52, 48], 0.5, 1),
              "Reverb Mix": ("Mix", (0, 100), [708, 58, 52, 48], 30, 5),
              "Reverb Lo Cut": ("Lo Cut", (0, 30), [654, 147, 52, 15], 0, 4),
              "Reverb Hi Cut": ("Hi Cut", (0, 30), [708, 147, 52, 15], 6, 4)}
# Reverb On (gen~ `rvon`, default on): a power glyph on Sync On's row (r2c: a pill, r3: at 652 4; F8 moved it)
EXPECT["Reverb On"] = ("live.text", "Reverb", E, ["Off", "On"], 1, A, [652, 112, 15, 15], "rvon")
# development switches in the patching view (lead, shell round 2): Param -> (default, clickable values)
DEV_SWITCHES = {"boost": (1, [0, 1])}  # r5: xsyncfm is driven by Hard Sync now
EXPECT["Damping"] = ("live.dial", "Damping", F, (2.302585, 23025.85), 2302.585, A, [770, 6, 52, 48], "damping")
EXPECT["Output"] = ("live.dial", "Output", F, (-48, 0), -6, A, [770, 58, 52, 48], "outdb")
# r3: AA in Run's place; r4 (user 2026-12-01): three steps, default 2x, a number box on the number row, DC above it
EXPECT["Anti-Aliasing"] = ("live.numbox", "AA", E, ["AA Off", "AA 2×", "AA 4×"], 1, A, [770, 147, 52, 15], "aa")
EXPECT["DC Block"] = ("live.text", "DC", E, ["Off", "On"], 1, A, [770, 128, 52, 15], "dcblock")

# face r2c (r2c-rects.md §1): the page column 18 px, everything right of the Voices panel 12 px to the left
PANELS = {"panel_voices": [4, 4, 358, 161], "panel_scope": [366, 4, 164, 161], "panel_perform": [534, 4, 112, 161],
          "panel_reverb": [650, 4, 112, 161], "panel_out": [766, 4, 78, 161]}
DISPLAYS = {"voices": ("tg_voices.js", [48, 7, 288, 94], 4), "scope": ("tg_scope.js", [368, 6, 160, 157], 3)}
# gui.md: one stereo meter at 826 8 14 153; the shell uses two mono live.meter~ in that rect
METER_AREA = [826, 8, 14, 153]
# the live.comment labels (r2c removed "XY", the factor comment and "Reverb"; r5 Phase's caption)
LABELS = {"Osc": [8, 4, 38, 13], "Table": [8, 16, 38, 13], "Value": [8, 103, 38, 13], "Level": [8, 125, 38, 13],
          "Sync": [8, 146, 38, 13],  # r5: Phase's caption gone (Hard Sync sits there)
          }
# the captions, painter live.texts the shell can draw inactive (label "~<text>"; r3: Lo Cut, Hi Cut; r4: Sync Length's)
CAPTIONS = {"lbl_locut": ("Lo Cut", [654, 128, 52, 13]), "lbl_hicut": ("Hi Cut", [708, 128, 52, 13]),
            "lbl_synclen": ("Sync Len", [538, 128, 52, 13])}  # r4: Sync Length's caption dims with Sync On; r5: "Sync Len"
REVERB_DIM = ["rv_size", "rv_decay", "rv_mod", "rv_mix", "rv_locut", "rv_hicut"]
# the power glyphs and what each draws inactive while off: (controls through tricolor, captions through active)
DIM_GROUPS = {"reverb_on": (REVERB_DIM, ["lbl_locut", "lbl_hicut"]),
              "sync_on": (["synclen"], ["lbl_synclen"])}  # r4 (F5)
BYPASS_OFF = [0.0, 1.0, 1.0, 0.0]
# r3: the row resets: scripting name -> (rect, message to the voices display, the label it sits in front of)
RESETS = {"reset_value": ([36, 104, 11, 15], "reset 0", "lbl_value"), "reset_level": ([36, 125, 11, 15], "reset 1", "lbl_level"),
          "reset_sync": ([36, 147, 11, 15], "reset 2", "lbl_sync")}
# the dice (decision R6, display-notes "Shell needs" (a)): scripting name -> (label, rect, message to the voices)
DICE = {"dice_value": ("Dice2", [340, 105, 18, 15], "dice 0"), "dice_level": ("Dice3", [340, 126, 18, 15], "dice 1"),
        "dice_sync": ("Dice4", [340, 148, 18, 15], "dice 2")}  # r3: 1 px lower (on the rows' axis)
BANKS = [
    ("Main", ["Damping", "Output", "Macro X", "Macro Y", "FM Curve", "Read Curve", "Sync Length", "Sync Phase"],
     ["Sync On", "Hard Sync", "Anti-Aliasing", "DC Block"]),  # r4: Sync On; r5: Hard Sync
    ("Reverb", ["Reverb Size", "Reverb Decay", "Reverb Mod", "Reverb Mix", "Reverb Lo Cut", "Reverb Hi Cut", "Damping",
                "Output"], ["Reverb On"]),
] + [(name, [f"{k} {long}" for k in range(1, NV + 1)], []) for name, long in
     (("FM", "FM"), ("Freq Read", "Freq Read"), ("Amp Read", "Amp Read"), ("Band", "Band"), ("Level", "Level"),
      ("Sync", "Sync"))]
# gen~ Params with no path in the shell, left at their defaults (engine-interface.md §4): the development switches
# xorder, xfclip; `on` (Run's reset, off the face since r3, stays 1); syncsoft (r5, the 1-ms declick, a fixed default)
DEV_PARAMS = {"xorder", "xfclip", "on", "syncsoft"}
PENDING = {"rvsize", "rvdecay", "rvmod", "rvmix", "rvlocut", "rvhicut"}  # warn only (from before the reverb port; the GenExpr has them now)
TWINS = [f"{key}{k}" for key in ("fm", "fr", "ar", "bd") for k in range(1, NV + 1)]
LEVELS = [f"lvl{k}" for k in range(1, NV + 1)]
SYNCS = [f"sync{k}" for k in range(1, NV + 1)]
TO_SCOPE = set(TWINS) | set(LEVELS) | {"power", "alt", "macx", "macy"}
TO_VOICES = (TO_SCOPE - {"macx", "macy"}) | set(SYNCS)  # the Sync die needs each voice's choice


def close(a, b) -> bool:
    return abs(float(a) - float(b)) < 1e-6


def rect_eq(a, b) -> bool:
    return a is not None and b is not None and len(a) == 4 and all(close(x, y) for x, y in zip(a, b))


def main(argv: list[str]) -> int:
    files = [Path(a) for a in argv] or [DEVICE / "tg.amxd"]
    return max(check(f) for f in files)


def check(amxd: Path) -> int:
    head, doc = read_amxd(amxd)
    pat = doc["patcher"]
    order = [b["box"] for b in pat["boxes"]]
    boxes = {b["id"]: b for b in order}
    lines = [l["patchline"] for l in pat["lines"]]
    errors: list[str] = []
    warnings: list[str] = []
    err = errors.append

    # ---- device ----
    if not head.startswith(b"ampf") or b"iiii" not in head[:16]:
        err("not an instrument .amxd (ampf ... iiii)")
    if not close(pat.get("devicewidth", 0), WIDTH):
        err(f"devicewidth {pat.get('devicewidth')} != {WIDTH}")
    if pat.get("openinpresentation") != 1:
        err("openinpresentation is not 1")
    if not str(pat.get("description") or "").strip():
        err("the patcher description (the device's info text) is empty")

    # ---- cords ----
    outs_of: dict[tuple[str, int], list[tuple[str, int]]] = {}
    ins_of: dict[tuple[str, int], list[tuple[str, int]]] = {}
    for ln in lines:
        (s, so), (d, di) = ln["source"], ln["destination"]
        if s not in boxes or d not in boxes:
            err(f"cord {s}:{so} -> {d}:{di}: missing box")
            continue
        if so >= boxes[s].get("numoutlets", 0):
            err(f"cord from {boxes[s].get('text', boxes[s]['maxclass'])} outlet {so} out of range")
        if di >= boxes[d].get("numinlets", 0):
            err(f"cord into {boxes[d].get('text', boxes[d]['maxclass'])} inlet {di} out of range")
        outs_of.setdefault((s, so), []).append((d, di))
        ins_of.setdefault((d, di), []).append((s, so))

    def text(i: str) -> str:
        return str(boxes[i].get("text", ""))

    def by_text(t: str) -> list[str]:
        return [i for i, b in boxes.items() if str(b.get("text", "")) == t]

    def dests(i: str, outlet: int) -> list[tuple[str, int]]:
        return outs_of.get((i, outlet), [])

    def feeds(i: str, outlet: int, j: str, inlet: int) -> bool:
        return (j, inlet) in dests(i, outlet)

    # ---- names ----
    varnames = [b.get("varname") for b in order if b.get("varname")]
    for v in sorted({v for v in varnames if varnames.count(v) > 1}):
        err(f"scripting name used twice: {v}")
    var_id = {b["varname"]: b["id"] for b in order if b.get("varname")}
    params: dict[str, dict] = {}
    for b in order:
        vo = (b.get("saved_attribute_attributes") or {}).get("valueof")
        if vo:
            ln_ = vo.get("parameter_longname", "")
            if ln_ in params:
                err(f"parameter long name used twice: {ln_}")
            params[ln_] = b
            if not ln_ or not vo.get("parameter_shortname"):
                err(f"parameter without long/short name: {b.get('varname')}")

    # ---- parameter list (gui.md §3: 67 automatable (r4: Sync On, r5: Hard Sync) + 3 stored-only) ----
    for n in sorted(set(params) - set(EXPECT)):
        err(f"parameter not in gui.md §3: {n}")
    for n in sorted(set(EXPECT) - set(params)):
        err(f"parameter of gui.md §3 missing: {n}")
    n_auto = sum(1 for b in params.values()
                 if not b["saved_attribute_attributes"]["valueof"].get("parameter_invisible"))
    n_stored = sum(1 for b in params.values()
                   if b["saved_attribute_attributes"]["valueof"].get("parameter_invisible") == 1)
    if (n_auto, n_stored) != (67, 3) or len(params) != 70:
        err(f"{n_auto} automatable + {n_stored} stored-only of {len(params)} parameters (want 67 + 3)")
    for n, (cls, short, ptype, rng, init, vis, rect, _gen) in EXPECT.items():
        b = params.get(n)
        if b is None:
            continue
        vo = b["saved_attribute_attributes"]["valueof"]
        who = f"parameter {n}"
        if b["maxclass"] != cls:
            err(f"{who}: {b['maxclass']}, gui.md says {cls}")
        if vo.get("parameter_shortname") != short:
            err(f"{who}: short name {vo.get('parameter_shortname')!r}, want {short!r}")
        if vo.get("parameter_type") != ptype:
            err(f"{who}: type {vo.get('parameter_type')}, want {ptype}")
        if ptype == E:
            if vo.get("parameter_enum") != rng:
                err(f"{who}: items {vo.get('parameter_enum')}, want {rng}")
            if vo.get("parameter_modmode") != 4:
                err(f"{who}: enum without modulation mode Absolute")
        else:
            if not (close(vo.get("parameter_mmin", 0), rng[0]) and close(vo.get("parameter_mmax", 1), rng[1])):
                err(f"{who}: range {vo.get('parameter_mmin')} … {vo.get('parameter_mmax')}, want {rng[0]} … {rng[1]}")
            if vo.get("parameter_modmode") != 2:
                err(f"{who}: float without modulation mode Bipolar")
        if n in GUI_REVERB:
            gs, grng, grect, gdef, gus = GUI_REVERB[n]
            if short != gs or tuple(rng) != grng or list(rect) != grect:
                err(f"{who}: bootstrap_shell.REVERB differs from gui.md §3.4 (short, range or rect)")
            if not close((vo.get("parameter_initial") or [None])[0] or 0, gdef) or vo.get("parameter_unitstyle") != gus:
                err(f"{who}: default or unit style differs from decision N13 ({gdef}, unit style {gus})")
            if gus == 9 and vo.get("parameter_units") != "%0.0f":
                err(f"{who}: custom units {vo.get('parameter_units')!r}, want '%0.0f' (whole numbers, Live test 2026-12-01)")
        if vo.get("parameter_initial_enable") != 1 or not vo.get("parameter_initial"):
            err(f"{who}: no initial value")
        elif init is not None and not close(vo["parameter_initial"][0], init):
            err(f"{who}: default {vo['parameter_initial'][0]}, want {init}")
        want_inv = 1 if vis == S else None
        if vo.get("parameter_invisible") != want_inv:
            err(f"{who}: visibility {vo.get('parameter_invisible')}, want {'Stored Only' if want_inv else 'Automated'}")
        if rect is None:
            if b.get("presentation"):
                err(f"{who}: should be off the face (gui.md §3.2), is in the presentation")
        elif not rect_eq(b.get("presentation_rect"), rect) or not b.get("presentation"):
            err(f"{who}: rect {b.get('presentation_rect')}, gui.md says {rect}")
    dmp = params.get("Damping")
    if dmp is not None and (dmp.get("varname") != "damping"
                            or dmp["saved_attribute_attributes"]["valueof"].get("parameter_unitstyle") != 2):
        err("Damping: scripting name must be 'damping' (the painter's accent arc) and its unit style ms")

    # ---- per-class rules ----
    for b in order:
        cls = b["maxclass"]
        who = b.get("varname") or cls
        vo = (b.get("saved_attribute_attributes") or {}).get("valueof")
        if cls == "live.text" and b.get("parameter_enable"):
            labels = [b.get("automation", "val1"), b.get("automationon", "val2")]
            if labels != (vo or {}).get("parameter_enum"):
                err(f"live.text {who}: automation labels {labels} differ from its items (Live would show val1/val2)")
            if b.get("mode", 1) == 1 and b.get("outputmode", 0) != 1:
                err(f"live.text {who}: toggle without outputmode 1 (mouse-up)")
        if cls == "live.tab" and b.get("presentation"):
            rows = b.get("num_lines_presentation", 1)
            if rows != len((vo or {}).get("parameter_enum", [])) or b.get("multiline") != 1:
                err(f"live.tab {who}: a vertical tab needs multiline 1 and num_lines_presentation = its item count")
        if cls == "live.dial" and b.get("presentation_rect"):
            h = b["presentation_rect"][3]
            if b.get("appearance") == 1:
                if b.get("showname", 1) or b.get("shownumber", 1) or h >= 32:
                    err(f"live.dial {who}: Tiny dial needs showname 0, shownumber 0 and a box under 32 px")
            elif not (b.get("showname") == 1 and b.get("shownumber") == 1 and close(h, 48)):
                err(f"live.dial {who}: 48-px dial needs showname 1, shownumber 1 and h 48 (Live draws 48)")
        if cls.startswith("live.") and b.get("parameter_enable") and b.get("presentation"):
            f = b.get("jspainterfile")
            if not f or not f.startswith("tg_paint_"):
                err(f"{who}: no tg_paint_*.js jspainterfile")
            elif not (DEVICE / f).is_file():
                err(f"{who}: {f} missing")
        if cls == "live.menu" and b.get("tricolor") != [1.0, 0.0, 1.0, 0.0]:
            err(f"live.menu {who}: tricolor must be saved as 1 0 1 0 (the painter's flash signature, off)")
        if b.get("varname") == "trig" or (cls == "live.text" and "Trig" in (b.get("text"), b.get("texton"))):
            err(f"{who}: Trig is gone in face r2c (MIDI A fires every voice on Man)")

    # ---- the dice (decision R6): button-mode live.text WITHOUT a parameter, drawn by the toggle painter ----
    for var, (label, rect, _m) in DICE.items():
        b = boxes.get(var_id.get(var, ""))
        if b is None or b["maxclass"] != "live.text":
            err(f"die {var}: no live.text")
            continue
        if b.get("parameter_enable", 0) != 0 or (b.get("saved_attribute_attributes") or {}).get("valueof"):
            err(f"die {var}: must not be a parameter (parameter_enable 0, no valueof)")
        if b.get("mode", 1) != 0 or b.get("text") != label or b.get("texton") != label:
            err(f"die {var}: want a button (mode 0) labelled {label!r} on and off (the painter's glyph)")
        if b.get("jspainterfile") != "tg_paint_toggle.js" or not (DEVICE / "tg_paint_toggle.js").is_file():
            err(f"die {var}: jspainterfile must be tg_paint_toggle.js")
        if not rect_eq(b.get("presentation_rect"), rect) or not b.get("presentation"):
            err(f"die {var}: rect {b.get('presentation_rect')}, r2c says {rect}")

    # ---- the row resets (r3), the power glyphs' dimming (Reverb On r3, Sync On r4), the captions ----
    for var, (rect, _m, lbl) in RESETS.items():
        b = boxes.get(var_id.get(var, ""))
        if b is None or b["maxclass"] != "live.text":
            err(f"reset {var}: no live.text")
            continue
        if b.get("parameter_enable", 0) != 0 or (b.get("saved_attribute_attributes") or {}).get("valueof"):
            err(f"reset {var}: must not be a parameter")
        if b.get("mode", 1) != 0 or b.get("text") != "Reset" or b.get("texton") != "Reset":
            err(f"reset {var}: want a button (mode 0) labelled 'Reset' (the painter's glyph)")
        if b.get("jspainterfile") != "tg_paint_toggle.js":
            err(f"reset {var}: jspainterfile must be tg_paint_toggle.js")
        if not rect_eq(b.get("presentation_rect"), rect) or not b.get("presentation"):
            err(f"reset {var}: rect {b.get('presentation_rect')}, r3 says {rect}")
        # the first box is the frontmost (.claude/rules/max-patch.md): the reset lies in front of the label's hover
        # zone only when listed before it (Live 2026-12-01, F2: listed after, the zone took its clicks)
        tip = var_id.get(lbl + "_tip")
        if tip is None or order.index(b) > order.index(boxes[tip]):
            err(f"reset {var}: must come before (in front of) its label's hover zone {lbl}_tip")
    ron = var_id.get("reverb_on", "")
    # Reverb On before Size (F1, Live 2026-12-01: in r3 the glyph overlapped Size's box and lay behind it); since F8
    # (652 112) it overlaps nothing, the order is kept
    if ron and var_id.get("rv_size") and order.index(boxes[ron]) > order.index(boxes[var_id["rv_size"]]):
        err("reverb_on: must come before (in front of) rv_size, whose box it overlaps")
    for glyph, (ctls, caps) in DIM_GROUPS.items():
        gid = var_id.get(glyph, "")
        for var in ctls:
            b = boxes.get(var_id.get(var, ""))
            if b is None:
                continue
            if b.get("tricolor") != BYPASS_OFF:
                err(f"{var}: tricolor must be saved as 0 1 1 0 (the painters' inactive signature, off)")
            sa = b.get("saved_attribute_attributes") or {}
            if "tricolor" not in sa:
                err(f"{var}: tricolor not in saved_attribute_attributes")
        inv = [d for d, _ in dests(gid, 0) if text(d) == "!- 1."] if gid else []
        tri = [m for i_ in inv for m, _ in dests(i_, 0) if text(m) == "tricolor 0. 1. 1. $1"]
        for var in ctls:
            if not tri or not feeds(tri[0], 0, var_id.get(var, ""), 0):
                err(f"{glyph} -> !- 1. -> tricolor 0. 1. 1. $1 -> {var} missing")
        act = [m for m, _ in dests(gid, 0) if text(m) == "active $1"] if gid else []
        for var in caps:
            b = boxes.get(var_id.get(var, ""))
            if b is not None and (not act or not feeds(act[0], 0, b["id"], 0)):
                err(f"{glyph} -> active $1 -> caption {var} missing")
    for var, (label, rect) in CAPTIONS.items():
        b = boxes.get(var_id.get(var, ""))
        if b is None or b["maxclass"] != "live.text":
            err(f"caption {var}: no live.text")
            continue
        if b.get("parameter_enable", 0) != 0 or b.get("text") != "~" + label or b.get("ignoreclick") != 1 \
                or b.get("active", 1) != 1 or b.get("jspainterfile") != "tg_paint_toggle.js":
            err(f"caption {var}: want a painter live.text '~{label}', no parameter, ignoreclick 1, saved active 1")
        if not rect_eq(b.get("presentation_rect"), rect):
            err(f"caption {var}: rect {b.get('presentation_rect')}, want {rect}")
        prv = order[order.index(b) - 1]
        if not (prv.get("maxclass") == "ubutton" and prv.get("varname") == var + "_tip"):
            err(f"caption {var}: no hover zone {var}_tip right before it")

    # ---- info texts ----
    for k, b in enumerate(order):
        who = str(b.get("varname") or b["maxclass"])
        vo = (b.get("saved_attribute_attributes") or {}).get("valueof")
        txt, title = str(b.get("annotation") or ""), str(b.get("annotation_name") or "")
        if re.search(r"\((?:[DGNQ]\d+|check \d+)\)", txt):
            err(f"info text of {who}: a decision ID or check number in a user-facing text")
        if vo is not None:
            if txt != vo.get("parameter_info", "") or title != vo.get("parameter_annotation_name", ""):
                err(f"info text of {who}: annotation / annotation_name differ from parameter_info / parameter_annotation_name")
            if not txt.strip() or not title.strip():
                err(f"info text of {who}: missing")
            continue
        if not b.get("presentation"):
            continue
        cls = b["maxclass"]
        if cls == "live.text" and b.get("ignoreclick") == 1:
            if txt or title:
                err(f"info text of {who}: an ignoreclick caption never shows one (its hover zone does)")
            continue
        if cls in ("panel", "live.comment", "comment"):
            if txt or title:
                err(f"info text of {who}: a {cls} never shows one in Live (use a ubutton zone)")
            if cls == "live.comment":
                prv = order[k - 1] if k else {}
                if not (prv.get("maxclass") == "ubutton" and prv.get("varname") == who + "_tip"
                        and prv.get("presentation_rect") == b.get("presentation_rect")):
                    err(f"label {who}: no hover zone {who}_tip at its rect right before it")
            continue
        if not txt.strip() or not title.strip():
            err(f"info text of {who}: missing")
        if cls == "ubutton" and b.get("hilite", 1) != 0:
            err(f"hover zone {who}: hilite must be 0")

    # ---- face: panels, displays, meters, labels ----
    for var, rect in PANELS.items():
        b = boxes.get(var_id.get(var, ""))
        if b is None or b["maxclass"] != "panel" or not rect_eq(b.get("presentation_rect"), rect):
            err(f"panel {var}: missing or not at gui.md's rect {rect}")
    first_other = min(k for k, b in enumerate(order) if b["maxclass"] != "panel")
    for k, b in enumerate(order):
        if b["maxclass"] == "panel" and (k > first_other or not b.get("background")):
            err(f"panel {b.get('varname')}: not in the background layer, first in the box order")
    disp_id: dict[str, str] = {}
    for var, (fname, rect, nout) in DISPLAYS.items():
        b = boxes.get(var_id.get(var, ""))
        if b is None or b["maxclass"] != "v8ui" or b.get("filename") != fname:
            err(f"display {var}: no v8ui {fname}")
            continue
        disp_id[var] = b["id"]
        if not rect_eq(b.get("presentation_rect"), rect):
            err(f"display {var}: rect {b.get('presentation_rect')}, gui.md says {rect}")
        if b.get("border", 1) != 0:
            err(f"display {var}: border must be 0 (v8ui draws a 1-px frame by default; Live test 2026-12-01)")
        if b.get("numoutlets") != nout:
            err(f"display {var}: {b.get('numoutlets')} outlets, {fname} declares {nout}")
        if not (DEVICE / fname).is_file():
            err(f"display {var}: {fname} missing")
    meters = [b for b in order if b["maxclass"] == "live.meter~"]
    if len(meters) != 2:
        err(f"{len(meters)} live.meter~ (want 2: L, R)")
    for m in meters:
        x, y, w, h = m.get("presentation_rect", [0, 0, 0, 0])
        mx, my, mw, mh = METER_AREA
        if not (x >= mx and x + w <= mx + mw and close(y, my) and close(h, mh)):
            err(f"meter {m.get('varname')}: {m.get('presentation_rect')} outside gui.md's meter rect {METER_AREA}")
    comments = [b for b in order if b["maxclass"] == "live.comment" and b.get("presentation")]
    for name, rect in LABELS.items():
        hit = [b for b in comments if rect_eq(b.get("presentation_rect"), rect) and b.get("text") == name]
        if not hit:
            err(f"label {name!r}: no live.comment at gui.md's rect {rect}")
    if len(comments) != len(LABELS):
        err(f"{len(comments)} labels on the face, gui.md has {len(LABELS)}")

    pres = [b for b in order if b.get("presentation") and b.get("presentation_rect")]
    panels = [b for b in pres if b["maxclass"] == "panel"]

    def inside(a, o) -> bool:
        return a[0] >= o[0] - 0.01 and a[1] >= o[1] - 0.01 and a[0] + a[2] <= o[0] + o[2] + 0.01 and \
            a[1] + a[3] <= o[1] + o[3] + 0.01
    for b in pres:
        rc = b["presentation_rect"]
        if any(float(v) != int(v) for v in rc):
            err(f"{b.get('varname', b['maxclass'])}: rect {rc} not in whole pixels")
        if not inside(rc, [0, 0, WIDTH, HEIGHT]):
            err(f"{b.get('varname', b['maxclass'])} outside the device: {rc}")
        if b["maxclass"] != "panel" and not any(inside(rc, o["presentation_rect"]) for o in panels):
            err(f"{b.get('varname', b['maxclass'])} lies in no panel: {rc}")

    # overlaps in each Edit Channel state (only the selected channel's Value row is visible)
    idx = {b["id"]: k for k, b in enumerate(order)}

    def visible(b: dict, ch: int) -> bool:
        m = re.fullmatch(r"v_(fm|fr|ar|bd)_\d", str(b.get("varname", "")))
        if m:
            return ["fm", "fr", "ar", "bd"].index(m.group(1)) == ch
        return not b.get("hidden")

    def allowed(a: dict, c: dict) -> bool:
        names = {str(a.get("varname")), str(c.get("varname"))}
        # r3: a row reset in front of its label and the label's hover zone
        for var, (_r, _m, lbl) in RESETS.items():
            if var in names and names & {lbl, lbl + "_tip"}:
                return True
        # r3: the power glyph in front of Size's box (no overlap since F8); a caption over its own hover zone
        if names == {"reverb_on", "rv_size"}:
            return True
        for var in CAPTIONS:
            if names == {var, var + "_tip"}:
                return True
        if {a["maxclass"], c["maxclass"]} == {"ubutton", "live.comment"}:
            z, lb = (a, c) if a["maxclass"] == "ubutton" else (c, a)
            if z.get("varname") == str(lb.get("varname")) + "_tip" and idx[z["id"]] == idx[lb["id"]] - 1:
                return True
        if {a["maxclass"], c["maxclass"]} <= {"ubutton", "live.comment"}:
            # two labels (or their zones) touching by at most a pixel: gui.md's "Osc" / "Table"
            ay, ah, cy, ch_ = a["presentation_rect"][1], a["presentation_rect"][3], c["presentation_rect"][1], \
                c["presentation_rect"][3]
            return min(ay + ah, cy + ch_) - max(ay, cy) <= 1.01
        return False
    overlaps: set[tuple[str, str]] = set()
    for ch in range(4):
        vis = [b for b in pres if b["maxclass"] != "panel" and visible(b, ch)]
        for a, c in itertools.combinations(vis, 2):
            ax, ay, aw, ah = a["presentation_rect"]
            bx, by, bw, bh = c["presentation_rect"]
            if ax < bx + bw - 0.5 and bx < ax + aw - 0.5 and ay < by + bh - 0.5 and by < ay + ah - 0.5 and not allowed(a, c):
                overlaps.add(tuple(sorted((str(a.get("varname", a["maxclass"])), str(c.get("varname", c["maxclass"]))))))
    for a, c in sorted(overlaps):
        err(f"overlap: {a} / {c}")
    for b in order:
        m = re.fullmatch(r"v_(fm|fr|ar|bd)_\d", str(b.get("varname", "")))
        if m and bool(b.get("hidden")) != (m.group(1) != "fm"):
            err(f"{b['varname']}: saved hidden state does not match Edit Channel's default (FM)")

    # Edit Channel -> thispatcher show / hide of exactly its own row
    tp = by_text("thispatcher")
    if len(tp) != 1:
        err("no single thispatcher for the Value rows")
    else:
        csel = [d for d, _ in dests(var_id.get("edit_channel", ""), 0) if text(d) == "sel 0 1 2 3"]
        if not csel:
            err("Edit Channel is not wired to 'sel 0 1 2 3'")
        else:
            for ch, key in enumerate(("fm", "fr", "ar", "bd")):
                msgs = [d for d, _ in dests(csel[0], ch) if boxes[d]["maxclass"] == "message"]
                want = {f"script {'show' if kk == key else 'hide'} v_{kk}_{k}"
                        for kk in ("fm", "fr", "ar", "bd") for k in range(1, NV + 1)}
                got = set(s.strip() for s in text(msgs[0]).split(",")) if msgs else set()
                if got != want or not feeds(msgs[0], 0, tp[0], 0):
                    err(f"Edit Channel {ch}: the show / hide message for the Value rows is wrong or not wired")

    # ---- engine ----
    gtext = "gen~ @gen tg @tgstate ---tgstate @tgscope ---tgscope"
    gens = by_text(gtext)
    src = (DEVICE / "gen" / "tg.genexpr").read_text()
    gparams = set(re.findall(r"\bParam\s+(\w+)\s*\(", src))
    nin = max(int(n) for n in re.findall(r"\bin(\d+)\b", src))
    if len(gens) != 1:
        err(f"no single '{gtext}' box")
        gen = ""
    else:
        gen = gens[0]
        if boxes[gen]["numinlets"] != nin or boxes[gen]["numoutlets"] != 4:
            err(f"gen~ box ports {boxes[gen]['numinlets']} in / {boxes[gen]['numoutlets']} out; GenExpr in1..in{nin}, 4 outs")
    for t in ("buffer~ ---tgstate @samps 49 1", "buffer~ ---tgscope @samps 2048 4"):  # r3: the L/R ring
        if len(by_text(t)) != 1:
            err(f"no single '{t}'")
    if not (DEVICE / "tg.gendsp").is_file():
        err("tg.gendsp missing")
    driven: dict[str, list[str]] = {}
    if gen:
        for s, _so in ins_of.get((gen, 0), []):
            t = text(s)
            if t.startswith("prepend "):
                name = t.split()[1]
                driven.setdefault(name, []).append(s)
                if name not in gparams:
                    (warnings if name in PENDING else errors).append(
                        f"prepend {name} -> gen~: no such Param in gen/tg.genexpr"
                        + (" yet (the reverb port adds it; gen~ ignores it until then)" if name in PENDING else ""))
        # development switches: a loadmess with the default and one message box per value, straight into
        # gen~, all in the patching view only (no parameter, no presentation)
        for name, (default, values) in DEV_SWITCHES.items():
            if name not in gparams:
                err(f"development switch {name}: no such Param in gen/tg.genexpr")
            lm = [s for s, _ in ins_of.get((gen, 0), []) if text(s) == f"loadmess {name} {default}"]
            if len(lm) != 1:
                err(f"development switch {name}: no single 'loadmess {name} {default}' into gen~")
            for v in values:
                ms = [s for s, _ in ins_of.get((gen, 0), []) if boxes[s]["maxclass"] == "message" and text(s) == f"{name} {v}"]
                if len(ms) != 1:
                    err(f"development switch {name}: no message box '{name} {v}' into gen~")
                elif boxes[ms[0]].get("presentation"):
                    err(f"development switch {name}: '{name} {v}' must stay in the patching view")
            if not any(b["maxclass"] == "comment" and str(b.get("text", "")).startswith(name + ":") and not b.get("presentation")
                       for b in order):
                err(f"development switch {name}: no comment saying what it is for")
            driven.setdefault(name, [])
        for prm in sorted(gparams - set(driven) - DEV_PARAMS):
            err(f"gen~ Param {prm} is not driven by the shell")
        # the init chain (live.thisdevice -> t b b, left outlet) bangs controls; a bang fires a button (the dice,
        # the resets) and TOGGLES DC Block, Reverb On, Sync On [measured: build/tg/smoke/summary.txt bang.dc,
        # bang.reverb_on]: never a live.text. It must bang the Sync menus: the voices display needs their choices
        banged: set[str] = set()
        for td in by_text("live.thisdevice"):
            for t_, _ in dests(td, 0):
                if text(t_).startswith("t "):
                    for o in range(boxes[t_]["numoutlets"]):
                        for d, _ in dests(t_, o):
                            banged.add(d)
                            if boxes[d]["maxclass"] == "live.text":
                                err(f"init chain bangs the live.text {boxes[d].get('varname')} (would toggle or fire it)")
        for k in range(1, NV + 1):
            if var_id.get(f"sync_{k}") not in banged:
                err(f"init chain does not bang sync_{k} (the voices display would not know its choice at load)")
        for name, (_c, _s, _t, _r, _i, _v, _rect, g) in EXPECT.items():
            if g and g not in driven:
                err(f"parameter {name}: no 'prepend {g}' into gen~")
            elif g and name in params:
                pid = params[name]["id"]
                ok = any(feeds(pid, 0, s, 0) or any(feeds(pid, 0, m, 0) and feeds(m, 0, s, 0)
                                                    for m, _ in dests(pid, 0) if text(m).startswith(("* ", "+ ")))
                         for s in driven[g])
                if not ok:
                    err(f"parameter {name}: not wired to 'prepend {g}'")
                # r5: Hard Sync maps off / on to xsyncfm 1 / 2 through `+ 1.`
                if name == "Hard Sync" and not any(text(m) in ("+ 1.", "+ 1.0", "+ 1") for m, _ in dests(pid, 0)):
                    err("parameter Hard Sync: want `+ 1.` before 'prepend xsyncfm' (off = 1, on = 2)")
        for g, srcs in driven.items():
            for s in srcs:
                for disp, names in (("voices", TO_VOICES), ("scope", TO_SCOPE)):
                    if g in names and disp in disp_id and not feeds(s, 0, disp_id[disp], 0):
                        err(f"prepend {g}: not wired to the {disp} display")
        # tempo and transport (engine-interface.md §2)
        ph = by_text("plugphasor~")
        ps = by_text("plugsync~")
        if len(ph) != 1 or not feeds(ph[0], 0, gen, 0):
            err("plugphasor~ outlet 0 -> gen~ inlet 0 missing")
        if len(ps) != 1 or boxes[ps[0]]["numoutlets"] != 9:
            err("no single plugsync~ with 9 outlets")
        else:
            for outlet, inlet in ((6, 1), (0, 2), (5, 3)):
                if not any(text(s) == "sig~" and feeds(s, 0, gen, inlet) for s, _ in dests(ps[0], outlet)):
                    err(f"plugsync~ outlet {outlet} -> sig~ -> gen~ inlet {inlet} missing")
        for inlet in (1, 2, 3):
            if len(ins_of.get((gen, inlet), [])) != 1:
                err(f"gen~ inlet {inlet}: {len(ins_of.get((gen, inlet), []))} sources (want exactly the sig~)")
        po = by_text("plugout~")
        if len(po) != 1 or not (feeds(gen, 0, po[0], 0) and feeds(gen, 1, po[0], 1)):
            err("gen~ outs 1 / 2 -> plugout~ L / R missing")
        for m, o in zip(meters, (0, 1)):
            if not feeds(gen, o, m["id"], 0):
                err(f"meter {m.get('varname')}: not fed by gen~ out {o + 1}")
        for o in (2, 3):
            if dests(gen, o):
                err(f"gen~ out {o + 1} is a test tap and stays unconnected")
        # MIDI -> counters (gui.md §7)
        ni = by_text("notein")
        chain_ok = False
        if len(ni) == 1:
            st = [d for d, i in dests(ni[0], 0) if text(d) == "stripnote" and i == 0]
            if st and feeds(ni[0], 1, st[0], 1):
                pc = [d for d, _ in dests(st[0], 0) if text(d) == "% 12"]
                if pc:
                    sl = [d for d, _ in dests(pc[0], 0) if text(d) == "sel 0 1 2 3 4 5 6 7 9"]
                    if sl:
                        chain_ok = True
                        sel = sl[0]
        if not chain_ok:
            err("MIDI: notein -> stripnote -> % 12 -> sel 0 1 2 3 4 5 6 7 9 missing")
        else:
            alls = [d for d, _ in dests(sel, 8) if text(d) == "t " + " ".join(["b"] * NV)]
            if not alls:
                err("A (sel outlet 8) must fire the 't b b b b b b b b' of all counters")
            elif len(ins_of.get((alls[0], 0), [])) != 1:
                err("the 't b b b b b b b b' of all counters has a source besides A (Trig is gone)")
            for k in range(NV):
                cnt = [d for d, _ in dests(sel, k) if text(d).startswith("counter ")]
                ok = bool(cnt) and alls and any(feeds(alls[0], o, cnt[0], 0) for o in range(NV)) and any(
                    text(pr) == f"prepend trg{k + 1}" and feeds(pr, 0, gen, 0) for pr, _ in dests(cnt[0], 0))
                if not ok:
                    err(f"MIDI: voice {k + 1}: sel outlet {k} -> counter -> prepend trg{k + 1} -> gen~ (and from A / Trig) missing")

    # ---- displays (shell-interface.md §7) ----
    if len(disp_id) == 2 and gen:
        v, sc = disp_id["voices"], disp_id["scope"]
        td = by_text("live.thisdevice")
        bufs = {t: by_text(t) for t in ("buffers ---tgstate", "buffers ---tgstate ---tgscope")}
        if not td or any(len(x) != 1 for x in bufs.values()) or not feeds(bufs["buffers ---tgstate"][0], 0, v, 0) \
                or not feeds(bufs["buffers ---tgstate ---tgscope"][0], 0, sc, 0):
            err("the buffers messages (live.thisdevice -> voices / scope) are missing")
        # variant c: the voices display draws the X/Y factor itself once it hears `xyinside 1` at load
        xyin = by_text("xyinside 1")
        init_ts = [t_ for t_, _ in dests(td[0], 0) if text(t_).startswith("t ")] if td else []
        if len(xyin) != 1 or not feeds(xyin[0], 0, v, 0) or not any(
                feeds(t_, o, xyin[0], 0) for t_ in init_ts for o in range(boxes[t_]["numoutlets"])):
            err("'xyinside 1' (live.thisdevice init chain -> voices display) missing")
        if not feeds(v, 0, gen, 0):
            err("voices outlet 0 -> gen~ inlet 0 missing (bar drags, dice)")
        writes = TWINS + LEVELS + SYNCS
        tr = [d for d, _ in dests(v, 1) if text(d) == "route " + " ".join(writes)]
        if not tr:
            err("voices outlet 1 -> 'route fm1 … bd8 lvl1 … lvl8 sync1 … sync8' missing")
        else:
            if boxes[tr[0]]["numoutlets"] != len(writes) + 1 or boxes[tr[0]]["numinlets"] != len(writes) + 1:
                err(f"route after voices outlet 1: ports {boxes[tr[0]]['numinlets']} in / {boxes[tr[0]]['numoutlets']} "
                    f"out, want {len(writes) + 1} / {len(writes) + 1}")
            for i, name in enumerate(writes):
                var = (f"v_{name[:2]}_{name[2:]}" if name in TWINS else
                       f"lvl_{name[3:]}" if name in LEVELS else f"sync_{name[4:]}")
                tw = var_id.get(var)
                if not tw or not feeds(tr[0], i, tw, 0):
                    err(f"route outlet {i} -> {var} ({name}) missing")
        # r5 (user 2026-12-01): the Value die and the Value reset read Shift: [t b b] -> right: modifiers (Shift
        # outlet -> the i's cold inlet), left: the i -> [dice 0 $1( / [reset 0 $1( -> voices
        def shift_path(src: str, message: str) -> bool:
            for t_, _ in dests(src, 0):
                if text(t_) != "t b b":
                    continue
                mods = [m for m, _ in dests(t_, 1) if text(m) == "modifiers"]
                ivs = [i_ for i_, _ in dests(t_, 0) if text(i_) == "i"]
                for iv in ivs:
                    if not any(feeds(m, 0, iv, 1) for m in mods):
                        continue
                    if any(boxes[m]["maxclass"] == "message" and text(m) == message + " $1" and feeds(m, 0, v, 0)
                           for m, _ in dests(iv, 0)):
                        return True
            return False

        def direct(src: str, message: str) -> bool:
            return any(boxes[m]["maxclass"] == "message" and text(m) == message and feeds(m, 0, v, 0)
                       for m, _ in dests(src, 0))
        for var, (_rect, message, _lbl) in RESETS.items():
            rs = var_id.get(var, "")
            if var == "reset_value":
                if not shift_path(rs, message):
                    err(f"reset {var}: -> t b b -> modifiers (Shift) -> i -> [{message} $1( -> voices display missing")
            elif not direct(rs, message):
                err(f"reset {var}: outlet 0 -> [{message}( -> voices display missing")
        for var, (_label, _rect, message) in DICE.items():
            die = var_id.get(var, "")
            if var == "dice_value":
                if not shift_path(die, message):
                    err(f"die {var}: -> t b b -> modifiers (Shift) -> i -> [{message} $1( -> voices display missing")
            elif not direct(die, message):
                err(f"die {var}: outlet 0 -> [{message}( -> voices display missing")
        if not feeds(v, 2, sc, 0) or not feeds(sc, 2, v, 0):
            err("hover / select between the displays (outlet 2 -> the other's inlet) missing")
        fx = [d for d, _ in dests(v, 3) if text(d) == "route flash"]
        if not fx:
            err("voices outlet 3 -> 'route flash' missing")
        else:
            fk = [d for d, _ in dests(fx[0], 0) if text(d) == "route 1 2 3 4 5 6 7 8"]
            for k in range(NV):
                menu = var_id.get(f"sync_{k + 1}")
                ok = bool(fk) and any(boxes[m]["maxclass"] == "message" and text(m).startswith("tricolor 1. 0. 1.")
                                      and feeds(m, 0, menu, 0) for m, _ in dests(fk[0], k))
                if not ok:
                    err(f"sync flash of voice {k + 1}: route -> tricolor message -> Sync menu missing")
            # r4 (F3): route flash's reject -> route dicesync -> active $1 -> the Sync die
            ds = [d for d, _ in dests(fx[0], 1) if text(d) == "route dicesync"]
            da = [m for m, _ in dests(ds[0], 0) if text(m) == "active $1"] if ds else []
            if not da or not feeds(da[0], 0, var_id.get("dice_sync", ""), 0):
                err("voices outlet 3 -> route flash (reject) -> route dicesync -> active $1 -> dice_sync missing")
            if any(str(b.get("text", "")).startswith("×") for b in comments):
                err("X/Y factor: a factor comment is on the face (variant c draws it inside the voices display)")
        mr = [d for d, _ in dests(sc, 0) if text(d) == "route macx macy"]
        if not mr or not feeds(mr[0], 0, var_id.get("macx", ""), 0) or not feeds(mr[0], 1, var_id.get("macy", ""), 0):
            err("scope outlet 0 -> route macx macy -> Macro X / Y dials missing")
        vr = [d for d, _ in dests(sc, 1) if text(d) == "route view"]
        if not vr or not feeds(vr[0], 0, var_id.get("display_view", ""), 0):
            err("scope outlet 1 -> route view -> Display View tab missing")
        # NET rewiring (net-notes "Shell needs"): `rewire 1` at load; drag values (outlet 0, not macx / macy)
        # -> gen~; the mouse-up value (outlet 1, not view) -> the write router after voices outlet 1
        rw = by_text("rewire 1")
        if len(rw) != 1 or not feeds(rw[0], 0, sc, 0) or not any(
                feeds(t_, o, rw[0], 0) for t_ in init_ts for o in range(boxes[t_]["numoutlets"])):
            err("'rewire 1' (live.thisdevice init chain -> scope display) missing")
        for m in ("contrast 1", "trail 1", "lrswitch 1"):
            mm = by_text(m)
            if len(mm) != 1 or not feeds(mm[0], 0, sc, 0):
                err(f"'{m}' (init chain -> scope display) missing")
        if not mr or not feeds(mr[0], 2, gen, 0):
            err("NET rewiring: route macx macy reject outlet -> gen~ inlet 0 missing (drag values)")
        if not vr or not tr or not feeds(vr[0], 1, tr[0], 0):
            err("NET rewiring: route view reject outlet -> the write router after voices outlet 1 missing")
        for var, name, disp in (("edit_channel", "channel", v), ("edit_mode", "editmode", v),
                                ("display_view", "view", sc)):
            if not any(text(d) == f"prepend {name}" and feeds(d, 0, disp, 0) for d, _ in dests(var_id.get(var, ""), 0)):
                err(f"{var} -> prepend {name} -> display missing")

    # ---- Push banks (gui.md §8) ----
    pb = (pat.get("parameters") or {}).get("parameterbanks") or {}
    got = [(pb[str(i)].get("name"), pb[str(i)].get("parameters"), pb[str(i)].get("buttons"))
           for i in range(len(pb)) if str(i) in pb]
    want = [(n, enc, btn + ["-"] * (8 - len(btn))) for n, enc, btn in BANKS]
    if got != want:
        err(f"Push banks differ from gui.md §8: {[g[0] for g in got]}")
    for n, enc, btn in BANKS:
        if len(n) > 11:
            err(f"bank name {n!r} longer than 11 characters")
        for x in enc + btn:
            if x not in params:
                err(f"bank {n}: unknown parameter {x}")

    # ---- device project (Freeze) ----
    need = runtime_files(pat["boxes"])
    code = ((pat.get("project") or {}).get("contents") or {}).get("code") or {}
    for f in need:
        kind = "gendsp" if f.endswith(".gendsp") else "javascript"
        if (code.get(f) or {}).get("kind") != kind:
            err(f"project: runtime file {f} not listed as {kind} (Freeze would miss it)")
        if not (DEVICE / f).is_file():
            err(f"runtime file {f} missing in {DEVICE.name}/")
    core = {"tg.gendsp", "tg_voices.js", "tg_scope.js", "tg_paint_dial.js", "tg_paint_tab.js", "tg_paint_number.js",
            "tg_paint_sync.js", "tg_paint_toggle.js"}
    if not core <= set(need):
        err(f"project: runtime files incomplete: missing {sorted(core - set(need))}")
    for f in sorted(set(code) - set(need)):
        err(f"project lists {f}, which no box loads")
    if by_text("adc~") or by_text("dac~") or by_text("ezdac~") or by_text("loadbang"):
        err("adc~ / dac~ / ezdac~ / loadbang in a device")

    print(f"check_shell: {amxd.name}: {len(order)} boxes, {len(lines)} cords, {len(params)} parameters "
          f"({n_auto} automatable, {n_stored} stored-only), {len(gparams)} gen~ Params, {len(got)} Push banks, "
          f"{len(need)} runtime files")
    for w in warnings:
        print("WARN", w)
    for e in errors:
        print("FAIL", e)
    print("check_shell: OK" if not errors else f"check_shell: {len(errors)} problems")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
