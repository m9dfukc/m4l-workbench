#!/usr/bin/env bash
# Host test of the tg gen~ export: compile render.cpp against build/tg/export/cpp, render the
# scenarios below to build/tg/host/*.wav, then check them with m4l-analyze and check_renders.py.
# Never plays audio.
#
#   devices/tg/test/host/run.sh
#
# Needs a current export: tools/gen-export.sh tg (standalone Max, see AGENTS.md).
# If build/tg/host-v01-ref/ exists (renders of the v0.1 engine before sync, X/Y, the display
# buffers and the reverb), the checks also compare the unchanged scenarios with it sample for sample.
# Scenarios 1 - 17 run without Boost and reverb (rvmix 0, boost 0: the engine as it was before
# them, bit for bit below the output ceiling's knee at 0.96); scenario 18 is the reverb
# (docs/reverb.md 10 - 12); 19 the dotted sync values and 20 the reverb switch rvon (face-r2 R1,
# port-decisions 9.7); 21 face r3: AA and the L/R ring (check_aa.py; with build/tg/host-r2-ref/, the
# renders of the r2 engine, every one of them must be equal: AA off is that engine bit for bit); 22 face
# r4 / r5: AA 4x, Sync On, the FM glide, the syncsoft declick (check_aa.py; with build/tg/host-r3-ref/
# every r3 render must be equal but the five with AA on from the start, whose load dip is gone); 23 the Levels'
# 20-ms ramps (check_levels.py; with build/tg/host-r5-ref every render with constant Levels must be equal).
# If build/tg/host-r1-ref/ exists (renders of the engine before face-r2: 16 sync choices, no rvon, made
# by this script's previous version), every render it holds must be equal sample for sample (the sync
# indices Off / Man moved from 14 / 15 to 20 / 21, so the scenarios are the same).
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
# R: the engine dry (the reverb still runs, its Mix is 0 and Boost is off); RV: the device's defaults, except for
# three pins. Both deliberately pin aa=0 xsyncfm=2 syncsoft=0 (the engine's state before r4 / r5), so every earlier
# scenario renders as before and stays comparable with the reference renders: r4 made AA 2x the default (aa 1),
# r5 made xsyncfm 1 the default (the face's Hard Sync off; on = 2) and syncsoft 1 ms. The scenarios that set
# xsyncfm or aa themselves set it after the pin; the device's defaults as shipped are rendered by plain
# $OUT/render (def_rv, aa_retrig, ss_*)
R="$OUT/render --set aa=0 --set xsyncfm=2 --set syncsoft=0 --set rvmix=0 --set boost=0"
RV="$OUT/render --set aa=0 --set xsyncfm=2 --set syncsoft=0"

# Per-voice value sets (channel values 0..1)
voices() { local ch=$1; shift; local v=1; for x in "$@"; do printf -- '--set %s%d=%s ' "$ch" "$v" "$x"; v=$((v + 1)); done; }
# rhythm: FM 0 .. 0.3 -> about 0.08 .. 8 Hz (the rhythmic range), band-passes 0.45 .. 0.8 (P 17 .. 93)
RHYTHM="$(voices fm 0 0.02 0.05 0.1 0.15 0.2 0.25 0.3) $(voices bd 0.8 0.45 0.6 0.5 0.7 0.55 0.75 0.65)
  $(voices fr 0.2 0.9 0.4 0.7 0.1 0.6 0.3 0.8) $(voices ar 0.5 0.3 0.8 0.1 0.6 0.9 0.2 0.4)"
# tone: FM 0.6 .. 0.9 -> audio-rate FM (about 60 .. 700 Hz)
TONE="$(voices fm 0.6 0.65 0.7 0.75 0.8 0.85 0.9 0.62) $(voices bd 0.7 0.75 0.8 0.65 0.85 0.72 0.78 0.68)
  $(voices fr 0.2 0.9 0.4 0.7 0.1 0.6 0.3 0.8) $(voices ar 0.5 0.3 0.8 0.1 0.6 0.9 0.2 0.4)"
ALL1="$(voices fr 1 1 1 1 1 1 1 1) $(voices ar 1 1 1 1 1 1 1 1) $(voices fm 1 1 1 1 1 1 1 1) $(voices bd 1 1 1 1 1 1 1 1)"
ALL0="$(voices fr 0 0 0 0 0 0 0 0) $(voices ar 0 0 0 0 0 0 0 0) $(voices fm 0 0 0 0 0 0 0 0) $(voices bd 0 0 0 0 0 0 0 0)"
# sync choices: voice 1 1/4, 2 1/16, 3 1/4T, 4 4/1, 5 1/32T, 6 1/1, 7 Off, 8 Man (face-r2 R1: 0 .. 13 as
# before, 14 .. 19 dotted, 20 Off, 21 Man)
SYNCV="$(voices sync 9 7 3 13 0 11 20 21)"
# the dotted values: voice 1 1/4D, 2 1/8D, 3 1/16D, 4 1/32D, 5 1/2D, 6 1/1D, 7 Off, 8 Man
SYNCD="$(voices sync 17 16 15 14 18 19 20 21)"
# every voice level to 0 at time $1: silence into the reverb while the engine keeps running
mute() { local v; for v in 1 2 3 4 5 6 7 8; do printf -- '--at %s lvl%d=0 ' "$1" "$v"; done; }

echo "== render"
# 0 the Param list of the export (names, defaults, ranges)
"$OUT/render" --params > "$OUT/params.txt"
# 1 init: the default state, twice (determinism: On's reset at load); the same with the display
#   buffers unbound (the writes must not change the audio)
$R "$OUT/init.wav" --seconds 10 --tap "$OUT/init.tap.wav" --state "$OUT/init.state.f32"
$R "$OUT/init2.wav" --seconds 10
$R "$OUT/init_nobuf.wav" --seconds 10 --nobuf
# 2 off: On = 0 from the start -> silent
$R "$OUT/off.wav" --seconds 1 --set on=0
# 3 retrig: Off at 1 s, On at 2 s -> 2 .. 3 s equals 0 .. 1 s exactly (port-decisions 4)
$R "$OUT/retrig.wav" --seconds 3 --at 1.0 on=0 --at 2.0 on=1
# 4 rhythm: sub-Hz to a few Hz FM; the tap shows the voices at full scale (normaliser floor 1e-30)
$R "$OUT/rhythm.wav" --seconds 20 $RHYTHM --tap "$OUT/rhythm.tap.wav"
# 5 tone: audio-rate FM; display buffers dumped, and the same render with them unbound
$R "$OUT/tone.wav" --seconds 6 $TONE --tap "$OUT/tone.tap.wav" --state "$OUT/tone.state.f32" --scope "$OUT/tone.scope.f32"
$R "$OUT/tone_nobuf.wav" --seconds 6 $TONE --nobuf
# 6 the development switches act: table modes 1 and 2, crossfades unclipped
$R "$OUT/tone_x1.wav" --seconds 6 $TONE --set xorder=1
$R "$OUT/tone_x2.wav" --seconds 6 $TONE --set xorder=2
$R "$OUT/tone_xf0.wav" --seconds 6 $TONE --set xfclip=0
# 7 extremes: every value at the top, curves x^4, shortest Damping, crossfades unclipped, X/Y in the
#   FM corner (factor 1.49: FM in the MHz range) and in the Freq Read corner (reads up to 40.5);
#   and everything at the bottom with the longest Damping
$R "$OUT/ext_hi.wav" --seconds 4 $ALL1 --set macx=0.7 --set macy=0.7 \
  --set power=0 --set alt=0 --set damping=2.302585 --set xfclip=0 --set outdb=0
$R "$OUT/ext_hi2.wav" --seconds 4 $ALL1 --set macx=0 --set macy=0 \
  --set power=0 --set alt=0 --set damping=2.302585 --set xfclip=0 --set outdb=0
$R "$OUT/ext_lo.wav" --seconds 4 $ALL0 \
  --set power=1 --set alt=1 --set damping=23025.85 --set outdb=0
# 7b DC blocker (port-decisions 3.9): ext_lo has a DC plateau; off keeps the original's behaviour;
#    switching mid-render stays finite
$R "$OUT/ext_lo_dc0.wav" --seconds 4 $ALL0 \
  --set power=1 --set alt=1 --set damping=23025.85 --set outdb=0 --set dcblock=0
$R "$OUT/dcswitch.wav" --seconds 4 --at 1.0 dcblock=0 --at 2.0 dcblock=1 --at 3.0 dcblock=0
# 8 jumps: values and X/Y change mid-render (ramps), Damping sweeps
$R "$OUT/jumps.wav" --seconds 6 $TONE --at 1.0 fm1=0 --at 1.0 macx=0.7 --at 1.0 macy=0.7 --at 2.0 bd2=1 --at 2.5 alt=0 \
  --at 3.0 macx=0 --at 3.0 macy=0 --at 3.5 damping=2.302585 --at 4.5 damping=23025.85 --at 5.0 lvl3=0
# 9 sample rates
$R "$OUT/init44.wav" --sr 44100 --seconds 4
$R "$OUT/init96.wav" --sr 96000 --seconds 4 --state "$OUT/init96.state.f32"

# 10 sync (port-decisions 9.1): the transport starts at 0.5 s on beat 0; two tempi; display buffers
#    unbound once more
$R "$OUT/sync120.wav" --seconds 10 $RHYTHM $SYNCV --bpm 120 --play 0.5 0 \
  --pulses "$OUT/sync120.pulses.txt" --state "$OUT/sync120.state.f32"
$R "$OUT/sync120_nobuf.wav" --seconds 10 $RHYTHM $SYNCV --bpm 120 --play 0.5 0 --nobuf
$R "$OUT/sync90.wav" --seconds 10 $RHYTHM $SYNCV --bpm 90 --play 0.5 0 --pulses "$OUT/sync90.pulses.txt"
$R "$OUT/sync120_lag1.wav" --seconds 10 $RHYTHM $SYNCV --bpm 120 --play 0.5 0 --lag 1 \
  --pulses "$OUT/sync120_lag1.pulses.txt"
$R "$OUT/sync120_44.wav" --sr 44100 --vs 256 --seconds 10 $RHYTHM $SYNCV --bpm 120 --play 0.5 0 \
  --pulses "$OUT/sync120_44.pulses.txt"
# 11 a jump of the song position at 3.2 s to beat 33.3 (in2 fresh, and one block late); a tempo change
$R "$OUT/syncjump.wav" --seconds 8 $RHYTHM $SYNCV --bpm 120 --play 0.5 0 --jump 3.2 33.3 \
  --pulses "$OUT/syncjump.pulses.txt"
$R "$OUT/syncjump_lag1.wav" --seconds 8 $RHYTHM $SYNCV --bpm 120 --play 0.5 0 --jump 3.2 33.3 --lag 1 \
  --pulses "$OUT/syncjump_lag1.pulses.txt"
$R "$OUT/synctempo.wav" --seconds 8 $RHYTHM $SYNCV --bpm 120 --play 0.5 0 --tempo 4.5 60 \
  --pulses "$OUT/synctempo.pulses.txt"
# 12 loops: 4 beats and 3 beats (voice 6 on 1/1 and voice 4 on 4/1 fire only at the wrap), fresh and late
$R "$OUT/syncloop4.wav" --seconds 8 $RHYTHM $SYNCV --bpm 120 --play 0.5 0 --loop 0 4 \
  --pulses "$OUT/syncloop4.pulses.txt"
$R "$OUT/syncloop3.wav" --seconds 8 $RHYTHM $SYNCV --bpm 120 --play 0.5 0 --loop 0 3 \
  --pulses "$OUT/syncloop3.pulses.txt"
$R "$OUT/syncloop3_lag1.wav" --seconds 8 $RHYTHM $SYNCV --bpm 120 --play 0.5 0 --loop 0 3 --lag 1 \
  --pulses "$OUT/syncloop3_lag1.pulses.txt"
# 13 stop at 2.11 s, inside a block (no pulses while stopped), restart at 3 s on beat 8; the same
#    with late messages
$R "$OUT/syncstop.wav" --seconds 5 $RHYTHM $SYNCV --bpm 120 --play 0.5 0 --stop 2.11 --play 3.0 8 \
  --pulses "$OUT/syncstop.pulses.txt"
$R "$OUT/syncstop_lag1.wav" --seconds 5 $RHYTHM $SYNCV --bpm 120 --play 0.5 0 --stop 2.11 --play 3.0 8 --lag 1 \
  --pulses "$OUT/syncstop_lag1.pulses.txt"
# 13b "playing" without a tempo: the song position stands still on beat 8 -> one pulse at the start, no more
$R "$OUT/syncfreeze.wav" --seconds 2 $RHYTHM $SYNCV --play 0.5 8 --pulses "$OUT/syncfreeze.pulses.txt"
# 13c in2 stands still for 300 blocks (0.8 beat at 120 BPM): the whole beats are counted from the
#     ramp's wraps; and a count-in: the transport starts two beats before the song's start
$R "$OUT/synchold.wav" --seconds 10 $RHYTHM $SYNCV --bpm 120 --play 0.5 0 --hold2 300 \
  --pulses "$OUT/synchold.pulses.txt"
$R "$OUT/syncneg.wav" --seconds 6 $RHYTHM $SYNCV --bpm 120 --play 0.5 -2 --pulses "$OUT/syncneg.pulses.txt"
# 14 Man: voices 1 and 8 on Man, voice 2 on 1/4 (transport stopped), voice 3 Off; counter changes
$R "$OUT/man.wav" --seconds 4 $RHYTHM --set sync1=21 --set sync8=21 --set sync2=9 \
  --at 1.0 trg8=1 --at 1.5 trg8=2 --at 2.0 trg1=7 --at 2.5 trg2=3 --at 3.0 trg3=1 --at 3.5 trg8=0 \
  --pulses "$OUT/man.pulses.txt" --state "$OUT/man.state.f32"
# 15 the pulse resets the oscillator: all levels 0 (the table stays 0: A = 1, F = the tempo-derived
#    value), voice 1 on 1/1 at 120 BPM with Sync Length x1/2 (0.243 Hz), Sync Phase 0.5 (the peak)
$R "$OUT/syncosc.wav" --seconds 9 $(voices lvl 0 0 0 0 0 0 0 0) --set sync1=11 --set synclen=4 --set syncphase=0.5 \
  --bpm 120 --play 0.5 0 --pulses "$OUT/syncosc.pulses.txt" --statelog "$OUT/syncosc.statelog.f32"
# 16 above 1 Hz the original's switch plays Par FM, which has no sync. xsyncfm (decision N8): 0 = the
#    original, no pulse resets Par FM (Sync Phase changes nothing); 1 = only Man pulses do (the device's
#    default since r5); 2 = every pulse does (R's pin; the face's Hard Sync on). Note values: all voices on
#    1/4 at 120 BPM (1.95 Hz)
SFM="$(voices sync 9 9 9 9 9 9 9 9) --bpm 120 --play 0.5 0"
$R "$OUT/sfm_a.wav" --seconds 4 $SFM --set xsyncfm=0
$R "$OUT/sfm_b.wav" --seconds 4 $SFM --set xsyncfm=0 --set syncphase=0.5
$R "$OUT/sfm_e.wav" --seconds 4 $SFM --set xsyncfm=1
$R "$OUT/sfm_f.wav" --seconds 4 $SFM --set xsyncfm=1 --set syncphase=0.5
$R "$OUT/sfm_c.wav" --seconds 4 $SFM
$R "$OUT/sfm_d.wav" --seconds 4 $SFM --set syncphase=0.5
#    Man: all voices on Man at the default FM (23 Hz), one trigger of voice 3 at 1 s
MFM="$(voices sync 21 21 21 21 21 21 21 21)"
$R "$OUT/mfm_0n.wav" --seconds 3 $MFM --set xsyncfm=0
$R "$OUT/mfm_0.wav" --seconds 3 $MFM --set xsyncfm=0 --at 1.0 trg3=1
$R "$OUT/mfm_1.wav" --seconds 3 $MFM --set xsyncfm=1 --at 1.0 trg3=1
$R "$OUT/mfm_2.wav" --seconds 3 $MFM --at 1.0 trg3=1
$R "$OUT/mfm_2p.wav" --seconds 3 $MFM --at 1.0 trg3=1 --set syncphase=0.5
# 17 X/Y (port-decisions 9.3): the factors at the centre (as a double and as Live's 32-bit float)
#    and at the four corners
$R "$OUT/xy_c32.wav" --seconds 1 --set macx=0.35354998707771301 --set macy=0.35354998707771301 --state "$OUT/xy_c32.state.f32"
$R "$OUT/xy_00.wav" --seconds 1 --set macx=0 --set macy=0 --state "$OUT/xy_00.state.f32"
$R "$OUT/xy_07.wav" --seconds 1 --set macx=0 --set macy=0.7 --state "$OUT/xy_07.state.f32"
$R "$OUT/xy_77.wav" --seconds 1 --set macx=0.7 --set macy=0.7 --state "$OUT/xy_77.state.f32"
$R "$OUT/xy_70.wav" --seconds 1 --set macx=0.7 --set macy=0 --state "$OUT/xy_70.state.f32"
$R "$OUT/xy_move.wav" --seconds 2 --at 1.0 macx=0 --at 1.0 macy=0 --statelog "$OUT/xy_move.statelog.f32"

# 18 Boost and reverb (docs/reverb.md). The tap is the reverb's output before the output normaliser.
#    a the defaults, twice (the modulation's random is seeded: the same after every reset); retrig
$RV "$OUT/rv_init.wav" --seconds 10 --tap "$OUT/rv_init.tap.wav"
$RV "$OUT/rv_init2.wav" --seconds 10
$RV "$OUT/rv_retrig.wav" --seconds 3 --at 1.0 on=0 --at 2.0 on=1
#      the reverb values of the smoke test of 2026-12-01 (Size 0, Decay 48, Mix 0.25), whose start
#      transient sat on the safety clip before the output ceiling (port-decisions 3.9)
$RV "$OUT/rv_shell0.wav" --seconds 5 --set rvsize=0 --set rvdecay=48 --set rvmix=0.25
#    b Mix 0 and Boost off with every reverb dial at an extreme: nothing leaks (equals init);
#      Mix 0 with Boost on: the Boost alone is heard
$R "$OUT/rv_dryext.wav" --seconds 10 --set rvsize=60 --set rvdecay=120 --set rvmod=2 --set rvlocut=30 --set rvhicut=30
$RV "$OUT/rv_boost.wav" --seconds 4 --set rvmix=0
#    c the tail: wet only, every voice level to 0 at 2 s; at the default decay and at the longest
$RV "$OUT/rv_tail.wav" --seconds 8 $TONE --set rvmix=1 $(mute 2.0) --tap "$OUT/rv_tail.tap.wav"
$RV "$OUT/rv_tail_long.wav" --seconds 8 $TONE --set rvmix=1 --set rvsize=24 --set rvdecay=120 --set rvmod=2 \
  $(mute 2.0) --tap "$OUT/rv_tail_long.tap.wav"
#    d extremes at 44.1, 48 and 96 kHz, wet only: (a) the engine's ext_hi into the smallest room with
#      the longest decay and full modulation, (b) tone into the largest room, longest decay, both cuts
#      at 30 dB, (c) the engine's DC plateau (ext_lo, DC blocker off) into the longest decay
for SR in 44100 48000 96000; do
  $RV "$OUT/rv_ext_a_$SR.wav" --sr $SR --seconds 4 $ALL1 --set macx=0.7 --set macy=0.7 --set power=0 --set alt=0 \
    --set damping=2.302585 --set xfclip=0 --set outdb=0 \
    --set rvmix=1 --set rvsize=-48 --set rvdecay=120 --set rvmod=2 --set rvlocut=0 --set rvhicut=0 \
    --tap "$OUT/rv_ext_a_$SR.tap.wav"
  $RV "$OUT/rv_ext_b_$SR.wav" --sr $SR --seconds 4 $TONE --set outdb=0 \
    --set rvmix=1 --set rvsize=60 --set rvdecay=120 --set rvmod=2 --set rvlocut=30 --set rvhicut=30 \
    --tap "$OUT/rv_ext_b_$SR.tap.wav"
  $RV "$OUT/rv_ext_c_$SR.wav" --sr $SR --seconds 4 $ALL0 --set power=1 --set alt=1 --set damping=23025.85 \
    --set outdb=0 --set dcblock=0 --set rvmix=1 --set rvsize=0 --set rvdecay=120 --set rvmod=0 --set rvhicut=0 \
    --tap "$OUT/rv_ext_c_$SR.tap.wav"
done
#    e the dials jump mid-render: Size across its range (the delay times glide over 100 ms), Decay,
#      Mod, Mix, the cuts, Boost
$RV "$OUT/rv_jumps.wav" --seconds 7 $TONE --set rvmix=1 --at 1.0 rvsize=-48 --at 1.5 rvsize=60 --at 2.0 rvdecay=120 \
  --at 2.5 rvsize=-48 --at 3.0 rvmod=2 --at 3.5 rvsize=24 --at 4.0 rvdecay=0 --at 4.5 rvmix=0 --at 5.0 rvmix=1 \
  --at 5.5 rvhicut=30 --at 5.5 rvlocut=30 --at 6.0 boost=0 --at 6.5 rvsize=60 --tap "$OUT/rv_jumps.tap.wav"
#    f cost: 60 s of tone at 48 kHz, wall-clock seconds (the engine before the reverb: 1.02 s on
#      the development machine, 2026-12-01; docs/reverb.md 11); and with the reverb switched off
/usr/bin/time -p $RV "$OUT/cpu_rv.wav" --seconds 60 $TONE 2> "$OUT/cpu_rv.time"
echo "cpu: 60 s render with the reverb: $(awk '/^real/ {print $2}' "$OUT/cpu_rv.time") s"
/usr/bin/time -p $RV "$OUT/cpu_rvoff.wav" --seconds 60 $TONE --set rvon=0 2> "$OUT/cpu_rvoff.time"
echo "cpu: 60 s render with rvon 0: $(awk '/^real/ {print $2}' "$OUT/cpu_rvoff.time") s"

# 19 dotted sync values (face-r2 R1, port-decisions 9.7): 1.5 x the straight length, at two tempi; a
#    jump and a loop of 3 beats; the tempo-derived FM value of 1/1D (voice 1, all levels 0, Sync Length
#    x1/2: 0.161 Hz, below the 1 Hz switch, so the syncable oscillator is heard and logged)
$R "$OUT/dot120.wav" --seconds 14 $RHYTHM $SYNCD --bpm 120 --play 0.5 0 --pulses "$OUT/dot120.pulses.txt"
$R "$OUT/dot90.wav" --seconds 14 $RHYTHM $SYNCD --bpm 90 --play 0.5 0 --pulses "$OUT/dot90.pulses.txt"
$R "$OUT/dot120_44.wav" --sr 44100 --vs 256 --seconds 14 $RHYTHM $SYNCD --bpm 120 --play 0.5 0 \
  --pulses "$OUT/dot120_44.pulses.txt"
$R "$OUT/dotjump.wav" --seconds 8 $RHYTHM $SYNCD --bpm 120 --play 0.5 0 --jump 3.2 33.3 \
  --pulses "$OUT/dotjump.pulses.txt"
$R "$OUT/dotloop3.wav" --seconds 8 $RHYTHM $SYNCD --bpm 120 --play 0.5 0 --loop 0 3 \
  --pulses "$OUT/dotloop3.pulses.txt"
$R "$OUT/dotosc.wav" --seconds 8 $(voices lvl 0 0 0 0 0 0 0 0) --set sync1=19 --set synclen=4 --set syncphase=0.5 \
  --bpm 120 --play 0.5 0 --pulses "$OUT/dotosc.pulses.txt" --statelog "$OUT/dotosc.statelog.f32"

# 20 the reverb switch rvon (port-decisions 9.7)
#    a off from the start: the rvmix 0 path (rv_boost) and, with Boost off, the dry engine (init)
$RV "$OUT/rv_off.wav" --seconds 4 --set rvon=0
$RV "$OUT/rv_off_b0.wav" --seconds 4 --set rvon=0 --set boost=0
#    b switched off at 2 s and on at 4 s, wet only with a long decay (the largest difference between the
#      two paths); references: on throughout, the rvmix 0 path, and off until 4 s
SW="--seconds 6 --set rvmix=1 --set rvdecay=60"
$RV "$OUT/rv_sw.wav" $SW --at 2.0 rvon=0 --at 4.0 rvon=1 --tap "$OUT/rv_sw.tap.wav"
$RV "$OUT/rv_sw_on.wav" $SW --tap "$OUT/rv_sw_on.tap.wav"
$RV "$OUT/rv_sw_dry.wav" $SW --set rvmix=0 --tap "$OUT/rv_sw_dry.tap.wav"
$RV "$OUT/rv_on4.wav" $SW --set rvon=0 --at 4.0 rvon=1 --tap "$OUT/rv_on4.tap.wav"
#      the same switch at the defaults (Mix 0.3)
$RV "$OUT/rv_sw03.wav" --seconds 6 --at 2.0 rvon=0 --at 4.0 rvon=1 --tap "$OUT/rv_sw03.tap.wav"
#    c Run's reset with the reverb off: Off at 1 s, On at 2 s repeats the first second exactly
$RV "$OUT/rv_retrig_off.wav" --seconds 3 --set rvon=0 --at 1.0 on=0 --at 2.0 on=1
#    d switch-on into the running engine (E7, Live round 6): rvon 0 -> 1 at 3 s against the reverb on
#      throughout (the steady state at the same times): defaults at Mix 1 and 0.6, and a loud dense input
#      (tone, Output 0 dB) at Mix 1
$RV "$OUT/rv_on1.wav" --seconds 5 --set rvmix=1 --set rvon=0 --at 3.0 rvon=1
$RV "$OUT/rv_on1_st.wav" --seconds 5 --set rvmix=1
$RV "$OUT/rv_on06.wav" --seconds 5 --set rvmix=0.6 --set rvon=0 --at 3.0 rvon=1
$RV "$OUT/rv_on06_st.wav" --seconds 5 --set rvmix=0.6
$RV "$OUT/rv_on1t.wav" --seconds 5 $TONE --set outdb=0 --set rvmix=1 --set rvon=0 --at 3.0 rvon=1
$RV "$OUT/rv_on1t_st.wav" --seconds 5 $TONE --set outdb=0 --set rvmix=1

# 21 face r3: AA (the voices at 2x, gen~ aa) and the L/R ring (check_aa.py)
#    a AA on: the default state, rhythm, tone (dry), the device's defaults with the reverb; at 96 kHz (the voices at 192 kHz); above 96 kHz AA does nothing
$R "$OUT/aa_init.wav" --seconds 10 --set aa=1
$R "$OUT/aa_rhythm.wav" --seconds 20 $RHYTHM --set aa=1
$R "$OUT/aa_tone.wav" --seconds 6 $TONE --set aa=1
$RV "$OUT/aa_rv.wav" --seconds 10 --set aa=1
$R "$OUT/aa_init96.wav" --sr 96000 --seconds 4 --set aa=1
$R "$OUT/init192.wav" --sr 192000 --seconds 2
$R "$OUT/aa_init192.wav" --sr 192000 --seconds 2 --set aa=1
#    b the switch: on at 2 s, off at 4 s (the voice sum dips over 10 ms, the rate changes at the bottom)
$R "$OUT/aa_sw.wav" --seconds 6 $TONE --at 2.0 aa=1 --at 4.0 aa=0 --tap "$OUT/aa_sw.tap.wav"
#    c the L/R ring with the shell's buffer sizes (tg.amxd: tgstate 49 frames, tgscope 4 channels): the same
#      sound, and the ring holds the output
$R "$OUT/tone_lr.wav" --seconds 6 $TONE --lr --state "$OUT/tone_lr.state.f32" --scope "$OUT/tone_lr.scope.f32"

# 22 r4 (user, Live 2026-12-01): AA 4x, Sync On, the FM glide off the grid (check_aa.py)
#    a AA 4x: the default state, rhythm, tone (dry), the defaults with the reverb; at 44.1 kHz; at 96 kHz 4x acts
#      as 2x (aa4_init96 = aa_init96); the device's defaults as shipped (AA 2x, no --set aa)
$R "$OUT/aa4_init.wav" --seconds 10 --set aa=2
$R "$OUT/aa4_rhythm.wav" --seconds 20 $RHYTHM --set aa=2
$R "$OUT/aa4_tone.wav" --seconds 6 $TONE --set aa=2
$RV "$OUT/aa4_rv.wav" --seconds 10 --set aa=2
$R "$OUT/aa4_init44.wav" --sr 44100 --seconds 4 --set aa=2
$R "$OUT/aa4_init96.wav" --sr 96000 --seconds 4 --set aa=2
$OUT/render "$OUT/def_rv.wav" --seconds 10
#    a2 load = Run's reset with AA on (Gemini's review: before the fix a load dipped the voices for 10 ms, a reset
#       did not): Off at 1 s, On at 2 s -> 2 .. 3 s equals 0 .. 1 s exactly; the shipped defaults (2x) and 4x
$OUT/render "$OUT/aa_retrig.wav" --seconds 3 --at 1.0 on=0 --at 2.0 on=1
$OUT/render "$OUT/aa4_retrig.wav" --seconds 3 --set aa=2 --at 1.0 on=0 --at 2.0 on=1
#    b the switch 2x -> 4x at 2 s, 4x -> Off at 4 s
$R "$OUT/aa4_sw.wav" --seconds 6 $TONE --set aa=1 --at 2.0 aa=2 --at 4.0 aa=0 --tap "$OUT/aa4_sw.tap.wav"
#    c Sync On off from the start = every note-value voice on Off (voice 8 on Man keeps its MIDI restarts)
$R "$OUT/syncon0.wav" --seconds 8 $RHYTHM $SYNCV --set syncon=0 --bpm 120 --play 0.5 0 --at 3.0 trg8=1 \
  --pulses "$OUT/syncon0.pulses.txt"
$R "$OUT/syncon0_ref.wav" --seconds 8 $RHYTHM $(voices sync 20 20 20 20 20 20 20 21) --bpm 120 --play 0.5 0 \
  --at 3.0 trg8=1 --pulses "$OUT/syncon0_ref.pulses.txt"
#    d Sync On off at 2 s, on at 4 s, every voice on 1/4 at 120 BPM (FM 1.95 Hz -> its own value, gliding); and
#      voice 1's menu from 1/1 to Off at 2 s with all levels 0 (the FM glide in the state log)
$R "$OUT/syncon_sw.wav" --seconds 6 $SFM --at 2.0 syncon=0 --at 4.0 syncon=1 --pulses "$OUT/syncon_sw.pulses.txt"
$R "$OUT/fmglide.wav" --seconds 4 $(voices lvl 0 0 0 0 0 0 0 0) --set sync1=11 --set fm1=0.8 --bpm 120 --play 0.5 0 \
  --at 2.0 sync1=20 --statelog "$OUT/fmglide.statelog.f32"
#    d2 r5 syncsoft (the declick of Par FM's resets): Hard Sync on (xsyncfm 2), tone on note values, at 0 (the hard
#       reset) and at the default (1 ms); and the default with xsyncfm 1 (Hard Sync off) = the same without syncsoft
#       (no Par FM reset on the grid, so nothing to declick)
SS="$TONE $(voices sync 9 8 7 9 8 7 3 20) --bpm 120 --play 0.5 0"
$OUT/render "$OUT/ss_hard0.wav" --seconds 8 $SS --set xsyncfm=2 --set syncsoft=0
$OUT/render "$OUT/ss_hard1.wav" --seconds 8 $SS --set xsyncfm=2
$OUT/render "$OUT/ss_grid1.wav" --seconds 8 $SS
$OUT/render "$OUT/ss_grid0.wav" --seconds 8 $SS --set syncsoft=0
#    e cost: 60 s of tone with the device's reverb at AA Off, 2x and 4x (wall-clock seconds)
for A_ in 0 1 2; do
  /usr/bin/time -p $OUT/render "$OUT/cpu_aa$A_.wav" --seconds 60 $TONE --set aa=$A_ 2> "$OUT/cpu_aa$A_.time"
  echo "cpu: 60 s render, AA step $A_: $(awk '/^real/ {print $2}' "$OUT/cpu_aa$A_.time") s"
done

# 23 the Levels' 20-ms ramps (user 2026-12-01, check_levels.py): every Level 0 -> 1 and 1 -> 0 at 1.0 s, tone, the tap
$R "$OUT/lv_up.wav" --seconds 2 $TONE $(voices lvl 0 0 0 0 0 0 0 0) \
  $(for v in 1 2 3 4 5 6 7 8; do printf -- '--at 1.0 lvl%d=1 ' "$v"; done) --tap "$OUT/lv_up.tap.wav"
$R "$OUT/lv_down.wav" --seconds 2 $TONE $(mute 1.0) --tap "$OUT/lv_down.tap.wav"

echo "== m4l-analyze"
cd "$ROOT/tools"
export UV_CACHE_DIR="${UV_CACHE_DIR:-$ROOT/.uv-cache}"
uv run m4l-analyze "$OUT"/{init,off,rhythm,tone,ext_hi,ext_hi2,ext_lo,ext_lo_dc0,dcswitch,jumps,init44,init96,sync120,syncjump,man}.wav
uv run m4l-analyze "$OUT"/{rv_init,rv_tail,rv_jumps,rv_ext_a_48000,rv_ext_b_48000,rv_ext_c_48000}.wav
uv run m4l-analyze "$OUT"/{dot120,dot90,rv_off,rv_sw,rv_sw03}.wav
uv run m4l-analyze --null "$OUT/init.wav" "$OUT/init2.wav"

echo "== checks"
REF=()
[ -d "$ROOT/build/tg/host-v01-ref" ] && REF=(--ref "$ROOT/build/tg/host-v01-ref")
[ -d "$ROOT/build/tg/host-r1-ref" ] && REF+=(--prev "$ROOT/build/tg/host-r1-ref")
uv run python "$HERE/check_renders.py" "$OUT" ${REF[@]+"${REF[@]}"}
# face r3: AA off = the r2 engine (build/tg/host-r2-ref: that engine's renders, kept before r3), AA on, L/R ring;
# r4: every r3 render (build/tg/host-r3-ref) equal sample for sample (AA Off and 2x unchanged), AA 4x, Sync On
PREV2=()
[ -d "$ROOT/build/tg/host-r2-ref" ] && PREV2=(--prev2 "$ROOT/build/tg/host-r2-ref")
[ -d "$ROOT/build/tg/host-r3-ref" ] && PREV2+=(--prev3 "$ROOT/build/tg/host-r3-ref")
uv run python "$HERE/check_aa.py" "$OUT" ${PREV2[@]+"${PREV2[@]}"}
# the Levels' ramps; with build/tg/host-r5-ref (the r5 engine's renders, kept before the ramps) every render with
# constant Levels must be equal sample for sample
PREV5=()
[ -d "$ROOT/build/tg/host-r5-ref" ] && PREV5=(--prev5 "$ROOT/build/tg/host-r5-ref")
uv run python "$HERE/check_levels.py" "$OUT" ${PREV5[@]+"${PREV5[@]}"}
