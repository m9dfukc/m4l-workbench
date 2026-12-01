#!/usr/bin/env bash
# Host test of the variant tg D "Guest" (gen/tg_d.genexpr): compile render_d.cpp against
# build/tg/export-d/cpp (test/host/export_d.sh) and the shared render.cpp against a copy of A's export
# (build/tg/host-d/export-a/cpp, for the null test), generate the stimuli, render the scenarios below to
# build/tg/host-d/, then check them with m4l-analyze and check_renders_d.py. Never plays audio.
#
#   devices/tg/test/host/run_d.sh
#
# Stimuli (generated, never committed, never played; build/tg/host-d/stim/): white noise, a click-and-
# burst loop at 120 BPM, silence, a 0 dBFS square.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../../.." && pwd)"
HERE="$ROOT/devices/tg/_legacy/test/host"
EXP="$ROOT/build/tg/export-d/cpp"
EXPA="$ROOT/build/tg/host-d/export-a/cpp"
OUT="$ROOT/build/tg/host-d"
STIM="$OUT/stim"
[ -f "$EXP/tg_d.cpp" ] || { echo "run_d.sh: no export in $EXP (test/host/export_d.sh)" >&2; exit 2; }
[ -f "$EXPA/tg.cpp" ] || { echo "run_d.sh: no copy of A's export in $EXPA" >&2; exit 2; }
if [ "$ROOT/devices/tg/_legacy/tg_d.gendsp" -nt "$EXP/tg_d.cpp" ]; then
  echo "run_d.sh: WARNING: tg_d.gendsp is newer than the export - re-run test/host/export_d.sh" >&2
fi
mkdir -p "$OUT" "$STIM"
cd "$ROOT/tools"
export UV_CACHE_DIR="${UV_CACHE_DIR:-$ROOT/.uv-cache}"

echo "== build"
for E in "$EXP" "$EXPA"; do
  T="$OUT/$(basename "$(dirname "$E")")"
  mkdir -p "$T"
  clang -O2 -w -c "$E/gen_dsp/json.c" -o "$T/json.o"
  clang -O2 -w -c "$E/gen_dsp/json_builder.c" -o "$T/json_builder.o"
done
clang++ -std=c++17 -O2 -w -I"$EXP" -I"$EXP/gen_dsp" "$HERE/render_d.cpp" "$EXP/gen_dsp/genlib.cpp" \
  "$OUT/export-d/json.o" "$OUT/export-d/json_builder.o" -o "$OUT/render_d"
clang++ -std=c++17 -O2 -w -I"$EXPA" -I"$EXPA/gen_dsp" "$HERE/render.cpp" "$EXPA/gen_dsp/genlib.cpp" \
  "$OUT/export-a/json.o" "$OUT/export-a/json_builder.o" -o "$OUT/render_a"

echo "== stimuli"
uv run python "$HERE/check_renders_d.py" stimuli "$STIM"

D="$OUT/render_d"
# A dry: its reverb at Mix 0 and Boost off, so its out3 is the voice sum (run.sh's "R")
A="$OUT/render_a --set rvmix=0 --set boost=0"
# the neutral setting of D: no Listen, no Blend, no Follow, all wet
NEU="--set listen=0 --set blend=0 --set follow=0 --set mix=1"
voices() { local ch=$1; shift; local v=1; for x in "$@"; do printf -- '--set %s%d=%s ' "$ch" "$v" "$x"; v=$((v + 1)); done; }
# the value sets of run.sh: rhythm (FM 0.08 .. 8 Hz) and tone (audio-rate FM)
RHYTHM="$(voices fm 0 0.02 0.05 0.1 0.15 0.2 0.25 0.3) $(voices bd 0.8 0.45 0.6 0.5 0.7 0.55 0.75 0.65)
  $(voices fr 0.2 0.9 0.4 0.7 0.1 0.6 0.3 0.8) $(voices ar 0.5 0.3 0.8 0.1 0.6 0.9 0.2 0.4)"
TONE="$(voices fm 0.6 0.65 0.7 0.75 0.8 0.85 0.9 0.62) $(voices bd 0.7 0.75 0.8 0.65 0.85 0.72 0.78 0.68)
  $(voices fr 0.2 0.9 0.4 0.7 0.1 0.6 0.3 0.8) $(voices ar 0.5 0.3 0.8 0.1 0.6 0.9 0.2 0.4)"
ALL1="$(voices fr 1 1 1 1 1 1 1 1) $(voices ar 1 1 1 1 1 1 1 1) $(voices fm 1 1 1 1 1 1 1 1) $(voices bd 1 1 1 1 1 1 1 1)"
# the shell's default state (bootstrap_shell_d.py): Listen 35 % = 2.8 slots, Mix 50 %, Follow on, rhythm voices
DEF="$RHYTHM --set listen=2.8 --set mix=0.5 --set follow=1"

echo "== render"
# 1 the null test of the neutral setting: D's out3 against A's out3, for several inputs and value sets;
#   ext: every value at the top and X/Y in the Freq Read corner (reads far past slot 8, into the guest
#   slots' place: they must hold 0 at Listen 0)
$A "$OUT/a_init.wav" --seconds 6 --tap "$OUT/a_init.tap.wav"
$A "$OUT/a_tone.wav" --seconds 6 $TONE --tap "$OUT/a_tone.tap.wav"
$A "$OUT/a_rhythm.wav" --seconds 10 $RHYTHM --tap "$OUT/a_rhythm.tap.wav"
$A "$OUT/a_ext.wav" --seconds 4 $ALL1 --set macx=0 --set macy=0 --set power=0 --set alt=0 \
  --set damping=2.302585 --set xfclip=0 --tap "$OUT/a_ext.tap.wav"
$A "$OUT/a_sync.wav" --seconds 6 $RHYTHM $(voices sync 9 7 3 13 0 11 14 15) --bpm 120 --play 0.5 0 \
  --at 2.0 trg8=1 --tap "$OUT/a_sync.tap.wav"
$D "$OUT/n_init_noise.wav" --seconds 6 $NEU --in "$STIM/noise.wav" --tap "$OUT/n_init_noise.tap.wav"
$D "$OUT/n_init_sil.wav" --seconds 6 $NEU --in "$STIM/silence.wav" --tap "$OUT/n_init_sil.tap.wav"
$D "$OUT/n_tone_loop.wav" --seconds 6 $TONE $NEU --in "$STIM/loop.wav" --gain 24 --tap "$OUT/n_tone_loop.tap.wav"
$D "$OUT/n_rhythm_sq.wav" --seconds 10 $RHYTHM $NEU --in "$STIM/square.wav" --gain 24 --set ingain=24 \
  --tap "$OUT/n_rhythm_sq.tap.wav"
$D "$OUT/n_ext_noise.wav" --seconds 4 $ALL1 --set macx=0 --set macy=0 --set power=0 --set alt=0 \
  --set damping=2.302585 --set xfclip=0 $NEU --set ingain=24 --in "$STIM/noise.wav" --tap "$OUT/n_ext_noise.tap.wav"
$D "$OUT/n_sync_loop.wav" --seconds 6 $RHYTHM $(voices sync 9 7 3 13 0 11 14 15) --bpm 120 --play 0.5 0 \
  --at 2.0 trg8=1 $NEU --in "$STIM/loop.wav" --tap "$OUT/n_sync_loop.tap.wav"

# 2 silence in, Follow on (the default state): silence out; and the same with Blend 1
$D "$OUT/sil_def.wav" --seconds 8 $DEF --in "$STIM/silence.wav" --statelog "$OUT/sil_def.statelog.f32"
$D "$OUT/sil_blend.wav" --seconds 4 $DEF --set blend=1 --in "$STIM/silence.wav"
#   the loop with a gap: the input stops at 4 s (loop for 4 s, then silence) -> the output falls below -90 dB
uv run python "$HERE/check_renders_d.py" splice "$STIM/loop.wav" "$STIM/silence.wav" 4.0 "$STIM/loop_then_sil.wav"
$D "$OUT/gap_def.wav" --seconds 10 $DEF --in "$STIM/loop_then_sil.wav" --dry "$OUT/gap_def.dry.wav"

# 3 extremes: +24 dB input (noise, the 0 dBFS square), Listen 8, Blend 1 and Blend 0, Output 0 dB, all wet;
#   every value at the top; 44.1 and 96 kHz
for S in noise square loop; do
  $D "$OUT/x_${S}_b1.wav" --seconds 4 $ALL1 --set listen=8 --set blend=1 --set ingain=24 --set outdb=0 --set mix=1 \
    --set damping=2.302585 --in "$STIM/$S.wav"
  $D "$OUT/x_${S}_b0.wav" --seconds 4 $ALL1 --set listen=8 --set blend=0 --set ingain=24 --set outdb=0 --set mix=1 \
    --set follow=0 --set sens=-80 --set damping=2.302585 --set macx=0 --set macy=0 --set xfclip=0 --in "$STIM/$S.wav"
done
$D "$OUT/x_sq_mix.wav" --seconds 4 $DEF --set listen=8 --set blend=0.5 --set ingain=24 --set outdb=0 --set mix=0.5 \
  --in "$STIM/square.wav"
$D "$OUT/x_loop_44.wav" --sr 44100 --vs 256 --seconds 4 $DEF --set listen=8 --set blend=1 --set ingain=24 --set outdb=0 \
  --set mix=1 --in "$STIM/loop.wav"
$D "$OUT/x_loop_96.wav" --sr 96000 --seconds 4 $DEF --set listen=8 --set blend=1 --set ingain=24 --set outdb=0 \
  --set mix=1 --in "$STIM/loop.wav"
#   dials jumping mid-render (ramps): Listen 0 -> 8 -> 0, Blend, Mix, Follow, Sens, In Gain, Run
$D "$OUT/x_jumps.wav" --seconds 8 $DEF --in "$STIM/loop.wav" --at 1.0 listen=8 --at 2.0 blend=1 --at 2.5 mix=1 \
  --at 3.0 follow=0 --at 3.5 sens=-80 --at 4.0 ingain=24 --at 4.5 listen=0 --at 5.0 blend=0 --at 5.5 on=0 \
  --at 6.5 on=1 --at 7.0 sens=-20

# 4 the guest slots follow the stimulus: the loop, Listen 8 (guest slots at full weight), all wet; the
#   state buffer after every block; the same at Listen 0 (the slots must hold 0)
$D "$OUT/g_loop.wav" --seconds 8 $DEF --set listen=8 --set mix=1 --in "$STIM/loop.wav" --dry "$OUT/g_loop.dry.wav" \
  --statelog "$OUT/g_loop.statelog.f32"
$D "$OUT/g_loop_l0.wav" --seconds 4 $DEF --set listen=0 --in "$STIM/loop.wav" --statelog "$OUT/g_loop_l0.statelog.f32"

# 5 does the input drive the network? Follow off, Blend 0, all wet, the loop in: Listen 0, 35 %, 100 %
#   (the envelope correlation between the input and the network's output; tone and rhythm voices)
for L in 0 2.8 8; do
  $D "$OUT/e_rhythm_$L.wav" --seconds 16 $RHYTHM --set listen=$L --set follow=0 --set mix=1 --in "$STIM/loop.wav" \
    --dry "$OUT/e_rhythm_$L.dry.wav"
  $D "$OUT/e_tone_$L.wav" --seconds 16 $TONE --set listen=$L --set follow=0 --set mix=1 --in "$STIM/loop.wav" \
    --dry "$OUT/e_tone_$L.dry.wav"
done

# 6 bypass paths: Mix 0 and Run off pass the dry signal (below the ceiling's knee: exactly); determinism
$D "$OUT/b_mix0.wav" --seconds 3 $DEF --set mix=0 --in "$STIM/loop.wav" --dry "$OUT/b_mix0.dry.wav"
$D "$OUT/b_off.wav" --seconds 3 $DEF --set on=0 --in "$STIM/loop.wav" --dry "$OUT/b_off.dry.wav"
$D "$OUT/def_loop.wav" --seconds 8 $DEF --in "$STIM/loop.wav" --dry "$OUT/def_loop.dry.wav" --tap "$OUT/def_loop.tap.wav"
$D "$OUT/def_loop2.wav" --seconds 8 $DEF --in "$STIM/loop.wav"
$D "$OUT/def_loop_nobuf.wav" --seconds 8 $DEF --in "$STIM/loop.wav" --nobuf
#   levels: the default state all wet, Blend 0 and Blend 1, with the loop and with noise
$D "$OUT/lv_net.wav" --seconds 8 $DEF --set mix=1 --in "$STIM/loop.wav"
$D "$OUT/lv_carve.wav" --seconds 8 $DEF --set mix=1 --set blend=1 --in "$STIM/loop.wav"
$D "$OUT/lv_net_noise.wav" --seconds 8 $DEF --set mix=1 --set follow=0 --in "$STIM/noise.wav"
$D "$OUT/lv_carve_noise.wav" --seconds 8 $DEF --set mix=1 --set blend=1 --in "$STIM/noise.wav"
$D "$OUT/lv_tone.wav" --seconds 8 $TONE --set listen=2.8 --set mix=1 --in "$STIM/loop.wav"

# 7 cost: 60 s of the default state with the loop at 48 kHz, wall-clock seconds (A: 1.42 s with its reverb)
/usr/bin/time -p $D "$OUT/cpu_d.wav" --seconds 60 $DEF --in "$STIM/loop.wav" 2> "$OUT/cpu_d.time"
echo "cpu: 60 s render of tg D: $(awk '/^real/ {print $2}' "$OUT/cpu_d.time") s"

echo "== m4l-analyze"
uv run m4l-analyze "$OUT"/{def_loop,gap_def,x_noise_b1,x_square_b1,x_loop_b1,x_noise_b0,x_square_b0,x_jumps,lv_net,lv_carve}.wav
uv run m4l-analyze --null "$OUT/def_loop.wav" "$OUT/def_loop2.wav"

echo "== checks"
uv run python "$HERE/check_renders_d.py" check "$OUT"
