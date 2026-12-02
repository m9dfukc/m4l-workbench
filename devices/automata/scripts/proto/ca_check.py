"""Bit-for-bit check of the Python port of the user's rule against ca_stats.mjs.

Runs ca_dump.mjs (which evaluates the kernel from ca_stats.mjs's source) with node and compares
every cell of every generation. Returns a dict for metrics.json.
"""

from __future__ import annotations

import json
import shutil
import subprocess
from pathlib import Path

import numpy as np

from .ca import UserRuleCA

# cols, rows, dist, stripes, refDir, survival, gens: all 8 directions, survival 1..8,
# square and non-square grids, both seed types
CONFIGS = [
    [32, 32, 5, False, 0, 6, 60],
    [32, 32, 5, False, 1, 6, 40],
    [29, 31, 3, False, 2, 7, 40],
    [24, 18, 7, False, 3, 5, 40],
    [40, 25, 4, True, 4, 6, 40],
    [16, 16, 3, False, 5, 8, 40],
    [64, 48, 11, False, 6, 4, 30],
    [33, 17, 6, True, 7, 7, 40],
    [20, 20, 4, False, 0, 1, 20],
    [20, 20, 4, False, 7, 2, 20],
    [20, 20, 4, False, 2, 3, 20],
]


def check() -> dict:
    node = shutil.which("node")
    if not node:
        return {"ok": None, "note": "node not found; check skipped"}
    script = Path(__file__).with_name("ca_dump.mjs")
    out = subprocess.run([node, str(script), json.dumps(CONFIGS)], capture_output=True, text=True, check=True)
    results = []
    all_ok = True
    total_cells = 0
    for line in out.stdout.strip().splitlines():
        d = json.loads(line)
        cols, rows, dist, stripes, ref_dir, surv, gens = d["cfg"]
        ca = UserRuleCA(cols, rows, dist, ref_dir, surv, stripes)
        ok = True
        for g, s in enumerate(d["grids"]):
            js = np.frombuffer(s.encode(), dtype=np.uint8) - ord("0")
            if not np.array_equal(js.reshape(rows, cols), ca.state):
                ok = False
                break
            total_cells += js.size
            if g < gens:
                ca.step()
        all_ok &= ok
        results.append({"cfg": d["cfg"], "ok": ok})
    return {"ok": all_ok, "configs": len(results), "cells_compared": total_cells, "results": results}
