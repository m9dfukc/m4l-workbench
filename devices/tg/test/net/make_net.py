#!/usr/bin/env python3
"""NET-view test patch for standalone Max: two scope displays side by side, wired as the shell `tg.amxd` wires
`tg_scope.js` (Display View `live.tab` -> `prepend view` -> display; display outlet 0 -> `route macx macy`,
outlet 1 -> `route view` -> the tab), plus what the rewiring needs from the shell (the reject outlets of
those two routes; here they are logged as `gen` and `twin`). "new" loads the working tree's
`tg_scope.js`, "old" loads the bundle of commit dfebe5d (v0.1, before the NET rework; copied as `tg_scope_head.js`,
the state the user tried). Pinned to that commit: HEAD has had the rework since 3e678c8.
The new display's Display View tab is stored at 1 (parameter_initial), the old one's at 0.

No DSP and no audio: the probe (`tg_net_probe.js`) writes an engine state into the state buffer and drives
both displays by messages, calling v8ui's mouse handlers by name (onclick, ondrag, onidle), on the main
thread; every outlet comes back to the probe and is posted to the Max console (Max.log). The probe then
quits Max (`; max clean; max quit`); a wall-clock `delay` quits it in any case. check_net.py evaluates.

The live.tab box is copied from the saved `tg.amxd` (read-only), the v8ui box likewise (file renamed). The buffers
are v0.1's sizes (48 frames, 2 channels): the NET view needs no L/R ring.
Never Live, never the user's patches. See run_net.sh.

Usage: python3 devices/tg/test/net/make_net.py OUTDIR [--head-bundle PATH]
"""

from __future__ import annotations

import argparse
import copy
import json
import shutil
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
DEVICE = HERE.parent.parent
ROOT = DEVICE.parent.parent
sys.path.insert(0, str(DEVICE / "scripts"))
import bootstrap_shell as bs  # noqa: E402

PROBE = "tg_net_probe.js"
SAFETY_MS = 30000


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("outdir", type=Path)
    args = ap.parse_args(argv)
    out = args.outdir.resolve()
    if " " in str(out):
        raise SystemExit(f"make_net: OUTDIR must not contain spaces (Max symbols): {out}")
    out.mkdir(parents=True, exist_ok=True)
    shutil.copy2(DEVICE / "tg_scope.js", out / "tg_scope.js")
    shutil.copy2(HERE / PROBE, out / PROBE)
    head = subprocess.run(["git", "show", "dfebe5d:devices/tg/tg_scope.js"], cwd=ROOT, check=True, capture_output=True).stdout
    (out / "tg_scope_head.js").write_bytes(head)

    _, amxd = bs.read_amxd(DEVICE / bs.OUT_FILE)
    dev_boxes = {b["box"].get("varname"): b["box"] for b in amxd["patcher"]["boxes"]}
    tab_src, scope_src = dev_boxes["display_view"], dev_boxes["scope"]

    boxes: list[dict] = []
    lines: list[dict] = []
    n = [0]

    def add(box: dict) -> str:
        n[0] += 1
        box = {"id": f"obj-{n[0]}", **box}
        boxes.append({"box": box})
        return box["id"]

    def obj(text: str, x: float, y: float, nin: int, outs: list[str]) -> str:
        return add({"maxclass": "newobj", "text": text, "numinlets": nin, "numoutlets": len(outs), "outlettype": outs,
                    "patching_rect": [x, y, max(60.0, 7.0 * len(text)), 22.0]})

    def msg(text: str, x: float, y: float) -> str:
        return add({"maxclass": "message", "text": text, "numinlets": 2, "numoutlets": 1, "outlettype": [""],
                    "patching_rect": [x, y, max(60.0, 7.0 * len(text)), 22.0]})

    def wire(s: str, o: int, d: str, i: int = 0) -> None:
        lines.append({"patchline": {"source": [s, o], "destination": [d, i]}})

    probe = obj(f"v8 {PROBE}", 40.0, 420.0, 1, [""])
    obj("buffer~ tgnet_st @samps 48 1", 40.0, 560.0, 1, ["float", "bang"])
    obj("buffer~ tgnet_sc @samps 2048 2", 40.0, 590.0, 1, ["float", "bang"])
    targets = obj("route new old tabnew tabold both quit", 40.0, 460.0, 7, [""] * 7)
    wire(probe, 0, targets, 0)

    scopes = {}
    for i, (tag, fname, stored) in enumerate((("new", "tg_scope.js", 1), ("old", "tg_scope_head.js", 0))):
        x0 = 40.0 + 420.0 * i
        sb = copy.deepcopy(scope_src)
        sb.pop("id", None)
        sb.update({"filename": fname, "patching_rect": [x0, 40.0, 160.0, 157.0], "presentation": 0, "varname": f"scope_{tag}",
                   "textfile": {"filename": fname, "flags": 0, "embed": 0, "autowatch": 0}})
        sb.pop("presentation_rect", None)
        scope = add(sb)
        scopes[tag] = scope
        tb = copy.deepcopy(tab_src)
        tb.pop("id", None)
        vo = tb["saved_attribute_attributes"]["valueof"]
        vo["parameter_longname"] = f"Display View {tag}"
        vo["parameter_initial"] = [stored]
        tb.update({"varname": f"display_view_{tag}", "patching_rect": [x0 + 200.0, 40.0, 60.0, 15.0]})
        tab = add(tb)
        pv = obj("prepend view", x0 + 200.0, 70.0, 1, [""])
        wire(tab, 0, pv)
        wire(pv, 0, scope)
        ptab = obj(f"prepend tab {tag}", x0 + 280.0, 70.0, 1, [""])
        wire(tab, 0, ptab)
        wire(ptab, 0, probe)
        # outlet 0 -> route macx macy (dials; the reject outlet = rewiring values to gen~)
        mr = obj("route macx macy", x0, 220.0, 3, ["", "", ""])
        wire(scope, 0, mr)
        for o, name in ((0, "dial macx"), (1, "dial macy"), (2, "gen")):
            p = obj(f"prepend {name} {tag}" if name != "gen" else f"prepend gen {tag}", x0 + 130.0 * o, 250.0, 1, [""])
            wire(mr, o, p)
            wire(p, 0, probe)
        # outlet 1 -> route view -> the tab (plain int); the reject outlet = rewiring's twin writes
        vr = obj("route view", x0, 290.0, 2, ["", ""])
        wire(scope, 1, vr)
        wire(vr, 0, tab)
        pt = obj(f"prepend twin {tag}", x0 + 130.0, 320.0, 1, [""])
        wire(vr, 1, pt)
        wire(pt, 0, probe)
        # every outlet raw, too
        for o in range(3):
            p = obj(f"prepend disp {tag}{o}", x0 + 130.0 * o, 360.0, 1, [""])
            wire(scope, o, p)
            wire(p, 0, probe)
        wire(targets, i, scope)  # "new" / "old" -> that display
        wire(targets, 2 + i, tab)  # "tabnew" / "tabold" -> its tab (bang)
        wire(targets, 4, scope)  # "both"

    lb = obj("loadbang", 40.0, 640.0, 1, ["bang"])
    start = msg("start tgnet_st", 40.0, 670.0)
    dl = obj("delay 500", 40.0, 655.0, 2, ["bang"])  # the windows and scripts load first
    wire(lb, 0, dl)
    wire(dl, 0, start)
    wire(start, 0, probe)
    quit_m = msg("; max clean; max quit", 300.0, 700.0)
    wire(targets, 5, quit_m)
    hard = obj(f"delay {SAFETY_MS}", 300.0, 640.0, 2, ["bang"])
    wire(lb, 0, hard)
    wire(hard, 0, quit_m)

    pat = {"patcher": {"fileversion": 1, "appversion": amxd["patcher"].get("appversion", {}), "classnamespace": "box",
                       "rect": [40.0, 60.0, 900.0, 760.0], "openinpresentation": 0, "default_fontname": bs.FONT,
                       "default_fontsize": bs.FS, "boxes": boxes, "lines": lines,
                       "parameters": {}, "dependency_cache": [], "autosave": 0}}
    (out / "net.maxpat").write_text(json.dumps(pat, indent=1, ensure_ascii=False))
    print(f"wrote {out / 'net.maxpat'} ({len(boxes)} boxes, {len(lines)} cords)")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
