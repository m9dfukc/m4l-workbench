#!/usr/bin/env python3
"""Check the tg presets (docs/presets.md §5, after aliasing's D97-D105).

Layout: presets/<face>/001-init.json (first), 2NN / 3NN files (Claude's sounds, the user's own), and
one folder per bank of the original's converted snapshots, presets/<face>/<bank>/ (the manifest's `banks` keys: mongrel, lazyfish, light-speed-drivers, lsd-lf,
m9dfukc; user, 2026-12-01: no order prefix),
with NNN-slug.json (NNN = the snapshot's slot). Checked: every preset JSON against its shell
(tools/m4l_presets.py validate: names, ranges, enum items, defaults left out, unique names), the
layout and file names, that presets/ holds nothing but preset JSON (and Live templates), that each
converted preset says where it comes from, and a round trip through a synthetic Live template.

tools/m4l_presets.py lists the presets of the bank folders too (preset_files, recursive) and keeps the
folders when it makes the .adv files.
"""

from __future__ import annotations

import functools
import json
import re
import sys
import tempfile
from pathlib import Path

DEVICE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(DEVICE.parents[1] / "tools"))
import m4l_presets as mp  # noqa: E402

REQUIRED_FIRST = "Init"
TOP = re.compile(r"^(001|[23]\d\d)-[a-z0-9-]+\.json$")
BANK = re.compile(r"^[a-z0-9][a-z0-9-]*$")  # and one of the manifest's bank folders
IN_BANK = re.compile(r"^\d{3}-[a-z0-9-]+\.json$")
ORIGIN = re.compile(r"^Converted from the snapshot “.+” \(bank “.+”, \d{3}\) of the Reaktor ensemble TG-1S")


def main() -> int:
    mp.shell_params = functools.lru_cache(maxsize=None)(mp.shell_params)  # one parse per shell, not per preset
    errors = mp.validate(DEVICE)
    m = mp.manifest(DEVICE)
    counts = []
    for face in m["faces"]:
        root = DEVICE / "presets" / face
        files = mp.preset_files(DEVICE, face)
        counts.append(f"{face} {len(files)}")
        if not files or json.loads(files[0].read_text()).get("name") != REQUIRED_FIRST:
            errors.append(f"presets/{face}: the first preset must be {REQUIRED_FIRST!r}")
        for p in sorted(root.rglob("*")):
            rel = p.relative_to(root)
            if p.is_dir():
                if len(rel.parts) > 1 or not BANK.match(p.name) or p.name not in m.get("banks", {}):
                    errors.append(f"presets/{face}/{rel}: folder is not one of the manifest's bank folders")
                continue
            if p.name == "_template.adv.xml" and len(rel.parts) == 1:
                continue
            if p.name == ".DS_Store":  # Finder's, gitignored: not a layout error
                continue
            if p.suffix != ".json":
                errors.append(f"presets/{face}/{rel}: only preset JSON belongs here")
                continue
            ok = TOP.match(p.name) if len(rel.parts) == 1 else IN_BANK.match(p.name)
            if not ok:
                errors.append(f"presets/{face}/{rel}: file name does not fit the layout (docs/presets.md §5)")
            if len(rel.parts) == 2 and not ORIGIN.match(json.loads(p.read_text()).get("info", "")):
                errors.append(f"presets/{face}/{rel}: the info text must say which snapshot it was converted from")
    for p in (DEVICE / "presets").iterdir():
        if p.is_file() and p.name != "presets.json":
            errors.append(f"presets/{p.name}: only presets.json and the face folders belong here")
    if not errors:
        with tempfile.TemporaryDirectory() as tmp:
            errors += mp.selftest(DEVICE, Path(tmp))
    for e in errors[:40]:
        print(f"check_presets: {e}")
    if errors:
        print(f"check_presets: {len(errors)} error(s)")
        return 1
    templates = [f for f in m["faces"] if mp.template_path(DEVICE, f).exists()]
    print(f"check_presets: OK ({', '.join(counts)} presets; round trip OK; "
          f"Live templates: {', '.join(templates) or 'none yet'})")
    return 0


if __name__ == "__main__":
    sys.exit(main())
