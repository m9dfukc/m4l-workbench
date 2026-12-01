#!/usr/bin/env bash
# Smoke test of tg C's shell `tg C.amxd` in standalone Max (AGENTS.md exception: a test patch from this repo,
# NonRealTime driver, Max quits itself; never Live). A minimal copy of test/smoke/run_smoke.sh (tg A's):
# builds build/tg/smoke-c/, parks Max's Crash-Recovery workspace, runs Max, restores the workspace and the
# audio driver preference if Max left it changed, then evaluates the run (check_smoke_c.py) and runs the
# m4l-analyze health check on the recording. Nothing is ever played.
#
#   devices/tg/test/smoke_c/run_smoke_c.sh
#
# Runs outside the sandbox (app launch). Refuses to run while Max is running. In the overnight run of
# 2026-12-01 the caller holds the lock build/max.lock (one standalone Max at a time).
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../.." && pwd)"
OUT="$ROOT/build/tg/smoke-c"
MAX_BIN="${MAX_APP:-/Applications/Max.app}/Contents/MacOS/Max"
SETTINGS="$HOME/Library/Application Support/Cycling '74/Max 9/Settings"
LOGS="$HOME/Library/Application Support/Cycling '74/Max 9/Logs"
if pgrep -x Max > /dev/null 2>&1; then echo "run_smoke_c: Max is running - quit it first" >&2; exit 3; fi
mkdir -p "$OUT"
exec > >(tee "$OUT/run.log") 2>&1
"$ROOT/tools/max-workspace.sh" park "$OUT/workspace"
trap '"$ROOT/tools/max-workspace.sh" restore "$OUT/workspace"' EXIT
cp "$SETTINGS/audioprefs.txt" "$OUT/audioprefs.before.txt"
DRIVER="$(sed -n 's/.*prefdrivername "\([^"]*\)".*/\1/p' "$OUT/audioprefs.before.txt")"
DRIVER="${DRIVER:-Core Audio}"
rm -f "$OUT"/smoke.wav "$OUT"/smoke_out.wav "$OUT"/probe.json "$OUT"/summary.txt "$OUT"/Max.log
python3 -B "$ROOT/devices/tg/test/smoke_c/make_smoke_c.py" "$OUT" "$DRIVER"
echo "run_smoke_c: starting Max (driver to restore: $DRIVER)"
START=$(date +%s)
"$MAX_BIN" "$OUT/smoke_c.maxpat" > "$OUT/max-stdout.log" 2>&1 &
PID=$!
for _ in $(seq 1 120); do kill -0 "$PID" 2> /dev/null || break; sleep 1; done
if kill -0 "$PID" 2> /dev/null; then
  echo "run_smoke_c: Max did not quit within 120 s (pid $PID) - killing it" >&2
  kill "$PID" 2> /dev/null || true
  sleep 3
  kill -9 "$PID" 2> /dev/null || true
fi
echo "run_smoke_c: Max quit after $(( $(date +%s) - START )) s"
if grep -q "prefdrivername NonRealTime" "$OUT/audioprefs.before.txt"; then
  echo "run_smoke_c: audio prefs said NonRealTime before the run (leftover) - kept Max's $DRIVER"
elif ! cmp -s "$SETTINGS/audioprefs.txt" "$OUT/audioprefs.before.txt"; then
  echo "run_smoke_c: audio prefs changed by the run - restoring"
  cp "$OUT/audioprefs.before.txt" "$SETTINGS/audioprefs.txt"
else
  echo "run_smoke_c: audio prefs unchanged ($DRIVER)"
fi
cp "$LOGS/Max.log" "$OUT/Max.log"
echo "== probe posts (Max.log)"
grep -a "tg_c_smoke: " "$OUT/Max.log" | sed 's/^\[[^]]*\] \[[0-9]*\] //' | head -40 || true
echo "== evaluation"
STATUS=0
UV_CACHE_DIR="$ROOT/.uv-cache" uv run --quiet --project "$ROOT/tools" python -B \
  "$ROOT/devices/tg/test/smoke_c/check_smoke_c.py" "$OUT" || STATUS=$?
echo "== m4l-analyze health (outs 1-2)"
if [ -f "$OUT/smoke_out.wav" ]; then
  (cd "$ROOT/tools" && UV_CACHE_DIR="$ROOT/.uv-cache" uv run --quiet m4l-analyze "$OUT/smoke_out.wav") || STATUS=1
else
  echo "no smoke_out.wav"; STATUS=1
fi
echo "run_smoke_c: done (status $STATUS); summary in $OUT/summary.txt"
exit "$STATUS"
