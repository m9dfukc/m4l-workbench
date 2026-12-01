#!/usr/bin/env python3
"""Structural checks of the variant shell `tg B.amxd` ("Step", docs/variant-b.md) without Max.

Runs tg A's v0.1 checks (check_shell_v01.py: check_shell.py of commit dfebe5d, frozen for the variants by
decision R2 of docs/face-r2-2026-12-01.md; read and executed here with B's names; never edited) against B's
expectations, written below from docs/variants-ideas.md §2 (face, rects) and docs/variant-b.md (defaults):
device type and width 918, every parameter with its class, names, range or items, default, visibility and
rect, info texts in all four places, panels / labels / meters at B's rects, no overlaps, the engine
`gen~ @gen tg_b` with every Param driven (Sync Length and Sync Phase stay at the engine's defaults), the
three development switches, tempo / transport and MIDI wiring as in A, the Push banks, the device project.
B's own checks on top: the init chain bangs the Sync menus and the Step controls (whose defaults differ from
the engine's Param defaults), and the Step controls reach gen~ with the right scaling.

Usage: python3 devices/tg/scripts/check_shell_b.py [AMXD]   (default: devices/tg/tg B.amxd)
Exit 0 when all checks pass, 1 otherwise. tools/check.sh runs it with no argument.
"""

from __future__ import annotations

import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
DEVICE = HERE.parent
AMXD = DEVICE / "tg B.amxd"

# A's checker, with B's engine and counts in place of A's (each replacement must apply exactly once)
SUBS = [
    ('gtext = "gen~ @gen tg @tgstate ---tgstate @tgscope ---tgscope"',
     'gtext = "gen~ @gen tg_b @tgstate ---tgstate @tgscope ---tgscope"'),
    ('src = (DEVICE / "gen" / "tg.genexpr").read_text()', 'src = (DEVICE / "gen" / "tg_b.genexpr").read_text()'),
    ('if not (DEVICE / "tg.gendsp").is_file():', 'if not (DEVICE / "tg_b.gendsp").is_file():'),
    ('core = {"tg.gendsp",', 'core = {"tg_b.gendsp",'),
    ('if (n_auto, n_stored) != (65, 3) or len(params) != 68:', 'if (n_auto, n_stored) != (68, 3) or len(params) != 71:'),
    ('(want 65 + 3)', '(want 68 + 3)'),
]


def load_a_checker() -> dict:
    src = (HERE / "check_shell_v01.py").read_text(encoding="utf-8")  # frozen v0.1 checker (R2)
    for old, new in SUBS:
        n = src.count(old)
        if n != 1:
            raise SystemExit(f"check_shell_b: check_shell_v01.py changed: {old!r} found {n} times (want 1)")
        src = src.replace(old, new)
    ns: dict = {"__name__": "check_shell_for_b", "__file__": str(HERE / "check_shell_v01.py")}
    exec(compile(src, str(HERE / "check_shell_v01.py") + " (as B)", "exec"), ns)
    return ns


def cx(k: int) -> float:
    return 48.0 + 36.0 * k


def b_expectations(ns: dict) -> None:
    F, E, A_, S = ns["F"], ns["E"], ns["A"], ns["S"]
    NV = ns["NV"]
    # B's defaults (docs/variant-b.md "Default state"; test/host/run_b.sh BDEF)
    fm = [0.62, 0.74, 0.68, 0.8, 0.71, 0.66, 0.77, 0.7]
    bd = [0.66, 0.71, 0.69, 0.74, 0.7, 0.68, 0.72, 0.75]
    fr = [0.0038, 0.0605, 0.2945, 0.5869, 0.749, 0.8552, 0.9352, 0.0]
    ar = [0.3107, 0.597, 0.7539, 0.8576, 0.9362, 0.0, 0.004, 0.0645]
    sync = [7, 8, 2, 9, 7, 10, 8, 15]
    ex = dict(ns["EXPECT"])
    for gone in ("Sync Length", "Sync Phase"):
        del ex[gone]
    for key, long, vals in (("fm", "FM", fm), ("fr", "Freq Read", fr), ("ar", "Amp Read", ar), ("bd", "Band", bd)):
        for k in range(NV):
            t = list(ex[f"{k + 1} {long}"])
            t[4] = vals[k]
            ex[f"{k + 1} {long}"] = tuple(t)
    for k in range(NV):
        t = list(ex[f"{k + 1} Sync"])
        t[4] = sync[k]
        ex[f"{k + 1} Sync"] = tuple(t)
    # Reverb and Out move 54 px right (variants-ideas.md §2)
    for n, t in list(ex.items()):
        rect = t[6]
        if rect is not None and rect[0] >= 662:
            t = list(t)
            t[6] = [rect[0] + 54, *rect[1:]]
            ex[n] = tuple(t)
    # 20 ms * 500^(i/14), i = 0 .. 14 (tg_b.genexpr), then Off
    decay = ["20 ms", "31 ms", "49 ms", "76 ms", "118 ms", "184 ms", "287 ms", "447 ms", "697 ms", "1.1 s", "1.7 s",
             "2.6 s", "4.1 s", "6.4 s", "10 s", "Off"]
    ex["Step"] = ("live.dial", "Step", F, (0, 100), 100, A_, [658, 6, 52, 48], "stepamt")
    ex["Step Decay"] = ("live.dial", "Pluck", E, decay, 15, A_, [658, 58, 52, 48], "stepdecay")
    ex["Scale"] = ("live.menu", "Scale", E, ["Off", "Harm", "Chrom", "Major", "Minor", "Pent", "Whole"], 1, A_,
                   [550, 147, 52, 15], "stepscale")
    ex["Root"] = ("live.numbox", "Root", E, ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"], 0, A_,
                  [604, 147, 52, 15], "steproot")
    ex["Glide"] = ("live.numbox", "Glide", F, (0, 500), 15, A_, [658, 147, 52, 15], "stepglide")
    ns["EXPECT"] = ex
    ns["GUI_REVERB"] = {n: (s, r, [rect[0] + 54, *rect[1:]], d, u) for n, (s, r, rect, d, u) in ns["GUI_REVERB"].items()}
    ns["WIDTH"] = 918.0
    ns["PANELS"] = {"panel_voices": [4, 4, 370, 161], "panel_scope": [378, 4, 164, 161],
                    "panel_perform": [546, 4, 166, 161], "panel_reverb": [716, 4, 112, 161],
                    "panel_out": [832, 4, 78, 161]}
    ns["METER_AREA"] = [892, 8, 14, 153]
    labels = {n: r for n, r in ns["LABELS"].items() if n not in ("Sync Length", "Phase")}
    labels = {n: ([r[0] + 54, *r[1:]] if r[0] >= 662 else r) for n, r in labels.items()}
    labels.update({"Scale": [550, 128, 52, 13], "Root": [604, 128, 52, 13], "Glide": [658, 128, 52, 13]})
    ns["LABELS"] = labels
    banks = []
    for name, enc, btn in ns["BANKS"]:
        if name == "Main":
            enc = ["Step", "Step Decay", "Macro X", "Macro Y", "FM Curve", "Read Curve", "Damping", "Output"]
        banks.append((name, enc, btn))
        if name == "Main":
            banks.append(("Step", ["Step", "Step Decay", "Scale", "Root", "Glide", "Macro X", "Macro Y", "Output"], []))
    ns["BANKS"] = banks
    # xsyncfm loads as 1 in B (A: 2), decision B3 of docs/variant-b.md
    ns["DEV_SWITCHES"] = {**ns["DEV_SWITCHES"], "xsyncfm": (1, [0, 1, 2]), "stepfm": (0, [0, 1])}
    # Sync Length and Sync Phase are not on B's face: the engine keeps its defaults (3 = x1, 0)
    ns["DEV_PARAMS"] = set(ns["DEV_PARAMS"]) | {"synclen", "syncphase"}


def b_checks(amxd: Path, ns: dict) -> list[str]:
    """B's own wiring: the init chain bangs the Sync menus and the Step controls; Step is scaled x 0.01."""
    _head, doc = ns["read_amxd"](amxd)
    pat = doc["patcher"]
    boxes = {b["box"]["id"]: b["box"] for b in pat["boxes"]}
    var_id = {b.get("varname"): i for i, b in boxes.items() if b.get("varname")}
    lines = [(tuple(l["patchline"]["source"]), tuple(l["patchline"]["destination"])) for l in pat["lines"]]
    errs = []
    td = [i for i, b in boxes.items() if b.get("text") == "live.thisdevice"]
    init = [d for (s, so), (d, di) in lines if td and s == td[0] and so == 0 and boxes[d].get("text") == "t b b"]
    banged = {d for (s, so), (d, di) in lines if init and s == init[0] and so == 0}
    for var in [f"sync_{k}" for k in range(1, 9)] + ["step", "pluck", "scale", "root", "glide"]:
        if var_id.get(var) not in banged:
            errs.append(f"init chain does not bang {var} (its default differs from the engine's Param default)")
    step = var_id.get("step")
    mul = [d for (s, so), (d, di) in lines if s == step and boxes[d].get("text") == "* 0.01"]
    if not mul or not any(s == mul[0] and boxes[d].get("text") == "prepend stepamt" for (s, so), (d, di) in lines):
        errs.append("Step: live.dial -> * 0.01 -> prepend stepamt missing")
    return errs


def main(argv: list[str]) -> int:
    amxd = Path(argv[0]) if argv else AMXD
    if not amxd.is_file():
        print(f"check_shell_b: {amxd.name} not built yet (scripts/bootstrap_shell_b.py) - skipped")
        return 0
    ns = load_a_checker()
    b_expectations(ns)
    status = ns["check"](amxd)
    errs = b_checks(amxd, ns)
    for e in errs:
        print("FAIL", e)
    print("check_shell_b: B's own checks " + ("OK" if not errs else f"{len(errs)} problems"))
    return 1 if (status or errs) else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
