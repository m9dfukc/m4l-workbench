#!/usr/bin/env python3
"""Check the presets of Automata 10 (docs/evaluation-2026-12-02.md G70): every presets/<face>/*.json against the shell
(tools/m4l_presets.py validate), Init first, every other name an eight-digit binary code (G70), and a round trip through a
synthetic Live template (scrub, generate, read back).
"""

from __future__ import annotations

import json
import re
import sys
import tempfile
from pathlib import Path

DEVICE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(DEVICE.parents[1] / "tools"))
import m4l_presets as mp  # noqa: E402

FIRST = "Init"
CODE = re.compile(r"^[01]{8}$")


def main() -> int:
    errors = mp.validate(DEVICE)
    m = mp.manifest(DEVICE)
    counts = []
    for face in m["faces"]:
        names = [json.loads(p.read_text()).get("name") for p in mp.preset_files(DEVICE, face)]
        counts.append(f"{face} {len(names)}")
        if names[:1] != [FIRST]:
            errors.append(f"presets/{face}: the first must be {FIRST!r}, is {names[:1]}")
        errors += [f"presets/{face}: {n!r} is no eight-digit binary code" for n in names[1:] if not CODE.match(str(n))]
    if not errors:
        with tempfile.TemporaryDirectory() as tmp:
            errors += mp.selftest(DEVICE, Path(tmp))
    for e in errors:
        print(f"check_presets: {e}")
    if errors:
        return 1
    templates = [f for f in m["faces"] if mp.template_path(DEVICE, f).exists()]
    print(f"check_presets: OK ({', '.join(counts)} presets; round trip OK; "
          f"Live templates: {', '.join(templates) or 'none yet'})")
    return 0


if __name__ == "__main__":
    sys.exit(main())
