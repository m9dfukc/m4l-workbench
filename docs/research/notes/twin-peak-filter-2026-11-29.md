# Rob Hordijk's Twin Peak filter: topology, modulation, and whether it should replace the Band section

Date: 2026-11-29. Research only; nothing was built, no Max, no Live, no audio.

**Question:** what exactly is Hordijk's "Twin Peak" filter (Blippoo Box resonator, Hordijk 5U
TWINPEAK, Epoch Modular Twinpeak), how does the Benjolin filter compare, which digital models exist,
and should the per-voice **Band** section of `devices/aliasing/` be replaced by a Twin Peak style
filter? Which modulation targets would that bring?

Evidence markers as in `CLAUDE.md`. Bracketed keys such as [H1] point to the Sources list at the end.
Two extra qualifiers:

- **[sourced, summary]** = read through the WebFetch tool, whose answer is a model summary of the
  page; quoted words came back marked as verbatim but were not checked character by character.
- **[search only]** = the claim comes from a search-engine summary; the page itself was not read.

`genexpr:N` = `devices/aliasing/gen/aliasing.genexpr`, line N (working tree of branch `rungler` at
commit 23ad340). Builds on `rungler-modulator-2026-11-29.md` (Rungler, Benjolin schematic, the
Blippoo paper as source [H1] there); not repeated here.

## Summary

- **Topology [sourced: H1, HB, SD].** Two **parallel resonant low-pass filters**, one of them fed
  with the **inverted** input (equivalent to subtracting the outputs). With equal passband gains the
  low band cancels and what remains is a **band-pass between the two cutoffs, with a resonant peak at
  each edge**. It does not matter which cutoff is higher: the filters may cross and a passband stays;
  only when both are tuned equal does it close almost completely. Resonance is **shared** (one knob);
  that keeps the two passband gains equal, which the cancellation needs.
- **Slope.** Blippoo Box: two **3-pole** (18 dB/oct) low-passes, six poles in all, resonance fixed
  "at the point of near oscillation" [sourced: H1]. Hordijk 5U TWINPEAK: two 18 dB low-passes, "in
  essence ... a 36dB bandpass filter" [sourced: HB, SD]. Epoch Modular Twinpeak (designed by Hordijk
  for Epoch): **12 dB** [sourced, summary: EP1, SL]. Versions differ; see §1.3.
- **Signature extras [sourced: H1].** (a) Pulses excite it ("ping"): two damped sines. (b) An
  "all-harmonic" distortion made by feeding the **output of the second pole of a 3-pole low-pass back
  to its own cutoff** (one resistor; 120° phase, a stand-in for a quadrature signal); beyond a level it
  turns chaotic and bifurcates (sub-octaves). The Benjolin's 2-pole filter uses the same trick from its
  first pole [sourced, summary: H2].
- **Controls on the hardware.** Hordijk 5U: Peak 1, Peak 2 cutoffs; Peak 1 Mod / Peak 2 Mod
  attenuverters; linked Cutoff Mod; 1 V/oct to both; shared Peaking; Curve A/B (low-pass ↔ band-pass
  by cross-feeding each input into the other filter); VCA [sourced: HB, SD]. Epoch adds Dual Mod
  (moves both, keeps the interval) and Res CV [sourced, summary: EP2, SL].
- **Blippoo Box modulation of the peaks.** The paper only says the chaotic core "produces control
  signals that modulate the complex resonator" [sourced: H1]. Two independent code models agree on
  five resonator controls: Peak 1, Peak 2, Rungler → Peak 1, Rungler → Peak 2, and **S&H → both peaks
  in opposite directions** ("spread") [sourced: SC, MQ]; a VCV builder describes the box's revisions
  the same way [sourced, summary: VCV1]. No first-party panel listing was found.
- **Benjolin filter [sourced: H2, ALA].** A "plain vanilla 2-pole state variable" (12 dB) with LP,
  BP, HP outputs, resonance up to the brink of oscillation, first-pole self-FM distortion, input =
  the comparator PWM of the two oscillators plus a bit of the Rungler. One peak, not two.
- **Our Band already makes two resonant edge peaks** [code: genexpr:776–844]: Pass mode is HP(low
  edge) → LP(high edge) in series, both resonant. What a Twin Peak adds is not "two peaks" as such but
  **parallel subtraction** (peaks may cross, cancel when they meet), **two independently modulatable
  peaks**, the **LP ↔ BP curve**, odd-pole **ladder** character and the **pole-2 self-FM** "colour".
- **Recommendation [hypothesis].** Worth doing for *Aliasing Rungler*, as a Band **mode** (or a
  device-specific filter) rather than a silent replacement in the shared DSP, because it would change
  *Aliasing Anti* too and drop Reject. CPU per voice is about the same as today (§5.2). Best new
  targets: **Peak 1**, **Peak 2**, **Peak Spread** (opposite directions), **Peaking**; second tier
  **Curve** and **Colour** (self-FM).

## 1. Topology

### 1.1 The Blippoo Box "twin peak resonator" (Hordijk's own text)

From Hordijk's paper [H1] (read in full, pp. 38–42; quotes verbatim from the PDF text):

- "The resonator is a complex bandpass filter, with two strong resonances on the edges of the
  passband. Resonance is fixed at the point of near oscillation. Six filter poles are combined to
  produce this resonator. Basically the resonator is a combination of two parallel, highly resonant
  3-pole low-pass filters. The output of the second filter is subtracted from the output of the
  first filter, thus removing the lowest band and producing a bandpass response." [sourced: H1]
- Crossing: "it does not matter if one of the two low-pass filters is tuned lower or higher than the
  other; there will always be an audible passband. This is in contrast to a bandpass filter made of a
  low-pass and a high-pass filter in series, where the low-pass always needs to be tuned higher than
  the high-pass." [sourced: H1]
- Equal gain condition: "The parallel low-pass filters form a bandpass filter under the condition that
  passband gain of both filters is equal, which is in general the case when the resonance settings are
  equal." [sourced: H1]
- Closing: "Only when the two low-pass filters are tuned exactly equally does the passband become so
  narrow that it almost fully blocks the input signal." [sourced: H1]
- Name: "Because there are two strong resonance peaks, I baptized the resonator the 'twin peak
  resonator', with a wink of an eye to ... David Lynch." [sourced: H1]
- Input: "the same pulse train that is used to trigger the sample and hold circuitry" (the comparator
  pulses of the two triangles), so at sub-audio rates it plays percussive pings, "two quite clean
  damped sine waves" without the built-in distortion. [sourced: H1]

### 1.2 Hordijk 5U TWINPEAK module

- "two 18dB low-pass filters in parallel, and a built in VCA"; one filter's input phase-inverted so
  it is subtracted when summed [sourced, summary: SD].
- Hordijk Modular Blog, 2018-02-25 (no individual author named; not a Hordijk quote): "Basically the
  subtraction is not done at the outputs ... but the input to one of the filters is inverted in phase.
  This has exactly the same effect as subtracting the outputs." Filters are "only sharing the
  resonance knob". "So, in essence the Twinpeak is a 36dB bandpass filter", compared with a 12 dB
  state variable whose band-pass edges are "only 6dB". [sourced, summary: HB]
- **Curve A / Curve B** route the inputs: "For input A its signal always goes into filter one" and "the
  curve A knob sets how much of the input signal goes into filter two" (inverted); B mirrors it. Both
  at low-pass = two independent low-passes; both at band-pass = both inputs band-passed; mixed and
  intermediate settings allowed. [sourced, summary: HB, SD]
- Resonance: as it rises "two resonant peaks appear, one at the low cutoff and one at the high
  cutoff"; at maximum "a very good 'ping' characteristic". [sourced, summary: HB]
- Not found: a schematic of the 5U TWINPEAK or of the Blippoo resonator, so **how the 3-pole
  resonance is made** (global feedback around three poles, or a 2-pole resonant stage plus one pole)
  is unknown. [open]

### 1.3 Where sources disagree

| Item | Claims | Reading |
|---|---|---|
| Slope | Blippoo 3-pole [H1]; Hordijk 5U 18 dB [HB, SD]; Epoch Twinpeak "12db" [EP1]; Epoch MK2 "4-pole" [EP2] vs. "dual 12 dB" [SL]; Nekyia Ceremony 18 dB vs. 12 dB by retailer [search only: NK] | different products; "4-pole" probably counts 2 × 2 poles [hypothesis] |
| Where the inversion sits | blog: at one filter's input [HB]; paper: second output subtracted [H1] | equivalent for a linear filter; **not** equivalent once the filters distort [hypothesis] |
| Epoch's "Curve" | called a "wave folding" circuit that morphs LP ↔ variable-width BP [sourced, summary: EP1, EP2] | likely the same cross-feed curve under a marketing name; no schematic [hypothesis] |
| Blippoo peaks modulated by Rungler/S&H | yes, with version history [VCV1, Koen Kaptijn 2023-05-10/11]; "do not directly modulate the peaks" [VCV5, same author, 2025-01-14] | the 2025 post describes his patch's routing; code models [SC, MQ] and [H1] ("control signals that modulate the complex resonator") support direct modulation [hypothesis] |

## 2. Modulation inputs on the hardware

| Device | Cutoff controls | Mod inputs | Resonance | Other |
|---|---|---|---|---|
| Hordijk 5U TWINPEAK [HB, SD] | Cutoff Peak 1, Cutoff Peak 2 | Peak 1 Mod, Peak 2 Mod (attenuverters, zero at noon, left = inverted); Cutoff Mod (both, linked); 1 V/oct (both) | Peaking, shared | Curve A/B; In A/In B; VCA (normalised; often fed by OSC SYNC sub/synced outs and DUAL ENV) |
| Epoch Twinpeak MK2 [EP2, SL] | Peak A, Peak B | Mod A, Mod B (attenuverters); **Dual Mod** (both, "ideal to preserve intervals", ~0.5 V/oct at full); 1 V/oct (~5 oct) | Res/Ping knob + **Res CV**, shared | Curve; Lvl/In Fade crossfader of two inputs; pings sustain 4–5 s at low cutoffs |
| Klangbau Köln Twin Peak Filter (2016; "two inverse-parallel LP filters"; page names Hordijk) [KB] | joystick per filter | CV1, CV2 (1 V/oct, one per filter); **Res Mod** ("great for vocal sounds") | shared | inputs routed to "two tracking controllers"; 14 HP [sourced, summary] |
| Blippoo Box [H1; code models SC, MQ; VCV1] | Peak 1, Peak 2 | Rungler → each peak; S&H → peaks in opposite directions (a panel label "S&H > SPRD PK" is reported [VCV1]) | fixed near oscillation | input = comparator pulses; ext in; pole-2 self-FM built in |

Typical use in the Blippoo Box: the stepped Rungler values jump the peaks per clock, the S&H
"time-warp" value spreads or squeezes the pair, the comparator pulses ping the resonator in the rhythm
of the core, so pitch, timbre and rhythm all come from the same two oscillators [sourced: H1; code: SC
l. 56–58, MQ l. 141–143]. In the SuperCollider model the Rungler moves both peaks in the same
direction with separate depths (1000 Hz and 3000 Hz, linear) and the S&H moves them apart
(`-sah` on peak 1, `+sah` on peak 2) [sourced: SC]; Meng Qi's Faust model does the same in semitones
(`r_to_peak1`, `r_to_peak2`, `sh_sp_peaks` with signs −1/+1) [sourced: MQ l. 50–56, 141–142].

## 3. Benjolin filter, for comparison

- Hordijk, 2009-11-14: "The filter is a plain vanilla 2-pole state variable with some added tricks."
  "Two SSM2164 gaincells drive integrating opamps to create the poles." Cutoff range "something like
  18 octaves". Gain cells limited to unity because "filter poles really don't like" more. Input: the
  two triangles "compared" to one PWM wave, "To this PWM wave is added a bit of the stepped rungler
  wave". Resonance pot with an antilog-ish curve; as resonance rises, some input is subtracted to keep
  the level. One resistor gives "all-harmonics distortion ('tube-like')" using "the sine-cosine
  relationship between the outputs of both poles"; R39 (100k) goes "from the output of the first pole
  to the frequency modulation input". "Filter sweep" = oscillator 2's triangle on the cutoff.
  [sourced, summary: H2]
- Benjolin V2 (After Later Audio with Hordijk, 2020): "a more or less 'standard' voltage controlled
  12dB state-variable filter", outputs lp, bp, hp; set up so that "resonance set to fully cw it is on
  the brink of oscillation"; pings on flanks; LP/BP/HP phase 0°/90°/0°, so a notch needs an external
  inverter; controls Freq, Resonance, **Rungler** (amount of Rungler CV on cutoff), CV Freq; HP → CV
  Freq morphs a self-oscillating sine toward a saw. [sourced: ALA pp. "Filter", "The filter"]
- The Rungler-on-cutoff path of the original DIY schematic is documented in
  `rungler-modulator-2026-11-29.md` §2.2 (RUNCV → pot → filter CV summer).

**Difference** [hypothesis, from the above]: the Benjolin filter is one 2-pole resonance (one peak,
choice of LP/BP/HP); the Twin Peak is two odd-order low-passes subtracted (two peaks, always a BP
between them, peaks independently movable, steeper skirts). Both share Hordijk's habits: resonance
near self-oscillation, pinging by pulses, self-FM from an inner pole for "organic" distortion.

## 4. Digital implementations

| Implementation | How the filter is modelled | Licence | Marker |
|---|---|---|---|
| olaf, sccode "blippoo Box" (2019-05-24); vendored in cfdrake/blippoo @ `c6e5cab` (norns) | `RLPF(in, f1, r) + RLPF(-in, f2, r)`: two 2-pole resonant LPs, second input inverted, summed; cutoffs folded to 20 Hz–20 kHz and lagged 5 ms "to keep the filter stable"; no in-filter distortion (author: could not build it) | none stated on sccode; repo has no licence file per GitHub API | [sourced: SC] |
| Meng Qi, "Blippoo for Wingie" `Blippoo.dsp` (Faust, 2022) @ `93306d9` | **not** a subtraction: two separate 2-pole band-passes (bilinear, Q fixed at 31), one per stereo channel, then DC blocker and `cubicnl` | file header "BSD", repo `LICENSE` GPL-3.0 (they disagree) | [sourced: MQ] |
| Koen Kaptijn's VCV Blippoo patches (2023–2025) | two LPs subtracted; Slime Child LP4+, later Cytomic CF100 or Vult; **LP2 (or BP2) fed back to cutoff FM** for the even-harmonic colour; DaveVenom tried 3P-with-2P-feedback and preferred it | patches, not code | [sourced, summary: VCV1, VCV4, VCV5] |
| Squinky F2 "Par" mode (VCV) | one cutoff + "R Spread" setting the distance of two resonant peaks; "effectively a self contained Twin Peaks" (DaveVenom), designed without knowing the original | — | [sourced, summary: VCV2] |
| Cella "Twin Peaks" (VCV Library) | "Dual resonant filter inspired by ... Rob Hordijk's TwinPeak filter. Made to be pinged." | not checked | [search only: CE] |
| Nekyia Circuits Ceremony (analog Eurorack, 2026) | twin-peak with LP ↔ BP morph, cross-filter FM, per-filter feedback, VCA | hardware | [search only: NK] |
| Nord Modular G2 attempt (norduserforum, 2024) | not readable (HTTP 403) | — | [search only: NUF] |

No Reaktor User Library, Max, Pd, Csound or academic DSP model of the Twin Peak was found. No code was
copied into this repository.

## 5. Character

- Pinging: pulses give "two quite clean damped sine waves" (Blippoo) [sourced: H1]; Epoch pings
  "sustain for 4 to 5 seconds" at low cutoffs [sourced, summary: EP1, SL].
- Pole-2 self-FM "seems to emphasize the spaciousness in the sound and add a quality that Blippoo Box
  owners describe as 'organic'"; overdriven it "will start to exhibit bifurcations, producing partials
  that are one or a multiple of an octave lower" [sourced: H1].
- Vocal / formant: "great for vocal sounds" (Res Mod) [sourced, summary: KB]; two Twinpeaks for four
  swept peaks as vowel-like effects; audio-rate cutoff modulation for "metallic" percussion
  [sourced, summary: HB].
- Why it appeals [hypothesis]: always passes something (hard to "lose" the sound by modulating),
  two peaks move independently so random/stepped mod gives formant-like jumps instead of one wah, and
  the edges are steep enough that the peaks dominate.

## 6. Implications for Aliasing Rungler

### 6.1 What the current Band does [code: genexpr:214–223, 576–584, 776–844]

Per voice, every sample: centre = Band Center × Spread × matrix (`m_bc`, ±4 oct) × audio-rate FM from
the raw core; edges `flo`, `fhi` = centre × 2^(∓Width/2), clamped 10 Hz … 0.45 fs. Pass = HP(flo) →
LP(fhi) in series; Reject = LP(flo) + HP(fhi) in parallel. 12 dB = one resonant SVF per edge, 24 dB =
Butterworth stage + resonant stage (Q 1.3066 … 18). Four TPT SVF stages (8 states) and two `tan` per
voice per sample. The edges cannot cross (Width ≥ 0.2).

### 6.2 Pros and cons of replacing Band with a Twin Peak

| Aspect | Pro | Con |
|---|---|---|
| Sound | parallel subtraction: crossing peaks, near-null when they meet, steeper skirts with odd-order LPs; pole-2 self-FM gives Hordijk's "organic" colour and chaos at high drive; pings when the read pointer jumps | our series HP→LP with resonance **already** gives two edge peaks; at moderate settings the audible difference may be small [hypothesis, must be heard: open]; near-equal cutoffs nearly silence a voice (with Spread across voices, some voices may vanish) |
| CPU (×5 voices) | two 3-pole ZDF ladders = 6 one-pole states, 2 `tan`, one shared-denominator solve each; about today's cost (8 states, 2 `tan`); a 2 × 2-pole SVF variant is cheaper than today's 24 dB [hypothesis] | a `tanh` in each loop (needed above k ≈ 8) and the self-FM add ~2–4 transcendental calls per voice-sample; still small next to the core [hypothesis, not measured] |
| Parameter count | Center + Width map 1:1 to the two peaks (peaks = centre × 2^(∓distance/2)), so the face can stay | adding Curve and Colour = +2; per-peak mod depths would add more; Slope 12/24 and Mode lose meaning |
| Fit with the Rungler | it **is** Hordijk's pairing: Rungler → peaks, S&H → spread; the device already has the Rungler as a source | the Rungler in this device is clocked by pointers, often far from the Blippoo regime (see the Rungler note §Summary) |
| Pass/Reject | — | Reject (band-stop) has no Twin Peak equivalent; a complement `x − TP(x)` is not a clean notch with odd-order LPs [hypothesis] |
| Width / Slope | Width becomes Peak Distance and may go negative (crossed) | Width 10 = "open" has no exact analogue (Curve = LP would be the closest); Slope 12/24 disappears or becomes 2-pole/3-pole |
| Shared DSP | — | both devices share `aliasing.gendsp`: a replacement changes *Aliasing Anti* too; a mode or a second `.genexpr` is needed to keep Anti's sound |
| Live parameter naming | new Long Names ("Peak 1", "Peak 2", "Peak Spread", "Peaking", "Curve", "Colour") are clear | changing or repurposing a Long Name breaks value recall in Sets and presets ("this will break the parameter value recall"; `m4l-presets-names-steps-2026-11-29.md` §1.4); keeping "Band Center"/"Band Width" while their meaning changes keeps recall but silently changes old Sets' sound |

### 6.3 Candidate modulation targets

Today: Band Center (matrix row `bc`), Res Freq (`rf`) [code: genexpr:164, 777, 660].

| Target | What it does | Hardware precedent | Priority [hypothesis] |
|---|---|---|---|
| **Peak Center** (= today's Band Center) | moves both peaks, keeps the interval | Cutoff Mod / Dual Mod / 1 V/oct [HB, EP2] | keep (preserves current presets' routing) |
| **Peak 1** | low (or first) peak alone | Peak 1 Mod [HB]; Rungler → Peak 1 [SC, MQ] | high |
| **Peak 2** | second peak alone | Peak 2 Mod; Rungler → Peak 2 | high |
| **Peak Spread** (distance, opposite directions) | widens/narrows the band; through zero the peaks cross and null | Blippoo S&H → spread [SC, MQ, VCV1]; Squinky R Spread | high (cleanest one-knob "twin" gesture) |
| **Peaking** (shared resonance) | damping; pings longer/shorter | Res CV / Res Mod [EP2, KB] | medium (stepped mod into near-oscillation is the danger zone; keep it smoothed) |
| **Curve** (LP ↔ BP) | how much of the inverted path is subtracted | Curve A/B [HB] | low–medium |
| **Colour** (pole-2 self-FM amount) | harmonic colour → chaos | Blippoo built-in [H1]; Benjolin R39 [H2] | low (better a knob than a target) |
| Band FM (existing audio-rate FM from the core) | keep; could get a per-peak split | Benjolin CV Freq | keep |

Note: with Peak Center, Peak 1, Peak 2 and Peak Spread all as targets the space is redundant (two
degrees of freedom); offering Center + Spread on the matrix and Peak 1 / Peak 2 as Rungler-only
depths (the Blippoo layout) avoids that [hypothesis].

### 6.4 DSP sketch (words and pseudo-code) [hypothesis: design, untested]

Two variants; both per voice, per sample, inside the existing loop, coefficients per sample as today.

**A. Cheap: two 2-pole TPT SVF low-passes subtracted** (Epoch-like, 12 dB edges). Reuses the
current SVF code. An SVF low-pass has DC gain 1 for every Q, so with shared `k` the equal-gain
condition holds exactly.

```
f1 = clamp(cen * exp2(-0.5 * dist + d1), 10, nyq)   // dist may be negative: peaks cross
f2 = clamp(cen * exp2( 0.5 * dist + d2), 10, nyq)
lp1 = svf_lp(x,          f1, k)                     // k = 1/Q, shared
lp2 = svf_lp(curve * x,  f2, k)
tp  = lp2 - lp1                                     // f2 > f1: BP between them; crossed: polarity flips only
```

**B. Hordijk-like: two 3-pole ZDF ladders subtracted, pole-2 self-FM.** Three one-pole TPT
low-passes (`G = g/(1+g)`, `g = tan(pi*fc/sr)`) with global negative feedback `k`. Solve the
zero-delay loop in closed form, as for a 4-pole ladder but with `G^3`:

```
S  = G*G*s1/(1+g) + G*s2/(1+g) + s3/(1+g)      // state contributions (TPT one-pole form)
y3 = (G*G*G * x + S) / (1 + k*G*G*G)           // linear solve
u  = x - k * y3                                 // optionally tanh(u) (semi-implicit) above k ~ 7
y1 = onepole(u, s1); y2 = onepole(y1, s2); y3 = onepole(y2, s3)   // update states
fc_next = fbase * exp2(colour * y2_prev)        // Blippoo self-FM from pole 2, one sample late
```

Facts for tuning [hypothesis: derived, not from a source]: three equal poles reach −180° where each
shifts −60°, i.e. at `ω = √3·ωc`, with `|H1| = 1/2` per pole, so self-oscillation starts at **k = 8**
and the resonant peak sits at **√3 × the pole cutoff**: set `fc = f_peak / √3` so the parameter names
the peak. DC gain is `1/(1+k)` for both ladders, so with shared `k` the subtraction still cancels at
DC; compensate level with `(1 + k)` (or part of it) on the input.

**Stability at high resonance:**

- The linear ZDF ladder is stable for `k < 8` at any `g` (denominator `1 + k·G³ > 0`); at `k ≥ 8` it
  oscillates and grows without bound unless a saturator (`tanh`) is in the loop. Cap Peaking below 8
  or put `tanh` on `u`. The SVF variant is stable for any `k > 0`; keep `k ≥ ~0.05` (Q ≤ 18 today).
- Self-FM and audio-rate FM swing `fc`: keep the existing clamp 10 Hz … 0.45 fs (tan(0.45 π) ≈ 6.3)
  and apply it **after** all modulation sums; feed back the previous sample's `y2` (one-sample delay,
  as `History`), never solve it implicitly.
- Peak gain near oscillation is large (two peaks add); the device's per-voice level and final
  `fixnan` → `fixdenorm` → `clip` safety stage stay mandatory (`.claude/rules/gen.md`). Stepped
  Rungler jumps of the cutoff into a near-oscillating filter can ring loudly: smooth the cutoff by a
  few samples only if the sound demands it (SC model lags 5 ms "to keep the filter stable" [SC]).
- Denormals: `fixdenorm` on all six states, as today.
- Coinciding cutoffs nearly silence the voice (by design [H1]); with Spread across voices, some voices
  may sit at a null. A small minimum distance or a level compensation by `|dist|` is a design choice.

### 6.5 Suggested next steps [hypothesis]

1. Decide by ear first: an offline render (host harness, `devices/aliasing/test/host/`) of variant A
   against today's Pass 12 dB at equal edges and resonance, and with Rungler → Peak 1/Peak 2 vs. →
   Center, before any shell change.
2. If it earns its place: add it as a Band mode for *Aliasing Rungler* only (or a separate
   `.genexpr`), keep *Aliasing Anti*'s Band untouched, and settle Long Names once (presets note §1.4).
3. Open for the user: whether Reject/Width-open must survive in *Aliasing Rungler*; the face slots for
   Curve and Colour.

## Sources

Primary (Hordijk) and first-party:

- [H1] Rob Hordijk, "The Blippoo Box: A Chaotic Electronic Music Instrument, Bent by Design",
  Leonardo Music Journal 19 (2009), pp. 35–43; publisher listing https://muse.jhu.edu/article/363697
  (paywalled). Read in full from the unofficial copy
  `https://ho4yo3.neocities.org/documents/Hordijk Rob (2009) The Blippoo Box - A Chaotic Electronic Music Instrument, Bent by Design.pdf`
  (text extracted locally with `pdftotext` into `$TMPDIR`, not kept).
- [H2] electro-music forum, "Benjolin schematics", Rob Hordijk's posts of 2009-11-14 and 2009-11-16:
  https://electro-music.org/forum/topic-38081.html [sourced, summary]
- [ALA] After Later Audio, *Benjolin V2 Manual, Rev B* (with Rob Hordijk, 2020), PDF, 24 pages, read
  in full: https://cdn.shopify.com/s/files/1/0591/4309/4430/files/Benjolin_V2_Manual_-_Rev_B_-_Links.pdf
- [HB] The Hordijk Modular Blog, "The TwinPeak Filter", 2018-02-25 (no individual author):
  https://thehordijkmodular.blogspot.com/2018/02/the-twinpeak-filter-best-filter-ever-in.html
  [sourced, summary; two fetches]

Builders and listings:

- [SD] sdiy.info wiki, "Rob Hordijk Twinpeak": https://sdiy.info/wiki/Rob_Hordijk_Twinpeak (links a
  NOVARS 2017 video of Hordijk explaining the filter, vimeo.com/240797280, not watched)
- [EP1] ModularGrid, Epoch Modular Twinpeak: https://modulargrid.net/e/epoch-modular-twinpeak
- [EP2] ModularGrid, Epoch Modular Twin Peak MK2: https://modulargrid.net/e/epoch-modular-twin-peak-mk2
- [SL] Schneidersladen, Epoch Modular Twin Peak VCF MK2:
  https://schneidersladen.de/en/epoch-modular-twin-peak-vcf-mk2
- [KB] Klangbau Köln, Twin Peak Filter page, 2016-11-01: https://hosting109638.a2f1e.netcup.net/?p=397
- [EPM] manuals.online, Epoch Modular TWINPEAK user manual (HTTP 403, not read; search only):
  https://manuals.online/epoch-modular/measuring-instrument/twinpeak/user-manual/1sf4l
- [NK] Nekyia Circuits Ceremony, retailer listings (search only), e.g.
  https://schneidersladen.de/en/nekyia-circuits-ceremony , https://modulargrid.net/e/nekyia-circuits-ceremony

Community and code (no code copied):

- [VCV1] VCV community, "Blippoo Box by Rob Hordijk", page 1 (Koen Kaptijn, DaveVenom, 2023-05-09 …
  05-11): https://community.vcvrack.com/t/blippoo-box-by-rob-hordijk/19842
- [VCV2] same thread, page 2 (DaveVenom, Squinky, 2023-05-21/22):
  https://community.vcvrack.com/t/blippoo-box-by-rob-hordijk/19842?page=2
- [VCV4] page 4 (2024): https://community.vcvrack.com/t/blippoo-box-by-rob-hordijk/19842?page=4
- [VCV5] page 5 (2025-01): https://community.vcvrack.com/t/blippoo-box-by-rob-hordijk/19842?page=5
- [SC] olaf, "blippoo Box", sccode, 2019-05-24: https://sccode.org/1-5bB ; norns port
  cfdrake/blippoo @ `c6e5cab`, `blippoo.sc` l. 20–24 (filter), 56–58 (peak modulation):
  https://github.com/cfdrake/blippoo/blob/c6e5cab61d79401e4a988d1614d5a4c1d748c180/blippoo.sc
- [MQ] Meng Qi, mengqimusic/bfw @ `93306d9`, `Blippoo.dsp` l. 50–56, 95–104, 141–146:
  https://github.com/mengqimusic/bfw/blob/93306d953c35dcc39126826756f6c113ed277b2a/Blippoo.dsp
- [CE] VCV Library, Cella "Twin Peaks" (search only): https://library.vcvrack.com/?tag=Filter
- [NUF] Nord User Forum, "Trying to create Hordijk Twin Peak Filter on G2" (HTTP 403, search only):
  https://norduserforum.com/viewtopic.php?p=177908

Local:

- `devices/aliasing/gen/aliasing.genexpr` (Band section l. 214–223, 576–584, 776–844)
- `docs/research/notes/rungler-modulator-2026-11-29.md`, `docs/research/notes/m4l-presets-names-steps-2026-11-29.md`
