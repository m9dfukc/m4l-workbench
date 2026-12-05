#!/usr/bin/env python3
"""Check the presets of Stringline: every presets/<face>/*.json against the shell (tools/m4l_presets.py validate), one
preset per line in the order of the Line parameter, the values of js/src/scenes_model.ts (node prints them), and a round
trip through a synthetic Live template (scrub, generate, read back).
"""

from __future__ import annotations

import json
import subprocess
import sys
import tempfile
from pathlib import Path

DEVICE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(DEVICE.parents[1] / "tools"))
import m4l_presets as mp  # noqa: E402

LINES = ["Main Line", "Express", "Freight", "One Loop", "Call", "Shuttles", "Sunday", "Rush", "Signal"]
STEPS, GRIDS = ["16", "32", "64"], ["1/8", "1/16", "1/32"]
ROOTS = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]
SCENES = """import { factory, factoryParams, LINES } from "./scenes_model.ts";
console.log(JSON.stringify(LINES.map((_, i) => ({ ...factoryParams(i), ...factory(i).host }))));"""


def scenes() -> list[dict]:
    out = subprocess.run(["node", "--input-type=module-typescript", "--no-warnings", "-e", SCENES],
                         cwd=DEVICE / "js" / "src", capture_output=True, text=True)
    if out.returncode:
        raise SystemExit(f"check_presets: node: {out.stderr[-400:]}")
    return json.loads(out.stdout)


def wanted(i: int, s: dict) -> dict:
    """Only what differs from the shell's defaults."""
    v = {"Line": LINES[i], "Steps": STEPS[s["steps"]], "Grid": GRIDS[s["grid"]], "One Voice": s["voice"], "Hold For": s["hlen"],
         "Tone": round(s["tone"] * 100, 6), "Strike": round(s["strike"] * 100, 6), "Decay": s["decay"],
         "Scale": s["scaleName"], "Root": ROOTS[s["root"]]}
    default = {"Line": "Main Line", "Steps": "64", "Grid": "1/16", "One Voice": 0, "Hold For": 0, "Tone": 50, "Strike": 40,
               "Decay": 1.4, "Scale": "Dorian", "Root": "D"}
    return {k: x for k, x in v.items() if x != default[k]}


def main() -> int:
    errors = mp.validate(DEVICE)
    m = mp.manifest(DEVICE)
    counts = []
    for face in m["faces"]:
        names = [json.loads(p.read_text()).get("name") for p in mp.preset_files(DEVICE, face)]
        counts.append(f"{face} {len(names)}")
        if names != LINES:
            errors.append(f"presets/{face}: {names}, want {LINES}")
            continue
        for i, (path, scene) in enumerate(zip(mp.preset_files(DEVICE, face), scenes())):
            got = json.loads(path.read_text())["values"]
            if got != wanted(i, scene):
                errors.append(f"{path.name}: {got}, the line has {wanted(i, scene)}")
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
