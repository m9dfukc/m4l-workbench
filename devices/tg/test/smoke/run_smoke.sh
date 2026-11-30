#!/usr/bin/env bash
# Smoke test of tg's shell `tg A.amxd` in standalone Max (AGENTS.md exception: a test patch from this repo,
# NonRealTime driver, Max quits itself; never Live). Builds build/tg/smoke/, parks Max's Crash-Recovery
# workspace, runs Max, restores the workspace and the audio driver preference if Max left it changed,
# then evaluates the run (check_smoke.py: Max.log, the probe's record, the recordings) and runs the
# m4l-analyze health check on the default-state render. Nothing is ever played.
#
#   devices/tg/test/smoke/run_smoke.sh
#
# Output in build/tg/smoke/: run.log (this script's output), Max.log, probe.json, summary.txt / .json,
# default.wav + default_out.wav (outs 1-2), pulses.wav (5 channels: gen~ outs 1-4 + the audio clock),
# smoke.maxpat (the timeline runs in audio time; see make_smoke.py).
# Runs outside the sandbox (app launch). Refuses to run while Max is running.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../.." && pwd)"
OUT="$ROOT/build/tg/smoke"
MAX_BIN="${MAX_APP:-/Applications/Max.app}/Contents/MacOS/Max"
SETTINGS="$HOME/Library/Application Support/Cycling '74/Max 9/Settings"
LOGS="$HOME/Library/Application Support/Cycling '74/Max 9/Logs"
if pgrep -x Max > /dev/null 2>&1; then echo "run_smoke: Max is running - quit it first" >&2; exit 3; fi
mkdir -p "$OUT"
exec > >(tee "$OUT/run.log") 2>&1
# Max reopens its last session's patches at start: park its workspace notes for this run (user,
# 2026-11-25; tools/max-workspace.sh) and put them back however the script ends.
"$ROOT/tools/max-workspace.sh" park "$OUT/workspace"
trap '"$ROOT/tools/max-workspace.sh" restore "$OUT/workspace"' EXIT
cp "$SETTINGS/audioprefs.txt" "$OUT/audioprefs.before.txt"
DRIVER="$(sed -n 's/.*prefdrivername "\([^"]*\)".*/\1/p' "$OUT/audioprefs.before.txt")"
DRIVER="${DRIVER:-Core Audio}"
rm -f "$OUT"/default.wav "$OUT"/default_out.wav "$OUT"/pulses.wav "$OUT"/probe.json "$OUT"/summary.* "$OUT"/Max.log
python3 -B "$ROOT/devices/tg/test/smoke/make_smoke.py" "$OUT" "$DRIVER"
echo "run_smoke: starting Max (driver to restore: $DRIVER)"
START=$(date +%s)
"$MAX_BIN" "$OUT/smoke.maxpat" > "$OUT/max-stdout.log" 2>&1 &
PID=$!
for _ in $(seq 1 150); do kill -0 "$PID" 2> /dev/null || break; sleep 1; done
if kill -0 "$PID" 2> /dev/null; then
  echo "run_smoke: Max did not quit within 150 s (pid $PID) - check for a dialog; Max is left running" >&2
  cp "$LOGS/Max.log" "$OUT/Max.log" 2> /dev/null || true
  exit 4
fi
echo "run_smoke: Max quit after $(( $(date +%s) - START )) s"
if grep -q "prefdrivername NonRealTime" "$OUT/audioprefs.before.txt"; then
  # a leftover of an earlier run: the patch has set the driver back to $DRIVER, keep what Max wrote
  echo "run_smoke: audio prefs said NonRealTime before the run (leftover) - kept Max's $DRIVER"
elif ! cmp -s "$SETTINGS/audioprefs.txt" "$OUT/audioprefs.before.txt"; then
  echo "run_smoke: audio prefs changed by the run - restoring"; diff "$OUT/audioprefs.before.txt" "$SETTINGS/audioprefs.txt" || true
  cp "$OUT/audioprefs.before.txt" "$SETTINGS/audioprefs.txt"
else
  echo "run_smoke: audio prefs unchanged ($DRIVER)"
fi
cp "$LOGS/Max.log" "$OUT/Max.log"
echo "== probe posts (Max.log)"
grep -a "tg_smoke: " "$OUT/Max.log" | grep -v "tg_smoke: JSON " | sed 's/^\[[^]]*\] \[[0-9]*\] //' | head -60 || true
echo "== evaluation"
STATUS=0
UV_CACHE_DIR="$ROOT/.uv-cache" uv run --quiet --project "$ROOT/tools" python -B \
  "$ROOT/devices/tg/test/smoke/check_smoke.py" "$OUT" || STATUS=$?
echo "== m4l-analyze health (default state, outs 1-2)"
if [ -f "$OUT/default_out.wav" ]; then
  (cd "$ROOT/tools" && UV_CACHE_DIR="$ROOT/.uv-cache" uv run --quiet m4l-analyze "$OUT/default_out.wav") || STATUS=1
else
  echo "no default_out.wav"; STATUS=1
fi
echo "run_smoke: done (status $STATUS); summary in $OUT/summary.txt"
exit "$STATUS"
