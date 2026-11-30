#!/usr/bin/env python3
"""Check the aliasing presets (D97-D105, docs/v0.4-design.md): every presets/<face>/*.json against its
shell (tools/m4l_presets.py check), "Init" and "v0.2 Alias" in both devices (D101), and a round trip
through a synthetic Live template (scrub, generate, read back) so the generator is exercised on every
run without a Live file.
"""

from __future__ import annotations

import json
import sys
import tempfile
from pathlib import Path

DEVICE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(DEVICE.parents[1] / "tools"))
import m4l_presets as mp  # noqa: E402

REQUIRED = ["Init", "v0.2 Alias"]


def main() -> int:
    errors = mp.validate(DEVICE)
    m = mp.manifest(DEVICE)
    counts = []
    for face in m["faces"]:
        names = [json.loads(p.read_text()).get("name") for p in mp.preset_files(DEVICE, face)]
        counts.append(f"{face} {len(names)}")
        for r in REQUIRED:
            if r not in names:
                errors.append(f"presets/{face}: {r!r} missing (D101)")
        if names[:2] != REQUIRED:
            errors.append(f"presets/{face}: the first two must be {REQUIRED} (D105), are {names[:2]}")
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
