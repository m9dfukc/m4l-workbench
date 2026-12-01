#!/usr/bin/env bash
# NET-view test of tg's scope display in standalone Max (AGENTS.md exception: a test patch from this repo,
# no DSP and no sound, Max quits itself; never Live). Builds build/tg/net/ (make_net.py), takes the repo's
# Max lock, parks Max's Crash-Recovery workspace, runs Max, restores the workspace (and the audio prefs if
# Max changed them), releases the lock, then evaluates Max.log (check_net.py). Nothing is ever played.
#
#   devices/tg/test/net/run_net.sh [OWNER]
#
# Output in build/tg/net/: run.log, Max.log, summary.txt. Runs outside the sandbox (app launch).
# Refuses while Max is running or the lock is taken.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../.." && pwd)"
OUT="$ROOT/build/tg/net"
LOCK="$ROOT/build/max.lock"
MAX_BIN="${MAX_APP:-/Applications/Max.app}/Contents/MacOS/Max"
SETTINGS="$HOME/Library/Application Support/Cycling '74/Max 9/Settings"
LOGS="$HOME/Library/Application Support/Cycling '74/Max 9/Logs"
if pgrep -x Max > /dev/null 2>&1; then echo "run_net: Max is running - quit it first" >&2; exit 3; fi
if ! mkdir "$LOCK" 2> /dev/null; then echo "run_net: the Max lock is taken ($(cat "$LOCK/owner" 2> /dev/null))" >&2; exit 5; fi
echo "${1:-run_net.sh (NET view)}" > "$LOCK/owner"
mkdir -p "$OUT"
exec > >(tee "$OUT/run.log") 2>&1
"$ROOT/tools/max-workspace.sh" park "$OUT/workspace"
trap '"$ROOT/tools/max-workspace.sh" restore "$OUT/workspace"; rm -rf "$LOCK"' EXIT
cp "$SETTINGS/audioprefs.txt" "$OUT/audioprefs.before.txt"
rm -f "$OUT"/Max.log "$OUT"/summary.txt
python3 -B "$ROOT/devices/tg/test/net/make_net.py" "$OUT"
echo "run_net: starting Max"
START=$(date +%s)
"$MAX_BIN" "$OUT/net.maxpat" > "$OUT/max-stdout.log" 2>&1 &
PID=$!
for _ in $(seq 1 60); do kill -0 "$PID" 2> /dev/null || break; sleep 1; done
if kill -0 "$PID" 2> /dev/null; then
  echo "run_net: Max did not quit within 60 s (pid $PID) - check for a dialog; Max is left running" >&2
  cp "$LOGS/Max.log" "$OUT/Max.log" 2> /dev/null || true
  exit 4
fi
echo "run_net: Max quit after $(( $(date +%s) - START )) s"
if ! cmp -s "$SETTINGS/audioprefs.txt" "$OUT/audioprefs.before.txt"; then
  echo "run_net: audio prefs changed by the run - restoring"
  cp "$OUT/audioprefs.before.txt" "$SETTINGS/audioprefs.txt"
fi
cp "$LOGS/Max.log" "$OUT/Max.log"
echo "== probe posts (Max.log)"
grep -a "tg_net: " "$OUT/Max.log" | sed 's/^\[[^]]*\] \[[0-9]*\] //' || true
echo "== evaluation"
python3 -B "$ROOT/devices/tg/test/net/check_net.py" "$OUT"
