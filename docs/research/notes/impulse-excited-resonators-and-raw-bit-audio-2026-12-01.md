# Sound engines for a cellular-automaton exciter: pinged resonators, modal banks, strings, 2-D meshes, raw bit readout

Date: 2026-12-01. Research only for the planned device `automaton`; no device code, no Max, no Live, no audio.

**Question:** a 2-D cellular automaton (CA) shows its grid in a window; its cells (whole grid or a
slice of 8-64 cells) make sound either **raw** (cells read out as waveform or bit pattern) or as an
**impulse/trigger source** for "something else". Which engines turn sparse, structured impulse and bit
patterns into musical sound, how are they built in gen~ (Max 9.1.5 as the floor), what do they cost, what can
blow up, and which keep the CA's structure audible?

Evidence markers as in `AGENTS.md`. Extra qualifiers: **[sourced, read]** = the page or paper text was read
(a fetch tool summary or `pdftotext`), **[search only]** = only a search-engine summary was seen, **[derived]** =
follows from a formula in the note, **[measured: scratch]** = a throwaway pure-Python or C run of this session
(`build/automata/dsp-sketches/numeric_checks.py`, `bench_membrane.c`; gitignored, mirrors the sketches statement
for statement; not Max, not gen~). Bracketed keys such as [J1] point to the Sources list at the end.
"gencheck" = `tools/vendor/gencheck/gencheck.py --max-version V --strict`, called as `tools/check.sh` does.

Not repeated: Hordijk's pinged Twin Peak and the Rungler (`twin-peak-filter-2026-11-29.md`,
`rungler-modulator-2026-11-29.md`), the sync-reset declick (`sync-reset-clicks-2026-12-01.md`), pitch
quantisation for a grid (`tg-pitch-quantisation-2026-12-01.md`; read it for §7), the reverb (`devices/tg/docs/reverb.md`).

## Summary

- **A resonator turns one-sample events into pitched, decaying sound; a linear one costs next to nothing and many
  strikes into one resonator simply add** [derived]. That makes the modal/pinged family the natural "something
  else" for a CA: cell birth = strike, grid position = which mode or pitch, neighbour count = velocity.
  Superposition ends at nonlinearity (any `clip`, LPG, saturation), at per-strike parameters and at
  amplitude (N coherent births add up to N times) (§6).
- **Q <-> decay:** T60 = ln(1000) / (pi B) = 2.20 / B; pole radius r = exp(-ln(1000) / (T60 fs)); Q = pi f T60 / ln(1000).
  Measured T60 within about 3 % for 55 Hz, 440 Hz and 3 kHz (fs 48 kHz) in all three forms below [measured: scratch].
- **Which pinged form:** the **complex one-pole (phasor-rotation) resonator** is cheapest (4 multiplies, 2 adds)
  and the only one whose state cannot grow under any frequency modulation (each step multiplies |z| by r < 1).
  Under per-sample random jumps of f over 20 Hz-21.6 kHz (T60 20 s) the direct-form biquad diverged to inf, the
  TPT state-variable filter (SVF) stayed bounded (max 15) and the rotor too (max 19) [measured: scratch]. Direct form
  only with fixed pitch.
- **Modal banks:** Mutable Instruments Rings/Elements run up to **64 band-pass modes** with stretched-harmonic
  ratios, a cosine "position comb" on the mode amplitudes and per-mode Q [sourced, read: R1, R2]. 64 rotor modes
  are about 1000 operations per sample: one voice, even 200 modes, is cheap. Bar ratios 1 : 2.756 : 5.404 : 8.933,
  membrane 1 : 1.593 : 2.136 : 2.296 : 2.917 ... [sourced, read: B1, M1].
- **Strings/FDN:** Karplus-Strong is a delay line plus a lowpass; a CA row can be its initial state (Chareyron's
  LASy, a CA that rewrites the loop) [sourced, read: C1]. A 4-line FDN with a Householder matrix costs about 60
  operations; **any permutation, mask or convex mix of orthogonal matrices keeps it a contraction**, so a CA may gate
  or permute the feedback without instability (energy test: 1.000000000 after 40 000 random permutation steps) [derived, measured: scratch].
  The price is clicks at switching (the lines are re-routed) - crossfade the matrix.
- **2-D mesh at audio rate is realistic but pitch-bound:** 16 x 16 and 32 x 32 cost 1.7 % and 4 % of one core in
  scalar C (64 x 64: 16 %) [measured: proxy, not gen~; expect 2-5 x more in gen~ [hypothesis]]. The catch is pitch: the lowest mode of an
  N x N Dirichlet grid at the stability limit (lam^2 = 1/2) is fs / (2 (N+1)) = **1412 Hz (N = 16) or 727 Hz (N = 32) at 48 kHz**;
  lower needs smaller lam^2 and costs dispersion (N = 32, lam^2 = 0.01: 103 Hz, upper modes compressed by 9 %) [measured: scratch].
- **Scanned synthesis (Verplank/Mathews/Shaw)** is the closest established relative of "scan a CA slice as wavetable":
  a slow system (< 15 Hz) scanned at audio rate, pitch = scan speed, timbre independent [sourced, read: S1]. A CA
  generation rate of 1-15 Hz is already a haptic rate; the CA row should **drive** a smoothing mass-spring ring, not
  be the table itself (a CA row jumps).
- **Raw readout:** hard cell edges alias; polyBLEP scaled by the step height works while the cell time f N / fs < ~0.5
  (sketch s5a). **GenExpr has no bitwise operators** (`& | ^ << >>` fail in Max, gencheck rules), so bytebeat needs
  floor/modulo arithmetic (sketch s5c).
- **Ranking [hypothesis]:** (1) modal/pinged bank with CA-addressed strikes, (2) raw scan with polyBLEP/LPG as the
  "raw" mode, (3) Karplus-Strong string with the row as initial state; the 2-D membrane is the literal but expensive
  and pitch-bound fourth (§8).
- **gencheck:** all 13 sketches under `build/automata/dsp-sketches/` pass gencheck **strict for 9.1.5 and 9.2.0**
  with 0 errors and 0 warnings (info lines only: `peek` without `boundmode`). Static check only; none was compiled in Max [open].

## 1. Pinged filters

**Principle.** A unit impulse into a 2-pole band-pass gives a decaying sinusoid, y[n] = r^n sin((n+1) w) with
a1 = 2 r cos w, a2 = r^2 and r the pole radius: "R determines damping", stability needs R < 1, retuning is possible
through a1 alone [sourced, read: J1]. 3 dB bandwidth B = -ln(R) / (pi T), R = exp(-pi B T) [sourced, search only: J2].
The envelope is r^n, so **T60 = ln(1000) / (pi B)**, r = exp(-ln(1000) / (T60 fs)) and, with Q = f / B, **Q = pi f T60 / ln(1000)**
(k = 1/Q in the SVF) [derived; measured: scratch, T60 1.000 / 1.008 / 1.000 s for biquad / SVF / rotor at 440 Hz, set 1 s].
Hordijk's "ping" (two damped sines from pulses) is the analogue; see the Twin Peak note.

**Hardware lineage.**
- **TR-808 bass drum:** a 1 ms trigger pulse goes through a pulse shaper into a **bridged-T network (a band-pass)**
  whose ringing is the drum; the same topology makes the other tonal 808 voices; an envelope briefly raises both
  Q and centre frequency (by more than an octave: the "pitch sigh") and the digital model, built in gen~, avoids the
  "machine gun" effect on retrigger [sourced, read: D1 §2, §5, §10; gen~ model confirmed by its abstract].
- **Buchla/Serge low-pass gates:** the control input "could be hit with an impulse or short envelope, and the filter would
  open very quickly before decaying slowly away to silence", like a struck object; the vactrol is fast going up (about
  12 ms), slow going down (about 250 ms) and quicker the higher its value (Parker/D'Angelo's heuristic model) [sourced, read: L1].
- **Hordijk:** Blippoo/Twin Peak are pinged by the oscillators' comparator pulses [sourced: twin-peak note §1.1].

**Three digital forms.**

| Form | State | Cost per sample (after coefficients) | Under fast frequency modulation |
|---|---|---|---|
| Direct-form biquad (s1a) | 2 | 5 mul + 2 add | **diverged (inf)** [measured: scratch] |
| TPT SVF band-pass (s1b; as `tg.genexpr` sort 10, Rings `Svf` [sourced, read: R3]) | 2 | about 7 mul + 7 add [sourced, read: R3], 1 division if k varies | bounded: max 15 |
| Complex one-pole / rotation (s1c; "coupled form" = 2-D vector rotation [sourced, search only: J3]) | 2 | **4 mul + 2 add** | **bounded: max 19; cannot grow** [derived, measured: scratch] |

Coefficient cost dominates when the pitch moves: biquad/rotor need `sin`, `cos`, `exp` (3 transcendentals), SVF needs
`tan` and a division. With fixed per-row pitches precompute them (s2 stores them in `Data`). Test setup of the FM
row: log-uniform f every sample, T60 20 s, impulse every 96 samples, 2 s, fs 48 kHz; the rotor's hard bound is the
input sum 1 / (1 - r), far above what happened [derived].

**Parameters that matter musically:** (1) frequency (grid position, scale), (2) T60 / Q (ring time: clicks at 5 ms, tone at
200 ms, drone at 5 s), (3) for LPGs: fall time and cutoff range. Brightness couples to level (LPG) or to mode index (§2).

**Stability and safety.** Rotor/SVF: `fixdenorm` on the states (a decaying tail reaches denormals; the repo's TG filter does the
same). Keep f below 0.45 fs (tan and the rotor angle). A pinged resonator with r < 1 is BIBO-stable, but many
coherent strikes sum to N times the peak: clip stage last. Never put the safety `clip` *inside* a resonator loop.

```
// s1c core (passes gencheck 9.1.5 + 9.2.0): rotor, one voice. rr from T60, w from f.
w  = twopi * min(freq, 0.45 * samplerate) / samplerate;
rr = exp(-6.907755 / (max(rt60, 0.001) * samplerate));
ca = rr * cos(w);  sa = rr * sin(w);
nx = ca * x - sa * y + in1;            // in1 = impulses (CA births x velocity)
ny = sa * x + ca * y;
x = fixdenorm(nx);  y = fixdenorm(ny);
out1 = clip(fixnan(ny), -1, 1);
```

**LPG (s1d)** as decay shaper: control `ctl` follows the gate with tau = rise (up) or fall * (1.4 - ctl) (down); the cutoff
is exponential in `ctl` and the VCA gain is `ctl` (about 25 operations + `exp`, `tan` per sample). The 1.4 factor is my heuristic of
"quicker when high"; the paper's constants are 12 ms / 250 ms [sourced, read: L1]. [hypothesis] Used after the raw readout
it turns a continuous CA drone into struck events: the gate comes from CA activity.

**Used by:** TR-808 (bridged-T), Buchla 292/Make Noise-style LPGs, Hordijk Blippoo Box, countless "ping" patches.

## 2. Modal resonator banks

**Principle.** A struck body is a sum of damped sinusoids (modes); a bank of s1c rotors or band-pass SVFs, summed.
**Mutable Instruments Rings and Elements** (open source) [sourced, read: R1, R2, R3, R4]:
- `Resonator` holds `stmlib::Svf f_[kMaxModes]` with **kMaxModes = 64**; every mode a band-pass,
  `set_f_q(partial_frequency, 1 + partial_frequency * q)`; modes at or above 0.49 fs are dropped.
- Ratios are **harmonic i times a stretch factor** that grows by `stiffness` per mode (looked up from "structure"; negative stiffness shrunk by 0.93 per mode,
  positive by 0.98), i.e. not literal bar or membrane tables.
- Base Q = 500 x lookup(damping); a per-mode `q_loss` (set by brightness) makes high modes decay faster, with a
  term that keeps the top partials from vanishing.
- **Position** weights the mode amplitudes with a cosine oscillator (comment in the code: a true comb filter
  "sounds flanged when modulated"); the other output uses a shifted weighting for stereo.
- Cost control: coefficients per block, not per sample; Elements updates the first 24 modes every call and the higher
  ones on alternate calls.
- Rings' string mode (`string.cc`): a circular buffer read with Hermite interpolation, FIR + IIR damping in the loop,
  an allpass for stiffness/dispersion, a DC blocker and clamps on delay and decay; **no hard limiter** [sourced, read: R5].

**Ableton Collision/Corpus:** resonator types Beam, Marimba, String, Membrane, Plate, Pipe, Tube; **Inharm** stretches or
compresses the harmonics, **Hit** the strike position, **Ratio** the aspect ratio of Membrane/Plate, and a Quality menu
(Eco-High) trades CPU against "more sophisticated resonances"; no mode count is stated [sourced, read: A1].

**Physical ratios** (relative to the fundamental):
- Free-free bar (marimba bar, vibes): roots beta_n L of cosh cos = 1 are 4.730, 7.853, 10.996, 14.137 -> **1 : 2.756 : 5.404 : 8.933**
  [sourced, read: B1]; asymptotically ((k + 1.5) / 1.50562)^2, which the sketch uses (0.99, 2.757, 5.404, 8.933, 13.34, 18.64) [measured: scratch].
- Ideal circular membrane (Bessel zeros 2.40483, 3.83171, 5.13562, 5.52008, 7.01559, 8.41724, 8.65373, 10.1735): **1 : 1.593 : 2.136 : 2.295 : 2.917 : 3.500 : 3.599 : 4.230**
  [sourced, read: M1; the ratios are my division].
- Ideal string: 1, 2, 3 ... (Rings' stretch adds stiffness).
- Plates, tubes, pipes: no table here [open].

**How many modes?** One rotor mode is about 14 operations incl. state memory; 16 modes about 220, 64 about 900 operations per
sample [code]. At 48 kHz 64 modes is on the order of 50 M operations/s, a few percent of one core; Rings, an embedded Eurorack module, is coded for 64 [sourced, read: R1, R2]. So **mode count is not the limit** (hundreds are affordable); the limit is what the ear
resolves and the mode amplitude/frequency bookkeeping.

**Mapping idea (user's):** one grid row/column = one mode; cell birth = strike with position-dependent amplitude.
- Mode k's input = sum over born cells in row k of velocity_c x cos/sin(position term). With position p the mode weights are
  sin((k+1) pi p) (string shape; the sketch's `pos`) - move p with the cell's other coordinate and the comb sweeps.
- Fixed frequencies per row from a tuning (§7), not necessarily the bar/membrane ratios: a row of 16 modes on a scale is a
  *tuned-percussion chord instrument*; the bar table gives a vibes/marimba, the stretch parameter bell-ness.
- 64 rows on a 64-cell slice: still one bank.

**Parameters that matter:** root frequency (+ scale), decay/T60 with "tilt" (high modes shorter), structure (harmonic <-> bar <-> stretched), position.
**Stability:** same as §1; the sum can exceed 1: scale by about 1/4 and clip at the end.

```
// s2 core (passes both gencheck versions): 16 rotor modes in one Data, coefficients only on parameter change
if (recalc) { for (k = 0; k < 16; k += 1) {
    rat = mix(k + 1, pow((k + 1.5) / 1.50562, 2), structure);       // harmonic <-> bar
    tk  = rt60 / (1 + tilt * (rat - 1) * 0.25);
    rr  = exp(-6.907755 / (max(tk, 0.001) * samplerate));  w = twopi * min(freq * rat, 0.45 * samplerate) / samplerate;
    poke(st, rr * cos(w), k, 2, 0);  poke(st, rr * sin(w), k, 3, 0);
    poke(st, (freq * rat < 0.45 * samplerate) * sin((k + 1) * pi * pos), k, 4, 0); } }
acc = 0;
for (k = 0; k < 16; k += 1) { x = peek(st, k, 0); y = peek(st, k, 1);
    nx = peek(st, k, 2) * x - peek(st, k, 3) * y + in1;  ny = peek(st, k, 3) * x + peek(st, k, 2) * y;
    poke(st, fixdenorm(nx), k, 0, 0);  poke(st, fixdenorm(ny), k, 1, 0);  acc += peek(st, k, 4) * ny; }
```

**Used by:** Rings, Elements, Collision, Corpus, AAS Chromaphone, Max's own `gen~.resonator_bank` examples (Wakefield; per-voice
`y = a x + b y1 + c y2` with `c = -exp(-bw)` [sourced, read: G1]).

## 3. Strings, combs and delay networks

### 3.1 Karplus-Strong / waveguide string

**Principle.** A rigidly terminated string with all losses lumped into one lowpass: a delay line initialised with random
numbers ("a very energetic excitation"), a one-zero (two-point average) filter in the loop; the lowpass cut-off acts as dynamic
level control [sourced, read: K1]. Pitch = fs / loop length; the loop includes the filter's delay (half a sample for the average) and the
fractional-delay read; tuning accuracy needs an interpolator (Rings: Hermite; Jaffe-Smith: allpass) [sourced, read: R5, K1].
The loop gain for a T60 is g = exp(-ln(1000) / (f T60)) per pass (the per-pass gain depends on the pitch, so decay time
is constant) [derived; the Max example `gen~.karplus_strong` has the same comment "feedback time depends proportionally on frequency" [sourced, read: G1]].

**CA connection.** **Chareyron's LASy (Linear Automata Synthesis, CMJ 14(4), 1990):** the automaton *is* the wavetable,
each CA step rewrites the whole loop (a totalistic rule via a lookup table), "closely related to Karplus-Strong"; a well-chosen table
can reproduce KS; about half of the attempts gave the wanted sound; the rule table for 16-bit samples needed about 384 KB [sourced, read: C1 (a secondary summary of the article); the 1990 article itself: [search only]].
Our variant (s3a): on a trigger, play the 32 cells of the row into the loop one per sample (an excitation burst; the row
is the initial wavetable), the loop does the rest. A full LASy would run the CA rule over the delay line contents every
loop pass - heavier, [open] whether it stays stable (a CA with binary alphabet on a quantised loop has no gain control; keep the KS gain).

**Parameters:** pitch, T60, brightness (damping mix of the averager). **CPU:** about 15 operations per voice (one interpolated read,
two multiplies, a mix). **Stability:** loop gain g < 1 and an averager of gain <= 1 keep it stable; the burst of 32 cells has DC
(a 0/1 row) - map the row to -1/+1 (s3a does) and keep a DC blocker on the output if rows are biased. Polyphony cost: one delay line per sounding string; a CA
row of N cells = N strings is a *bank* of delays (N x 15 operations) and needs `Delay` memory (4096 samples each at 44.1 kHz covers 11 Hz).

```
// s3a core: pluck by the row; Delay.read tuning offset is [open] until measured in Max
exc = (idx < 32) ? (peek(row, idx, 0) * 2 - 1) : 0;  idx = trig ? 0 : min(idx + 1, 32);
fb  = dl.read(min(max(samplerate / f0 - 0.5, 2), 4000), interp = "linear");
avg = 0.5 * (fb + lpz);  lpz = fixdenorm(fb);
gl  = exp(-6.907755 / (f0 * max(rt60, 0.01)));
dl.write(exc + gl * mix(fb, avg, bright));
```

**Comb banks:** a row of N feedback combs (delay times from a scale, gain from T60) is a KS bank without the
lowpass; same cost, sound is metallic/flangey and it is a linear system (superposition holds).
**Used by:** Rings (string model), Elements, Plucked-string patches, Max's `gen~.karplus_strong`, `waveguide`, `poly.waveguide_string` examples.

### 3.2 Feedback delay networks (FDN)

**Principle.** A vector feedback comb: N delay lines of lengths M_i, a feedback matrix, per-line gain/absorption; with an orthogonal
matrix the loop is lossless and the gains set T60 [sourced, read: F1]. **Householder** A = I - (2/N) u u^T, u = [1 ... 1]^T: "an N x N
matrix-times-vector operation may be carried out with only 2N - 1 additions" [sourced, read: F2]. Per-line gain for T60: g_i = exp(-ln(1000) M_i / (T60 fs)).
Max ships a `gen~.waveguide` example with an FDN matrix and dampers (whose own comment calls it "completely unscientific") [sourced, read: G1].

**Cost (s3b, N = 4):** 4 interpolated reads, 4 one-pole dampers, 4 gains, 7 additions for the matrix + the mask logic: about 60 operations
per sample; N = 8 about 120. Memory: 8192 samples per line in the sketch.

**Can the CA gate or permute the matrix without instability?** Yes, by a norm argument [derived]: the delay lines only shift
the state, so the Euclidean norm of the state after one step is |G A_n x|; if every A_n is a contraction (|A_n| <= 1) and every gain/damper has |g| <= 1,
the energy never grows, whatever the sequence A_n.
- A permutation of the lines before a Householder matrix is orthogonal -> energy preserved.
- A **mask** diag(m), m in {0,1} on the feedback or input removes energy -> contraction.
- A **convex mix** of two orthogonal matrices (crossfade between two CA-selected configurations) has norm <= 1.
- Measured: lengths 101/127/149/173, g = 1 (no damping), a random permutation every sample for 40 000 steps: energy **1.000000000**; masks
  on the feedback for the last 10 000 of each 50 000: maximum over the run 1.0000 = start, then it drains [measured: scratch].
- What is *not* covered: **modulating delay times** (a CA-chosen tap pattern with glides): the lines no longer just shift; with linear interpolation
  the values are convex combinations, which suggests no gain, but I did not prove it for the 2-norm [open]. Gating the *input taps*/output taps is trivially safe.
- **Price:** switching a permutation re-routes line contents: a discontinuity (click). Crossfade over 5-20 ms or switch only at
  CA generation ticks, with the click as part of the character at low rates [hypothesis].

**Musical role:** a space after another engine (diffusion smears the CA structure; structure stays audible only through the
input mask and line lengths) or, with short lines (1-20 ms) and high gain, a pitched resonating box excited by impulses.
The repo reverb (`tg_reverb.genexpr`, Data rings of 200000 x 8) is an allpass/figure-of-eight design, not an FDN - not reusable as one.

## 4. 2-D structures

### 4.1 Digital waveguide mesh and finite-difference membrane

**Principle.** The 2-D wave equation on a rectangular grid. **Waveguide mesh** (JOS): each junction gets four incoming waves and
outputs out_k = v - in_k with v = (in_1 + ... + in_4) / 2 (velocity continuity); multiplier-free for power-of-2 junction counts [sourced, read: W1, W2];
the mesh is lossless and linear, dispersion is its only error and depends on direction and frequency; triangular meshes are
closer to isotropic [sourced, read: W3]. **Finite-difference** (s4a): u+ = 2u - (1-d) u- + lam^2 (uN + uS + uE + uW - 4u). Its eigenfrequencies satisfy
sin^2(w/2) = lam^2 (sin^2(p pi / (2(N+1))) + sin^2(q pi / (2(N+1)))), real only for **lam^2 <= 1/2** [derived: the argument of asin must stay <= 1;
2-D CFL]. At lam^2 = 1/2 the scheme is the same grid as the rectilinear waveguide mesh [hypothesis, not read]; my f11 values agree with the mesh's fs / (2(N+1)).

**Numbers** [measured: scratch, exact scheme eigenvalues and a C proxy, fs 48 kHz]:

| N x N | lam^2 | f11 | f(k,k)/f11 (ideal k) | CPU, scalar C proxy | per cell |
|---|---|---|---|---|---|
| 16 | 0.5 | **1412 Hz** | 8.00 (8) | 1.7 % of a core | 1.4 ns |
| 16 | 0.1 | 631 Hz | 7.41 | | |
| 16 | 0.01 | 199 Hz | 7.31 | | |
| 32 | 0.5 | **727 Hz** | 16.00 (16) | 4.0 % | 0.8 ns |
| 32 | 0.01 | 103 Hz | 14.53 | | |
| 64 | 0.5 | 369 Hz (formula) | | 15.7 % | 0.8 ns |

The proxy (`bench_membrane.c`: the s4a inner loop in plain C double, `-O1 -fno-vectorize`, Apple clang 21) is **not** gen~: gen~ adds bounds
handling in `peek`/`poke` and per-cell `Data` traffic; I expect 2-5 times the proxy [hypothesis] - **16 x 16 is safe, 32 x 32 plausible (10-20 % of a core), 64 x 64 not as default.**
The hard physical limit is pitch: the lowest mode scales with 1 / N. For a bass register at audio rate: small lam^2 (slow waves; costs dispersion; the modes crowd and
compress) or **oversampling** (cost x 4 per octave of range). A grid that stays a membrane-like percussive instrument in the 700-2000 Hz range at lam^2 = 1/2 is fine; "it plays a note" is not.
Per-cell damping and per-cell lam^2 (heterogeneous grid) are free to add and give CA-controlled stiffness/mass: a **mass-spring network** (Cadoz's finite-element models vibrated at audio rate; scanned synthesis used the slow variant [sourced, read: S1]).

**Mapping:** CA cell state -> impulse force at that cell (birth), or -> local damping/stiffness (alive = stiff/damped); pickup at one or two cells (stereo) or
a sum of cells; `ex` plane in the sketch is the impulse inbox. **Stability:** lam^2 clamp; clip the state (s4a clamps to +-4 inside the loop - a deliberate exception
to "no clip in loops" because the FD scheme has no per-sample bound otherwise); `fixdenorm`. **Sound:** a drum/plate whose spectrum depends on where cells are born;
the structure is audible as position-dependent timbre, not as rhythm of notes.

### 4.2 Scanned synthesis

**Principle** [sourced, read: S1]: "a slow dynamic system whose frequencies of vibration are below about 15 Hz", manipulated by the performer; its
shape along a closed path is scanned periodically; **pitch is the scan speed, timbre the system; pitch and timbre are independent**; the system is "a dynamic wave table".
The model: a string of masses with spring tension T, damper D and centring spring C to "earth" and a force f per mass; "slow models also require much computer power";
2-D models are possible (camera input in the paper). Csound has scanned opcodes and a patent covers the method [search only: S2].

**CA connection (the closest relative).** A CA generation rate of about 1-15 Hz is a haptic rate. But the CA row is a *discontinuous* sequence of states, whereas the dynamic wavetable
is smooth. Use the CA as the **force** or as a target for the masses, so that rows morph (s4b). The step: v += tn (xl + xr - 2 x) - c x - d v + f; x += v (semi-implicit Euler), updated every `hop` samples
(64 here); the scan is a phasor read with linear interpolation. Stable when 4 tn + c < 4 [derived; measured: scratch: at 3.8 bounded, with damping 0.02 it decays to about 1e-154;
at 4.4 it diverged within 52 steps]. A circular string with no centring spring has a free DC mode that random force drifts: keep c > 0 or a DC blocker.
**CPU:** ring update 64 x 12 operations every 64 samples = about 12 per sample + scan 10 = about 22. **Parameters:** scan pitch, tension (how fast a new CA state spreads), damping.

**Used by:** Interval Research's scanned synthesis instruments, Csound `scanu/scans`, a few Max/pd externals.

## 5. Raw readout

**Wavetable scan of a row (s5a).** 32 cells read by a phasor: step wave with 32 edges per period. Spectrum 1/k, edge rate f N: at 110 Hz, 3.5 kHz.
Options for band-limiting:
- **Accept aliasing as character** (zero cost) - consistent with the workbench's `aliasing` device.
- **polyBLEP at each edge** scaled by (v - v_prev) / 2: closed form, no table [sourced, search only: P1]. The sketch adds about 10 operations; it is valid while the cell time
  f N / fs is below about 0.5 (beyond that two edges fall inside one sample's correction span, and the formula breaks) -> above f N = 0.5 fs fall back to oversampling or aliasing.
- **Oversampling x2-x4** with a halfband (cost x 2-4), exact for any pattern, simplest to reason about.
- **Smooth the row** (linear interpolation between cells makes ramps: spectrum 1/k^2 instead of 1/k; one-pole slew; a 1 ms soft edge like `tg`'s `syncsoft` [code: devices/tg]).
- **Low-pass after** (SVF; the LPG of s1d): reduces aliasing's audibility, not its existence.

**Additive rows (s5b).** A row of 32 values as harmonic amplitudes: sin(n th) by the Chebyshev recurrence s_n = 2 cos(th) s_{n-1} - s_{n-2}, re-seeded each sample from
`sin`, `cos` (error stays near 1e-15 over 64 steps in doubles [hypothesis]). Cost 2 transcendentals + 3 operations per partial: 32 partials about 100, 64 about 200 operations/sample;
only partials below Nyquist are summed, so no aliasing. A binary row = a harmonic series on/off (drawbars). Sound: clean, organ-like; structure audible as spectrum.

**Walsh/Hadamard.** Walsh functions take values +-1 only; W_{2^m} is the m-th Rademacher function (a square wave with 2^m periods), every Walsh function is a product of Rademachers;
the Hadamard matrix's rows, reordered by sign changes, are the Walsh functions [sourced, read: WA1]. So **a binary row as Walsh coefficients** = a sum of octave-spaced square waves (bits 0..5 = a stack of
square waves f, 2f, 4f ... ) plus products: a hard "digital organ". Build the period once per CA tick with the fast Walsh-Hadamard transform (N log N = 384 add/sub for N = 64, in v8 at CA rate, not in gen~)
and scan the table as in s5a:

```
// TypeScript sketch (not gencheck'd; runs in v8): inverse WHT of 64 coefficients c -> one period w
function wht(a: Float64Array) { for (let h = 1; h < a.length; h *= 2) for (let i = 0; i < a.length; i += 2 * h)
  for (let j = i; j < i + h; j++) { const x = a[j], y = a[j + h]; a[j] = x + y; a[j + h] = x - y; } }
```

**1-bit / bitstream / PWM aesthetics.**
- **Sigma-delta:** a 1-bit stream whose pulse density encodes amplitude; noise shaping moves quantisation noise up; a lowpass recovers the signal [sourced, read: SD1]. A CA row as a bitstream *is* a PDM signal: its local density is the audible amplitude; a lowpass (or the LPG) recovers it;
  rows of random cells give shaped-noise hiss. Try a first-order modulator driven by a slow CA-derived level for "melted" 1-bit textures.
- **ZX Spectrum beeper:** one output bit, no level control; developers got polyphony and timbre from interleaved pulse trains and pulse-width variation, binary impulse trains, granular synthesis and PWM [search only: Z1].
- **Bytebeat** (Heikkila/Viznut): very short programs outputting raw 8-bit samples at 8 kHz from a counter t with bitwise/arithmetic operators, e.g. `t&t>>8` ("Sierpinski harmonies"), `t*(42&t>>10)`, `t*(t>>5|t>>8)`... [sourced, read: BB1].
  **GenExpr has no bitwise operators** (`& | ^ ~ << >>` fail in Max; gencheck rules R476-R480) [code: tools/vendor/gencheck]; s5c builds AND from `floor` and `%` over 16 bits (about 130 operations; a 6-bit mask about 50).
  CA link: read the row as an integer mask applied to the counter, or let the counter's bits gate cells.
- **GENDYN (Xenakis):** a polygonal waveform of breakpoints, each doing a random walk in time and amplitude between elastic barriers [sourced, search only: X1, X2]. A CA could drive the walk steps; not sketched, the relative of the CA waveform
  idea that is widely known and sounds like the "raw" mode wants to.
- **Wave terrain (Mitsuhashi 1982):** a function z = F(x, y) read along an orbit; slow and fast orbit sum gives gesture [search only: T1]. The 2-D CA grid *is* a terrain: bilinear interpolation of the grid at an elliptic orbit (1 `sin`, 1 `cos`, 4 reads, about 30 operations),
  pitch = orbit speed, timbre = orbit radius/centre/eccentricity. Aliasing as for s5a: bilinear helps (ramps, not steps). Not sketched.

**Cost summary (operations/sample, [code]):** row scan 20-30 (+10 polyBLEP), additive 100 (32) / 200 (64), bytebeat 50-130, wave terrain 30.

## 6. Impulse trains as rhythm and texture

- **Density to buzz.** A train of n events per second is rhythm below about 20 Hz and a pitch above; the clocked train has the pitch of its rate and a harmonic series, the
  Poisson (random-time) train has no pitch but noise: geometric inter-arrival times, `noise() < rate / fs` per sample (s6). Roads's pulsar synthesis builds on exactly this: "micro-events produce
  rhythmic sequences or, when the density of events is sufficiently high, sustained tones" [search only: P2]; Max has `gen~.pulsar` (pulsaret with a cosine window; `period` and `formant` params) [sourced, read: G1].
  For a CA: births per generation x generation rate = event density; 100 births at 20 generations/s = 2000 Hz of events, i.e. the 20 Hz boundary is crossed by *grid activity*, a feature to expose ("density meter").
- **Pulse width.** One sample is as short as it gets (flat spectrum, "click"); the 808 uses a 1 ms trigger pulse into the bridged-T [sourced, read: D1]. s6's 1 ms exponential click is a gentle exciter.
- **Velocity from neighbours.** Neighbour count (0-8) / 8 is a free velocity; CAMUS (Miranda) used neighbour states to build a timing template, and cell coordinates (x, y) as the two intervals of a note triple
  (cell (5, 5) = fundamental, +5, +10 semitones) [sourced, read: BU1]. Chaosynth (Miranda, 1991-95) drives a granular/oscillator bank from a CA and calls the result "acoustic particles" [search only: CH1].
- **Voice allocation when many cells fire at once: summing into one resonator is free.** A linear time-invariant resonator obeys y(sum x_i) = sum y(x_i) [derived]: a hundred births at the same sample cost one input addition.
  Limits, all [derived]:
  1. **Per-strike parameters differ** (own pitch/decay/position per event) -> they cannot share one state; use a bank (one mode per row/column) and feed each mode its own sum.
  2. **Nonlinearity** (LPG, soft clip, the safety `clip`, FDN limiter) breaks superposition: intermodulation, and the "machine gun" avoidance of the 808 model came from exactly that interaction [sourced, read: D1].
  3. **Time-varying parameters** affect all ringing tails at once: a pitch change retunes the whole bank, there is no memory of the strike's original pitch.
  4. **Amplitude adds coherently:** N equal-phase births into one mode give N times the amplitude, N random-phase births sqrt(N) -> normalise by the live-cell count or its square root before the clip stage, or the sound gets louder with density.
  5. Polyphony is only needed for engines with per-voice state that cannot be summed (KS strings: one delay line per pitch).

## 7. Tuning and musical control of the grid

(Quantising and snapping behaviour: `tg-pitch-quantisation-2026-12-01.md`.) Existing layouts:
- **Step sequencer grids** (ToneMatrix and Audiotool's version): columns = time steps, rows = pitch [sourced, read: TM1]; whether Michelle's original was pentatonic: only the HTML5 revival is described so [search only: TM1, TM2] - [open].
  Rows on a **pentatonic** or other gapless scale make any pattern consonant: the cheapest "stay musical".
- **Otomata (Batuhan Bozkurt):** cells with a direction state move on a grid, collide and trigger sound events; scale mapping not verified [search only: O1].
- **CAMUS** (Miranda): coordinates = intervals; neighbours = timing [sourced, read: BU1].
- **Isomorphic layouts:** a generalised keyboard puts pitch laterally and generator steps (usually fifths) vertically, so intervals keep their shape under transposition [sourced, read: GK1];
  **Wicki-Hayden**: a step right is always a whole tone, every row is a whole-tone scale, intervals keep their shape [sourced, read: WH1];
  **Tonnetz**: fifths along a row, major thirds on diagonals, each triangle a triad, shared vertices = shared pitches; the **harmonic table** is topologically equivalent and gives major/minor chords as single-finger shapes [sourced, read: TN1].
  Just-intonation lattices (Euler, Oettingen/Riemann) use exactly pure fifths and thirds [sourced, read: TN1].
- **Harmonic series per row:** row k = partial k (the modal bank's harmonic setting); stretch = bar/membrane ratio (§2) -> a grid of an *instrument*, not of notes.

**Design options for the CA, all [hypothesis]:**
1. Lattice = Tonnetz or Wicki-Hayden with MIDI input setting the root (the grid is a harmony, moves with the root); the CA's neighbour structure then means "close" = harmonically close.
2. A **scale mask** per row (pentatonic, user scale): a born cell snaps to the next allowed pitch.
3. Chords come from simultaneous births in neighbouring cells; with Tonnetz the triangle = triad, so clusters read as consonant by construction.
4. Octave/register folding: wrap cells above the top row into the next octave (isomorphic layouts already do).
5. For the modal bank, a tuning table per row costs nothing at run time (coefficients are precomputed when it changes).

## 8. Engines for a CA exciter

Scales: **CPU** = operations per sample per voice [code], real timings only for the proxy in §4.1.
**Directness** = how well the CA's structure (positions, density, neighbours) is audible.

| Rank | Engine | Sound character | CPU | Structure audible | Risk |
|---|---|---|---|---|---|
| 1 | **Modal/pinged bank** (s1c + s2), cell = strike on row/mode | tuned percussion, bells, marimba-like chords, drones | 6 per mode; 16 modes about 220, 64 about 900 | **very direct**: row = pitch/mode, births = rhythm, neighbours = velocity | low: linear, stable; sums clip, needs a normalisation |
| 2 | **Raw scan + LPG/SVF** (s5a, s1d) | hard digital, aliased, 1-bit, buzzy; shaped by the gate to struck events | 20-60 | direct (the row is the waveform); rows jump -> clicks at generation ticks | medium: aliasing, discontinuities; polyBLEP only when f N < 0.5 fs |
| 3 | **Karplus-Strong with the row as excitation** (s3a) | plucked, metallic, noisy attack with a pitch | about 15 per string | good: the row's spectrum colours the attack; the pattern becomes pitch/timbre | low-medium: tuning offset [open], one delay per pitch |
| 4 | **Scanned ring driven by the row** (s4b) | smooth evolving wavetable, vocal/organ-like morphs | about 22 | medium: CA changes are smoothed into slow timbre motion | low: bounded if 4 tn + c < 4 |
| 5 | **2-D membrane on the grid** (s4a) | drum/plate/gong, positional timbre, 700-2000 Hz register at 16-32 | 16 x 16: 5000 per sample; 1.7 % core in a C proxy | the grid *is* the instrument; positions audible as timbre | medium: pitch bound by N (§4.1); heavy in gen~ at 32 x 32+; clipping inside loop |
| 6 | **Additive row** (s5b) | clean, organ/choir spectra | 100-200 | direct: spectrum = row | low |
| 7 | **FDN** (s3b) as a space after other engines | smeared, cavernous or tuned box | about 60-120 | weak (diffusion); only mask/permutation shows the CA | low: contraction under CA permutation; clicks when switching |
| 8 | **Walsh/bytebeat** (s5c) | harsh 8-bit/Sierpinski patterns | 50-130 | direct (bits) but not tonal in a controlled way | medium: no bitwise ops in GenExpr; unmusical unless quantised |

**Top 3 [hypothesis]:**
1. **Modal/pinged bank with CA-addressed strikes** as the main "resonator" engine: 6 operations per mode, linear (strikes add for free), unconditionally stable with the rotation form,
   and the CA's structure maps one-to-one onto it (row = mode = pitch, birth = strike, neighbours = velocity, column = position comb). Precompute coefficients; tune by a Tonnetz/Wicki-Hayden or scale table.
2. **Raw readout with polyBLEP/oversampling, plus an LPG/SVF after it:** it is what the user's "raw" mode asks for, cheap, honours the workbench's aliasing character
   (hard mode on, smooth mode off); the LPG, gated by CA activity, makes the bridge to struck sounds and shares the same excitation signal.
3. **Karplus-Strong/LASy-style string with the row as the initial wavetable:** the single most direct *bit pattern to pitched pluck* map, well-trodden (Rings, Chareyron),
   15 operations; keep the 2-D membrane as an optional later stretch ("grid = membrane") limited to 16 x 16 and a high register, and scanned synthesis as the
   smooth sibling of the raw mode.

## 9. Open checks and caveats

- All sketches are **static-checked only**; none was compiled or run in Max [open]. Likely first findings: the `Delay.read` tuning offset (s3a), `interp = "linear"` on Delay reads
  under 9.1.5, `poke` argument order copied from `tg.genexpr` (`poke(data, value, index, channel, 0)`), the `if`-with-loop block in s2 under 9.1.5 [open].
- Gen~ CPU numbers are operation counts, not measurements (§4.1 proxy is C, not gen~). A host test via the gen~ C++ export (`gen-export.sh`) would give real ones [open].
- Several sources are summaries or search results (marked); primary texts not read: Chareyron 1990, Mitsuhashi 1982, Roads on pulsar synthesis, Valimaki/Huovilainen 2007, Hoffmann 2000, Bilbao's finite-difference book (the CFL bound is derived here, not cited).
- A Gemini cross-check was not run: this note fixes no design decision; do it before the engine choice goes into a design document (`.claude/rules/counterparts.md`).

## Sources

Read (full text or page, through a fetch tool summary or `pdftotext`; the fetch summaries are model summaries, quoted words were not checked character by character):

- [J1] J. O. Smith, "Two-Pole" (pole radius, angle, damping, stability): https://ccrma.stanford.edu/~jos/filters/Two_Pole.html
- [J3] J. O. Smith, "Digital Sinusoid Generators" (coupled form = 2-D rotation, "magic circle") [search only]: https://ccrma.stanford.edu/~jos/pasp05/Digital_Sinusoid_Generators.html
- [K1] J. O. Smith, "Karplus-Strong Algorithm": https://ccrma.stanford.edu/~jos/pasp/Karplus_Strong_Algorithm.html
- [F1] J. O. Smith, "Feedback Delay Networks (FDN)": https://ccrma.stanford.edu/~jos/pasp/Feedback_Delay_Networks_FDN.html
- [F2] J. O. Smith, "Householder Feedback Matrix": https://ccrma.stanford.edu/~jos/pasp/Householder_Feedback_Matrix.html
- [W1] J. O. Smith, "Digital Waveguide Mesh": https://ccrma.stanford.edu/~jos/pasp/Digital_Waveguide_Mesh.html
- [W2] J. O. Smith, "Rectilinear 2D Mesh" (out_k = v - in_k, v = sum/2): https://ccrma.stanford.edu/~jos/pasp/Rectilinear_2D_Mesh.html
- [W3] J. O. Smith, "Dispersion" (mesh dispersion, triangular mesh): https://ccrma.stanford.edu/~jos/pasp/Dispersion.html
- [R1] Mutable Instruments Rings `resonator.cc`: https://raw.githubusercontent.com/pichenettes/eurorack/master/rings/dsp/resonator.cc
- [R2] Mutable Instruments Rings `resonator.h` (kMaxModes = 64, `Svf f_[kMaxModes]`): https://raw.githubusercontent.com/pichenettes/eurorack/master/rings/dsp/resonator.h
- [R3] stmlib `filter.h` (Svf coefficients, band-pass update): https://raw.githubusercontent.com/pichenettes/stmlib/master/dsp/filter.h
- [R4] Mutable Instruments Elements `resonator.cc`: https://raw.githubusercontent.com/pichenettes/eurorack/master/elements/dsp/resonator.cc
- [R5] Mutable Instruments Rings `string.cc`: https://raw.githubusercontent.com/pichenettes/eurorack/master/rings/dsp/string.cc
- [A1] Ableton Live 12 manual, Live Instrument Reference (Collision): https://www.ableton.com/en/live-manual/12/live-instrument-reference/
- [L1] J. Parker, S. D'Angelo, "A Digital Model of the Buchla Lowpass-Gate", DAFx-13 (text read with `pdftotext`): https://dafx.de/paper-archive/details/uqLQLFI9j52bBmv10UKKMg ; PDF https://dafx.de/paper-archive/2013/papers/44.dafx2013_submission_56.pdf
- [D1] K. J. Werner, J. S. Abel, J. O. Smith, "A Physically-Informed, Circuit-Bendable, Digital Model of the Roland TR-808 Bass Drum Circuit", DAFx-14 (read with `pdftotext`): https://dafx14.fau.de/papers/dafx14_kurt_james_werner_a_physically_informed,_ci.pdf
- [S1] B. Verplank, M. Mathews, R. Shaw, "Scanned Synthesis", ICMC 2000 (read with `pdftotext`): https://ccrma.stanford.edu/~verplank/S2S/ScannedSynthesis.PDF
- [C1] Summary of Chareyron's LASy in the pd-maxlib manual (secondary; cites CMJ 14(4), 1990, spelled "Chareyon"): https://sources.debian.org/data/main/p/pd-maxlib/1.6.0-1/manual/automata.txt
- [BU1] D. Burraston, E. Edmonds, D. Livingstone, E. R. Miranda, "Cellular Automata in MIDI based Computer Music", ICMC 2004 (CAMUS, FractMus; read with `pdftotext`): https://opus.lib.uts.edu.au/bitstream/10453/6862/1/2004001187.pdf
- [BB1] V.-M. Heikkila, "Discovering novel computer music techniques by exploring the space of short computer programs", arXiv:1112.1368 (bytebeat; read with `pdftotext`): https://arxiv.org/pdf/1112.1368
- [M1] Wikipedia, "Vibrations of a circular membrane" (Bessel zeros): https://en.wikipedia.org/wiki/Vibrations_of_a_circular_membrane
- [B1] Wikipedia, "Euler-Bernoulli beam theory" (free-free roots): https://en.wikipedia.org/wiki/Euler%E2%80%93Bernoulli_beam_theory
- [WA1] Wikipedia, "Walsh function": https://en.wikipedia.org/wiki/Walsh_function
- [SD1] Wikipedia, "Delta-sigma modulation": https://en.wikipedia.org/wiki/Delta-sigma_modulation
- [GK1] Wikipedia, "Generalized keyboard": https://en.wikipedia.org/wiki/Generalized_keyboard
- [WH1] Wikipedia, "Wicki-Hayden note layout": https://en.wikipedia.org/wiki/Wicki%E2%80%93Hayden_note_layout
- [TN1] Wikipedia, "Tonnetz": https://en.wikipedia.org/wiki/Tonnetz
- [TM1] Audiotool ToneMatrix manual (columns time, rows pitch): https://help.audiotool.com/manuals/Plugins/Synthesizer/ToneMatrix.html
- [G1] Max 9 gen~ examples, local: `/Applications/Max.app/Contents/Resources/Examples/gen/` (`gen_resonator.gendsp`, `gen~.resonator_bank_v2.maxpat`, `gen~.karplus_strong.maxpat`, `gen~.waveguide.maxpat`, `gen~.pulsar.maxpat`); the book "Generating Sound & Organizing Time, Book 1: Thinking with gen~" (Wakefield, Taylor) is only known from a catalogue record, its text was not read: https://library.holycross.edu/Record/in00000003094

Search results only (summary seen, page or paper not read):

- [J2] J. O. Smith, "Resonator Bandwidth in Terms of Pole Radius" (B = -ln R / (pi T)): https://ccrma.stanford.edu/~jos/fp2/Resonator_Bandwidth_Terms_Pole.html
- [P1] Valimaki, Huovilainen, "Antialiasing Oscillators in Subtractive Synthesis", IEEE Signal Processing Magazine 24(2), 2007, DOI 10.1109/MSP.2007.323276 (polyBLEP); follow-up https://mac.kaist.ac.kr/pubs/jnam-taslp2010.pdf (not opened)
- [P2] Roads, pulsar synthesis (rhythm vs tone by density): https://muse.jhu.edu/article/37574
- [CH1] E. R. Miranda, "Cellular Automata Synthesis of Acoustic Particles" / Chaosynth: https://researchportal.plymouth.ac.uk/en/publications/cellular-automata-synthesis-of-acoustic-particles/
- [X1] Iannis Xenakis (GENDYN, dynamic stochastic synthesis): https://www.iannis-xenakis.org/?p=3722
- [X2] SuperCollider Gendy1 help: https://sources.debian.org/src/supercollider/1%3A3.13.0%2Brepack-1/HelpSource/Classes/Gendy1.schelp
- [T1] Y. Mitsuhashi, "Audio Signal Synthesis by Functions of Two Variables", JAES 30(10), 1982: https://aes2.org/publications/elibrary-page/?id=3815
- [Z1] B. Troise, 1-bit music (ZX Spectrum beeper): https://Www.Gwern.net/doc/cs/hardware/2020-troise.pdf
- [O1] Otomata (B. Bozkurt): https://archives.internetscout.org/r29041/otomata
- [S2] Scanned synthesis, Csound and patent US 6,647,359 B1: https://csounds.com/scanned
- [TM2] ToneMatrix Redux (pentatonic): https://maxlaumeister.com/software/tonematrix/

Local:

- Sketches (gitignored): `build/automata/dsp-sketches/` - `s1a_biquad_ping`, `s1b_svf_ping`, `s1c_rotor_ping`, `s1d_lpg`, `s2_modal_bank`, `s3a_ks_string`, `s3b_fdn4`,
  `s4a_membrane2d`, `s4b_scanned`, `s5a_row_scan_polyblep`, `s5b_additive_row`, `s5c_bytebeat`, `s6_triggers` (`.genexpr`); `numeric_checks.py`, `bench_membrane.c`.
- `devices/tg/gen/tg.genexpr` (TPT SVF sort 10, `fixdenorm`, `syncsoft`), `devices/aliasing/gen/aliasing.genexpr` (style), `devices/tg/gen/lib/tg_reverb.genexpr`, `docs/research/notes/twin-peak-filter-2026-11-29.md`, `.claude/rules/gen.md`.
