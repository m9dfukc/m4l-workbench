# Clicks at Tangled Geometry's sync pulses: what jumps, what the VCV "zero crossing" post is, and the remedies

Date: 2026-12-01. Research only; nothing was built, no device file changed, no Max, no Live, no audio.

**Question (user, after a round in Live):** every sync pulse of *Tangled Geometry* (`devices/tg/`) gives a
noticeable click. (1) Is it a reset away from a zero crossing, and what exactly jumps? (2) What is the
"zero crossing" technique in the VCV Rack post [V1], and does it apply? (3) Which standard remedies exist
for hard-sync / phase-reset clicks, what does each cost in CPU, timing and character? (4) Would the
Reaktor original (TG-1S, Reaktor 6 primary modules) click too? (5) A recommendation that keeps the sync
**tight** (the user's constraint) and fits the GenExpr (per voice, inside the sub-step loop, 9.1.5-safe).

Evidence markers as in `CLAUDE.md`. Bracketed keys such as [V1] point to the Sources list at the end.
Extra qualifiers:

- **[sourced, summary]** = read through the WebFetch tool or a search-engine summary (a model's
  summary of the page); not checked word for word.
- **[hypothesis: scratch]** = supported by a throwaway Python model run in this session (§6): one voice
  of the engine without the table feedback. Indications, not measurements of the device.

`genexpr:N` = `devices/tg/gen/tg.genexpr`, line N, at commit `6877912` (branch `tg-overnight`). Third-party
Reaktor files were not read; what the original does comes from our own docs (`devices/tg/docs/`) and NI's
manuals. Not repeated here: the sync design itself (`devices/tg/docs/port-decisions.md` §9.1, §9.6).

## Summary

- **(1) Yes: the click is a value step of the oscillator, and a zero crossing of the *target* alone
  does not avoid it.** `par(x) = 4x(1 − |x|)` over x ∈ [−1, 1) is the two-parabola "sine" (value and
  slope continuous over the cycle, only the curvature jumps at 0 and ±1) [code: genexpr:50–52]. Sync
  Phase 0 *is* the rising zero crossing (par(0) = 0, slope +4) [code]. A pulse sets the phase to Sync
  Phase in one sample, so the output jumps by `A · (par(old phase) − par(Sync Phase))`: zero only when the
  oscillator happens to be at the target's value already. The old phase depends on FMOut, Sync Length
  and the table read f (F = FMOut · (1 − f)), so the jump is anywhere between 0 and the full amplitude.
  The band-pass turns the step into a ring at its centre frequency; the **peak normaliser makes it
  worse**: attack 0, so a step that sets a new peak is output at full scale (while the transient grows
  the output is `bp / |bp|` = ±1), and the rest of the voice is ducked afterwards (slow voices by tens
  of dB). The step also goes into the shared table and on to the other voices' amplitude, frequency and
  pan [code]. §1.
- **Where the clicks most likely come from:** the default `xsyncfm` 2 resets **Par FM** too — the
  audio-rate oscillator, which the original never resets. Those resets land at an arbitrary phase of an
  audio-rate wave: a step of up to full amplitude on a tone that is otherwise smooth. The slow voices
  (FMOut ≤ 1 Hz, Par Sync) also step, but there the step is the rhythmic event the original is built on
  [code; hypothesis]. §1.4.
- **(2) The post [V1] is not about oscillator sync.** It adds a "0 crossing S&H" button to Venom's
  Shaped VCA: the VCA's **gain** is only updated on samples where the input's sign changes, held in
  between (taken from the Expert Sleepers Persephone VCA [E1]). It removes clicks of fast *gain* changes,
  at the price of up to half a period of the input as latency [sourced: V2 code]. Applied to a phase
  reset it would mean waiting for the old waveform to reach the target's value: up to one period of
  latency, variable — seconds for the slow voices. Not suitable as is. The thread around it adds a
  "phase threshold" soft sync (ignore pulses until 270° since the last one) [V3, V4]: a *conditional*
  hard sync for sub-harmonics, not a declick (its resets still step). §2.
- **(3) Remedies.** A BLEP / polyBLEP / minBLEP corrects the **aliasing** of the step, not the step: a
  band-limited step is still a click (scratch model: polyBLEP within 1 dB of the hard reset). The
  remedies that remove the click spread the step over time: **switch-and-ramp** (add the opposite of the
  jump and let it decay; Puckette [P2]) or a crossfade of old and new oscillator — both with **zero
  latency**; muting needs a pre-roll (latency); waiting for a zero crossing adds variable latency
  (Puckette: "a constant delay is much better than one that varies" [P1]); soft (reversing) sync changes
  the instrument. §3, table in §3.7.
- **(4) The original:** NI's manuals describe the Sync oscillators' reset as a plain restart of the phase
  at the Ph value [N1, N2], with no word on smoothing; the Par oscillator has no "strong transients" and
  so probably no anti-aliasing either [N1; hypothesis]. So the original's Par Sync steps too
  [hypothesis; module render M2c would show it]. But the original plays Par Sync only at FMOut ≤ 1 Hz
  and never resets Par FM, so its pulses are **silent** on faster voices; and its tempo-to-FM mapping
  makes a slow voice run ≈ 0.97 cycles per pulse at Sync Length ×1, so with f ≈ 0 the step there is
  small (≈ 0.17–0.27 of the amplitude). §4.
- **(5) Recommendation:** first an ear check of `xsyncfm` 0 / 1 / 2 in Live (names the culprit at no
  cost). Then a **switch-and-ramp declick on both oscillators**, as a development Param `syncsoft` in
  ms: at a pulse add `d = par(phase it would have had) − par(Sync Phase)` and let it decay
  exponentially (τ = `syncsoft`; 0 = today's hard reset, bit for bit). **Zero latency**: the new phase
  starts on the pulse's own sample, only the step's edge is spread over ≈ τ. Suggested default **1 ms**
  (48 samples at 48 kHz; the scratch model shows the click's energy above 2 kHz down by ≈ 10–30 dB at
  the voice output for audio-rate voices, τ 0.5–2 ms), to be confirmed by ear at 0 / 0.5 / 1 / 3 ms. Cost: two
  `Data` channels per voice and a handful of operations per oscillator and sub-step; no branch, no new
  function. The slow voices keep their percussive "thump" (the normaliser lifts whatever transient is
  left) — so the rhythm and the original's character stay. §5.

## 1. What jumps at a pulse (question 1)

### 1.1 The oscillator and Sync Phase

- `par(x) = 4 · x · (1 − |x|)` over the phase x ∈ [−1, 1): 0 at x = 0, +1 at 0.5, −1 at −0.5
  [code: genexpr:48–52]. Its derivative 4 − 8|x| is +4 at x = 0 and −4 at x = ±1, continuous over the
  wrap; only the second derivative jumps (±8) at 0 and ±1. That matches NI's description:
  "two parabolas that meet at zero level" [N1 §6.10–6.12].
- Sync Phase (`syncphase`, −1 … 1) is the phase a pulse resets to; `phreset = wrap(syncphase, −1, 1)`
  [code: genexpr:157, 525]. **0 = the rising zero crossing** (value 0, slope +4), 0.5 the positive peak,
  ±1 the falling zero crossing [code; `engine-interface.md` §4]. Whether Reaktor's Ph 0 is the same
  point is [hypothesis] in `port-decisions.md` §9.1 (module render M2c).
- At a pulse, Par Sync's phase is `phs = plc ? phreset : phsa` [code: genexpr:755–757]; with `xsyncfm`
  ≥ 1 (Man pulses) or 2 (every pulse, the default) Par FM's phase is set the same way
  [code: genexpr:526–527, 634, 679–681]. The output is `A · par(phase)`, so the sample of the pulse
  differs from the sample the oscillator would have produced by

  `jump = A · (par(phreset) − par(phase it would have reached))`

  — a value discontinuity unless the old value already equals the target's value. A target at a zero
  crossing helps only when the old phase is near a zero crossing too; and even then the slope may flip
  (old near ±1: slope −4, new at 0: slope +4) [code].

### 1.2 How large the jump is

The phase the oscillator reaches at the next pulse is `2 · F · T_pulse` (one cycle = 2 phase units),
with F = FMOut · (1 − f) + FB (FB ≈ 2.4·10⁻⁷ Hz, negligible) [code: genexpr:288, 752, 756]. On a note
value FMOut is the original's `BPMToFMFreq` of BPM · Sync Length · div [code: genexpr:284–287, 633].
Evaluated at 120 BPM with f = 0 (no table FM) [hypothesis: scratch, closed form]:

| Sync Length | cycles per pulse | phase at the pulse | jump (A = 1, Sync Phase 0) |
|---|---|---|---|
| ×8 | ≈ 7.82 (every note value) | ≈ −0.36 | ≈ 0.92 |
| ×1 (default) | ≈ 0.96–0.98 | ≈ −0.045 … −0.073 | ≈ 0.17 … 0.27 |
| ×1/8 | ≈ 0.11–0.12 | ≈ +0.22 … +0.24 | ≈ 0.68 … 0.74 |

So at the default Sync Length the original's mapping places the reset just before the rising zero
crossing, a small step — **as long as f ≈ 0**. Any table read f > 0 slows the oscillator (F = FMOut ·
(1 − f)), the phase at the pulse moves, and the jump grows towards full amplitude (f = 0.5: ≈ 0.49
cycles, the reset lands near the falling zero crossing with a slope flip). At ×1/8 the voice is a
ramp-like envelope whose reset *is* the attack (classic hard-sync character); at ×8 the reset cuts a
tone of 7.8 cycles at an arbitrary point. Man pulses (MIDI, any time) land at any phase.

### 1.3 Band-pass, normaliser, table

- **Band-pass** (2-pole TPT SVF, Res 0.66 → Q ≈ 1.47, centre `bd` unsmoothed, default ≈ 41 Hz)
  [code: genexpr:685–696, 289]: a step at its input gives a decaying ring at the centre frequency, a few
  cycles long. Low centre: a thump; high centre: a sharp tick. It removes the step's DC but not the
  transient.
- **Peak normaliser** `pk = max(|bp|, pk · dke)`, `y = bp / pk`, attack 0, release = Damping (default
  2.3 s to −20 dB) [code: genexpr:697–699, 484; `port-decisions.md` §3.7]. Two effects, both worse for
  the click:
  1. While the transient sets a new peak, `pk = |bp|` and `y = bp / |bp| = ±1`: the normaliser acts as
     a hard limiter at that instant and adds its own broadband edges. In the scratch model with a slow
     voice and the band-pass at 40 Hz, `|y| > 0.999` for 85–99 % of the first 3 ms after a pulse,
     with or without a declick upstream [hypothesis: scratch, §6].
  2. After the click the peak stays high and decays slowly: the rest of the voice is ducked. Slow
     voices (whose band-passed signal is otherwise tiny, `port-decisions.md` §3.7 "Floor"): by tens of
     dB; audio-rate voices: 0–2 dB [hypothesis: scratch]. Gemini made the same point in the sync consult
     ("each click makes the peak normaliser duck the voice", `port-decisions.md` §9.6).
- **Shared table:** the voice's output s is written to its table slot [code: genexpr:716–745]; other
  voices read it as a (amplitude, `A = 1 − a`), f (frequency, `F = FMOut (1 − f)`) and pan (`f + a`)
  [code: genexpr:674–677, 749–752, 764]. A step in one voice is an amplitude and pan step in every voice
  that reads that slot: the click can spread [code; audibility hypothesis].

### 1.4 Which clicks the user most likely hears

- **Audio-rate voices with `xsyncfm` 2 (default):** every grid pulse resets Par FM. In the original,
  pulses never reach Par FM, and Par Sync is heard only at FMOut ≤ 1 Hz [code: genexpr:204–208, 684;
  `signal-flow.md`, `port-decisions.md` §9.1 "What a pulse resets"]. At ×1 and 120 BPM every value from
  1/4 upwards (≥ 1.95 Hz) and every value at ×2 … ×8 plays Par FM, so these voices click where the
  original is silent. This is a **deviation of the port** (decision N8, "to be judged by ear").
- **Slow voices (FMOut ≤ 1 Hz, Par Sync):** the step is the original's mechanism; the normaliser lifts
  it to full scale. It is audible as a percussive event by design. How hard it sounds depends on f,
  Sync Length and the band.
- **Not at pulses but similar:** the `OldNewParaSwitch` (`osc = fmo > 1 ? oscf : Par Sync[n−1]`,
  genexpr:684) switches between two oscillators in one sample when FMOut crosses 1 Hz (a voice put on a
  note value, Sync On toggled, the 500 ms glide) — a separate click source, also in the original
  [code; hypothesis for the original].

## 2. The VCV Rack post and the thread (question 2)

- **Post 624** (DaveVenom, 2026-11-28) [V1]: "VCAs typically suffer from unwanted clicks when the level
  changes suddenly while the input is away from zero. I have added a new S&H button that causes the VCA
  to sample and hold the effective level whenever the input signal crosses zero" — inspired by the
  Expert Sleepers Persephone VCA [sourced]. The commit [V2] implements it per polyphonic channel:
  `lGain = ifelse(lSgnPrev != lSgn, gain, lGain)`, i.e. the gain is taken over only on a sample where
  `sgn(input)` differs from the previous sample's, then held [sourced: code]. Post 627: it "stair steps
  the level every zero crossing"; a 30 Hz tone gives 60 steps per second; "the error in timing of the
  attack" can reach 16.7 ms there. Post 629: crossing = sign change between samples, no sub-sample
  interpolation, no smoothing; the manual restricts it to bipolar inputs and envelopes longer than the
  input's period [sourced].
- **Persephone** [E1]: an analogue JFET VCA whose "zero-crossing detector … can be used to restrict gain
  changes to zeros in the audio waveform, preventing clicks and pops that can occur with very fast
  envelopes, especially on lower pitched sounds" [sourced].
- **Phase threshold sync** (post 613 [V3], code [V4]): a soft-sync mode that "is the same as a hard sync
  except it ignores all sync triggers until the wave has progressed at least 270 degrees since the last
  hard or soft sync" — for sub-harmonics when the follower is slower than the leader. In the code the
  reset itself is a plain assignment (`phasor = ifelse(sync > 0, syncStart, phasor)`; `threshMet` set at
  phasor ≥ 750 of 1000) [sourced: code]. DaveVenom calls it a "conditional hard sync" and notes that
  some hardware soft syncs only fire "if within some tolerance of phase 0 already" (post 616) [sourced].
- **What it is, in one line:** a *sample-and-hold of a gain* clocked by the signal's own zero
  crossings. It is neither waiting-then-resetting an oscillator, nor soft sync, nor reversing.
- **Does it apply?** Not to the phase reset directly: the discontinuity is inside the oscillator, not
  in a gain. The analogue for a reset — postpone it until the old oscillator's value equals the
  target's — costs up to one period (value and slope matched) or half a period (value only) of latency,
  **variable** from pulse to pulse: ≤ 2.2–4.5 ms at 224 Hz, ≤ 8–16 ms at 62 Hz, **0.5–17 s** for the
  slow voices (0.06–1 Hz). It breaks "tight" and does nothing useful for the slow voices. The VCA idea
  *would* fit gain steps in tg (the table's `A = 1 − a` steps, Level), but those are not the reported
  problem [hypothesis].

## 3. Remedies for hard-sync / phase-reset clicks (question 3)

### 3.1 Band-limited step: BLEP, polyBLEP, minBLEP

- **What:** add, at the discontinuity, the difference between a band-limited step and the naive step
  (scaled by the jump), so the step contains no energy above Nyquist. Brandt's minBLEP (minimum-phase,
  table-based) [B1]; polyBLEP, a two-sample polynomial (Välimäki & Huovilainen [B2]); BLAMP/polyBLAMP for
  slope discontinuities (Esqueda, Välimäki, Bilbao [B4]). VCV Fundamental's VCO inserts a minBLEP of
  magnitude `−wave(syncPhase)` at the sub-sample sync position, plus a slope correction for triangle and
  sine [sourced: VCV1 code]; Plaits does the same with polyBLEP (`ThisBlepSample`, `NextBlepSample`) and
  a fractional `reset_time` [sourced: MI1, MI2].
- **Cost:** polyBLEP: a few multiplies per reset; needs the sample *before* the step, so one sample of
  output delay when the reset is not known in advance (Plaits' `this_sample`/`next_sample`). minBLEP:
  0 latency, a precomputed table, a correction tail of ≈ 16–32 samples (VCV: `MinBlep<16, 16>`)
  [sourced: code].
- **Timing:** 0 (minBLEP) or 1 sample = 21 µs (polyBLEP). Bonus: sub-sample placement of the reset.
- **Character:** unchanged — **the click stays**; only its aliased part goes. A band-limited step is
  still a step with a 1/f spectrum up to Nyquist. Scratch model: polyBLEP at an integer reset time
  changes the click's energy above 2 kHz by ≤ 1 dB [hypothesis: scratch]. Useful against the inharmonic
  "buzz" of audio-rate sync (master in the hundreds of Hz); tg's pulses are at most 24 Hz at 120 BPM
  (1/32T), so aliasing of the reset is a minor issue here. With AA 2×/4× the reset already happens at the
  oversampled rate [code: genexpr:644–681].

### 3.2 Crossfade of the old and the reset oscillator

- **What:** at the pulse start a second phase at Sync Phase, keep the old phase running, crossfade old →
  new over N samples (equal-gain, as the two are correlated at the start).
- **Cost:** a second phase accumulator and one more `par()` per oscillator during the fade; state:
  the old phase and a fade counter per oscillator.
- **Timing:** 0 latency (the new phase starts on the pulse sample); the old one is gone after N. N = 1
  … 5 ms = 48 … 240 samples at 48 kHz.
- **Character:** a short overlap of two pitches (the old wave keeps moving), audible as a smear at long
  N; with FM the two phases diverge during the fade.

### 3.3 Switch-and-ramp (declick by a decaying offset)

- **What** (Puckette [P2], section "Switch-and-ramp"): "synthesizing an opposing discontinuity which we
  add to cancel the original one out … which then decays smoothly". In tg: at the pulse, add the jump's
  opposite `d = par(phase it would have reached) − par(Sync Phase)` to the oscillator and let `d` decay
  to 0 (exponential, linear or raised cosine). Puckette: "there need be no delay between the decision to
  make an attack and the sound of the attack", and artifacts "are more likely to be masked by the new
  sound's onset" [sourced]. It is a crossfade (§3.2) in which the old wave is frozen at its last value,
  and a BLEP (§3.1) whose kernel is ms long instead of samples — a "band limit" of a few hundred Hz on
  the step only.
- **Cost:** one state value per oscillator (exponential) or two (ramp: start value, counter); per sample
  a multiply-add; at the pulse one extra `par()`.
- **Timing:** **0 latency.** The new phase and its slope are there from the pulse sample; the offset's
  tail lasts ≈ τ (exponential: −40 dB after 4.6 τ) or N (ramp).
- **Character:** the transition is smoothed, the restart stays on time and audible as an attack. At
  τ → 0 it is the hard reset. Scratch model (§6): the energy above 2 kHz in a 10 ms window at the pulse
  falls by ≈ 10–30 dB at the voice output for audio-rate voices (exponential τ 0.5–2 ms, raised cosine
  1–3 ms: up to 35 dB), by ≈ 15–55 dB at the band-pass output in all cases; for slow voices the normaliser re-lifts the
  remaining transient, so at its output the gain is small (0–30 dB, ×1/8: ≈ 1 dB) [hypothesis: scratch].

### 3.4 Muting (gain dip around the reset)

- **What** (Puckette [P1]): ramp the output to zero before the change, change, ramp back up.
- **Timing:** "you must start the muting operation in advance … this often requires that we
  intentionally delay the control change" (Puckette's example: 5 ms) [sourced]. For tg's grid pulses the
  next pulse is predictable from the song position, so a pre-roll could start early without delay; MIDI
  (Man) pulses cannot be predicted → 1–5 ms (48–240 samples) of latency for them, or inconsistent
  behaviour between the two.
- **Character:** a gap of 2–10 ms per pulse: audible as a tremolo/gating at 1/16 and faster.

### 3.5 Reset at the next zero crossing / only when the jump is small

- **Wait for a zero crossing:** see §2: latency up to half a period (value only) or a full period
  (value and slope), varying from pulse to pulse; impossible for the slow voices. Puckette: "it's a bad
  idea to try to minimize delay by conditionally omitting the ramp-down period when it isn't needed; a
  constant delay is much better than one that varies, even if it is smaller on average" [P1].
- **Reset only when the jump is small (conditional / windowed sync):** 0 latency, but pulses are
  dropped — the voice falls off the grid whenever f moves the phase out of the window. Venom's phase
  threshold [V3] is this family. Musically a different sync, not a declick.

### 3.6 Soft sync, slew, output declick

- **Soft (reversing) sync:** at a pulse the phase direction flips instead of jumping — no value step,
  only a slope flip (VCV Fundamental's "soft" mode, which BLAMP-corrects the slope [VCV1]). 0 latency,
  but the phase no longer goes to Sync Phase: the voice is not "restarted" on the grid, and the Sync
  Phase control loses its meaning. A different instrument.
- **Slew limiter on the oscillator output:** limits the step to a maximum change per sample. It also
  limits the wave's own steep parts: Par at FM frequency F has a slope of up to 8F / SR per sample
  (0.83 at 5 kHz, 48 kHz), so a limit tight enough to tame a full-scale step (e.g. 0.02 → 50 samples)
  distorts any voice above ≈ 120 Hz. Only usable gated to the samples after a pulse — which makes it a
  (nonlinear) switch-and-ramp.
- **Declick at the device output** (after the voice sum): too late — the band-pass, normaliser and
  table have already turned the step into a full-scale event and spread it.

### 3.7 Overview

| Remedy | Removes the click? | Latency at 48 kHz | Pulses kept? | Changes character | Cost per oscillator |
|---|---|---|---|---|---|
| Hard reset (today) | — | 0 | all | the reference | — |
| polyBLEP / minBLEP | no (only aliasing) | 1 sample (21 µs) / 0 | all | no | a few ops at a reset; minBLEP a table + 16–32 sample tail |
| Crossfade old → new, 1–5 ms | yes | 0 | all | slight smear (two phases overlap) | 2nd phase + fade counter |
| **Switch-and-ramp, τ ≈ 0.5–3 ms** | **mostly** (onset stays audible) | **0** | **all** | onset softened, rhythm intact | 1 state value, 1 multiply-add |
| Muting, 1–5 ms | yes | 48–240 samples for MIDI, 0 for predicted grid pulses | all | gap per pulse | gain ramp, predictor |
| Wait for zero crossing | yes | up to ½–1 period, variable (ms … s) | all, late | timing jitter | crossing detector |
| Conditional (small jump only) | yes | 0 | **dropped** | different sync | phase window |
| Soft (reversing) sync | yes (slope kink) | 0 | all | different instrument, no Sync Phase | direction flag |
| Slew on the oscillator | partly | 0 | all | dulls fast voices unless gated | 1 state value |

## 4. Would the Reaktor original click? (question 4)

- **The reset:** NI's Par Sync reference: "a positive zero crossing of the signal at the 'Snc' input port
  causes the phase of the parabolic oscillator to be reset to the phase specified at the 'Ph' input
  port"; Ph −1 … 1 = −180° … 180°; the output "has a range within [−A … A], depending on the phase
  synchronization" [N1 §6.12]. Reaktor 6's *Building in Primary*: "Snc — when the input rises above
  zero, the oscillator re-starts at the phase set by the Ph input" [N2 §18.7.1]. Neither mentions a
  crossfade or ramp [sourced]. A restart of the phase of a continuous waveform is a value step unless it
  lands on the same value.
- **Anti-aliasing:** NI: oscillators "with waveforms that have strong transients (like the Sawtooth
  Module) have anti-aliasing" [N1, ch. 6 intro]; the method is undocumented
  (`reaktor-fundamentals-and-porting-2026-11-24.md`). The parabola has no strong transients, so Par
  Sync is probably naive (`renders.md` M2 expects "none") [hypothesis]. A forum answer advises 4×
  oversampling against hard-sync aliasing in Reaktor's oscillators [sourced, summary: NI1]. Either way
  (§3.1), anti-aliasing would not remove the step.
- **So:** the original's Par Sync very likely steps at every pulse too [hypothesis; to be confirmed by
  module render M2c, `devices/tg/docs/renders.md`, "Par Sync with a button on Snc"]. Its pulses are heard
  only while FMOut ≤ 1 Hz (the `OldNewParaSwitch`), where the band-passed, normalised step is the
  rhythmic event; at ×1 with little table FM the step is small (§1.2). Its faster synced voices do not
  click at all, because Par FM has no sync input [`signal-flow.md`; `port-decisions.md` §9.1]. The
  clicks on audio-rate voices are the port's `xsyncfm` 2.

## 5. Recommendation for Tangled Geometry (question 5)

1. **Ear check first, no code:** in Live, set the development Param `xsyncfm` to 0 (as the original),
   1 (only Man resets Par FM) and 2 (today) with a few voices on note values at Sync Length ×1 and ×8.
   If the clicks vanish at 0, they are the Par FM resets (§1.4). This also decides whether the
   declick is needed on Par Sync, Par FM or both.
2. **Switch-and-ramp on both oscillators, as an option with a non-zero default** (an original-design
   deviation; the hard reset stays one value away):
   - **Why this one:** the only remedy in §3.7 that removes most of the click with **zero latency**,
     keeps every pulse, keeps Sync Phase's meaning, and costs almost nothing. BLEP does not address the
     complaint; muting and zero-crossing waits break "tight"; soft or conditional sync change the
     instrument.
   - **Shape and time:** exponential decay with τ = `syncsoft` ms, computed at `esr` so it holds at AA
     2×/4×. Default **1 ms** (48 samples at 48 kHz, −40 dB after ≈ 4.6 ms) [hypothesis]; judge 0 / 0.5
     / 1 / 3 ms by ear. A raised-cosine ramp of the same length suppresses more high-frequency energy
     (scratch: cos 1 ms ≈ exp 2 ms) but needs a counter per oscillator; take it only if the exponential
     sounds dull.
   - **What stays:** the slow voices' thump (the normaliser lifts the remaining transient,
     §1.3) — so the original's rhythm survives; the onset time (the new phase starts on the pulse
     sample, still +1 sample after Live's grid as measured, `port-decisions.md` §9.5).
   - **What changes:** the click's high-frequency edge on audio-rate voices, the depth of the
     normaliser's duck after a pulse (smaller transient → smaller new peak), and the steps written to
     the table (fewer secondary clicks in other voices) [hypothesis].
3. **GenExpr sketch** (not applied; for the lead). Branch-free, no new function, no nested `require`;
   the Param goes with the other Params (declarations before statements), `vs` grows from 21 to 23
   channels and the reset loop (genexpr:342–349, today `c < 15`, 16, 17) must clear channels 21 and 22.
   With `syncsoft` 0 both offsets stay exactly 0, so the engine is today's bit for bit and the host
   tests keep their references:

   ```
   // with the Params (development switch, like xsyncfm):
   // syncsoft: declick of a sync reset, ms; 0 = hard reset (as the original)
   Param syncsoft(1, min = 0, max = 5);

   // host rate, after esr (genexpr:482):
   sson = syncsoft > 0.001;
   ssk = sson ? exp(-1 / (syncsoft * 0.001 * esr)) : 0;

   // step A, Par FM (replaces genexpr:681-682):
   rf = first * peek(vs, v, 18);
   phf = rf ? phreset : phfa;
   dof = sson * (peek(vs, v, 21) * ssk + rf * (par(phfa) - par(phreset)));
   oscf = amp * (par(phf) + dof);
   poke(vs, dof, v, 21, 0);

   // step C, Par Sync (replaces genexpr:757, 759):
   phs = plc ? phreset : phsa;
   dos = sson * (peek(vs, v, 22) * ssk + plc * (par(phsa) - par(phreset)));
   oscs = peek(vs, v, 8) * (par(phs) + dos);
   poke(vs, dos, v, 22, 0);
   ```

   The offset is added before `A` so it follows the amplitude like the wave. Cost: per voice, sub-step
   and oscillator two `par()` more (GenExpr evaluates both sides), a multiply-add, a peek and a poke —
   small against the half-band FIRs. Checks: gencheck 9.1.5 + 9.2.0 (`tools/check.sh tg`); a host
   scenario with `syncsoft` 0 equal to today's renders, and one at 1 ms whose largest step at a pulse
   stays below the signal's own largest step (as for `rvon`, `port-decisions.md` §9.7).
4. **Not recommended now:** BLEP (§3.1, no effect on the click); a zero-crossing wait or muting
   (latency); a normaliser attack (would change the original's core: the slow voices *are* steps lifted
   to full scale — a separate question if the slow voices themselves sound too harsh).
5. Before this enters `port-decisions.md`, `.claude/rules/counterparts.md` asks for a Gemini consult
   (a DSP direction in a decision list).

## 6. The scratch model

A Python model (not kept; session scratchpad) of one voice at 48 kHz: Par phase advanced by F, reset at
fixed pulse periods to Sync Phase 0; the TPT band-pass as genexpr:686–696 (KRES 0.68); the normaliser as
genexpr:697–699 with Damping 2302.585 ms; no table (f = 0, a = 0), no AA. Methods: hard; polyBLEP at an
integer reset time (half the step on the reset sample); switch-and-ramp exponential τ 0.5 / 2 ms; raised
cosine 1 / 3 ms. Measure: energy above 2 kHz in a 10 ms Hann window centred on a late pulse, relative to
a window between pulses, for the oscillator, the band-pass output and the normaliser output; the share
of `|y| > 0.999` in the 3 ms after the pulse. Cases: 1/1 at ×1 (F 0.487 Hz, f = 0 and F halved), 1/1 at
×1/8 (0.059 Hz), 1/16 at ×8 (62.6 Hz, pulses 8 Hz), 223.7 Hz with pulses at 2 Hz; band at 1 kHz, 40 Hz
(≈ the default band) and 5 kHz.

| Case (band 1 kHz unless noted) | hard → polyBLEP | → exp 0.5 ms | → exp 2 ms | → cos 1 ms | → cos 3 ms |
|---|---|---|---|---|---|
| 62.6 Hz, normaliser output (dB above 2 kHz, rel. to between pulses) | 60.2 → 60.1 | 46.7 | 39.0 | 39.4 | 29.8 |
| 62.6 Hz, band 5 kHz, normaliser output | 65.1 → 64.7 | 45.1 | 36.6 | 31.9 | 30.2 |
| 223.7 Hz, normaliser output | 34.9 → 34.8 | 27.1 | 21.2 | 23.5 | 14.9 |
| 1/1 ×1/8 (slow), band-pass output | 148.1 → 147.9 | 129.9 | 117.9 | 117.8 | 95.3 |
| 1/1 ×1/8 (slow), normaliser output | 80.5 → 80.5 | 80.8 | 80.8 | 79.8 | 79.6 |
| 1/1 ×1/8, band 40 Hz: share of \|y\| > 0.999 in 3 ms | 0.99 → 0.99 | 0.97 | 0.93 | 0.92 | 0.85 |

Reading [hypothesis: scratch]: polyBLEP leaves the click as it is; switch-and-ramp removes ≈ 10–35 dB of the
click's high band on audio-rate voices; on slow voices the band-pass output improves by ≈ 15–55 dB but the
normaliser re-creates a full-scale edge (it limits to ±1 while the new peak grows), so there the remedy
mainly softens the band-passed ring, not the event. The window method is coarse (single pulses, phase
of the window not averaged); the numbers rank the methods, they are not levels.

## 7. Not reached / open

- [open] The original's Par Sync reset and its Ph unit (module render M2c, `renders.md`); whether NI's
  sync oscillators band-limit the reset at all (the ADSR tutorial on Reaktor hard sync [A1] could not be
  read: the page body did not load).
- [open] Which clicks the user hears (§5 step 1), and the declick time by ear.
- Not covered: sub-sample placement of the grid pulse (timing below one sample; unrelated to the click);
  the `OldNewParaSwitch` click at 1 Hz (§1.4), which a short crossfade of the switch would also cover.
- NI's "SineSync" PDFs [NI2] (sine hard sync without aliasing) returned an HTML page instead of a PDF.

## Sources

Primary, read:

- [V1] VCV Community, "Venom Development blog - New VCO soft sync mode and enhanced XM-OP depth CV",
  post 624 (DaveVenom, 2026-11-28) and posts 613–631 (read through the Discourse JSON `/t/22809/<n>.json`):
  https://community.vcvrack.com/t/venom-development-blog-new-vco-soft-sync-mode-and-enhanced-xm-op-depth-cv/22809/624
- [V2] DaveBenham/VenomModules, commit `1af5852` "Add 0 crossing S&H option to Shaped VCA for clickless
  operation" (`src/ShapedVCA.cpp`, `manual/ShapedVCA.md`), linked from post 624 through CI run 46065048671:
  https://github.com/DaveBenham/VenomModules/commit/1af5852d9a22554d9b20e9f0bbbcd7e6f3de3380
- [V3] Same thread, post 613 (DaveVenom, 2026-11-24), the phase threshold soft sync:
  https://community.vcvrack.com/t/venom-development-blog-new-vco-soft-sync-mode-and-enhanced-xm-op-depth-cv/22809/613
- [V4] DaveBenham/VenomModules, branch `Dev` @ `ce44c68`, `src/VCOUnit.cpp` lines 436–512 (sync, phase
  threshold): https://github.com/DaveBenham/VenomModules/blob/ce44c68975178a535482d10af7eea28cf2969b9f/src/VCOUnit.cpp
- [E1] Expert Sleepers, Persephone product page: https://expert-sleepers.co.uk/persephone.html
- [P1] M. Puckette, *The Theory and Technique of Electronic Music*, section "Muting":
  https://msp.ucsd.edu/techniques/latest/book-html/node62.html (chapter section "Continuous and
  discontinuous control changes": https://msp.ucsd.edu/techniques/latest/book-html/node61.html)
- [P2] Same book, section "Switch-and-ramp": https://msp.ucsd.edu/techniques/latest/book-html/node63.html
- [VCV1] VCVRack/Fundamental @ `ce33264`, `src/VCO.cpp` (minBLEP at the sync's sub-sample position, hard
  and soft sync): https://github.com/VCVRack/Fundamental/blob/ce3326407eb49ba188509b07912d58772b22e284/src/VCO.cpp
  ; VCVRack/Rack @ `061ccf6`, `include/dsp/minblep.hpp`:
  https://github.com/VCVRack/Rack/blob/061ccf63c1758599396ac1bb10d47345d9d34076/include/dsp/minblep.hpp
- [MI1] pichenettes/stmlib @ `d18def8`, `dsp/polyblep.h`:
  https://github.com/pichenettes/stmlib/blob/d18def816c51d1da0c108236928b2bbd25c17481/dsp/polyblep.h
- [MI2] pichenettes/eurorack @ `f4cfa76`, `plaits/dsp/oscillator/variable_shape_oscillator.h` (sync with
  polyBLEP and `reset_time`):
  https://github.com/pichenettes/eurorack/blob/f4cfa7697095a28d292bff758beb51deb49b5a86/plaits/dsp/oscillator/variable_shape_oscillator.h
- [N1] NI, *REAKTOR 5.5 Module Reference* (2011), ch. 6 intro, §6.3 Saw Sync, §6.10 Parabol, §6.11 Par
  FM, §6.12 Par Sync: https://docs.native-instruments.com/pdf-guides/Reaktor_5_Modules_and_Macros_Reference_English.pdf
- [N2] NI, *REAKTOR 6 Building in Primary* (6.3, 04/2019), §18.7.1 "Basic Audio Oscillators", "FM and
  Sync variants": https://docs.native-instruments.com/pdf-guides/REAKTOR_6_Building_in_Primary_English_0419.pdf

Papers (cited through their code users and indexes; not re-read here):

- [B1] E. Brandt, "Hard Sync Without Aliasing", Proc. ICMC 2001, pp. 365–368 (cited in VCV's
  `minblep.hpp`): https://www.cs.cmu.edu/~eli/papers/icmc01-hardsync.pdf
- [B2] V. Välimäki, A. Huovilainen, "Antialiasing Oscillators in Subtractive Synthesis", IEEE Signal
  Processing Magazine 24(2), 2007, pp. 116–125 (polyBLEP), doi:10.1109/MSP.2007.323276:
  https://doi.org/10.1109/MSP.2007.323276 [search only for the bibliographic data]
- [B3] V. Välimäki, J. Pekonen, J. Nam, "Perceptually informed synthesis of bandlimited classical
  waveforms using integrated polynomial interpolation", JASA 131(1), 2012:
  https://mac.kaist.ac.kr/pubs/ValimakiPeknenNam-jasa2012.pdf
- [B4] F. Esqueda, V. Välimäki, S. Bilbao, "Rounding Corners with BLAMP", DAFx-16, Brno 2016:
  https://dafx.de/paper-archive/details/xRM0GiuF-JmeN0_aaP9VNg

Forums, secondary:

- [NI1] NI Community, "Hard sync and reset to any phase" (body did not load; search summary only):
  https://community.native-instruments.com/discussion/comment/11095
- [NI2] NI, SineSync PDF (did not load as PDF): https://www.native-instruments.com/fileadmin/ni_media/downloads/pdf/SineSync.pdf
- [K1] KVR, "Sine hard sync" (DSP and Plugin Development, 2020–2023; higher-order BLEPs for sine sync)
  [sourced, summary]: https://www.kvraudio.com/forum/viewtopic.php?p=8790515
- [A1] ADSR Sounds, "Digital Hard Sync in Reaktor" (body not loaded; search summary: the primary sync
  oscillators make "an attempt at bandlimiting" but alias audibly) [search only]:
  https://adsrsounds.com/reaktor-tutorials/digital-hard-sync-in-reaktor

Local:

- `devices/tg/gen/tg.genexpr` (commit `6877912`); `devices/tg/docs/port-decisions.md` §3.6, §3.7, §9.1,
  §9.5, §9.6, §9.7; `signal-flow.md`; `engine-interface.md` §4; `renders.md` M2;
  `docs/research/notes/reaktor-fundamentals-and-porting-2026-11-24.md`; `.claude/rules/gen.md`.
