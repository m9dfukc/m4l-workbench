#!/usr/bin/env python3
"""A test probe for Corral in Live: a MIDI effect that goes after corral.amxd on the same track and prints every note it gets,
with Live's song position in ticks, to the Max console ("corralprobe <ticks> <pitch> <velocity>"; velocity 0 = note-off).
In Live the console lines land in Max's MaxPlugLib.log, so a test can read them back without a person. It passes nothing on
and makes no sound. Not a face, not shipped.

Usage: python3 devices/corral/test/probe/make_probe.py [--force]
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent.parent / "scripts"))
from bootstrap_shell import TEMPLATE, Patch, read_amxd, write_amxd  # noqa: E402

OUT = HERE / "corral-probe.amxd"


def build(template: dict) -> dict:
    p = Patch()
    p.note("Corral probe: prints every note with the song position (ticks) to the Max console as 'corralprobe ticks pitch vel'.", w=520)
    inp = p.at(40, 80).obj("midiin", 1, ["int"])
    parse = p.obj("midiparse", 1, ["", "", "", "int", "int", "", "int", ""])
    tr = p.at(40, 180).t("b l b")
    clock = p.at(300, 220).obj("transport", 2, ["int", "int", "float", "float", "float", "", "int", "float", ""])
    pos = p.at(300, 320).obj("f", 2, ["float"])
    un = p.at(160, 260).obj("unpack 0 0", 1, ["int", "int"])
    pk = p.at(40, 380).obj("pack 0. 0 0", 3, [""])
    out = p.at(40, 430).obj("print corralprobe", 1, [])
    p.chain(inp, parse, tr)
    p.wire(tr, 2, clock, 0)
    p.wire(clock, 7, pos, 1)
    p.wire(tr, 1, un, 0)
    p.wire(un, 1, pk, 2)
    p.wire(un, 0, pk, 1)
    p.wire(tr, 0, pos, 0)
    p.wire(pos, 0, pk, 0)
    p.wire(pk, 0, out, 0)
    this = p.at(500, 80).obj("live.thisdevice", 1, ["bang", "int", "int"])
    ready = p.msg("ready")
    p.chain(this, ready, out)
    new = dict(template["patcher"])
    new.update({"boxes": p.boxes, "lines": p.lines, "openinpresentation": 0, "devicewidth": 0.0, "title": "Corral Probe",
                "description": "Test probe: prints the notes that Corral sends."})
    new.pop("parameters", None)
    return {"patcher": new}


def main() -> int:
    ap = argparse.ArgumentParser(description="Write Corral's test probe (a MIDI effect that prints notes).")
    ap.add_argument("--template", type=Path, default=TEMPLATE)
    ap.add_argument("--force", action="store_true", help="overwrite an existing probe")
    a = ap.parse_args()
    if OUT.exists() and not a.force:
        print(f"{OUT} exists; --force overwrites it", file=sys.stderr)
        return 1
    head, tpl = read_amxd(a.template)
    write_amxd(OUT, head, build(tpl))
    print("wrote", OUT)
    return 0


if __name__ == "__main__":
    sys.exit(main())
