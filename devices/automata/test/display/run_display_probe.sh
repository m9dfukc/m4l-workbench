#!/usr/bin/env bash
# Display probe of automaton in standalone Max (AGENTS.md exception: a test patch from this repo, NonRealTime
# driver, Max quits itself; never Live, never audio). See docs/display-probe.md and make_display_probe.py.
#
#   devices/automata/test/display/run_display_probe.sh TAG [--engine-only]
#
# --engine-only: only the export check and the gen~ engine check (about 30 s; no painter, display frames,
# cells or frame exports).
#
# Takes the repo's Max lock (build/max.lock, owner "display-probe"; waits up to 20 min while another agent
# holds it), refuses to run while Max is running, parks Max's Crash-Recovery workspace, saves the audio
# preferences, generates the patch into build/automata/display-probe/TAG/ and opens it with Max; samples
# Max's CPU time meanwhile (cpu_sampler.py). In Max (ad_probe.js, every phase logged as "ad_phase"): the
# painted rows, the display frames computed by the controller, the display cells (no DSP), the PNG exports,
# then the gen~ engine check under the NonRealTime driver (driver put back after it), then Max quits itself
# (about 2.5-3 min). Afterwards the script restores the audio preferences if the run
# changed them, restores the workspace, releases the lock, copies Max.log and runs check_frames.py and
# summarize.py: build/automata/display-probe/TAG/{run.log,Max.log,cpu.tsv,frame_*.png,paint_*.png,
# frames.json,results.json,summary.md}. summary.md starts with the phase timeline, any "FAILED" line and
# Max's own error lines. Runs outside the sandbox (app launch, ps). Timeout: PROBE_TIMEOUT seconds (default
# 280; the patch quits itself at 230 s at the latest); on timeout Max is left running (a dialog may be
# open) and the script exits 4.
set -euo pipefail
TAG="${1:?usage: run_display_probe.sh TAG [--engine-only]}"
EXTRA=()
case "${2:-}" in
  "") ;;
  --engine-only) EXTRA=(--engine-only) ;;
  *) echo "run_display_probe: unknown option $2" >&2; exit 2 ;;
esac
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../.." && pwd)"
HERE="$ROOT/devices/automata/test/display"
OUT="$ROOT/build/automata/display-probe/$TAG"
LOCK="$ROOT/build/max.lock"
MAX_BIN="${MAX_APP:-/Applications/Max.app}/Contents/MacOS/Max"
SETTINGS="$HOME/Library/Application Support/Cycling '74/Max 9/Settings"
LOGS="$HOME/Library/Application Support/Cycling '74/Max 9/Logs"
TIMEOUT="${PROBE_TIMEOUT:-280}"
PY=(env "UV_CACHE_DIR=$ROOT/.uv-cache" uv run --project "$ROOT/tools" python -B)
mkdir -p "$OUT"
exec > >(tee "$OUT/run.log") 2>&1

for i in $(seq 1 80); do
  if mkdir "$LOCK" 2> /dev/null; then echo display-probe > "$LOCK/owner"; break; fi
  echo "run_display_probe: Max lock held by $(cat "$LOCK/owner" 2> /dev/null || echo '?'); waiting ($i/80)"
  sleep 15
done
[ "$(cat "$LOCK/owner" 2> /dev/null)" = display-probe ] || { echo "run_display_probe: no lock after 20 min" >&2; exit 5; }
release() { "$ROOT/tools/max-workspace.sh" restore "$OUT/workspace" || true; rm -r "$LOCK"; echo "run_display_probe: lock released"; }
trap release EXIT
if pgrep -x Max > /dev/null 2>&1; then echo "run_display_probe: Max is running - quit it first" >&2; exit 3; fi

"$ROOT/tools/max-workspace.sh" park "$OUT/workspace"
cp "$SETTINGS/audioprefs.txt" "$OUT/audioprefs.before.txt"
DRIVER="$(sed -n 's/.*prefdrivername "\([^"]*\)".*/\1/p' "$OUT/audioprefs.before.txt")"
DRIVER="${DRIVER:-Core Audio}"
[ "$DRIVER" = NonRealTime ] && DRIVER="Core Audio"
rm -f "$OUT"/Max.log "$OUT"/cpu.tsv "$OUT"/frame_*.png "$OUT"/paint_*.png "$OUT"/exportcheck_*.png "$OUT"/frames.json "$OUT"/results.json "$OUT"/summary.md
"${PY[@]}" "$HERE/make_display_probe.py" "$OUT" "$DRIVER" ${EXTRA[@]+"${EXTRA[@]}"}
echo "run_display_probe: starting Max (driver to restore: $DRIVER)"
START=$(date +%s)
"$MAX_BIN" "$OUT/display_probe.maxpat" > "$OUT/max-stdout.log" 2>&1 &
PID=$!
python3 -B "$HERE/cpu_sampler.py" "$PID" "$OUT/cpu.tsv" &
SAMPLER=$!
for _ in $(seq 1 "$TIMEOUT"); do kill -0 "$PID" 2> /dev/null || break; sleep 1; done
if kill -0 "$PID" 2> /dev/null; then
  echo "run_display_probe: Max did not quit within $TIMEOUT s (pid $PID) - check for a dialog; Max is left running" >&2
  kill "$SAMPLER" 2> /dev/null || true
  cp "$LOGS/Max.log" "$OUT/Max.log" 2> /dev/null || true
  exit 4
fi
wait "$SAMPLER" 2> /dev/null || true
echo "run_display_probe: Max quit after $(( $(date +%s) - START )) s"
if ! cmp -s "$SETTINGS/audioprefs.txt" "$OUT/audioprefs.before.txt"; then
  echo "run_display_probe: audio prefs changed by the run - restoring"
  cp "$OUT/audioprefs.before.txt" "$SETTINGS/audioprefs.txt"
fi
cp "$LOGS/Max.log" "$OUT/Max.log"
grep -a "ad_phase\|ad_fail\|ad_engine\|ad_engvar\|ad_engpoll\|ad_exportcheck\|ad_pubcheck\|ad_seedcheck\|ad_paint\|ad_api\|ad_export\|ad_disp\| error\]" "$OUT/Max.log" | sed 's/^\[[^]]*\] \[[0-9]*\] //' | cut -c1-300 || true
"${PY[@]}" "$HERE/check_frames.py" "$OUT" || echo "run_display_probe: frame check FAILED (see frames.json)"
python3 -B "$HERE/summarize.py" "$OUT"
