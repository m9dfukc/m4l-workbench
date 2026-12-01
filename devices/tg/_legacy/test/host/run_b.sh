#!/usr/bin/env bash
# Host test of the variant tg B "Step" (gen/tg_b.genexpr, docs/variant-b.md): compile the shared harness
# render.cpp against B's gen~ export (and once more against A's), render the scenarios below to
# build/tg/host-b/, then check them with m4l-analyze and check_renders_b.py. Never plays audio.
#
#   devices/tg/test/host/run_b.sh [EXPORT_B_DIR] [EXPORT_A_DIR]
#
# EXPORT_B_DIR  B's C++ export (default build/tg/export-b/cpp; tools/gen-export.sh tg tg_b writes
#               build/tg/export/cpp, copy it there)
# EXPORT_A_DIR  A's C++ export for the null tests (default build/tg/export/cpp)
#
# render.cpp is A's harness and is not copied: this script derives the B build from it at build time
# (namespace tg -> tg_b, include tg_b.cpp, a 64-frame tgstate so that B's test frames 48 - 63, F used and
# the audible gain per voice, are dumped too).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../../.." && pwd)"
HERE="$ROOT/devices/tg/_legacy/test/host"
EXPB="${1:-$ROOT/build/tg/export-b/cpp}"
EXPA="${2:-$ROOT/build/tg/export/cpp}"
OUT="$ROOT/build/tg/host-b"
[ -f "$EXPB/tg_b.cpp" ] || { echo "run_b.sh: no B export in $EXPB (tools/gen-export.sh tg tg_b)" >&2; exit 2; }
[ -f "$EXPA/tg.cpp" ] || { echo "run_b.sh: no A export in $EXPA (tools/gen-export.sh tg)" >&2; exit 2; }
if [ "$ROOT/devices/tg/_legacy/tg_b.gendsp" -nt "$EXPB/tg_b.cpp" ]; then
  echo "run_b.sh: WARNING: tg_b.gendsp is newer than the export - re-export" >&2
fi
mkdir -p "$OUT"

echo "== build"
sed -e 's/^namespace tg {/namespace tg_b {/' -e 's/#include "tg.cpp"/#include "tg_b.cpp"/' -e 's/tg::/tg_b::/g' \
  -e 's/HostBuffer tgstate(48, 1);/HostBuffer tgstate(64, 1);/' "$HERE/render.cpp" > "$OUT/render_b.cpp"
grep -q 'namespace tg_b {' "$OUT/render_b.cpp" && grep -q 'tgstate(64, 1)' "$OUT/render_b.cpp" \
  || { echo "run_b.sh: render.cpp changed shape; the B derivation failed" >&2; exit 2; }
for E in A B; do
  if [ "$E" = A ]; then X="$EXPA"; SRC="$HERE/render.cpp"; else X="$EXPB"; SRC="$OUT/render_b.cpp"; fi
  clang -O2 -w -c "$X/gen_dsp/json.c" -o "$OUT/json_$E.o"
  clang -O2 -w -c "$X/gen_dsp/json_builder.c" -o "$OUT/json_builder_$E.o"
  clang++ -std=c++17 -O2 -w -I"$X" -I"$X/gen_dsp" "$SRC" "$X/gen_dsp/genlib.cpp" \
    "$OUT/json_$E.o" "$OUT/json_builder_$E.o" -o "$OUT/render_$E"
done
A="$OUT/render_A"
B="$OUT/render_B"
# the neutral setting: B = A sample for sample
N="--set stepamt=0 --set stepfm=1"

voices() { local ch=$1; shift; local v=1; for x in "$@"; do printf -- '--set %s%d=%s ' "$ch" "$v" "$x"; v=$((v + 1)); done; }
RHYTHM="$(voices fm 0 0.02 0.05 0.1 0.15 0.2 0.25 0.3) $(voices bd 0.8 0.45 0.6 0.5 0.7 0.55 0.75 0.65)
  $(voices fr 0.2 0.9 0.4 0.7 0.1 0.6 0.3 0.8) $(voices ar 0.5 0.3 0.8 0.1 0.6 0.9 0.2 0.4)"
TONE="$(voices fm 0.6 0.65 0.7 0.75 0.8 0.85 0.9 0.62) $(voices bd 0.7 0.75 0.8 0.65 0.85 0.72 0.78 0.68)
  $(voices fr 0.2 0.9 0.4 0.7 0.1 0.6 0.3 0.8) $(voices ar 0.5 0.3 0.8 0.1 0.6 0.9 0.2 0.4)"
ALL1="$(voices fr 1 1 1 1 1 1 1 1) $(voices ar 1 1 1 1 1 1 1 1) $(voices fm 1 1 1 1 1 1 1 1) $(voices bd 1 1 1 1 1 1 1 1)"
ALL0="$(voices fr 0 0 0 0 0 0 0 0) $(voices ar 0 0 0 0 0 0 0 0) $(voices fm 0 0 0 0 0 0 0 0) $(voices bd 0 0 0 0 0 0 0 0)"
SYNCV="$(voices sync 9 7 3 13 0 11 14 15)"
# B's default state (the shell's initial values, scripts/bootstrap_shell_b.py DEFAULT, and its loadmess
# xsyncfm 1; keep in step). Pluck (stepdecay) Off and Glide 15 ms are the engine's defaults
BSYNC="$(voices sync 7 8 2 9 7 10 8 15)"
BDEF="$(voices fm 0.62 0.74 0.68 0.8 0.71 0.66 0.77 0.7) $(voices bd 0.66 0.71 0.69 0.74 0.7 0.68 0.72 0.75)
  $(voices fr 0.0038 0.0605 0.2945 0.5869 0.749 0.8552 0.9352 0.0) $(voices ar 0.3107 0.597 0.7539 0.8576 0.9362 0.0 0.004 0.0645) $BSYNC --set xsyncfm=1"
BEXTRA=""

echo "== render: null tests (A vs B at stepamt 0, stepfm 1)"
BONLY=""  # extra arguments for B only (Step Params A does not have)
null() {  # name, then the render arguments (both engines get the same)
  local name=$1; shift
  $A "$OUT/n_$name.a.wav" "$@" --tap "$OUT/n_$name.a.tap.wav" --pulses "$OUT/n_$name.a.pulses.txt"
  $B "$OUT/n_$name.b.wav" "$@" $N $BONLY --tap "$OUT/n_$name.b.tap.wav" --pulses "$OUT/n_$name.b.pulses.txt"
}
null init --seconds 10
null init_dry --seconds 10 --set rvmix=0 --set boost=0
null rhythm --seconds 20 $RHYTHM --set rvmix=0 --set boost=0
null tone --seconds 6 $TONE
null ext_hi --seconds 4 $ALL1 --set macx=0.7 --set macy=0.7 --set power=0 --set alt=0 --set damping=2.302585 --set xfclip=0 --set outdb=0
null ext_lo --seconds 4 $ALL0 --set power=1 --set alt=1 --set damping=23025.85 --set outdb=0
null sync120 --seconds 10 $RHYTHM $SYNCV --bpm 120 --play 0.5 0 --set rvmix=0 --set boost=0
null synctone --seconds 8 $TONE $SYNCV --bpm 120 --play 0.5 0
null syncjump --seconds 8 $RHYTHM $SYNCV --bpm 120 --play 0.5 0 --jump 3.2 33.3
null syncloop3 --seconds 8 $RHYTHM $SYNCV --bpm 120 --play 0.5 0 --loop 0 3 --lag 1
null syncstop --seconds 5 $RHYTHM $SYNCV --bpm 120 --play 0.5 0 --stop 2.11 --play 3.0 8
null man --seconds 4 $RHYTHM --set sync1=15 --set sync8=15 --set sync2=9 \
  --at 1.0 trg8=1 --at 1.5 trg8=2 --at 2.0 trg1=7 --at 2.5 trg2=3 --at 3.0 trg3=1 --at 3.5 trg8=0
null bdef --seconds 8 $BDEF --bpm 120 --play 0.5 0
null xs0 --seconds 4 $TONE $SYNCV --bpm 120 --play 0.5 0 --set xsyncfm=0
null jumps --seconds 6 $TONE --at 1.0 fm1=0 --at 1.0 macx=0.7 --at 1.0 macy=0.7 --at 2.0 bd2=1 --at 3.0 macx=0 --at 3.5 damping=2.302585
null sr44 --sr 44100 --vs 256 --seconds 6 $TONE $SYNCV --bpm 120 --play 0.5 0
null sr96 --sr 96000 --seconds 4 $TONE $SYNCV --bpm 90 --play 0.5 0
#   step 0 with every other Step control away from its default: still A (the scale, root, glide and
#   decay act only through st)
BONLY="--set stepscale=4 --set steproot=7 --set stepglide=200 --set stepdecay=0"
null other --seconds 6 $TONE $SYNCV --bpm 120 --play 0.5 0
BONLY=""

echo "== render: Step"
# the default state at 120 BPM, glide 0 (so F is exactly constant between pulses); twice (determinism);
# the device's own glide (15 ms); the transport stopped (no pulses: a chord; dry, the "static chord" reference)
$B "$OUT/s_def.wav" --seconds 12 $BDEF $BEXTRA --set stepglide=0 --bpm 120 --play 0.5 0 \
  --tap "$OUT/s_def.tap.wav" --pulses "$OUT/s_def.pulses.txt" --statelog "$OUT/s_def.statelog.f32"
$B "$OUT/s_def2.wav" --seconds 12 $BDEF $BEXTRA --set stepglide=0 --bpm 120 --play 0.5 0
$B "$OUT/s_dev.wav" --seconds 12 $BDEF $BEXTRA --bpm 120 --play 0.5 0 --statelog "$OUT/s_dev.statelog.f32" \
  --pulses "$OUT/s_dev.pulses.txt" --state "$OUT/s_dev.state.f32" --scope "$OUT/s_dev.scope.f32"
$B "$OUT/s_stop.wav" --seconds 6 $BDEF $BEXTRA --set stepglide=0 --set rvmix=0 --statelog "$OUT/s_stop.statelog.f32" \
  --pulses "$OUT/s_stop.pulses.txt"
# A with the same values (stepamt 0, stepfm 1, A's xsyncfm 2) and B at Step 0 (stepfm 0: the drone the Step
# dial melts into); and the three dry (reverb Mix 0), for the "not one static chord" and "steps" measures
$B "$OUT/s_defA.wav" --seconds 12 $BDEF $BEXTRA $N --set xsyncfm=2 --bpm 120 --play 0.5 0 --statelog "$OUT/s_defA.statelog.f32"
$B "$OUT/s_def0.wav" --seconds 12 $BDEF $BEXTRA --set stepamt=0 --bpm 120 --play 0.5 0
$B "$OUT/s_dry.wav" --seconds 12 $BDEF --set stepglide=0 --set rvmix=0 --bpm 120 --play 0.5 0 --pulses "$OUT/s_dry.pulses.txt"
$B "$OUT/s_dryA.wav" --seconds 12 $BDEF $N --set xsyncfm=2 --set rvmix=0 --bpm 120 --play 0.5 0 --pulses "$OUT/s_dryA.pulses.txt"
$B "$OUT/s_dry0.wav" --seconds 12 $BDEF --set stepamt=0 --set rvmix=0 --bpm 120 --play 0.5 0 --pulses "$OUT/s_dry0.pulses.txt"
#   every voice on 1/4 (steps 500 ms apart, so most 85-ms frames lie between steps), dry: B, A, B at Step 0
Q="$(voices sync 9 9 9 9 9 9 9 9) --set rvmix=0 --bpm 120 --play 0.5 0"
$B "$OUT/s_q.wav" --seconds 12 $BDEF $Q --set stepglide=0 --pulses "$OUT/s_q.pulses.txt"
$B "$OUT/s_qA.wav" --seconds 12 $BDEF $Q $N --set xsyncfm=2 --pulses "$OUT/s_qA.pulses.txt"
$B "$OUT/s_q0.wav" --seconds 12 $BDEF $Q --set stepamt=0 --pulses "$OUT/s_q0.pulses.txt"
# every scale (0 .. 6) and two roots, glide 0, decay off
for SC in 0 1 2 3 4 5 6; do
  for RT in 0 7; do
    $B "$OUT/s_sc${SC}_r${RT}.wav" --seconds 8 $BDEF --set stepscale=$SC --set steproot=$RT --set stepglide=0 \
      --bpm 120 --play 0.5 0 --statelog "$OUT/s_sc${SC}_r${RT}.statelog.f32" --pulses "$OUT/s_sc${SC}_r${RT}.pulses.txt"
  done
done
# Man: voice 8 on Man (default), voice 1 on Off; transport stopped; four trigger changes (scale Chromatic:
# with Harmonic voice 8's range, 0 .. 111 Hz, holds only C1, C2 and G2, so repeats are likely)
$B "$OUT/s_man.wav" --seconds 4 $BDEF --set sync1=14 --set stepglide=0 --set stepscale=2 \
  --at 1.0 trg8=1 --at 1.5 trg8=2 --at 2.25 trg8=3 --at 3.0 trg8=0 \
  --statelog "$OUT/s_man.statelog.f32" --pulses "$OUT/s_man.pulses.txt"
# Glide 200 ms and Decay 20 ms (index 0)
$B "$OUT/s_glide.wav" --seconds 6 $BDEF --set stepglide=200 --bpm 120 --play 0.5 0 \
  --statelog "$OUT/s_glide.statelog.f32" --pulses "$OUT/s_glide.pulses.txt"
$B "$OUT/s_decay.wav" --seconds 6 $BDEF --set stepdecay=0 --bpm 120 --play 0.5 0 \
  --statelog "$OUT/s_decay.statelog.f32" --pulses "$OUT/s_decay.pulses.txt"
# extremes at 44.1, 48 and 96 kHz: everything at the top (FM corner, unclipped crossfades, shortest
# Damping), Step 1, all voices on 1/32T, the shortest decay, the longest glide; and all at the bottom
for SR in 44100 48000 96000; do
  $B "$OUT/s_ext_hi_$SR.wav" --sr $SR --seconds 4 $ALL1 $(voices sync 0 0 0 0 0 0 0 0) --set macx=0.7 --set macy=0.7 \
    --set power=0 --set alt=0 --set damping=2.302585 --set xfclip=0 --set outdb=0 --set stepdecay=0 \
    --set stepglide=500 --set stepscale=1 --bpm 999 --play 0.1 0 --tap "$OUT/s_ext_hi_$SR.tap.wav"
  $B "$OUT/s_ext_hi2_$SR.wav" --sr $SR --seconds 4 $ALL1 $(voices sync 7 7 7 7 15 15 15 15) --set macx=0 --set macy=0 \
    --set power=0 --set alt=0 --set damping=2.302585 --set xfclip=0 --set outdb=0 --set stepscale=6 \
    --set stepglide=0 --bpm 300 --play 0.1 0 --at 1 trg5=1 --at 1.001 trg6=1 --at 2 trg7=5
  $B "$OUT/s_ext_lo_$SR.wav" --sr $SR --seconds 4 $ALL0 $BSYNC --set power=1 --set alt=1 --set damping=23025.85 \
    --set outdb=0 --set stepscale=0 --set stepdecay=14 --bpm 20 --play 0.1 0
done
# the Step controls jump mid-render
$B "$OUT/s_jumps.wav" --seconds 8 $BDEF --bpm 120 --play 0.5 0 --at 1 stepamt=0 --at 2 stepamt=1 --at 2.5 stepscale=3 \
  --at 3 steproot=11 --at 3.5 stepglide=500 --at 4 stepdecay=0 --at 5 stepdecay=15 --at 5.5 stepfm=1 \
  --at 6 stepfm=0 --at 6.5 stepscale=0 --at 7 stepamt=0.5
# cost: 60 s of the default state at 48 kHz (A's 60 s tone render takes about 1.4 s, engine-interface.md 6)
/usr/bin/time -p $B "$OUT/cpu_b.wav" --seconds 60 $BDEF $BEXTRA --bpm 120 --play 0.5 0 2> "$OUT/cpu_b.time"
/usr/bin/time -p $A "$OUT/cpu_a.wav" --seconds 60 $BDEF --set rvmix=0.3 --bpm 120 --play 0.5 0 2> "$OUT/cpu_a.time"
echo "cpu: 60 s render: B $(awk '/^real/ {print $2}' "$OUT/cpu_b.time") s, A $(awk '/^real/ {print $2}' "$OUT/cpu_a.time") s"

echo "== m4l-analyze"
cd "$ROOT/tools"
export UV_CACHE_DIR="${UV_CACHE_DIR:-$ROOT/.uv-cache}"
uv run m4l-analyze "$OUT"/{s_def,s_dev,s_stop,s_def0,s_glide,s_decay,s_man,s_jumps,s_ext_hi_48000,s_ext_hi2_48000,s_ext_lo_48000}.wav
uv run m4l-analyze --null "$OUT/s_def.wav" "$OUT/s_def2.wav"
uv run m4l-analyze --null "$OUT/n_bdef.a.wav" "$OUT/n_bdef.b.wav"

echo "== checks"
uv run python "$HERE/check_renders_b.py" "$OUT"
