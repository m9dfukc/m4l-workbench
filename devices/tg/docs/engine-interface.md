# tg — engine interface (gen~ `tg`)

What the shell (`tg.amxd`, *Tangled Geometry*; `tg A.amxd` until 2026-12-01) and the displays need to know about `gen/tg.genexpr` → `tg.gendsp`:
Params, inlets, outlets, display buffers, the reverb's memory and how the `.gendsp` is built (§6). The parameter names are the contract N2 of
`overnight-2026-12-01.md`, extended by R1 of `face-r2-2026-12-01.md` (22 Sync choices, `rvon`), S6 of `face-r3-2026-12-01.md` (`aa`)
and F5, F6, F10 of `face-r4-2026-12-01.md` (r4: `syncon`, `aa` in three steps; r5: `xsyncfm` default 1,
`syncsoft`); the decisions behind the behaviour are in `port-decisions.md` §5 and §9 (§9.7 for R1).

Evidence: **[measured: host]** = `gen/tg.genexpr` exported to C++ by standalone Max 9.2.1 and run
in the host test (`test/host/run.sh`, 2026-12-01, all checks passed; log
`build/tg/log/host-run.log`, local; since face-r2: 129 checks, among them every earlier render equal
sample for sample to the engine before R1, `build/tg/host-r1-ref/`; after the fix E7 of the switch-on
burst: 132 checks; r4 / r5: `build/tg/log/host-run-r4.log`, `host-run-r5.log`, the earlier scenarios
equal sample for sample but the five r3 renders with AA on from the start, `face-r4-2026-12-01.md` Tests); **[code]** = as written, not exercised by that test;
**[hypothesis]** = how Max/Live objects behave around it, not yet checked in Live; **[sourced]** = local
refpage; **[measured: Live]** = the Live harness of 2026-12-01 (`live-test-2026-12-01.md`): `tg A.amxd`
(now `tg.amxd`) in Live 12.4.16 on its bundled Max 9.1.5, ten loads, silent takes, no clicks. There the gen~ with the
inlined reverb compiled and ran with a clean console, the buffer attributes bound (the displays drew live
state), and synced voices sat on Live's grid (§2). That was the engine before face-r2. The R1 engine
(22 Sync choices, `rvon`) ran in Live 12.4.16 on the standalone Max 9.2.1 in round 6
(`live-test-2026-12-01.md` "Round 6 — face r2", evidence `build/tg/live/16-r2/`): clean console, a
healthy default take, dotted resets on Live's grid, `rvon` through the LOM (§4); the fix E7 came after
that round. The user has heard the r3 engine in Live (`face-r4-2026-12-01.md`); for the r4 / r5 engine that
file lists Live as "not yet".

## 1. The gen~ box

```
gen~ @gen tg @tgstate ---tgstate @tgscope ---tgscope      4 inlets, 4 outlets
buffer~ ---tgstate @samps 49 1
buffer~ ---tgscope @samps 2048 4
```

(r3: 49 frames and 4 channels make room for the L/R ring, §5; a 48-frame / 2-channel pair, the size
before r3, still works without it.)

- Messages `<param> <value>` go to the **left inlet** (in1 also carries a signal there).
- The buffer attributes re-point the GenExpr `Buffer tgstate` / `Buffer tgscope` to the
  device-local `buffer~`s (the pattern of aliasing: `gen~ @gen aliasing @atab ---atab …`,
  `buffer~ ---atab @samps 1024 5`) [measured: Live: both displays draw the engine's live state,
  `live-test-2026-12-01.md` §2.5]. Without the
  attributes the engine sounds the same and the displays stay empty (the default names are
  placeholders, `tg_tgstate_unbound` / `tg_tgscope_unbound`).
- The `buffer~`s must exist with these sizes; gen~ writes only inside the buffer's own frame and
  channel count (a smaller buffer shows less, nothing breaks).
- `tg.gendsp` is the only DSP file the shell needs: the reverb library is written into it (§6).

## 2. Inlets (tempo and transport)

All four are **signals**. `plugphasor~` is a signal source; the three `plugsync~` values are
messages and pass a `sig~` each.

| Inlet | Signal | Source in the shell | Used for |
|---|---|---|---|
| **in1** | beat ramp, 0 → 1 per quarter note, sample-synchronous with Live; 0 while the transport is stopped | `plugphasor~` outlet 0 (signal) [sourced: `msp-ref/plugphasor~.maxref.xml`] | the fraction of the song position (sample-accurate) |
| **in2** | song position in beats (quarter notes from the song start, with fraction) | `plugsync~` outlet 6 (the "7th outlet", float "Ticks (1 PPQ)") → `sig~` | the whole beats of the song position; a jump or loop is seen here |
| **in3** | transport state, 1 = playing, 0 = stopped | `plugsync~` outlet 0 (int) → `sig~` | pulses only while playing |
| **in4** | tempo as **samples per beat** | `plugsync~` outlet 5 (the "6th outlet", float) → `sig~` | the tempo-derived FM value; ≤ 1 (nothing received yet) = 120 BPM |

[sourced: `msp-ref/plugsync~.maxref.xml`: 9 outlets, "Output from plugsync~ is continuous when the
scheduler is running"; outlet types as in aliasing's shell: `int int int float list float float int int`]

Wiring, exactly:

```
plugphasor~                       → gen~ inlet 0   (together with the parameter messages)
plugsync~ outlet 6 → sig~         → gen~ inlet 1
plugsync~ outlet 0 → sig~         → gen~ inlet 2
plugsync~ outlet 5 → sig~         → gen~ inlet 3
```

No `change`, no `prepend`: `sig~` takes the int and float messages as they come. One `plugsync~`
serves all three. Nothing else is needed (no `transport`, no locked `phasor~`).

How the engine combines them [measured: host, with the harness playing Live: tempi 120 and 90 BPM,
48 and 44.1 kHz, vector 64 and 256, start, stop, jump, loops of 4 and 3 beats, a tempo change, a count-in from beat −2, in2 standing
still for 0.8 beat, and the main cases again with in2 … in4 arriving one vector late]:

- Song position `pos = round(in2 − in1) + in1` beats: the whole beats come from the message-rate
  value, the fraction from the signal ramp, so `pos` is sample-accurate and in2 may lag by up to
  half a beat without harm. While in2 brings no new value the whole beats are counted on from the
  ramp's wraps, so `plugsync~` may report as rarely as it likes; negative positions (a count-in)
  work the same way.
- A voice on a note value fires its sync pulse on the sample where `pos` crosses a multiple of the
  note's length (in beats: 1/4 = 1). After a **jump or loop** (`pos` moves backwards or by more
  than 1/8 beat in one sample) the grid is simply the new position's: the next pulses fall on the
  note grid of the new place. The jump itself fires a pulse only if it lands on a grid point
  (within two signal vectors after it, and only if in2 agrees with the position within 0.05 beat),
  as a loop's wrap to its start or a start from a bar line does. Late messages delay such a pulse
  by up to two vectors; pulses in normal running are sample-exact (±1 sample in the test).
- **Transport stopped** (`in3 < 0.5`): no pulses; note-value voices keep running at their
  tempo-derived FM value (the tempo still comes from in4). Voices on Man fire from `trg1..8`
  whether the transport runs or not.
- Tempo: `BPM = 60 · samplerate / in4`, clamped to 20 … 999; unsmoothed (as the original).

Answered in Live [measured: Live, `live-test-2026-12-01.md` §2.4, 120 BPM, 48 kHz]: with the
transport running, a voice on 1/4 resets one sample after every beat (15 of 15 periods) and a 1/16
voice holds its period; in **6/8 and 3/2** `plugphasor~` and `plugsync~` count quarter notes as in 4/4
(the reset sits one sample after every quarter), so the position is right there.

Still open in Live [hypothesis → check]: that `plugsync~` reports position and tempo while stopped and
before the first play; other time signatures; that the beat output and `plugphasor~` agree within 0.05
beat for the pulse at a start or a jump; how late in2 and in3 are at a start and at a loop wrap (the
engine tolerates two vectors); that `sig~` passes the position with its full fraction; a count-in
(negative positions).

## 3. Outlets

| Outlet | Signal | Shell |
|---|---|---|
| **out1, out2** | stereo, after the output ceiling (identity below ±0.96, then a knee that stays below ±1; `port-decisions.md` §3.9) and the safety stage (`fixnan` → `fixdenorm` → `clip ±1`) | → `plugout~` (and the meter) |
| **out3** | test tap: the output normaliser's input (L + R)/2 × the Output/On gain, i.e. the voice sum after Boost and reverb (with `rvmix` 0 and `boost` 0 the voice sum itself; with `rvon` 0 the voice sum after Boost alone) | unconnected |
| **out4** | test tap: the sync pulses of this sample as a bit mask, Σ 2^(voice−1) (0 … 255) | unconnected |

## 4. Params

Sent as `<name> <value>` to gen~'s left inlet. "Voice k" = k = 1 … 8.

| Param | Range | Default | Meaning |
|---|---|---|---|
| `fr1..8` | 0 … 1 | 0.5 | Freq Read: channel 1, where voice k reads f in the table |
| `ar1..8` | 0 … 1 | 0.5 | Amp Read: channel 2, where voice k reads a |
| `fm1..8` | 0 … 1 | 0.5 | FM: channel 3, the voice's FM frequency (free; replaced by the tempo-derived value on a note value) |
| `bd1..8` | 0 … 1 | 0.5 | Band: channel 4, the voice's band-pass pitch |
| `lvl1..8` | 0 … 1 | 1 | Level; since 2026-12-01 (user) through a 20-ms linear ramp per voice (`lramp` on `lsm`, host rate), set at once by a reset (load, Run), so constant Levels render as before bit for bit [measured: host test, `check_levels.py`, `build/tg/log/host-run-r6.log`] |
| `sync1..8` | integer 0 … 21 | 20 | 0 … 13 = 1/32T 1/16T 1/8T 1/4T 1/2T 1/1T 1/32 1/16 1/8 1/4 1/2 1/1 2/1 4/1, **14 … 19 = 1/32D 1/16D 1/8D 1/4D 1/2D 1/1D** (dotted: pulses every 1.5 × the straight length, the tempo-derived FM value from 2/3 of the straight value's pulses per beat), **20 = Off, 21 = Man** (rounded to the nearest integer). Until face-r2 (R1) the range was 0 … 15 with 14 = Off, 15 = Man: stored values 14 / 15 must become 20 / 21 [measured: host: dotted periods = 1.5 × the straight value within ±1 sample at 120 and 90 BPM, 48 and 44.1 kHz, after a jump and in a 3-beat loop; the FM value of 1/1D (`dotosc`); Off and Man at 20 / 21] |
| `synclen` | integer 0 … 6 | 3 | Sync Length ×8 ×4 ×2 ×1 ×½ ×¼ ×⅛: scales the tempo-derived FM value of every note-value voice (not the pulse rate) |
| `syncphase` | −1 … 1 | 0 | Sync Phase: the phase a sync pulse resets the oscillator to (−1 … 1 = one full cycle, 0 = the rising zero crossing, 0.5 = the peak). It does not move the pulses in time |
| `trg1..8` | 0 … 65535 | 0 | trigger counter of voice k: **any change of the value** fires that voice's sync pulse if the voice is on Man (`synck` = 21; a voice on Off, 20, ignores it). The shell counts up (wrapping to 0 is a change too); the value itself means nothing. One pulse per change, on the first sample after the message |
| `macx`, `macy` | 0 … 0.7 | 0.35355 | Macro X / Y: scale the four channels by the corner law (`port-decisions.md` §9.3), each change as a 100 ms ramp; at the centre (within 10⁻⁶, so Live's 32-bit 0.35355 counts) every factor is exactly 1. Corners: (0, 0) Freq Read × 1.5, (0, 0.7) Amp Read × 1.49, (0.7, 0.7) FM × 1.49, (0.7, 0) Band × 1.49; the opposite channel falls to about 0.5 |
| `power` | 0 … 1 | 0.504 | FM Curve |
| `alt` | 0 … 1 | 0.504 | Read Curve |
| `damping` | 2.302585 … 23025.85 | 2302.585 | Damping: the voice normaliser's time to −20 dB, ms |
| `outdb` | −48 … 0 | −6 | Output, dB |
| `on` | 0 / 1 | 1 | Run; its rising edge resets the engine. Off the face since r3 (AA took Run's place): a development Param that stays at 1 |
| `aa` | 0 / 1 / 2 | **1** | AA (face-r3 S6; three steps since face-r4 F6): **0 Off; 1 = 2×** (r3's On): steps A–C at 2 × the rate (`esr = 2 sr`), the voice sums through a 47-tap half-band FIR (Blackman-Harris) back to the host rate; **2 = 4×**: steps A–C at 4 × the rate (`esr = 4 sr`), the voice sums through a 23-tap half-band stage (Blackman-Harris; ring `qbf` 32 × 2, taps `qbc`) after every second sub-step into the 2× stage's ring, then the 47-tap stage as at 2×. Pulses, transport, X/Y, Boost, reverb, output stage stay at the host rate. 4× up to 48 kHz (above it acts as 2×), 2× up to 96 kHz, no effect above 96 kHz. A switch dips the voice sum to 0 over 10 ms, changes the rate at the bottom (the FIR rings cleared), and ramps it back over 10 ms; the voices keep their state; a reset (load or Run) sets the rate at once, without the dip (r4: before, a load with AA on dipped). Default 2× since r4 (the user: "AA should be on by default"; r3: 0) [measured: host, `check_aa.py`: aa 0 = the r2 engine, 118 / 118 renders equal sample for sample; Off and 2× are r3's engine bit for bit, 118 / 118 r3 renders equal; 2× and 4× finite; at 192 kHz aa 1 = aa 0; at 96 kHz 4× = 2×; the dip reaches 0 after 10 ms; load = Run's reset at 2× and 4×; `face-r4-2026-12-01.md`] |
| `syncon` | 0 / 1 | 1 | Sync On (face-r4 F5; the face's power glyph above Sync Length): 0 = every voice on a note value runs as on Off (`isnote = (sc < 19.5) * (syncon > 0.5)`: no grid pulses, FMOut the voice's own FM); Man keeps its MIDI pulses. **Every voice, since r4:** FMOut leaves the tempo value with a 500-ms glide, by Sync On or by its own menu (the FM smoother `sm` slot 8 holds the tempo value while on the grid, reset every sample; r3 jumped) [measured: host, syncon 0 = the voices on Off sample for sample; the glide itself [code]] |
| `dcblock` | 0 / 1 | 1 | DC Block |
| `rvsize` | −48 … 60 | 12 | Reverb Size: +12 doubles every delay time (12: 27 … 65 ms); a change glides over 100 ms and bends the pitch of the tail |
| `rvdecay` | 0 … 120 | 36 | Reverb Decay: +12 doubles the decay time; about 2.5 s at 36, about 2.6 × `122 ms · 2^(Decay/12)` (`reverb.md` §11) |
| `rvmod` | 0 … 2 | 0.5 | Reverb Mod (the original's Daub): delay-time modulation, depth in ms and rate `0.5 · Mod` Hz |
| `rvmix` | 0 … 1 | 0.3 | Reverb Mix: 0 dry … 1 wet, sine law, 100 ms ramp (the shell's dial shows %, × 0.01) |
| `rvlocut` | 0 … 30 | 0 | Reverb Lo Cut: dB per pass of the loop below 262 Hz |
| `rvhicut` | 0 … 30 | 6 | Reverb Hi Cut: dB per pass above 2.1 kHz / 5.3 kHz (the two halves of the loop) |
| `rvon` | 0 / 1 | 1 | Reverb on/off (face-r2 R1). 0: a **30 ms** linear crossfade from the reverb's output to the dry path (the `rvmix` 0 path: the voice sum after Boost), then the reverb stops: its tail is cut and it costs nothing. 1 again: the reverb restarts **empty** (as after Run), its **input** (the voice sum) fades in over **50 ms** (smoothstep) so the empty reverb fills up from silence, and the output crossfades over 30 ms, with the dry path making up the reverb's dry share until the input fade is done; switched back on within the 30 ms fade-out it simply continues. Run's reset sets both to their targets without a fade [measured: host: rvon 0 = the rvmix 0 path sample for sample; the off fade is 30.0 ms and adds no step (largest step and second difference ≤ 0.96 × those of the signal around it; a hard switch: 134 ×); a switch-on equals a reverb that never ran; a switch-on at Mix 1 / 0.6 into the running engine has the high band (> 4 kHz) of a reverb that was on throughout within +2.0 dB in every 0.1 s window (before E7: +28 / +23 dB, a bright burst of about 0.5 s, Live round 6); 60 s of tone render in 1.16 s with rvon 0 against 1.51 s with 1] |
| `boost` | 0 / 1 | 1 | development (not on the face): the original's Boost before the reverb, two +9 dB shelves (500 Hz, 2 kHz); 0 = off. A/B item (`reverb.md` §12). Independent of `rvon`: with `rvon` 0 the Boost still acts (a copy of it runs in the dry path) [measured: host: rvon 0 with boost 0 = the dry engine] |
| `xorder` | 0 / 1 / 2 | 0 | development: the table step's order (not on the face) |
| `xfclip` | 0 / 1 | 1 | development: crossfades clip X (not on the face) |
| `xsyncfm` | 0 / 1 / 2 | **1** | What a sync pulse resets besides the slow, syncable oscillator Par Sync (which sounds while the voice's FM value is ≤ 1 Hz). 0 = nothing more, as the original; **1** = a pulse of a voice on Man (MIDI; in tg B also Trig) also resets the fast oscillator Par FM, a note-value pulse does not, so grid pulses act as in the original (no click) and Man triggers are heard at any FM value; 2 = every pulse resets both, so sync is heard at any FM value (with a click, softened by `syncsoft`). Driven by the face's **Hard Sync** (Off / On → 1 / 2 through `+ 1.`); 0 stays a development value. **r5 (face-r4 F10, user by ear):** default 1; until r4 a development Param with default 2 (overnight decision N8, `port-decisions.md` §9.1). With 2 the high-frequency energy in the 3 ms after a pulse rose +10 … +12.5 dB (clicks) [measured: renders `build/tg/listen/xsyncfm/`, local]; Gemini: with 0 a Man trigger above 1 Hz is silent [measured: host `sfm`, `mfm`: with 0 neither Sync Phase nor a trigger changes a sample above 1 Hz; with 1 only the Man trigger does; with 2 both do] |
| `syncsoft` | 0 … 5 ms | **1** | development (not on the face; r5, face-r4 F10): Puckette's switch-and-ramp for the resets of **Par FM** (the fast oscillator; reset by Man triggers, and by every pulse with Hard Sync on). The phase still jumps on the pulse's sample; the jump (the value it would have had minus the reset value) is added to the output and decays with this time constant (`ssk = exp(-1 / (ms · esr))` per voice-rate sample; vs ch 21, `fixdenorm`, capped at ±2). Par Sync stays hard. 0 = the hard reset bit for bit. Default 1 ms (user by ear of 0 / 0.5 / 1 / 3 ms) [measured: host, Hard Sync on: the click after a pulse +10.2 → +1.2 dB; Hard Sync off: no change on the grid, sample for sample] |

Gone: `mult1..4` (replaced by `macx`, `macy`).

The reverb sits between the voice sum and the output normaliser: voice sum → Boost → reverb → stereo
normaliser → saturator → DC blocker → Output (`reverb.md` §10). It runs whenever the engine runs and
`rvon` is 1, also at `rvmix` 0 (as the original); `rvon` 0 crossfades to the Boost alone and stops it
(above). Run off fades the output in 20 ms and with it the tail, and
Run's rising edge restarts the reverb empty, so a restart repeats exactly. With `rvmix` 0 and
`boost` 0 the engine's output equals the engine before the reverb sample for sample [measured:
host, 13 renders against the v0.1 references, and the same with every reverb dial at an extreme].

## 5. Display buffers

gen~ writes both; scripts only read. A `buffer~` stores 32-bit floats.

**r3:** the shell (`tg.amxd`) sizes both buffers for the L/R ring: `buffer~ ---tgstate @samps 49 1`, `buffer~
---tgscope @samps 2048 4`. The engine writes the L/R ring only when they have that room
(`channels(tgscope) > 3`, `dim(tgstate) > 48`), so a 48-frame / 2-channel pair works as before
[measured: host: a render with the larger buffers equals one without].

### 5.1 `tgstate` — `buffer~ ---tgstate @samps 49 1` (1 channel, 49 frames; before r3: 48)

Unchanged by face-r2 (R1): the sync choice and `rvon` are not in it.

Written **every 64 samples** (750 Hz at 48 kHz; all frames in the same sample), also while Run is
off (the voice frames then keep their last values; the factors, the tempo and the transport stay
live) [code; the host test reads the frames only with Run on].

| Frames | Content |
|---|---|
| 0 – 7 | raw oscillator of voice 1 … 8 (the syncable oscillator's output, amplitude × parabola, about −1 … 1) |
| 8 – 15 | table slots 0 … 7 = the outputs of voice 1 … 8 (−1 … 1) |
| 16 – 23 | `frx` of voice 1 … 8: the smoothed freq read position, in slots (0 … 8 at factor 1; beyond 7 the voice decouples) |
| 24 – 31 | `arx` of voice 1 … 8: the smoothed amp read position |
| 32 – 35 | the four X/Y factors, in the channel order **Freq Read, Amp Read, FM, Band** (channels 1 … 4; the face's tab order is FM · Freq · Amp · Band) |
| 36 – 43 | sync-reset counter of voice 1 … 8: +1 on every sync pulse of that voice (note value or Man), wraps to 0 after 65535; **not** cleared by an engine reset (Run), so a display that flashes on a change never flashes on Run. It counts only while Run is on |
| 44 | the scope ring's write index: the frame of `tgscope` that the next write starts at (a multiple of 8, 0 … 2040) |
| 45 | the scope's write interval D in samples (§5.2) |
| 46 | the tempo the engine uses, BPM |
| 47 | transport playing (0 / 1) |
| 48 | **r3** (49 frames only): the L/R ring's write index (the frame of `tgscope` channels 2, 3 the next write goes to, 0 … 2047) |

### 5.2 `tgscope` — `buffer~ ---tgscope @samps 2048 4` (4 channels, ring of 2048 frames; before r3: 2)

**r3, channels 2 and 3 (4-channel buffer only):** the L/R ring: every `lrd` samples (2 at 48 kHz,
`round(2 sr / 48000)`, at least 1) the output's L and R as they leave the safety stage, one frame each,
the index wrapping at 2048 (about 85 ms at 48 kHz); also while Off. The scope's L/R view draws the
newest 480 frames (20 ms) [measured: host: the ring's newest 200 frames are the output every 2 samples,
exactly].

Every **D samples** gen~ writes 8 frames at the write index w (then w = (w + 8) mod 2048): frame
w + v carries voice v + 1 (so frame n belongs to voice n mod 8 + 1): **channel 0 = f** (the freq
read, the scope's x), **channel 1 = a** (the amp read, the scope's y), both as read from the table
(−1 … 1). The newest point of voice v + 1 is at frame `(w − 8 + v) mod 2048`, older ones 8 frames
back each; the ring holds 256 points per voice.

D = `round(16 · samplerate / 48000)`, at least 1 (the constant `SCOPE_D48 = 16` in
`tg.genexpr`): 3000 points per voice and second at any sample rate, so the ring spans 85 ms (two
and a half display frames at 30 fps; the display draws the points written since its last frame,
found through frame 44 of `tgstate`). Check 16 (`gui.md` §10) decides whether 16 stays. The ring is
written only while Run is on (and during its fade-out); the write index survives an engine reset.
[measured: host: D = 16 at 48 kHz, 32 at 96 kHz; renders with the buffers bound and unbound are
equal sample for sample]

## 6. The reverb's memory and how `tg.gendsp` is built

**Memory.** The reverb library (`gen/lib/tg_reverb.genexpr`) keeps nothing itself; the engine
declares two `Data` and hands them to it:

| `Data` | Size | Content |
|---|---|---|
| `rvbuf` | 200 000 frames × 8 channels of 64-bit floats = **12.8 MB** per device instance | the eight delay rings (three allpasses and the loop delay per half): 1.04 s each at 192 kHz, 2.08 s at 96 kHz; the longest delay is 1.04 s (Size 60 with full Mod) |
| `rvst` | 64 frames × 1 channel | the reverb's state: 11 ramps, write index, modulation, filter states, the right output (layout in the library's header) |

They are inside the gen~ (no `buffer~` in the shell, nothing to bind). The rings are not cleared at a
reset; a counter makes every sample older than the reset read as 0, so Run costs nothing extra.
Cost [measured: host, 2026-12-01, development machine]: 60 s of sound at 48 kHz render in 1.42 s
with the reverb and in 1.02 s without it (the engine before the reverb): the reverb adds about 0.7 %
of one core, the whole engine takes 2.4 %; at 96 kHz 2.88 s against 2.10 s. With `rvon` 0 the reverb is
skipped (the C++ export keeps it inside `if (rvrun)`): 1.15 s against 1.50 s with it on, in the face-r2
host run [measured: host, `build/tg/log/host-run.log`].

**Build.** `gen/tg.genexpr` starts with `require("tg_reverb");`. Max would look for
`tg_reverb.genexpr` on its search path whenever the gen~ compiles, so the device folder, a frozen
device and the C++ export would each need the library file. Instead `tools/check.sh` (step 2) calls
`tools/gen_inline.py`, which replaces the `require` line by the text of `gen/lib/tg_reverb.genexpr`
between two marker comments and puts a header comment naming both sources on top; that text becomes
`tg.gendsp`. So `tg.gendsp` is self-contained: a plain clone loads, the shell's project lists one
DSP file, `tools/gen-export.sh` copies one file. gencheck runs three times for both Max versions: on
`gen/tg.genexpr` (with the library found through `require`), on the library alone and on the inlined
text. The `.genexpr` files stay the sources of truth; a `.genexpr` without `require` goes into its
`.gendsp` unchanged (aliasing's output is byte-identical). A library must not `require` another one
(nested `require` fails on Max 9.1.x; `gen_inline.py` refuses it). [measured: host: Max 9.2.1
compiled and exported the inlined `tg.gendsp`] [measured: Live: Live's bundled Max 9.1.5 compiled and
ran it with a clean console, `live-test-2026-12-01.md` §2]
