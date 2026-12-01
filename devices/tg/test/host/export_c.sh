#!/usr/bin/env bash
# Export tg C's gen~ patcher (devices/tg/tg_c.gendsp) as C++ with standalone Max, unattended, into
# build/tg/export-c/cpp - a folder of its own, so A's export (build/tg/export/cpp) stays untouched.
# A copy of tools/gen-export.sh (which always writes build/<device>/export/cpp and deletes it first)
# with two changes: the output folder, and `@exportname tg`, so the C++ is tg.cpp in namespace tg and
# test/host/render.cpp compiles against it unchanged.
#
#   devices/tg/test/host/export_c.sh
#
# Conditions (AGENTS.md, "Exception, standalone Max for unattended tests"): only test patches from this
# repo, never Live; refuses to run while Max is running. In the overnight run of 2026-12-01 the caller
# holds the lock build/max.lock (one standalone Max at a time). No audio is started.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../.." && pwd)"
STEM=tg_c
GENDSP="$ROOT/devices/tg/$STEM.gendsp"
[ -f "$GENDSP" ] || { echo "export_c: no $GENDSP" >&2; exit 2; }
MAX_APP="${MAX_APP:-/Applications/Max.app}"
MAX_BIN="$MAX_APP/Contents/MacOS/Max"
[ -x "$MAX_BIN" ] || { echo "export_c: no Max binary at $MAX_BIN" >&2; exit 2; }
TIMEOUT="${EXPORT_TIMEOUT:-90}"
if pgrep -x Max > /dev/null 2>&1; then
  echo "export_c: Max is running - quit it first (it would reuse the running instance)" >&2
  exit 3
fi
OUT="$ROOT/build/tg/export-c"
CPP="$OUT/cpp"
rm -rf "$CPP"
mkdir -p "$CPP"
"$ROOT/tools/max-workspace.sh" park "$OUT/workspace"
trap '"$ROOT/tools/max-workspace.sh" restore "$OUT/workspace"' EXIT
cp "$GENDSP" "$OUT/$STEM.gendsp"
python3 - "$OUT/export.maxpat" "$STEM" "$CPP" "$ROOT/devices/tg/gen/$STEM.genexpr" <<'PY'
import json, os, re, sys
path, stem, cpp, genexpr = sys.argv[1:5]

def box(i, text, x, y, nin, nout, cls="newobj", **extra):
    b = {"id": f"obj-{i}", "maxclass": cls, "numinlets": nin, "numoutlets": nout,
         "outlettype": [""] * nout, "patching_rect": [x, y, 200.0, 22.0], "text": text}
    b.update(extra)
    return {"box": b}

def line(a, ao, b, bi):
    return {"patchline": {"source": [f"obj-{a}", ao], "destination": [f"obj-{b}", bi]}}

boxes = [
    box(1, "loadbang", 30.0, 30.0, 1, 1, outlettype=["bang"]),
    box(2, "t b b", 30.0, 70.0, 1, 2, outlettype=["bang", "bang"]),
    box(3, "exportcode", 200.0, 110.0, 2, 1, cls="message"),
    # exportname tg: the C++ file and namespace of A's export, so render.cpp is reused as it is
    box(4, f"gen~ @gen {stem} @exportfolder {cpp} @exportname tg", 200.0, 150.0, 2, 2,
        outlettype=["signal", "signal"]),
    box(5, "delay 5000", 30.0, 110.0, 2, 1, outlettype=["bang"]),
    box(6, "; max clean; max quit", 30.0, 190.0, 2, 1, cls="message"),
]
# A Buffer whose buffer~ does not exist at export time is exported without its State member
# (tools/gen-export.sh, measured 2026-11-24): one buffer~ per declared reference.
src = open(genexpr).read()
refs = re.findall(r'^\s*Buffer\s+\w+\s*\(\s*"([^"]+)"', src, re.M)
for k, ref in enumerate(refs):
    boxes.append(box(10 + k, f"buffer~ {ref} 100 8", 420.0, 30.0 + 30.0 * k, 1, 2, outlettype=["float", "bang"]))
lines = [line(1, 0, 2, 0), line(2, 1, 3, 0), line(3, 0, 4, 0), line(2, 0, 5, 0), line(5, 0, 6, 0)]
pat = {"patcher": {"fileversion": 1,
                   "appversion": {"major": 9, "minor": 2, "revision": 0, "architecture": "x64", "modernui": 1},
                   "classnamespace": "box", "rect": [100.0, 100.0, 640.0, 300.0],
                   "boxes": boxes, "lines": lines}}
json.dump(pat, open(path, "w"), indent=1)
PY
echo "export_c: starting Max with $OUT/export.maxpat"
"$MAX_BIN" "$OUT/export.maxpat" > "$OUT/max-stdout.log" 2>&1 &
PID=$!
for _ in $(seq 1 "$TIMEOUT"); do
  kill -0 "$PID" 2> /dev/null || break
  sleep 1
done
if kill -0 "$PID" 2> /dev/null; then
  echo "export_c: Max did not quit within ${TIMEOUT}s - killing it (pid $PID)" >&2
  kill "$PID" 2> /dev/null || true
  sleep 3
  kill -9 "$PID" 2> /dev/null || true
  exit 4
fi
if [ -f "$CPP/tg.cpp" ]; then
  echo "export_c: exported to $CPP"; ls "$CPP"
else
  echo "export_c: no C++ in $CPP" >&2; tail -20 "$OUT/max-stdout.log" >&2; exit 5
fi
