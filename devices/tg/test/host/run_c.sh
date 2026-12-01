#!/usr/bin/env bash
# Host test of tg C "Chord" (gen/tg_c.genexpr, docs/variant-c.md): compile test/host/render.cpp (A's
# harness, unchanged) against tg C's export and against a frozen copy of A's export, render the scenarios
# below to build/tg/host-c/*.wav, then check them (check_renders_c.py) and run m4l-analyze. Never plays
# audio.
#
#   devices/tg/test/host/run_c.sh
#
# Needs: tg C's export in build/tg/export-c/cpp (test/host/export_c.sh, standalone Max) and A's export
# copied to build/tg/export-c/ref-a (a copy of build/tg/export/cpp taken when tg_c.genexpr was copied from
# tg.genexpr, so the Drone null test compares against the engine C was made from).
# Notes are Params: nt<k> = pitch, gt<k> = velocity 0..1 (0 = released), set at block boundaries
# (render --at T NAME=V), as the shell's poly 8 1 sends them.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../.." && pwd)"
HERE="$ROOT/devices/tg/test/host"
EXPC="$ROOT/build/tg/export-c/cpp"
EXPA="$ROOT/build/tg/export-c/ref-a"
OUT="$ROOT/build/tg/host-c"
[ -f "$EXPC/tg.cpp" ] || { echo "run_c.sh: no export in $EXPC (test/host/export_c.sh)" >&2; exit 2; }
[ -f "$EXPA/tg.cpp" ] || { echo "run_c.sh: no A reference export in $EXPA" >&2; exit 2; }
if [ "$ROOT/devices/tg/tg_c.gendsp" -nt "$EXPC/tg.cpp" ]; then
  echo "run_c.sh: WARNING: tg_c.gendsp is newer than the export - re-run test/host/export_c.sh" >&2
fi
mkdir -p "$OUT"
export UV_CACHE_DIR="${UV_CACHE_DIR:-$ROOT/.uv-cache}"
PY=(uv run --quiet --project "$ROOT/tools" python -B)

echo "== build"
for W in c a; do
  E="$EXPC"; [ "$W" = a ] && E="$EXPA"
  clang -O2 -w -c "$E/gen_dsp/json.c" -o "$OUT/json_$W.o"
  clang -O2 -w -c "$E/gen_dsp/json_builder.c" -o "$OUT/json_builder_$W.o"
  clang++ -std=c++17 -O2 -w -I"$E" -I"$E/gen_dsp" "$HERE/render.cpp" "$E/gen_dsp/genlib.cpp" \
    "$OUT/json_$W.o" "$OUT/json_builder_$W.o" -o "$OUT/render_$W"
done
C="$OUT/render_c"
A="$OUT/render_a"
"$C" --params > "$OUT/params_c.txt"

voices() { local ch=$1; shift; local v=1; for x in "$@"; do printf -- '--set %s%d=%s ' "$ch" "$v" "$x"; v=$((v + 1)); done; }
# note on / off at time T: on T K PITCH VEL, off T K
on() { printf -- '--at %s nt%d=%s --at %s gt%d=%s ' "$1" "$2" "$3" "$1" "$2" "$4"; }
off() { printf -- '--at %s gt%d=0 ' "$1" "$2"; }
# A's scenario values (run.sh)
RHYTHM="$(voices fm 0 0.02 0.05 0.1 0.15 0.2 0.25 0.3) $(voices bd 0.8 0.45 0.6 0.5 0.7 0.55 0.75 0.65)
  $(voices fr 0.2 0.9 0.4 0.7 0.1 0.6 0.3 0.8) $(voices ar 0.5 0.3 0.8 0.1 0.6 0.9 0.2 0.4)"
TONE="$(voices fm 0.6 0.65 0.7 0.75 0.8 0.85 0.9 0.62) $(voices bd 0.7 0.75 0.8 0.65 0.85 0.72 0.78 0.68)
  $(voices fr 0.2 0.9 0.4 0.7 0.1 0.6 0.3 0.8) $(voices ar 0.5 0.3 0.8 0.1 0.6 0.9 0.2 0.4)"
ALL1="$(voices fr 1 1 1 1 1 1 1 1) $(voices ar 1 1 1 1 1 1 1 1) $(voices fm 1 1 1 1 1 1 1 1) $(voices bd 1 1 1 1 1 1 1 1)"
SYNCV="$(voices sync 9 7 3 13 0 11 14 15)"
# tg C's default state (docs/variant-c.md): the chain (node k reads node k - 1, node 1 the empty slot),
# amp reads on the empty slot, ratios x1, FM 50 %, AM 0, Attack 5 ms, Release 400 ms
DEF="$("${PY[@]}" "$HERE/check_renders_c.py" --default-args)"
RATIO() { "${PY[@]}" "$HERE/check_renders_c.py" --ratio-value "$1"; }
DRY="--set rvmix=0"

echo "== render: Drone null test (C with mode 2 against A, the same settings)"
null() {  # name, seconds, args...
  local n=$1 s=$2; shift 2
  "$A" "$OUT/null_${n}_a.wav" --seconds "$s" "$@" --tap "$OUT/null_${n}_a.tap.wav" --pulses "$OUT/null_${n}_a.pulses.txt"
  "$C" "$OUT/null_${n}_c.wav" --seconds "$s" "$@" --set mode=2 --tap "$OUT/null_${n}_c.tap.wav" --pulses "$OUT/null_${n}_c.pulses.txt"
}
null init 6
null dry 6 --set rvmix=0 --set boost=0
null tone 6 $TONE
null tonexf0 4 $TONE --set xfclip=0
null rhythm 8 $RHYTHM
null sync 6 $RHYTHM $SYNCV --bpm 120 --play 0.5 0
null man 4 $RHYTHM --set sync1=15 --set sync8=15 --set sync2=9 --at 1.0 trg8=1 --at 1.5 trg8=2 --at 2.0 trg1=7 --at 3.0 trg3=1
null ext 3 $ALL1 --set macx=0.7 --set macy=0.7 --set power=0 --set alt=0 --set damping=2.302585 --set xfclip=0 --set outdb=0
null xy 3 $TONE --at 1.0 macx=0 --at 1.0 macy=0.7 --at 2.0 macx=0.7
null retrig 3 --at 1.0 on=0 --at 2.0 on=1
null sr44 4 --sr 44100
# C's own Params change nothing in Drone: notes, depth, envelope, glide
"$C" "$OUT/null_notes_c.wav" --seconds 6 --set mode=2 --tap "$OUT/null_notes_c.tap.wav" \
  $(on 0.5 1 48 1) $(on 1.0 2 55 0.5) --at 1.5 fmd=1 --at 1.5 amd=1 --at 2.0 bend=2 --at 2.5 modw=1 \
  --at 3.0 att=2000 --at 3.0 rel=10 --at 3.5 glide=1000 --at 3.5 velsens=0 $(off 4.0 1) $(off 4.0 2)

echo "== render: Chord"
# tuning: one note, FM 0, dry; 48 and 44.1 kHz; A4 and C3 (Live's names: MIDI 60 = C3); a ratio; bend
"$C" "$OUT/tune48_69.wav" --seconds 4 $DEF $DRY --set fmd=0 $(on 0 1 69 1)
"$C" "$OUT/tune48_60.wav" --seconds 4 $DEF $DRY --set fmd=0 $(on 0 1 60 1)
"$C" "$OUT/tune44_69.wav" --sr 44100 --seconds 4 $DEF $DRY --set fmd=0 $(on 0 1 69 1)
"$C" "$OUT/tune44_60.wav" --sr 44100 --seconds 4 $DEF $DRY --set fmd=0 $(on 0 1 60 1)
"$C" "$OUT/tune48_r15.wav" --seconds 4 $DEF $DRY --set fmd=0 --set fm3="$(RATIO 5)" $(on 0 3 57 1)
"$C" "$OUT/tune48_bend.wav" --seconds 4 $DEF $DRY --set fmd=0 --set bend=1 $(on 0 1 69 1)
"$C" "$OUT/tune48_stack.wav" --seconds 4 $DEF $DRY --set fmd=0 --set mode=1 $(on 0 5 69 1)
# a fifth at FM 0.5 on the default chain: node 2 (G3) is modulated by node 1 (C3)
"$C" "$OUT/fifth.wav" --seconds 4 $DEF $DRY $(on 0 1 60 1) $(on 0 2 67 1) --tap "$OUT/fifth.tap.wav"
# release: one note, off at 1 s, Release 400 ms; and Release 2 s
"$C" "$OUT/release.wav" --seconds 3 $DEF $DRY $(on 0.1 1 60 1) $(off 1.0 1)
"$C" "$OUT/release2.wav" --seconds 6 $DEF $DRY --set rel=2000 $(on 0.1 1 60 1) $(off 1.0 1)
# a node retaken while it still sounds (no phase reset, no click) and a stolen node (pitch then gate)
"$C" "$OUT/retake.wav" --seconds 3 $DEF $DRY $(on 0.1 1 60 1) $(off 1.0 1) $(on 1.1 1 64 1) \
  --at 2.0 nt1=67 $(off 2.5 1)
# eight notes at full velocity, depth and mod wheel, Output 0 dB, the reverb at its defaults; the same
# with ratios spread over the whole range and the shortest Damping
EIGHT="$(on 0.05 1 36 1) $(on 0.05 2 43 1) $(on 0.05 3 48 1) $(on 0.05 4 52 1) $(on 0.05 5 55 1) $(on 0.05 6 60 1) $(on 0.05 7 64 1) $(on 0.05 8 67 1)"
"$C" "$OUT/chord8.wav" --seconds 4 $DEF --set fmd=1 --set modw=1 --set outdb=0 $EIGHT --tap "$OUT/chord8.tap.wav"
"$C" "$OUT/chord8_rx.wav" --seconds 4 $DEF --set fmd=1 --set modw=1 --set amd=1 --set outdb=0 --set damping=2.302585 \
  $(voices fm "$(RATIO 15)" "$(RATIO 0)" "$(RATIO 14)" "$(RATIO 7)" "$(RATIO 12)" "$(RATIO 2)" "$(RATIO 9)" "$(RATIO 5)") \
  $(voices ar 0.2 0.9 0.4 0.7 0.1 0.6 0.3 0.8) $EIGHT
# extremes: the highest notes with x16 (clamped at Nyquist), the lowest with /8, X/Y corners, every
# depth at 1, the shortest Attack and the longest Release, Output 0 dB; at 44.1, 48 and 96 kHz
for SR in 44100 48000 96000; do
  "$C" "$OUT/ext_hi_$SR.wav" --sr $SR --seconds 3 $(voices fm 1 1 1 1 1 1 1 1) $(voices fr 0.2 0.9 0.4 0.7 0.1 0.6 0.3 0.8) \
    $(voices ar 0.5 0.3 0.8 0.1 0.6 0.9 0.2 0.4) $(voices bd 1 1 1 1 1 1 1 1) --set fmd=1 --set modw=1 --set amd=1 \
    --set macx=0.7 --set macy=0.7 --set damping=2.302585 --set att=1 --set rel=10000 --set outdb=0 \
    $(on 0 1 120 1) $(on 0 2 121 1) $(on 0 3 122 1) $(on 0 4 123 1) $(on 0 5 124 1) $(on 0 6 125 1) $(on 0 7 126 1) $(on 0 8 127 1)
  "$C" "$OUT/ext_lo_$SR.wav" --sr $SR --seconds 3 $(voices fm 0 0 0 0 0 0 0 0) $(voices fr 0 0 0 0 0 0 0 0) \
    $(voices ar 0 0 0 0 0 0 0 0) $(voices bd 0 0 0 0 0 0 0 0) --set fmd=1 --set modw=1 --set amd=1 \
    --set macx=0 --set macy=0 --set damping=23025.85 --set att=1 --set rel=10000 --set outdb=0 --set bend=-24 \
    $(on 0 1 0 1) $(on 0 2 1 1) $(on 0 3 2 1) $(on 0 4 3 1) $(on 0 5 4 1) $(on 0 6 5 1) $(on 0 7 6 1) $(on 0 8 7 1)
done
# Stack: one key plays every node (ratios spread), legato glide to a second key, release
STACKR="$(voices fm "$(RATIO 4)" "$(RATIO 6)" "$(RATIO 7)" "$(RATIO 3)" "$(RATIO 5)" "$(RATIO 8)" "$(RATIO 9)" "$(RATIO 11)")"
"$C" "$OUT/stack.wav" --seconds 4 $DEF $STACKR --set mode=1 --set glide=100 $(on 0.2 1 48 1) $(on 1.0 2 55 0.8) \
  $(off 1.5 1) $(off 2.5 2) --state "$OUT/stack.state.f32"
# mode changes with notes held (the shell also sends every gate 0 on a change; here they stay held)
"$C" "$OUT/modes.wav" --seconds 4 $DEF $(on 0.1 1 48 1) $(on 0.1 2 55 1) $(on 0.1 3 60 1) \
  --at 1.0 mode=2 --at 2.0 mode=0 --at 3.0 mode=1
# the default state, played: C3, then E3, G3, B3 one second apart, all released at 5 s (the first
# minute of docs/variant-c.md); twice (determinism); and with the display buffers unbound
PLAY="$(on 0.2 1 48 0.8) $(on 1.2 2 52 0.8) $(on 2.2 3 55 0.8) $(on 3.2 4 59 0.8) $(off 5.0 1) $(off 5.0 2) $(off 5.0 3) $(off 5.0 4)"
"$C" "$OUT/default.wav" --seconds 8 $DEF $PLAY --tap "$OUT/default.tap.wav" --state "$OUT/default.state.f32" \
  --statelog "$OUT/default.statelog.f32"
"$C" "$OUT/default2.wav" --seconds 8 $DEF $PLAY
"$C" "$OUT/default_nobuf.wav" --seconds 8 $DEF $PLAY --nobuf
"$C" "$OUT/default_dry.wav" --seconds 8 $DEF $DRY $PLAY
# the same keys rolled downwards: the order assigns the nodes, so the patch differs
DOWN="$(on 0.2 1 59 0.8) $(on 1.2 2 55 0.8) $(on 2.2 3 52 0.8) $(on 3.2 4 48 0.8) $(off 5.0 1) $(off 5.0 2) $(off 5.0 3) $(off 5.0 4)"
"$C" "$OUT/default_down.wav" --seconds 8 $DEF $DOWN $DRY
# silence: the default state without notes
"$C" "$OUT/silent.wav" --seconds 2 $DEF
# cost: 60 s of the eight-note chord at 48 kHz, wall-clock seconds
/usr/bin/time -p "$C" "$OUT/cpu.wav" --seconds 60 $DEF $EIGHT 2> "$OUT/cpu.time"
echo "cpu: 60 s render: $(awk '/^real/ {print $2}' "$OUT/cpu.time") s"

echo "== m4l-analyze"
(cd "$ROOT/tools" && uv run --quiet m4l-analyze "$OUT"/{default,chord8,chord8_rx,ext_hi_48000,ext_lo_48000,stack,modes,fifth,release}.wav)
(cd "$ROOT/tools" && uv run --quiet m4l-analyze --null "$OUT/default.wav" "$OUT/default2.wav")

echo "== checks"
"${PY[@]}" "$HERE/check_renders_c.py" "$OUT"
