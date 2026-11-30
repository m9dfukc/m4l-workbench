# tg — engine interface (gen~ `tg`)

What the shell (`tg A.amxd`) and the displays need to know about `gen/tg.genexpr` → `tg.gendsp`:
Params, inlets, outlets, display buffers. The parameter names are the contract N2 of
`overnight-2026-12-01.md`; the decisions behind the behaviour are in `port-decisions.md` §9.

Evidence: **[measured: host]** = `gen/tg.genexpr` exported to C++ by standalone Max 9.2.1 and run
in the host test (`test/host/run.sh`, 2026-12-01, all checks passed; log
`build/tg/log/host-run.log`, local); **[code]** = as written, not exercised by that test;
**[hypothesis]** = how Max/Live objects behave around it, not yet run in Live; **[sourced]** = local
refpage. Nothing here has run in Live yet, and gencheck (green for Max 9.1.5 and 9.2.0) is a static
check: the first load in Max shows whether the gen~ compiles there.

## 1. The gen~ box

```
gen~ @gen tg @tgstate ---tgstate @tgscope ---tgscope      4 inlets, 4 outlets
buffer~ ---tgstate @samps 48 1
buffer~ ---tgscope @samps 2048 2
```

- Messages `<param> <value>` go to the **left inlet** (in1 also carries a signal there).
- The buffer attributes re-point the GenExpr `Buffer tgstate` / `Buffer tgscope` to the
  device-local `buffer~`s (the pattern of aliasing: `gen~ @gen aliasing @atab ---atab …`,
  `buffer~ ---atab @samps 1024 5`) [code there, hypothesis here until the first load]. Without the
  attributes the engine sounds the same and the displays stay empty (the default names are
  placeholders, `tg_tgstate_unbound` / `tg_tgscope_unbound`).
- The `buffer~`s must exist with these sizes; gen~ writes only inside the buffer's own frame and
  channel count (a smaller buffer shows less, nothing breaks).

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

Open in Live [hypothesis → check]: that `plugsync~` reports position and tempo while stopped and
before the first play; that its beat output and `plugphasor~` count the same beats (quarter notes)
in time signatures other than x/4 (if the ramp follows the denominator, the position is wrong
there: not guarded) and agree within half a beat (within 0.05 beat for the pulse at a start or a jump); how late in2 and in3 are at a start and at a loop wrap (the
engine tolerates two vectors); that `sig~` passes the position with its full fraction.

## 3. Outlets

| Outlet | Signal | Shell |
|---|---|---|
| **out1, out2** | stereo, after the safety stage (`fixnan` → `fixdenorm` → `clip ±1`) | → `plugout~` (and the meter) |
| **out3** | test tap: the voice sum (L + R)/2 before the output normaliser × the Output/On gain | unconnected |
| **out4** | test tap: the sync pulses of this sample as a bit mask, Σ 2^(voice−1) (0 … 255) | unconnected |

## 4. Params

Sent as `<name> <value>` to gen~'s left inlet. "Voice k" = k = 1 … 8.

| Param | Range | Default | Meaning |
|---|---|---|---|
| `fr1..8` | 0 … 1 | 0.5 | Freq Read: channel 1, where voice k reads f in the table |
| `ar1..8` | 0 … 1 | 0.5 | Amp Read: channel 2, where voice k reads a |
| `fm1..8` | 0 … 1 | 0.5 | FM: channel 3, the voice's FM frequency (free; replaced by the tempo-derived value on a note value) |
| `bd1..8` | 0 … 1 | 0.5 | Band: channel 4, the voice's band-pass pitch |
| `lvl1..8` | 0 … 1 | 1 | Level |
| `sync1..8` | integer 0 … 15 | 14 | 0 … 13 = 1/32T 1/16T 1/8T 1/4T 1/2T 1/1T 1/32 1/16 1/8 1/4 1/2 1/1 2/1 4/1, 14 = Off, 15 = Man (rounded to the nearest integer) |
| `synclen` | integer 0 … 6 | 3 | Sync Length ×8 ×4 ×2 ×1 ×½ ×¼ ×⅛: scales the tempo-derived FM value of every note-value voice (not the pulse rate) |
| `syncphase` | −1 … 1 | 0 | Sync Phase: the phase a sync pulse resets the oscillator to (−1 … 1 = one full cycle, 0 = the rising zero crossing, 0.5 = the peak). It does not move the pulses in time |
| `trg1..8` | 0 … 65535 | 0 | trigger counter of voice k: **any change of the value** fires that voice's sync pulse if the voice is on Man (`synck` = 15). The shell counts up (wrapping to 0 is a change too); the value itself means nothing. One pulse per change, on the first sample after the message |
| `macx`, `macy` | 0 … 0.7 | 0.35355 | Macro X / Y: scale the four channels by the corner law (`port-decisions.md` §9.3), each change as a 100 ms ramp; at the centre (within 10⁻⁶, so Live's 32-bit 0.35355 counts) every factor is exactly 1. Corners: (0, 0) Freq Read × 1.5, (0, 0.7) Amp Read × 1.49, (0.7, 0.7) FM × 1.49, (0.7, 0) Band × 1.49; the opposite channel falls to about 0.5 |
| `power` | 0 … 1 | 0.504 | FM Curve |
| `alt` | 0 … 1 | 0.504 | Read Curve |
| `damping` | 2.302585 … 23025.85 | 2302.585 | Damping: the voice normaliser's time to −20 dB, ms |
| `outdb` | −48 … 0 | −6 | Output, dB |
| `on` | 0 / 1 | 1 | Run; its rising edge resets the engine |
| `dcblock` | 0 / 1 | 1 | DC Block |
| `xorder` | 0 / 1 / 2 | 0 | development: the table step's order (not on the face) |
| `xfclip` | 0 / 1 | 1 | development: crossfades clip X (not on the face) |
| `xsyncfm` | 0 / 1 / 2 | 2 | development (not on the face; overnight decision N8): what a sync pulse resets besides the slow, syncable oscillator (which sounds while the voice's FM value is ≤ 1 Hz). 0 = nothing more, as the original; 1 = a pulse of a voice on Man (Trig, MIDI) also resets the fast oscillator; 2 = every pulse resets both, so sync and triggers are heard at any FM value (`port-decisions.md` §9.1) |

Gone: `mult1..4` (replaced by `macx`, `macy`). Not in the engine yet: the reverb Params
(`rvsize`, `rvdecay`, `rvmod`, `rvmix`, `rvlocut`, `rvhicut`); gen~ ignores messages for them until
the reverb port adds them ("gen~: no such attribute" may show in the Max console [hypothesis]).

## 5. Display buffers

gen~ writes both; scripts only read. A `buffer~` stores 32-bit floats.

### 5.1 `tgstate` — `buffer~ ---tgstate @samps 48 1` (1 channel, 48 frames)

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

### 5.2 `tgscope` — `buffer~ ---tgscope @samps 2048 2` (2 channels, ring of 2048 frames)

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
