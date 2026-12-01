# Bringing Tangled Geometry's emergent pitches into a key: where a quantiser can act, and what it does to the chaos

Date: 2026-12-01. Research only; nothing was built, no device file changed, no Max, no Live, no audio.

**Question (user):** *Tangled Geometry* (`devices/tg/`, `tg.amxd`) is an 8-voice drone whose pitches emerge
from cross-voice table feedback. How can those tones be brought into certain pitches or a key
("quantisation")? Where in the engine can a quantiser act when the pitch is emergent (the FM value `fmt`,
the band-pass pitch `smp`, the read positions), and what does quantising do to the chaos and the
character? Background: G27 "Key (Root, Scale, a Key amount; a third Perform column)", deferred
(`devices/tg/docs/gui.md` G27, `devices/tg/TODO.md` "Key (G27)").

Evidence markers as in `AGENTS.md`; [K] keys point to the Sources list. Extra qualifiers, as in
`sync-reset-clicks-2026-12-01.md`: **[sourced, summary]** = read through a fetch/search summary, not word
for word; **[math]** = follows from the engine's equations by calculation, not run. `genexpr:N` =
`devices/tg/gen/tg.genexpr` line N at commit `433043c` (branch `tg-overnight`); `tg_b:N` =
`devices/tg/_legacy/gen/tg_b.genexpr`. No Reaktor material was read.

## 1. Summary

- **The heard pitch of a voice is not `fmt`.** The oscillator runs at `F = FMOut · (1 − clamp(f, 0, 1))`,
  where `f` is another voice's output read from the table (genexpr:767–770, 691, 774). With an audio-rate
  modulator the spectrum's lines sit at `FMOut · (1 − ḡ) + k · f_mod`, ḡ = the mean of `clamp(f, 0, 1)`
  [math]: about 0.32 for a full-level sine-like modulator, so the "carrier" lies some 6.6 semitones below
  FMOut and drifts with the modulator's level and shape. **Quantising `fmt` alone puts the ceilings in key,
  not the tones.**
- **What tg B / Hocket did works because it removed the audio-rate modulation first:** they sample-and-hold
  `f` on each voice's grid pulse, so `F` is constant between pulses, and quantise that held `F`
  (`tg_b:81–92`, `tg_b:667–676`). Exact on scale (0.0001 cent, measured), but it is a different instrument
  (a stepped pattern), not a keyed drone.
- **Candidate placements for the continuous drone**, from gentle to invasive (§3): band-pass centre `smp`
  (cheap, a weak formant only); FMOut before the 500-ms smoother (key of the ceilings, chaos untouched);
  a *mean-carrier* correction of FMOut (puts the FM carrier itself on scale; adds a slow loop); quantising
  the live `F` per sample (slow modulators become arpeggios, fast ones stepped-FM buzz; strongest
  locking); integer read positions (no pitch, cleaner ratios); a comb / resonator at the root inside or
  after the loop (a "physical" soft attractor); an output pitch tracker (expensive, unreliable on chaos).
- **Harmonic mode is the natural key for FM:** if carrier and modulator frequencies are integer multiples
  of one root, every FM side frequency is a harmonic of it [sourced: C1]. B's Harmonic quantiser
  (`root · round(F / root)`) is exactly that rule; 12-tone scales leave the side frequencies off-scale.
- **Effect on the chaos:** hard quantisation inside the loop makes the frequency path piecewise constant
  (zero sensitivity except at the step edges): the network tends to lock into short cycles — the same
  thing tg B measured with grid resets (1–3-note loops, decision B3) and the general result that
  discretised chaotic maps become periodic [sourced: GOY]. A *soft* staircase (`t − (k/2π) sin 2πt`, the
  circle map's term [sourced: AT]) attracts near the degrees and repels between them: dwell-and-slip
  rather than lock. Outside the loop (output resonator, `smp` as pure colour) the chaos is untouched.

## 2. How pitch arises in tg, and what B / Hocket already did

**Per voice, per (sub-)sample** (steps A–C, genexpr:655–820; AA runs them 2× or 4×, genexpr:657):

| Stage | Formula | Where |
|---|---|---|
| Adapter | `c3 = fm_v · fx3`, `fmp = min(216 · curve(c3, POWER) − 80, 250)`, `fmt = 440 · 2^((fmp − 69)/12)` (0.08 Hz … ~21 kHz) | genexpr:669, 673–674 |
| | `smp = 216 · c4 − 80` (band-pass pitch, semitones, unsmoothed, no curve) | genexpr:675 |
| | `frx`, `arx` = 8 · curve(c1/c2, ALT), read positions 0 … 8, 500-ms linear ramps | genexpr:671–672, 677–678 |
| FMOut | 500-ms ramp of `fmt`, or the tempo-derived `fmbpm` (`SC0 + (BPM · Sync Length · 8 · ppb − SCX0) · SCK`: at 120 BPM about 1.1 Hz on 1/4, but 23.5 Hz on 1/32T at ×1 and 188 Hz at ×8 — **corrected after Gemini's review**, the first version said ≤ ~1.1 Hz) on a note value | genexpr:644, 683 |
| Amp read | `a = tread(tbl, arx)`, `A = 1 − clamp(a, 0, 1)` | genexpr:685–688 |
| Par FM | phase += 2 (FB + F[n−1]) / esr, FB ≈ 0 Hz (P = −300); output `A · par(phase)` | genexpr:296, 691–700 |
| Switch | FMOut > 1 Hz: Par FM, else Par Sync of the previous sample | genexpr:702 |
| Band-pass | TPT SVF at `smp`, k = 0.68 (Q ≈ 1.47, about one octave wide [math]) | genexpr:297, 704–714 |
| Normaliser | `y = bp / peak`, release = Damping; `s = y · level` | genexpr:716–719 |
| Table | every voice writes `clamp(s, −1, 1)` to slot v; `f = tread(tbl, frx)` | genexpr:735–763 |
| F | `F = FMOut · (1 − clamp(f, 0, 1))` → Par Sync now, Par FM next sample | genexpr:767–779 |

So a voice's frequency is its FMOut **scaled down by another voice's audio** (or a linear blend of two
neighbouring slots when `frx` is fractional; slot 8 is never written, so `frx = 8` means "unmodulated",
signal-flow.md §`tg parlaball`). The modulation is one-sided: while the modulator is negative `F = FMOut`,
while positive `F` dips toward 0. Three regimes follow [math, hypothesis for real signals]:

1. **Modulator slow** (it is itself in the Par Sync / rhythm range, or `frx` reads a slow voice): `F` sweeps
   between 0 and FMOut — audible glissandi, chirps.
2. **Modulator at audio rate and periodic:** FM. Integrating `F` gives lines at `c = FMOut · (1 − ḡ)` plus
   multiples of the modulator's frequency. ḡ = 1/π ≈ 0.318 for a sine at level 1, 1/3 for `par()` itself
   (genexpr:50–52); so `c ≈ 0.68 · FMOut` (−6.6 st), moving toward FMOut as the modulator's level falls.
3. **Modulator chaotic / broadband:** no stable carrier; a noisy band whose centre is still near
   `FMOut · (1 − ḡ)` and whose colour the band-pass sets.

**tg B "Step" (now Hocket)** [code: `tg_b:76–92`, `tg_b:667–683`; measured: `devices/tg/docs/variant-b.md`
"Test results"]: on a voice's pulse it holds `hf = f`, computes `fh = FMOut · (1 − clamp(hf, 0, 1))`,
quantises it with `stquant` and glides it (one-pole in Hz, `stepglide`), and blends `F = F_live + st ·
(F_glided − F_live)`. `stquant`: Off; **Harmonic** `rh · max(1, round(hz / rh))`, `rh` = root in octave 1
(C1 = 32.7 Hz); five 12-tone scales through `Data sctab(12, 7)` = "pitch class → semitones to the nearest
allowed, ties downwards" (`tg_b:260`, init `tg_b:356–372`); **bypassed below 20 Hz** so the rhythm range
keeps its rates. Result: every held F on scale within 0.0001 cent; B's resets with `xsyncfm 2` locked the
patterns into 1–3-note loops (B3). Hocket keeps the same `stquant` (`devices/hocket/gen/hocket.genexpr:82`);
its open item 7 suspects the 20-Hz bypass among the causes of "inharmonic below" in the lower FM range
(`devices/hocket/TODO.md` item 7). `variants-ideas.md` §4 "Chord" (dropped) proposed the other route:
MIDI sets `f0`, the FM channel becomes a ratio quantised to 16 steps, the band-pass key-tracked.

## 3. Candidate placements in tg A

Common to all: Root (pitch class), Scale (B's set: Off, Harmonic, Chromatic, Major, Minor, minor Pent,
Whole; table as `sctab`), an amount `k`; a bypass below a threshold (B: 20 Hz) so rhythm-range voices and
note-value voices (`fmbpm` ≤ ~9 Hz even at ×8) keep their rates [code: genexpr:644]. **Neutral setting `k = 0`
can be bit-exact against today's engine** (B's null-test convention), which keeps the 307 converted presets
unchanged until a preset sets a key. Cost reference: the engine already computes one `exp2` and one `tan`
per voice per sub-step (genexpr:674, 704–705); a scale quantiser is of that order (one `log2`, one `exp2`,
one or two `peek`s).

### 3.1 FMOut: quantise `fmt` before the 500-ms smoother

- **What:** the ceiling frequency of each voice (`fmp` is already MIDI pitch: quantise `fmp` directly, no
  log needed) [code: genexpr:673].
- **Chaos:** none changed in kind; only the parameter point moves onto a lattice [hypothesis]. The emergent
  tones keep floating 0 … ~7 st below the ceilings (§2), so the result sounds "tinted", not in key.
- **Sync / grid:** note-value voices use `fmbpm`, below the bypass: unaffected. **Macro X/Y:** `fx3` scales
  `c3` (genexpr:551–556, 669), so a pad move steps the eight ceilings through the scale; the `lramp`
  (genexpr:77–96, 683) turns each new target into a 500-ms linear Hz glide, so moves become overlapping
  portamenti instead of today's continuous lag [code]. **AA:** none. **Presets:** every preset's FM values
  snap; with `k = 0` none. **Cost:** 8 per host sample if moved out of the sub-step loop (the adapter
  runs per sub-step today, genexpr:663–675, though its inputs change at host rate).

### 3.2 Mean-carrier correction (FMOut scaled so `FMOut · (1 − ḡ)` lands on scale)

- **What:** per voice a one-pole mean `ḡ` of `clamp(f, 0, 1)` (τ ~ 50–200 ms), the predicted carrier
  `c = FMOut · (1 − ḡ)`, its quantised target `c_q`, and `FMOut' = FMOut · c_q / c` (bounded to ± half a
  scale step). Then the FM carrier of regime 2 sits on scale [math]; with Harmonic and periodic
  modulators whose own carriers are harmonics too, all side frequencies are harmonics [sourced: C1].
- **Chaos:** adds a second, slow loop (ḡ depends on the modulator voice, whose carrier is itself being
  corrected) [hypothesis]: possible slow hunting when ḡ hovers at a step boundary, so it needs
  hysteresis (§4.3). Leaves the audio-rate dynamics alone, so the texture stays; regime 3 (broadband)
  gains nothing audible.
- **Sync / AA / X/Y / presets:** as 3.1. **Cost:** one one-pole, one division, one quantiser per voice per
  host sample. The cheapest way to make the *tones* follow a key without touching the FM itself.

### 3.3 The live `F` (instantaneous frequency), per sample

- **What:** B's `stquant` applied to the unheld `F` in step C (genexpr:770), feeding Par Sync and, via
  `vs` ch 2, Par FM (as B did, `tg_b:677`, `tg_b:695`).
- **Character:** regime 1 (slow modulator): the glissandi become **arpeggios / strums through the scale**,
  the most musical effect of any placement [hypothesis]. Regime 2: `F` jumps between degrees at the
  modulator's rate — stepped FM (FSK); the phase stays continuous (no clicks) but the side bands multiply
  into buzz [hypothesis]. With Harmonic, `F ∈ {root, 2·root, …}` and the side bands lie on the root's
  harmonics (regime 2 becomes harmonic).
- **Chaos:** the strongest intervention. `∂F/∂f = 0` except at step edges: small differences between
  voices no longer propagate through the frequency path, only through `a` (amplitude), pan and edge
  crossings. Expect locking into short cycles (cf. B3, GOY) and, with hysteresis, stalls on one degree
  [hypothesis]. The soft laws of §4 are the remedy.
- **Sync:** `xsyncfm 2` resets on a steady quantised `F` give exactly repeating cycles per pulse (B3).
  **AA:** quantiser runs per sub-step (8 × osn evaluations: up to 32 per host sample); the extra
  derivative jumps of the stepped frequency add some high partials [hypothesis]. **Cost:** moderate.

### 3.4 Ratio quantisation relative to the voice's own FMOut

- **What:** quantise the factor `1 − g` instead of absolute pitch: `F = FMOut · round(N · (1 − g)) / N`
  (the harmonic series of `FMOut / N`), or just ratios {1, 8/9, 5/6, 4/5, 3/4, 2/3, 3/5, 1/2, …}.
- **Character:** keeps each voice's own register (FMOut continuous) but its excursions land on intervals
  relative to it; combined with 3.1 (FMOut = N · root) it equals 3.3 Harmonic [math]. N small (2–4) gives
  hard two- or four-level FSK; N large approaches today's sound. A "consonance" control rather than a key.
- **Chaos / cost:** as 3.3, without the log/exp (one multiply, one round).

### 3.5 Band-pass centre `smp`

- **What:** round `smp` (already semitones) to the scale, or key-track it to the voice's quantised
  carrier × an integer (Chord's idea, `variants-ideas.md` §4).
- **Character:** the band is about one octave wide and the normaliser after it holds the level
  (genexpr:297, 716–717), so a quantised centre is a formant in key, a weak tonal centre, not a pitch
  [math, hypothesis]. A narrower band (higher Res) would make it a resonator in key but changes every
  preset's colour.
- **Chaos:** the filtered signal is what goes into the table, so `smp` moves the dynamics as a parameter
  only; no new nonlinearity. **Cost:** zero at control rate (but `tan` per voice per sub-step already
  runs; genexpr:705). **X/Y:** `fx4` scales `c4`; a pad move steps the formants.

### 3.6 Read positions `frx`, `arx`

- **What:** integer read positions = one modulator voice each instead of a linear blend of two
  (genexpr:63–71, 685, 738). Not a pitch quantiser.
- **Character:** a blended modulator is the sum of two voices' waveforms, so its spectrum has both
  voices' lines; an integer read makes `c : m` a single ratio, which is what lets 3.1–3.4 produce clean
  (harmonic) spectra [math via C1]. The 500-ms ramps still blend during moves (genexpr:677–678).
- **Chaos:** reduces the number of couplings per voice; topology quantisation [hypothesis]. Cheap.

### 3.7 A comb or resonator at the root (inside or after the loop)

- **Inside** (after the band-pass, before the table write): a per-voice comb at `1 / root` with feedback
  `k` favours energy on the root's harmonics; the network is attracted to the Harmonic key by resonance,
  a soft, "physical" quantiser [hypothesis]. Changes the dynamics (a Karplus-like loop inside a
  normalised feedback system); per voice a delay ring (≤ 1/20 Hz = 2400 samples at 48 kHz × osn) [code
  estimate]. **After** the voice sum (before Boost / reverb): a comb or a resonator bank on the scale
  degrees colours the output only; the chaos is untouched. Rings/Elements-style resonators impose pitch
  this way.

### 3.8 Output pitch tracker and correction

- **What:** estimate each voice's f0 and correct FMOut toward the scale. In gen~ a YIN-type estimator
  [sourced: Y1] needs a window of two periods (4800 samples at 20 Hz, 48 kHz) per voice; Max's `fzero~`
  (wavelet f0 estimator) and `retune~` (pitch detection and shift) run outside gen~ at message/vector
  rate [sourced: MAX1].
- **Assessment:** regime 3 has no well-defined f0, so the tracker jitters and the corrector chases noise;
  the loop's latency adds a third, slow feedback [hypothesis]. Not a good engine quantiser. Useful as
  a **display** (the drone's current pitch classes) or to **suggest a Root** from what the drone already
  does (cf. Marbles learning a scale's weights from played notes [sourced: MI1]).

### 3.9 Per voice or global

Global Root / Scale / amount is G27's sketch and B's design. Per-voice options: the automatic bypass of
slow voices (B), a per-voice on/off or amount (8 more parameters), a per-voice degree offset (chord
voicing). [hypothesis] Global first; per-voice only if listening asks for "some voices free".

## 4. Soft quantisation: laws implementable in GenExpr

All laws act on pitch `m` in semitones relative to the root, `m = 12 · log2(F / 440) + 69 − root`, and
convert back with `exp2`. For non-uniform scales, find the enclosing degrees with two tables
(`Data klo(12, NS)`, `khi(12, NS)`: for pitch class `floor(m) mod 12` the lower allowed degree ≤ it and the
next one above, `khi` up to 12 + the first degree): `o = floor(m / 12)`, `pc = floor(m) − 12 o`,
`d0 = peek(klo, pc, s)`, `d1 = peek(khi, pc, s)`, `t = (m − 12 o − d0) / (d1 − d0)` ∈ [0, 1). Hard:
`m' = 12 o + ((t < 0.5) ? d0 : d1)` (B's `sctab` gives the same with one table, ties downwards).

### 4.1 Blend (B's `stepamt` law, Reaktor-style)

`m' = m + k · (q(m) − m)`. Slope `1 − k` between steps, jumps of `k ·` half a step at the edges:
discontinuous for any `k > 0`. Reaktor's Quantize module has an `Err` output (input − quantised), which is
exactly what this law scales [sourced: NI1]. Simple, but in the audio-rate path (3.3) the jumps remain.

### 4.2 Smooth staircase (continuous attraction)

- **Sine law:** `t' = t − (k / twopi) · sin(twopi · t)`, `m' = 12 o + d0 + t' · (d1 − d0)`. Continuous and
  monotonic for `k ≤ 1`; slope `1 − k` at the degrees (attracting), `1 + k` at the midpoint (repelling).
  This is the nonlinearity of the sine circle map, whose locking regions (Arnold tongues, devil's
  staircase) are the textbook model of oscillators pulled toward rational ratios; the map is strictly
  increasing for |K| < 1 and loses monotonicity beyond [sourced: AT]. Expect intermittency: dwells near a
  degree, quick slips between [hypothesis].
- **Contrast law** (identity → hard step with one knob): `γ = 1 / max(1 − k, 0.001)`,
  `t' = pow(t, γ) / (pow(t, γ) + pow(1 − t, γ))`. `k = 0` identity, `k → 1` the hard quantiser; continuous
  for every `k < 1`. Two `pow` per evaluation.
- A single "Key" knob could run the sine law over 0 … 50 % and blend to hard over 50 … 100 %.

### 4.3 Hysteresis (against chatter at the step edges)

- **Braids:** keep the current degree while the input stays inside its cell enlarged to
  `(9 · neighbour + 7 · current) / 16`, i.e. the switch point moves 1/16 of the interval past the midpoint
  [sourced: MI4]. GenExpr: per voice store `mq` and its cell edges in `vs`; `keep = (m > lo) * (m < hi)`.
- **Marbles:** add a quarter of the last quantisation error to the next input,
  `m_in = m + 0.25 · (mq_prev − m_prev)` [sourced: MI2]. One `vs` channel per voice.
- **stmlib `HysteresisQuantizer`:** `q = floor(x ± h + 0.5)` with the sign toward the previous value
  (default `h = 0.25` step) [sourced: MI5].
- In tg, hysteresis matters most for 3.2 (ḡ near an edge) and 3.3 (the audio-rate input crosses edges
  constantly); with audio-rate input it also makes the quantiser sticky, which increases locking
  [hypothesis]. VCV Fundamental's Quantizer has none (a 24-cell lookup per octave) [sourced: VCV1].

### 4.4 Slew / glide after the quantiser

- One-pole in pitch: `ms += (m' − ms) · (1 − exp(−1 / (τ · esr)))`, then `F = 440 · exp2((ms + root − 69) / 12)`;
  B used a one-pole in Hz (`tg_b:676`, decision B9 "a log glide is a later refinement").
- On FMOut (3.1) the existing 500-ms `lramp` is the glide already (genexpr:683).
- On the live `F` (3.3) a slew of 1–20 ms turns hard steps back into a time-domain soft quantiser: short
  τ = arpeggios with portamento, long τ = the original glissandi again [hypothesis].

### 4.5 Where quantisers sit in the sources

Eurorack scale quantisers act on a sampled value at an event: Marbles quantises when a new random voltage
is drawn (its clock), not continuously; turning STEPS clockwise removes the least important degrees
first until only the root remains, counter-clockwise smooths instead [sourced: MI1, MI2, MI3]. Buchla's
266e has "Quantized Random Voltages" that change on pulses, 2 … 24 states under voltage control
[sourced, summary: B266]. That is tg B's design (hold, then quantise). Hordijk deliberately kept pitch
quantising out of the Blippoo Box ("the purpose of the Blippoo Box is not to produce melodies") and
describes chaotic systems being "caught into another repeating pattern" [sourced: H1, via
`rungler-modulator-2026-11-29.md` §2.1]. Quantising a continuous audio-rate path inside a chaotic loop,
as 3.3 would, has no direct precedent among these sources [hypothesis: none found].

## 5. Sources

Primary, read:

- [MI1] Mutable Instruments, Marbles manual (STEPS, scale recording, weights) [sourced, summary]:
  https://pichenettes.github.io/mutable-instruments-documentation/modules/marbles/manual/
- [MI2] `marbles/random/quantizer.cc` (weights → 7 threshold levels, nearest masked degree, hysteresis
  feedback `(q − raw) · 0.25`): https://github.com/pichenettes/eurorack/blob/f4cfa7697095a28d292bff758beb51deb49b5a86/marbles/random/quantizer.cc
- [MI3] `marbles/random/output_channel.cc` (quantise on each new voltage; steps < 0.5 = lag processor):
  https://github.com/pichenettes/eurorack/blob/f4cfa7697095a28d292bff758beb51deb49b5a86/marbles/random/output_channel.cc
- [MI4] `braids/quantizer.cc` (codebook, nearest neighbour, Voronoi cell enlarged 9/16 : 7/16):
  https://github.com/pichenettes/eurorack/blob/f4cfa7697095a28d292bff758beb51deb49b5a86/braids/quantizer.cc
- [MI5] stmlib `dsp/hysteresis_quantizer.h` (`HysteresisQuantizer`, `HysteresisQuantizer2`):
  https://github.com/pichenettes/stmlib/blob/d18def816c51d1da0c108236928b2bbd25c17481/dsp/hysteresis_quantizer.h
- [VCV1] VCV Fundamental `Quantizer.cpp` (24 ranges per octave → closest enabled note, no hysteresis):
  https://github.com/VCVRack/Fundamental/blob/ce3326407eb49ba188509b07912d58772b22e284/src/Quantizer.cpp
- [C1] J. Chowning, "The Synthesis of Complex Audio Spectra by Means of Frequency Modulation", JAES 21(7),
  1973, pp. 526–534: `c/m = N1/N2` integers → harmonic spectrum, `f0 = c/N1 = m/N2`; N2 = 1 all harmonics,
  N2 even odd harmonics only. PDF: https://web.eecs.umich.edu/%7Efessler/course/100/misc/chowning-73-tso.pdf
- [NI1] Native Instruments, *REAKTOR 6 Building in Primary* (0419), §18.1.6 Quantize, p. 224 (Out, Err, St,
  Ofs): https://www.native-instruments.com/fileadmin/ni_media/downloads/manuals/REAKTOR_6_Building_in_Primary_English_0419.pdf
- [MAX1] Local Max 9.2.1 refpages `msp-ref/fzero~.maxref.xml` ("Fundamental frequency and pitch
  estimator", wavelet based) and `msp-ref/retune~.maxref.xml` ("pitch detection and pitchshift").
- [H1] R. Hordijk, "The Blippoo Box", Leonardo Music Journal 19 (2009), as cited in
  `docs/research/notes/rungler-modulator-2026-11-29.md` §2.1 (not re-read here).

Secondary / summary only:

- [AT] Wikipedia, "Arnold tongue" (circle map, coupling K, monotonic for |K| < 1, devil's staircase,
  mode locking to p/q) [sourced, summary]: https://en.wikipedia.org/wiki/Arnold_tongue
- [GOY] C. Grebogi, E. Ott, J. A. Yorke, "Roundoff-induced periodicity and the correlation dimension of
  chaotic attractors", Phys. Rev. A 38, 3688 (1988): orbits of discretised chaotic maps eventually become
  periodic [sourced, summary: abstract via search]: https://link.aps.org/doi/10.1103/PhysRevA.38.3688
- [B266] Buchla, 266e Source of Uncertainty product page [sourced, summary]: https://buchla.com/product/266e/
- [Y1] A. de Cheveigné, H. Kawahara, "YIN, a fundamental frequency estimator for speech and music", JASA
  111(4), 2002, 1917–1930, doi 10.1121/1.1458024 [bibliographic data via search only]

In this repo: `devices/tg/docs/variant-b.md` (Test results, B3, B9), `devices/tg/_legacy/gen/tg_b.genexpr`,
`devices/hocket/TODO.md` item 7, `devices/tg/docs/variants-ideas.md` §2, §4, `devices/tg/docs/signal-flow.md`.

Not reached: Ciat-Lonbarde and Benjolin "quantised" variants (no primary source with a quantiser found in
the time); RNBO's `quantize~` (Max 8 docs only in search results, not read).

## 6. Open questions for the user

1. **What should be "in key": the tones, or the colour?** Recommended: the tones, via the mean-carrier
   correction (3.2) with FMOut quantised as a fallback (3.1); `smp` (3.5) as an optional second target.
2. **Drone keeps its chaos, or may it lock?** Recommended: keep it; a soft law (§4.2 sine) with a Key amount,
   hard only at 100 %, and the live-`F` quantiser (3.3) as a separate "Strum" idea to hear, not the default.
3. **Scale set:** B's seven (Off, Harmonic, Chromatic, Major, Minor, Pent, Whole)? Recommended: start with
   Harmonic (it is the scale under which FM stays harmonic, C1) plus Pent and Minor; more after listening.
4. **Root source:** a Root menu, or MIDI? MIDI pitch classes C … G already trigger voices on Man and A all
   of them (`devices/tg/README.md`). Recommended: a Root menu; MIDI root only with a separate octave range,
   decided later.
5. **Global or per voice?** Recommended: global Root / Scale / Key, plus B's automatic bypass below 20 Hz;
   check whether the bypass threshold causes Hocket's "inharmonic below" before copying it.
6. **Presets:** Key off by default and a null test (`k = 0` = today's engine sample for sample)?
   Recommended: yes, as B did; the 307 converted presets stay as they are.
7. **Next step:** a scratch model (one voice pair, Python) of 3.1 vs 3.2 vs 3.3 with spectra, then a
   host-test build behind a development Param before any face work (G27's third Perform column).
   Recommended: yes, and consult Gemini before the design is written down (`.claude/rules/counterparts.md`).

## 7. Gemini's review (2026-12-01, session `377e9e8f`, model gemini-4-carbon-high), weighed by Claude

- **Agrees** with §2 (the carrier at `FMOut · (1 − ḡ)`, ḡ = 1/3 for `par()`; quantising `fmt` alone tunes only
  the unmodulated ceilings) and with questions 1, 2, 4, 6, 7.
- **Recommends 3.2**, with ḡ taken by a **2-pole critically damped low-pass at about 8–10 Hz** of the clamped
  modulator (settles in about 35 ms: modulators below about 3 Hz arpeggiate softly with in-tune plateaus,
  modulators above 60 Hz are attenuated by more than 36 dB), the ratio `c_q / c` clamped to 0.5 … 2 and
  applied to the voice's frequency after the ramp. Against 3.3: it buzzes at audio rate and still leaves
  the time-averaged frequency off-scale (an average of scale notes in Hz is not on the scale).
- **Soft law:** a stateless iterated sine (`k1 = min(2k, 1)`, `k2 = max(2k − 1, 0)`, `u = t − k1/2π · sin 2πt`,
  `tq = u − k2/2π · sin 2πu`): C^∞, no jumps, max slope 4, within 0.5 cent over half of each cell at k = 1.
  Against the hard blend (4.1) and hysteresis (4.3) in a loop: steps and zero-gain plateaus invite chatter
  at the edges and short periodic loops.
- **Corrections taken:** the `fmbpm` bound (§2 table, above): synced voices must be bypassed by `isn`, not
  by a 20-Hz threshold; Macro X/Y's `fx3` up to 1.5 drives `fmt` far above `esr / 2`, so the quantiser should
  fade out towards about 10 kHz; B's hard switch at 20 Hz (+19.5-st jump onto Harmonic B1 at 61.7 Hz,
  relates to Hocket's item 7) should become smooth low / high fades.
- **Scales:** Harmonic plus Minor and Pent; fix Harmonic's crowding above about 1 kHz (`round(c / root)`
  gives steps below 50 cent there) with an octave-folded harmonic / just table or a cap at harmonic 16.
- **Risks named:** the second slow loop of 3.2 (a shifted carrier changes the band-pass output and so ḡ;
  a bounded smooth slope keeps it from hunting) [hypothesis]; `fixdenorm` on the low-pass states; a gate
  `k > 0` so `k = 0` stays bit-identical; CPU at 4× (hoist the transcendental functions to the host rate).
- **Claude's weighing:** the `fmbpm` correction is checked against genexpr:292–295, 644 [code] and taken.
  The rest stays [hypothesis] until the scratch model (question 7) shows it; Gemini's direction (3.2 with a
  fast ḡ and the iterated sine) becomes the scratch model's first candidate, beside 3.1 as the baseline.
