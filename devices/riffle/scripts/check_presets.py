#!/usr/bin/env python3
"""Check the presets of Riffle (docs/build-notes.md R18): every presets/R/*.json against the shell (tools/m4l_presets.py), Start first,
one pattern for each preset, the same names as in the device's Scene list, and a round trip through a synthetic Live template.
That they are the prototype's scenes is checked by js/test/presets.test.ts.
"""

from __future__ import annotations

import json
import sys
import tempfile
from pathlib import Path

DEVICE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(DEVICE.parents[1] / "tools"))
import m4l_presets as mp  # noqa: E402


def main() -> int:
    errors = mp.validate(DEVICE)
    names = [json.loads(p.read_text()).get("name") for p in mp.preset_files(DEVICE, "R")]
    if names[:1] != ["Start"]:
        errors.append("the first preset must be Start")
    patterns = json.loads((DEVICE / "presets/patterns.json").read_text())
    if list(patterns) != names:
        errors.append(f"patterns.json: {list(patterns)} != {names}")
    scenes = mp.shell_params(DEVICE, "riffle.amxd")["Scene"]["parameter_enum"][1:]
    if scenes != names:
        errors.append(f"the Scene list {scenes} != {names}")
    for n, v in patterns.items():
        if not (isinstance(v, list) and len(v) < 100 and all(isinstance(x, int) for x in v)):
            errors.append(f"patterns.json: {n}: not a list of whole numbers")
    if not errors:
        with tempfile.TemporaryDirectory() as tmp:
            errors += mp.selftest(DEVICE, Path(tmp))
    for e in errors:
        print(f"check_presets: {e}")
    if errors:
        return 1
    print(f"check_presets: OK ({len(names)} presets; round trip OK; Live template: "
          f"{'R' if mp.template_path(DEVICE, 'R').exists() else 'none yet'})")
    return 0


if __name__ == "__main__":
    sys.exit(main())
