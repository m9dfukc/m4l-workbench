#!/usr/bin/env bash
# Export the gen~ of the variant tg D (devices/tg/tg_d.gendsp) as C++ with standalone Max, into a folder
# of its own (build/tg/export-d/cpp), so A's export in build/tg/export/cpp stays untouched.
#
#   devices/tg/test/host/export_d.sh
#
# The same procedure as tools/gen-export.sh (a throwaway patch sends `exportcode` at load and quits Max;
# Max's workspace is parked and restored), plus the overnight lock of 2026-12-01: standalone Max is
# exclusive, so the script takes build/max.lock (waits up to 20 minutes) and releases it however it ends.
# Conditions (AGENTS.md): only this test patch, never Live, never the user's patches; refuses while Max runs.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../../.." && pwd)"
STEM=tg_d
GENDSP="$ROOT/devices/tg/_legacy/$STEM.gendsp"
OUT="$ROOT/build/tg/export-d"
CPP="$OUT/cpp"
LOCK="$ROOT/build/max.lock"
MAX_BIN="${MAX_APP:-/Applications/Max.app}/Contents/MacOS/Max"
TIMEOUT="${EXPORT_TIMEOUT:-90}"
[ -f "$GENDSP" ] || { echo "export_d: no $GENDSP" >&2; exit 2; }
[ -x "$MAX_BIN" ] || { echo "export_d: no Max binary at $MAX_BIN" >&2; exit 2; }

waited=0
until mkdir "$LOCK" 2> /dev/null; do
  [ "$waited" -ge 1200 ] && { echo "export_d: lock busy for 20 minutes ($(cat "$LOCK/owner" 2> /dev/null))" >&2; exit 6; }
  sleep 15; waited=$((waited + 15))
done
echo variant-d > "$LOCK/owner"
mkdir -p "$OUT"
cleanup() {
  "$ROOT/tools/max-workspace.sh" restore "$OUT/workspace" || true
  rm -r "$LOCK"
}
trap cleanup EXIT

if pgrep -x Max > /dev/null 2>&1; then
  echo "export_d: Max is running - not starting it" >&2
  exit 3
fi
rm -rf "$CPP"
mkdir -p "$CPP"
"$ROOT/tools/max-workspace.sh" park "$OUT/workspace"
cp "$GENDSP" "$OUT/$STEM.gendsp"

python3 - "$OUT/export.maxpat" "$STEM" "$CPP" <<'PY'
import json, sys
path, stem, cpp = sys.argv[1:4]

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
    box(4, f"gen~ @gen {stem} @exportfolder {cpp} @exportname {stem}", 200.0, 150.0, 6, 4,
        outlettype=["signal"] * 4),
    box(5, "delay 5000", 30.0, 110.0, 2, 1, outlettype=["bang"]),
    box(6, "; max clean; max quit", 30.0, 190.0, 2, 1, cls="message"),
    # the GenExpr Buffers need a buffer~ at export time (tools/gen-export.sh, measured 2026-11-24)
    box(10, "buffer~ tg_tgstate_unbound 100 8", 420.0, 30.0, 1, 2, outlettype=["float", "bang"]),
    box(11, "buffer~ tg_tgscope_unbound 100 8", 420.0, 60.0, 1, 2, outlettype=["float", "bang"]),
]
lines = [line(1, 0, 2, 0), line(2, 1, 3, 0), line(3, 0, 4, 0), line(2, 0, 5, 0), line(5, 0, 6, 0)]
pat = {"patcher": {"fileversion": 1,
                   "appversion": {"major": 9, "minor": 2, "revision": 0, "architecture": "x64", "modernui": 1},
                   "classnamespace": "box", "rect": [100.0, 100.0, 640.0, 300.0],
                   "boxes": boxes, "lines": lines}}
json.dump(pat, open(path, "w"), indent=1)
PY

echo "export_d: starting Max with $OUT/export.maxpat"
"$MAX_BIN" "$OUT/export.maxpat" > "$OUT/max-stdout.log" 2>&1 &
PID=$!
for _ in $(seq 1 "$TIMEOUT"); do
  kill -0 "$PID" 2> /dev/null || break
  sleep 1
done
if kill -0 "$PID" 2> /dev/null; then
  echo "export_d: Max did not quit within ${TIMEOUT}s - killing it (pid $PID)" >&2
  kill "$PID" 2> /dev/null || true
  sleep 3
  exit 4
fi
if [ -f "$CPP/$STEM.cpp" ]; then
  echo "export_d: exported to $CPP"; ls "$CPP"
else
  echo "export_d: no C++ in $CPP" >&2; tail -20 "$OUT/max-stdout.log" >&2; exit 5
fi
