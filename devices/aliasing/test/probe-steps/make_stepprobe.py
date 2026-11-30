#!/usr/bin/env python3
"""Generate the step probe: which declaration of a live.dial / live.numbox reaches every value, and its
zero point, by a plain mouse drag in Live?

User report (aliasing t10, 2026-11-29): Transpose (Int, -48 ... 48, 97 steps) could not be dragged back to 0,
and Rungler Change (Float, -100 ... 100, 201 steps) reached 0 only by a double-click. The step counts follow
the documented rule (Steps = number of values); forum reports say a plain drag on a live.dial skips values
whatever Steps says, and nothing documents the drag arithmetic
(docs/research/notes/m4l-presets-names-steps-2026-11-29.md, question 3). This probe puts the candidate
declarations side by side, so one slow drag per control tells which of them works:

  A  live.dial  Int    -48 ... 48   97 steps   painter   = Transpose as it is
  B  live.dial  Int    -48 ... 48   97 steps   stock     is the painter involved?
  C  live.dial  Int    -48 ... 48   no steps   stock
  D  live.dial  Float  -48 ... 48   97 steps   stock     Float type, semitone unit (Ableton's Transposer)
  E  live.dial  Float  -48 ... 48   193 steps  stock     Steps = 2 x values - 1 (one forum report)
  F  live.dial  Float  -100 ... 100 201 steps  stock     = Rungler Change as it is (without the painter)
  G  live.dial  Float  -100 ... 100 no steps   stock
  H  live.dial  Float  -64 ... 63   128 steps  stock     128 values: one per step of a 7-bit drag, 0 included
  I  live.numbox Int   -48 ... 48   97 steps   stock     a number box: one value per pixel?
  J  live.numbox Float -100 ... 100 201 steps  stock

Starts from Live's blank audio effect template (audio passes through untouched, the probe makes no sound).
Stdlib only; reuses Patch / read_amxd / write_amxd / valueof from devices/aliasing/scripts/bootstrap_shell.py.

Usage: python3 devices/aliasing/test/probe-steps/make_stepprobe.py [--template PATH] [--out PATH] [--force]
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.dont_write_bytecode = True  # no __pycache__ next to bootstrap_shell.py
sys.path.insert(0, str(HERE.parents[1] / "scripts"))
from bootstrap_shell import (  # noqa: E402
    FONT, FS, MOD_ABSOLUTE, MOD_BIPOLAR, T_FLOAT, T_INT, U_PCT, U_ST, Patch, read_amxd, valueof, write_amxd,
)

MAX_DEVICES = Path("/Applications/Ableton Live 12 Suite.app/Contents/App-Resources/Misc/Max Devices")
TEMPLATE = MAX_DEVICES / "Max Audio Effect.amxd"
STEP_X = 58.0
# letter, class, type, min, max, steps, unit, painter, caption
PROBES = [
    ("A", "live.dial", T_INT, -48, 48, 97, U_ST, True, "Int 97 painted"),
    ("B", "live.dial", T_INT, -48, 48, 97, U_ST, False, "Int 97"),
    ("C", "live.dial", T_INT, -48, 48, None, U_ST, False, "Int -"),
    ("D", "live.dial", T_FLOAT, -48, 48, 97, U_ST, False, "Float 97"),
    ("E", "live.dial", T_FLOAT, -48, 48, 193, U_ST, False, "Float 193"),
    ("F", "live.dial", T_FLOAT, -100, 100, 201, U_PCT, False, "Float 201"),
    ("G", "live.dial", T_FLOAT, -100, 100, None, U_PCT, False, "Float -"),
    ("H", "live.dial", T_FLOAT, -64, 63, 128, U_ST, False, "-64..63"),
    ("I", "live.numbox", T_INT, -48, 48, 97, U_ST, False, "Box Int"),
    ("J", "live.numbox", T_FLOAT, -100, 100, 201, U_PCT, False, "Box Float"),
]
WIDTH = 8.0 + len(PROBES) * STEP_X


def build(template: dict) -> dict:
    pat = template["patcher"]
    p = Patch()
    keep = {b["box"]["id"] for b in pat["boxes"] if b["box"].get("text") in ("plugin~", "plugout~")}
    p.boxes.extend(b for b in pat["boxes"] if b["box"]["id"] in keep)
    p.lines.extend(ln for ln in pat["lines"]
                   if ln["patchline"]["source"][0] in keep and ln["patchline"]["destination"][0] in keep)
    for k, (letter, cls, ptype, lo, hi, steps, unit, painted, cap) in enumerate(PROBES):
        x = 8.0 + k * STEP_X
        rect = [x, 30.0, 50.0, 48.0] if cls == "live.dial" else [x, 46.0, 50.0, 15.0]
        vo = valueof(f"Probe {letter}", letter, ptype, mmin=float(lo), mmax=float(hi), initial=0.0, unitstyle=unit,
                     modmode=MOD_ABSOLUTE if ptype == T_INT else MOD_BIPOLAR, steps=steps,
                     info=f"Step probe {letter}: {cls}, {'Int' if ptype == T_INT else 'Float'}, {lo} ... {hi}, "
                          f"{steps or 'no'} steps{', painted' if painted else ''}.")
        box = {"maxclass": cls, "varname": f"probe_{letter.lower()}", "numinlets": 1, "numoutlets": 2,
               "outlettype": ["", "float"], "parameter_enable": 1, "fontname": FONT, "fontsize": FS,
               "patching_rect": [rect[0], rect[1] + 300.0, rect[2], rect[3]], "presentation": 1,
               "presentation_rect": rect, "saved_attribute_attributes": {"valueof": vo},
               "annotation": vo["parameter_info"], "annotation_name": vo["parameter_longname"]}
        if cls == "live.dial":
            box.update({"showname": 1, "shownumber": 1})
        if painted:
            box["jspainterfile"] = "aliasing_paint_dial.js"
        p.add(box)
        for y, text in ((8.0, letter), (86.0, cap)):
            crect = [x, y, 56.0, 15.0]
            p.add({"maxclass": "comment", "text": text, "numinlets": 1, "numoutlets": 0, "fontname": FONT,
                   "fontsize": 9.0, "patching_rect": [crect[0], crect[1] + 300.0, crect[2], crect[3]],
                   "presentation": 1, "presentation_rect": crect})
    new = dict(pat)
    new["boxes"] = p.boxes
    new["lines"] = p.lines
    new["openinpresentation"] = 1
    new["devicewidth"] = WIDTH
    new["title"] = "StepProbe"
    new["description"] = "Step probe: ten declarations of a stepped control side by side (aliasing t11)."
    new["dependency_cache"] = []
    return {"patcher": new}


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--template", type=Path, default=TEMPLATE, help="Live's Max Audio Effect template")
    ap.add_argument("--out", type=Path, default=HERE.parents[1] / "StepProbe.amxd",
                    help="output file (default: next to the devices, so the painter of probe A is found)")
    ap.add_argument("--force", action="store_true", help="overwrite an existing output")
    args = ap.parse_args(argv)
    if args.out.exists() and not args.force:
        print(f"make_stepprobe: {args.out} exists; use --force", file=sys.stderr)
        return 3
    head, template = read_amxd(args.template)
    write_amxd(args.out, head, build(template))
    print(f"wrote {args.out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
