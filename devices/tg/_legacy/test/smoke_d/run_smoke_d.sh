#!/usr/bin/env bash
# Minimal smoke test of the variant tg D (`tg D.amxd`) in standalone Max (AGENTS.md exception: a test patch from
# this repo, NonRealTime driver, Max quits itself; never Live). The procedure of devices/tg/test/smoke/run_smoke.sh
# (A's, unchanged), with the overnight lock of 2026-12-01 (build/max.lock, waits up to 20 minutes, released
# however the script ends): builds build/tg/smoke-d/, parks Max's workspace, runs Max, restores the workspace and
# the audio driver preference, then evaluates the run (check_smoke_d.py). Nothing is ever played.
#
#   devices/tg/test/smoke_d/run_smoke_d.sh
#
# Runs outside the sandbox (app launch). Refuses to run while Max is running.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../../.." && pwd)"
OUT="$ROOT/build/tg/smoke-d"
LOCK="$ROOT/build/max.lock"
MAX_BIN="${MAX_APP:-/Applications/Max.app}/Contents/MacOS/Max"
SETTINGS="$HOME/Library/Application Support/Cycling '74/Max 9/Settings"
LOGS="$HOME/Library/Application Support/Cycling '74/Max 9/Logs"
mkdir -p "$OUT"
exec > >(tee "$OUT/run.log") 2>&1
waited=0
until mkdir "$LOCK" 2> /dev/null; do
  [ "$waited" -ge 1200 ] && { echo "run_smoke_d: lock busy for 20 minutes ($(cat "$LOCK/owner" 2> /dev/null))" >&2; exit 6; }
  sleep 15; waited=$((waited + 15))
done
echo variant-d > "$LOCK/owner"
cleanup() {
  "$ROOT/tools/max-workspace.sh" restore "$OUT/workspace" || true
  rm -r "$LOCK"
}
trap cleanup EXIT
if pgrep -x Max > /dev/null 2>&1; then echo "run_smoke_d: Max is running - not starting it" >&2; exit 3; fi
"$ROOT/tools/max-workspace.sh" park "$OUT/workspace"
cp "$SETTINGS/audioprefs.txt" "$OUT/audioprefs.before.txt"
DRIVER="$(sed -n 's/.*prefdrivername "\([^"]*\)".*/\1/p' "$OUT/audioprefs.before.txt")"
DRIVER="${DRIVER:-Core Audio}"
rm -f "$OUT"/render.wav "$OUT"/probe.json "$OUT"/summary.* "$OUT"/Max.log
python3 -B "$ROOT/devices/tg/_legacy/test/smoke_d/make_smoke_d.py" "$OUT" "$DRIVER"
echo "run_smoke_d: starting Max (driver to restore: $DRIVER)"
START=$(date +%s)
"$MAX_BIN" "$OUT/smoke_d.maxpat" > "$OUT/max-stdout.log" 2>&1 &
PID=$!
for _ in $(seq 1 120); do kill -0 "$PID" 2> /dev/null || break; sleep 1; done
if kill -0 "$PID" 2> /dev/null; then
  echo "run_smoke_d: Max did not quit within 120 s (pid $PID) - stopping it" >&2
  kill "$PID" 2> /dev/null || true
  sleep 3
  cp "$LOGS/Max.log" "$OUT/Max.log" 2> /dev/null || true
  cp "$OUT/audioprefs.before.txt" "$SETTINGS/audioprefs.txt"
  exit 4
fi
echo "run_smoke_d: Max quit after $(( $(date +%s) - START )) s"
if grep -q "prefdrivername NonRealTime" "$OUT/audioprefs.before.txt"; then
  echo "run_smoke_d: audio prefs said NonRealTime before the run (leftover) - kept Max's $DRIVER"
elif ! cmp -s "$SETTINGS/audioprefs.txt" "$OUT/audioprefs.before.txt"; then
  echo "run_smoke_d: audio prefs changed by the run - restoring"
  cp "$OUT/audioprefs.before.txt" "$SETTINGS/audioprefs.txt"
else
  echo "run_smoke_d: audio prefs unchanged ($DRIVER)"
fi
cp "$LOGS/Max.log" "$OUT/Max.log"
echo "== evaluation"
STATUS=0
UV_CACHE_DIR="$ROOT/.uv-cache" uv run --quiet --project "$ROOT/tools" python -B \
  "$ROOT/devices/tg/_legacy/test/smoke_d/check_smoke_d.py" "$OUT" || STATUS=$?
echo "run_smoke_d: done (status $STATUS); summary in $OUT/summary.txt"
exit "$STATUS"
