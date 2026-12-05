#!/usr/bin/env python3
"""Engine text check for Max 9.1.5: no variable of gen/stringline.genexpr may be read only at block depth 4 or more.

Max 9.1.5 (the Max inside Live) said "variable ... is not defined" for exactly two variables of this engine, in the Live
tests t1 and t3. Both were set at the top level and read only five blocks deep; 9.2.1 compiled both. gencheck does not
see it. The limit here is one block stricter than what failed.

Usage: python3 devices/stringline/scripts/check_depth.py   (exit 0 = pass)
"""
import re
import sys
from pathlib import Path

LIMIT = 4
src = re.sub(r"//[^\n]*", "", (Path(__file__).resolve().parents[1] / "gen" / "stringline.genexpr").read_text())
src = re.sub(r"^\s*(?:Param|History|Data|Buffer)\b[^;]*;", "", src, flags=re.M)
depth, reads, writes = 0, {}, {}
for m in re.finditer(r"([{}])|\"[^\"]*\"|([A-Za-z_]\w*)\s*(=(?!=))?", src):
    if m[1]:
        depth += 1 if m[1] == "{" else -1
    elif m[2]:
        (writes if m[3] else reads).setdefault(m[2], []).append(depth)
bad = sorted(v for v in writes if v in reads and min(reads[v]) >= LIMIT)
deepest = max(max(d) for d in reads.values())
print(f"check_depth: {'ok' if not bad else 'read only at depth ' + str(LIMIT) + ' or more: ' + ', '.join(bad)} ({len(writes)} variables, deepest block {deepest})")
sys.exit(1 if bad else 0)
