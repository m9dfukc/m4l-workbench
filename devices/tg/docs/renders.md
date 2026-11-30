# tg — reference renders and probes (v0.1)

`reaktor-port` step 4. The plan for what the user measures and records in Reaktor; Claude generates
the test inputs, checks the takes and fills in "Results". Everything recorded is local only:
`devices/tg/reference/renders/` (gitignored), test inputs in `reference/renders/inputs/`, the test
ensembles as the user's own scratch files in `reference/reaktor/learning/` (gitignored).

**What v0.1 needs** (`port-decisions.md`, round 3 Q9): the readouts N1–N4 and the module renders
M1–M5, which settle the open points of the port decisions (**M1 first**: it fixes the table mode),
then the instrument renders R1–R3 for the statistical A/B. M6 is optional.

| Open point (`port-decisions.md`) | Settled by |
|---|---|
| Table step: does a read see this sample's writes, and does it depend on the voice (§2, `xorder`) | M1 |
| Crossfade X outside 0 … 1 (§3.4, `xfclip`) | N1 |
| Switch at exactly FMOut = 1 (§3.5) | N2 |
| Divide by zero at the normaliser's start (§3.7) | N3 |
| Pan law and the clip of `f + a` (§3.8) | N4 |
| Par oscillator waveform, anti-aliasing, phase convention (§3.5) | M2 |
| 2-Pole Filter: cutoff law, Q at Res 0.66, behaviour above Nyquist (§3.6) | M3 |
| Peak Detect release law (§3.7) | M4 |
| Saturator curve (§3.9) | M5 |
| Smoother 452: fixed time, retarget (§3.2) | M6 (optional) |

## Setup

- **Reaktor 6.5.2 standalone at 48 kHz** (the rate the user plays the original at). Test inputs come
  from the standalone's player (PLAY → Select File), takes go to its recorder (REC); the plugin in
  Live works as well (then export the individual track). Write down the file format the recorder
  offers; **32-bit float WAV** if possible, otherwise 24-bit.
- **2× takes:** the user's usual Reaktor oversampling setting; write down where it was set.
- **Safety:** monitor down and a limiter in the listening path; none of the probes needs listening.
- **Reload before every take** (the ensemble or the test ensemble): tables and filter states keep
  their history.
- **Naming:** `<Nr>_<short-name>_<48k|48k2x>_t<take>.wav`, e.g. `M1a_table-v1-to-v2_48k_t1.wav`; per
  take a text file `<Nr>.txt` with every value changed from the description below.

Claude generates when this step starts (48 kHz, 32-bit float): `burst.wav` (sine 1 kHz at 0.5 for
0.5 s, then 4.5 s silence, repeated twice) and `ramp.wav` (linear −6 … +6 over 2 s, then 0).

## N — numeric readouts (one scratch ensemble, no recording)

Constants into the module, a Numeric readout on each output. For an audio-rate check, take the input
through an audio module (e.g. a constant into a Smoother) and the output through A to E into the
readout. The numbers go into `N.txt`.

| Nr | Module | Inputs | Answers |
|---|---|---|---|
| N1 | Crossfade, Curve Linear | In0 = 1, In1 = 0; X = −0.5, 0.5, 1.5; X as event and as audio | clipped (1, 0.5, 0) or linear (1.5, 0.5, −0.5) |
| N2 | Compare (A, B → ">", "<=") | A = B = 1; A = 1.001, B = 1 | what ">" gives at equality |
| N3 | Divide | 0 / 0, 1 / 0, 10⁻³⁰ / 10⁻³⁰ | the output for a zero or tiny divisor |
| N4 | Stereo Pan, Curve Linear | In = 1 (audio); Pan = −2, −1, −0.5, 0, 0.5, 1, 2 | L and R per position: the law, the "Max" of the info text, the clip outside ±1 |

## M — module renders (test ensembles, recorded)

### M1 — table timing (the decisive one)

Copy the macro `TG8/tg parlaball/crossvoice` from TG-1S (it holds both table modules on one table,
the write slot `V − 1` and the two 500 ms smoothers) into a new instrument with **Voices = 2**. Feed
its inputs per voice:

- `In` (port 2): a sine, **1000 Hz in voice 1, 1300 Hz in voice 2**, amplitude 0.5 (any plain
  oscillator; the analysis only looks at sample offsets);
- `frx` and `arx` (ports 0 and 1): **2 − V**, so voice 1 reads slot 1 (voice 2's) and voice 2 reads
  slot 0 (voice 1's), e.g. Voice Info V into a subtraction.

Take single voices out with From Voice to the two main outputs. Record 2 s, starting at least 1 s
after loading (the smoothers), each take twice:

| Nr | L | R |
|---|---|---|
| M1a | voice 1's `In` | voice 2's `f` (the module that writes and reads) |
| M1b | voice 2's `In` | voice 1's `f` |
| M1c | voice 1's `In` | voice 2's `a` (the read-only module) |
| M1d | voice 2's `In` | voice 1's `a` |

Plus one screenshot of the test instrument with *Show Module Sorting* on (where the read-only
module lands in the order is part of the answer).

Answers: for each direction, whether the read equals the written signal or the written signal
delayed by one sample. Both 1 sample → `xorder` 0; both 0 → `xorder` 1; one of each → `xorder` 2
(Gemini's expectation). M1c/M1d show whether a separate read module sees the current sample.

### M2–M6

| Nr | Test ensemble | Takes | Answers |
|---|---|---|---|
| M2 | One voice: Par FM (P = −300, F = 100, A = 1) → L, Par Sync (P = −300, F = 100, A = 1) → R | M2a: 2 s steady; M2b: F = 3000 in both; M2c: Par Sync with a button on Snc (Ph = 0), a few presses | waveform formula, anti-aliasing (none expected), the phase after a sync reset, whether both oscillators give the same tone |
| M3 | Noise (amplitude 0.1) → 2-Pole Filter (Res 0.66, F unconnected) BP → L; the noise → R | P = 0, 30, 60, 90, 110, 125, 135, 150, 200; 10 s each | cutoff law, Q at Res 0.66, BP gain, behaviour above Nyquist (P ≈ 138.3 at 48 kHz) |
| M4 | Player `burst.wav` → Peak Detect → L; the input → R | Rel = 20, 40, 60 | attack, release law (`τ = 10^(Rel/20)` ms expected) |
| M5 | Player `ramp.wav` → Saturator (the module in `Out`) → L; the input → R | one take | the curve (`x − x·|x|/8`, ±2 beyond ±4 expected) |
| M6 | A button toggling a constant 0/1 → Smoother (500 ms) → L | presses 1 s apart, then two presses 200 ms apart | fixed ramp time, behaviour on a new target mid-ramp |

## R — instrument renders (statistical A/B)

**Render copy:** `learning/TG-1S_v1.1-render.ens`, the user's copy of the original with **Boost and
the R60L Reverb removed** (the voice combiners wired straight into the stereo `inf norm`), nothing
else changed. Before every take: reload the copy, load the snapshot, set **all eight sync choices to
Off** (v0.1 has no sync; note when a snapshot used sync), Level −6 dB, wait 2 s, record **60 s**.

| Nr | Snapshot | Rates | Takes | Answers |
|---|---|---|---|---|
| R1 | Init (bank Mongrel) | 48k, 48k2x | twice each | base state; determinism: do two takes after a reload null? |
| R2a–d | the user's four snapshots (bank `m9dfukc`) | 48k, 48k2x | once | A/B targets; candidates for the device's presets |
| R3a–d | QuietLoud, RhythmicJunk, GhostHouse, Fader (the author's bank; private listening references) | 48k | once | A/B |

The port is compared in the same states: the snapshot values come from the local parser (R6 snapshot
decoding, `TODO.md`), the port's takes from the gen~ C++ host test at 48 kHz and at 96 kHz for the 2×
case (`port-decisions.md` §5). Measures: long-term spectrum (`m4l-analyze`, Welch PSD distance), RMS
envelope and its autocorrelation (rhythm rate), L/R correlation, crest factor. The network is chaotic:
no sample null between original and port.

## Results

Filled in after each session (via `live-test`): file, SHA-256, determinism (t1 − t2 peak), notes.

| File | SHA-256 | Determinism | Notes |
|---|---|---|---|
| | | | |
