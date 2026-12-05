#!/usr/bin/env python3
"""A test probe for check 95 (Corral's "Pattern" came back empty from a saved Set): a MIDI effect with six Stored Only
parameters, each written through a different path by store_probe.js when its "write" box is clicked. Save the Set, then read
the device's Blob in the .als (decode_als_blob.py) to see which paths Live keeps; "report" prints what the device holds.
Not a face, not shipped.

Usage: python3 devices/corral/test/probe/make_store_probe.py [--force]
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent.parent / "scripts"))
from bootstrap_shell import STORED_ONLY, T_BLOB, TEMPLATE, Patch, annotate, read_amxd, write_amxd  # noqa: E402

OUT = HERE / "store-probe.amxd"
SCRIPT = "store_probe.js"


def blob(long: str, info: str) -> dict:
    return {"valueof": {"parameter_longname": long, "parameter_shortname": long, "parameter_type": T_BLOB,
                        "parameter_invisible": STORED_ONLY, "parameter_initial_enable": 0, "parameter_modmode": 0,
                        "parameter_info": info, "parameter_annotation_name": long}}


def dict_box(p: Patch, name: str, long: str, info: str) -> str:
    oid = p.add(annotate({"maxclass": "newobj", "text": f"dict {name}", "numinlets": 2, "numoutlets": 5,
                          "outlettype": ["dictionary", "", "", "", ""], "patching_rect": [p.x, p.y, 140.0, 22.0], "varname": long,
                          "saved_object_attributes": {"embed": 0, "legacy": 1, "parameter_enable": 1, "parameter_mappable": 0},
                          "saved_attribute_attributes": blob(long, info)}))
    p.y += 30
    return oid


def build(template: dict) -> dict:
    p = Patch()
    p.note("Store probe (check 95): click 'write', save the Set, read the Blob. 'report' prints what the device holds.", w=520)
    this = p.at(40, 80).obj("live.thisdevice", 1, ["bang", "int", "int"])
    tb = p.t("b b")
    nmsg = p.msg("names ---pa ---pc ---pd")
    ready = p.msg("ready")
    js = p.at(40, 260).add(annotate({
        "maxclass": "newobj", "text": f"v8 {SCRIPT}", "numinlets": 1, "numoutlets": 5, "outlettype": [""] * 5,
        "patching_rect": [40.0, 260.0, 160.0, 22.0], "varname": "ProbeE",
        "saved_object_attributes": {"embed": 0, "parameter_enable": 1, "parameter_mappable": 0},
        "saved_attribute_attributes": blob("ProbeE", "E: the v8 itself, getvalueof and notifyclients."),
        "textfile": {"filename": SCRIPT, "flags": 0, "embed": 0, "autowatch": 1}}))
    p.wire(this, 0, tb, 0)
    p.wire(tb, 1, nmsg, 0)
    p.wire(tb, 0, ready, 0)
    p.wire(nmsg, 0, js, 0)
    p.wire(ready, 0, js, 0)

    # the two clickable boxes of the face
    for k, (text, label) in enumerate((("write", "write"), ("ready", "report"), ("quoted", "quoted"))):
        b = p.add({"maxclass": "message", "text": text, "numinlets": 2, "numoutlets": 1, "outlettype": [""],
                   "patching_rect": [300.0 + 90 * k, 80.0, 70.0, 22.0], "presentation": 1,
                   "presentation_rect": [10.0, 10.0 + 40 * k, 90.0, 30.0], "fontsize": 14.0})
        p.wire(b, 0, js, 0)

    p.at(40, 340)
    targets = [
        dict_box(p, "---pa", "ProbeA", "A: dict ---pa, written by a dictionary message."),
        dict_box(p, "corralprobeb", "ProbeB", "B: dict with a fixed name, written by a dictionary message."),
        dict_box(p, "---pc", "ProbeC", "C: dict ---pc, written by name from the script, then bang."),
        dict_box(p, "---pd", "ProbeD", "D: dict ---pd, written by a parse message."),
    ]
    pat = p.add(annotate({"maxclass": "newobj", "text": "pattr probef", "numinlets": 1, "numoutlets": 3, "outlettype": ["", "", ""],
                          "patching_rect": [p.x, p.y, 90.0, 22.0], "varname": "ProbeF",
                          "saved_object_attributes": {"parameter_enable": 1},
                          "saved_attribute_attributes": blob("ProbeF", "F: pattr, the value as a symbol.")}))
    targets.append(pat)
    for k, t in enumerate(targets):
        p.wire(js, k, t, 0)
        back = p.at(260, 340 + 30 * k).obj(f"prepend from{'ABCDF'[k]}", 1, [""])
        p.wire(t, 0, back, 0)
        p.wire(back, 0, js, 0)

    new = dict(template["patcher"])
    params = {oid: [long, long, 0] for oid, long in zip([*targets[:4], pat, js], ["ProbeA", "ProbeB", "ProbeC", "ProbeD", "ProbeF", "ProbeE"])}
    params["inherited_shortname"] = 1
    new.update({"boxes": p.boxes, "lines": p.lines, "openinpresentation": 1, "devicewidth": 120.0, "title": "Store Probe",
                "description": "Test probe: which write path makes Live store a Stored Only parameter.", "parameters": params})
    proj = dict(new.get("project") or {})
    contents = dict(proj.get("contents") or {})
    contents["code"] = {SCRIPT: {"kind": "javascript", "local": 1}}
    proj["contents"] = contents
    new["project"] = proj
    return {"patcher": new}


def main() -> int:
    ap = argparse.ArgumentParser(description="Write the store probe for check 95 (which write path Live stores).")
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
