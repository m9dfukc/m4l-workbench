#!/usr/bin/env bash
# Profiling run of tg's two displays in standalone Max (AGENTS.md exception: a test patch from this repo,
# NonRealTime driver, Max quits itself; never Live, never audio). See make_paintprof.py for the timeline.
#
#   devices/tg/test/paintprof/run_paintprof.sh TAG
#
# Takes the repo's Max lock (build/max.lock, owner "displays"; waits up to 20 min while another agent holds
# it), parks Max's Crash-Recovery workspace, runs Max, restores the workspace and the audio driver
# preference, releases the lock, then summarises: build/tg/paintprof/TAG/{run.log,Max.log,profile.json,
# profile.md}. Runs outside the sandbox (app launch). Refuses to run while Max is running.
set -euo pipefail
TAG="${1:?usage: run_paintprof.sh TAG}"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../.." && pwd)"
OUT="$ROOT/build/tg/paintprof/$TAG"
LOCK="$ROOT/build/max.lock"
MAX_BIN="${MAX_APP:-/Applications/Max.app}/Contents/MacOS/Max"
SETTINGS="$HOME/Library/Application Support/Cycling '74/Max 9/Settings"
LOGS="$HOME/Library/Application Support/Cycling '74/Max 9/Logs"
mkdir -p "$OUT"
exec > >(tee "$OUT/run.log") 2>&1

for i in $(seq 1 80); do
  if mkdir "$LOCK" 2> /dev/null; then echo displays > "$LOCK/owner"; break; fi
  echo "run_paintprof: Max lock held by $(cat "$LOCK/owner" 2> /dev/null || echo '?'); waiting ($i/80)"
  sleep 15
done
[ "$(cat "$LOCK/owner" 2> /dev/null)" = displays ] || { echo "run_paintprof: no lock after 20 min" >&2; exit 5; }
release() { "$ROOT/tools/max-workspace.sh" restore "$OUT/workspace" || true; rm -r "$LOCK"; echo "run_paintprof: lock released"; }
trap release EXIT
if pgrep -x Max > /dev/null 2>&1; then echo "run_paintprof: Max is running - quit it first" >&2; exit 3; fi

"$ROOT/tools/max-workspace.sh" park "$OUT/workspace"
cp "$SETTINGS/audioprefs.txt" "$OUT/audioprefs.before.txt"
DRIVER="$(sed -n 's/.*prefdrivername "\([^"]*\)".*/\1/p' "$OUT/audioprefs.before.txt")"
DRIVER="${DRIVER:-Core Audio}"
[ "$DRIVER" = NonRealTime ] && DRIVER="Core Audio"
rm -f "$OUT"/Max.log "$OUT"/profile.*
python3 -B "$ROOT/devices/tg/test/paintprof/make_paintprof.py" "$OUT" "$DRIVER"
echo "run_paintprof: starting Max (driver to restore: $DRIVER)"
START=$(date +%s)
"$MAX_BIN" "$OUT/paintprof.maxpat" > "$OUT/max-stdout.log" 2>&1 &
PID=$!
for _ in $(seq 1 300); do kill -0 "$PID" 2> /dev/null || break; sleep 1; done
if kill -0 "$PID" 2> /dev/null; then
  echo "run_paintprof: Max did not quit within 300 s (pid $PID) - check for a dialog; Max is left running" >&2
  cp "$LOGS/Max.log" "$OUT/Max.log" 2> /dev/null || true
  exit 4
fi
echo "run_paintprof: Max quit after $(( $(date +%s) - START )) s"
if ! cmp -s "$SETTINGS/audioprefs.txt" "$OUT/audioprefs.before.txt"; then
  echo "run_paintprof: audio prefs changed by the run - restoring"
  cp "$OUT/audioprefs.before.txt" "$SETTINGS/audioprefs.txt"
fi
cp "$LOGS/Max.log" "$OUT/Max.log"
grep -a "tg_pp" "$OUT/Max.log" | sed 's/^\[[^]]*\] \[[0-9]*\] //' | cut -c1-300 || true
python3 -B "$ROOT/devices/tg/test/paintprof/summarize.py" "$OUT"
