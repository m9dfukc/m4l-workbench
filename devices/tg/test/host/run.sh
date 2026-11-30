#!/usr/bin/env bash
# Host test of the tg gen~ export: compile render.cpp against build/tg/export/cpp, render the
# scenarios below to build/tg/host/*.wav, then check them with m4l-analyze and check_renders.py.
# Never plays audio.
#
#   devices/tg/test/host/run.sh
#
# Needs a current export: tools/gen-export.sh tg (standalone Max, see AGENTS.md).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../.." && pwd)"
HERE="$ROOT/devices/tg/test/host"
EXP="$ROOT/build/tg/export/cpp"
OUT="$ROOT/build/tg/host"
[ -f "$EXP/tg.cpp" ] || { echo "run.sh: no export in $EXP (tools/gen-export.sh tg)" >&2; exit 2; }
if [ "$ROOT/devices/tg/tg.gendsp" -nt "$EXP/tg.cpp" ]; then
  echo "run.sh: WARNING: tg.gendsp is newer than the export - re-run tools/gen-export.sh tg" >&2
fi
mkdir -p "$OUT"

echo "== build"
clang -O2 -w -c "$EXP/gen_dsp/json.c" -o "$OUT/json.o"
clang -O2 -w -c "$EXP/gen_dsp/json_builder.c" -o "$OUT/json_builder.o"
clang++ -std=c++17 -O2 -w -I"$EXP" -I"$EXP/gen_dsp" "$HERE/render.cpp" "$EXP/gen_dsp/genlib.cpp" \
  "$OUT/json.o" "$OUT/json_builder.o" -o "$OUT/render"
R="$OUT/render"

# Per-voice value sets (port-decisions 6: channel values 0..1)
voices() { local ch=$1; shift; local v=1; for x in "$@"; do printf -- '--set %s%d=%s ' "$ch" "$v" "$x"; v=$((v + 1)); done; }
# rhythm: FM 0 .. 0.3 -> about 0.08 .. 8 Hz (the rhythmic range), band-passes 0.45 .. 0.8 (P 17 .. 93)
RHYTHM="$(voices fm 0 0.02 0.05 0.1 0.15 0.2 0.25 0.3) $(voices bd 0.8 0.45 0.6 0.5 0.7 0.55 0.75 0.65)
  $(voices fr 0.2 0.9 0.4 0.7 0.1 0.6 0.3 0.8) $(voices ar 0.5 0.3 0.8 0.1 0.6 0.9 0.2 0.4)"
# tone: FM 0.6 .. 0.9 -> audio-rate FM (about 60 .. 700 Hz)
TONE="$(voices fm 0.6 0.65 0.7 0.75 0.8 0.85 0.9 0.62) $(voices bd 0.7 0.75 0.8 0.65 0.85 0.72 0.78 0.68)
  $(voices fr 0.2 0.9 0.4 0.7 0.1 0.6 0.3 0.8) $(voices ar 0.5 0.3 0.8 0.1 0.6 0.9 0.2 0.4)"
ALL1="$(voices fr 1 1 1 1 1 1 1 1) $(voices ar 1 1 1 1 1 1 1 1) $(voices fm 1 1 1 1 1 1 1 1) $(voices bd 1 1 1 1 1 1 1 1)"
ALL0="$(voices fr 0 0 0 0 0 0 0 0) $(voices ar 0 0 0 0 0 0 0 0) $(voices fm 0 0 0 0 0 0 0 0) $(voices bd 0 0 0 0 0 0 0 0)"

echo "== render"
# 1 init: the default state, twice (determinism: On's reset at load)
$R "$OUT/init.wav" --seconds 10 --tap "$OUT/init.tap.wav"
$R "$OUT/init2.wav" --seconds 10
# 2 off: On = 0 from the start -> silent
$R "$OUT/off.wav" --seconds 1 --set on=0
# 3 retrig: Off at 1 s, On at 2 s -> 2 .. 3 s equals 0 .. 1 s exactly (port-decisions 4)
$R "$OUT/retrig.wav" --seconds 3 --at 1.0 on=0 --at 2.0 on=1
# 4 rhythm: sub-Hz to a few Hz FM; the tap shows the voices at full scale (normaliser floor 1e-30)
$R "$OUT/rhythm.wav" --seconds 20 $RHYTHM --tap "$OUT/rhythm.tap.wav"
# 5 tone: audio-rate FM
$R "$OUT/tone.wav" --seconds 6 $TONE --tap "$OUT/tone.tap.wav"
# 6 the development switches act: table modes 1 and 2, crossfades unclipped
$R "$OUT/tone_x1.wav" --seconds 6 $TONE --set xorder=1
$R "$OUT/tone_x2.wav" --seconds 6 $TONE --set xorder=2
$R "$OUT/tone_xf0.wav" --seconds 6 $TONE --set xfclip=0
# 7 extremes: every value and Mult at the top, curves x^4 (reads up to 40.5, FM in the MHz range),
#   shortest Damping, crossfades unclipped; and everything at the bottom with the longest Damping
$R "$OUT/ext_hi.wav" --seconds 4 $ALL1 --set mult1=1.5 --set mult2=1.5 --set mult3=1.5 --set mult4=1.5 \
  --set power=0 --set alt=0 --set damping=2.302585 --set xfclip=0 --set outdb=0
$R "$OUT/ext_lo.wav" --seconds 4 $ALL0 --set mult1=0.5 --set mult2=0.5 --set mult3=0.5 --set mult4=0.5 \
  --set power=1 --set alt=1 --set damping=23025.85 --set outdb=0
# 7b DC blocker (port-decisions 3.9): ext_lo has a DC plateau; off keeps the original's behaviour;
#    switching mid-render stays finite
$R "$OUT/ext_lo_dc0.wav" --seconds 4 $ALL0 --set mult1=0.5 --set mult2=0.5 --set mult3=0.5 --set mult4=0.5 \
  --set power=1 --set alt=1 --set damping=23025.85 --set outdb=0 --set dcblock=0
$R "$OUT/dcswitch.wav" --seconds 4 --at 1.0 dcblock=0 --at 2.0 dcblock=1 --at 3.0 dcblock=0
# 8 jumps: values and Mults change mid-render (500 ms ramps), Damping sweeps
$R "$OUT/jumps.wav" --seconds 6 $TONE --at 1.0 fm1=0 --at 1.0 mult3=1.5 --at 2.0 bd2=1 --at 2.5 alt=0 \
  --at 3.0 mult1=0.5 --at 3.5 damping=2.302585 --at 4.5 damping=23025.85 --at 5.0 lvl3=0
# 9 sample rates
$R "$OUT/init44.wav" --sr 44100 --seconds 4
$R "$OUT/init96.wav" --sr 96000 --seconds 4

echo "== m4l-analyze"
cd "$ROOT/tools"
export UV_CACHE_DIR="${UV_CACHE_DIR:-$ROOT/.uv-cache}"
uv run m4l-analyze "$OUT"/{init,off,rhythm,tone,ext_hi,ext_lo,ext_lo_dc0,dcswitch,jumps,init44,init96}.wav
uv run m4l-analyze --null "$OUT/init.wav" "$OUT/init2.wav"

echo "== checks"
uv run python "$HERE/check_renders.py" "$OUT"
