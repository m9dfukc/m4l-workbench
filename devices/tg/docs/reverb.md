# tg — the original's reverb (R60L Reverb) and Boost, re-derived

Status: derived 2026-12-01 00:20 from the parser and a read-only capture session (00:05–00:10).
Corrected 2026-12-01 (port, §10 RV1): the two channels are **one cross-coupled loop**, not two
independent ones (§2, §5). Ported as a GenExpr library with a numerical reference and built into the
engine (§10–§12): compiled by Max 9.2.1 for the host test, and loaded and run in Live 12.4.16 on its
bundled Max 9.1.5 [measured: Live harness 2026-12-01, `live-test-2026-12-01.md` §2: clean console,
healthy silent takes]; **not yet heard**, so the sound is unjudged. Open: allpass sign convention, shelf order/slope/corner convention, LFO phase units,
the Slow Random's amplitude (§8, §12).

The TG-1S output chain is `voices → Boost → R60L Reverb → stereo inf norm → Out`
(`signal-flow.md` §1, §2 "Output"). This document describes what the reverb macro **does**, so that
an own implementation can be written in GenExpr without Reaktor. It is a library macro by another
author embedded in the ensemble (`inventory.md` §10): we re-derive its behaviour, we do not copy it.

Sources and markers (as in `inventory.md`):

- **[observed: parser]**: the local parser's dumps in `tools/local/out/tg/` (`tg1s-net.txt`,
  `tg1s.json`, `tg1s.txt`; local only).
- **[observed: capture HHMMSS]**: a screenshot of Reaktor 6.5.2 (standalone, audio off), driven
  read-only on 2026-12-01; files `tools/local/out/tg/captures-reverb/HHMMSS-<what>.jpg` (local only,
  never in git). Main ones: `000552-reverb-structure`, `000642-rv-diffL-structure`,
  `000934-rv-diffR-structure`, `000612-rv-damp-top-structure`, `000803-rv-phases-structure`,
  `000814-rv-mod1-structure`, and the Properties pages named after the module.
- **[code]**: computed from the formulas here (Python one-liners), not rendered.
- **[hypothesis]**: a reading of a Reaktor module's behaviour that no capture or measurement confirms.
- **[open]**: to be measured (render comparison) or read in Reaktor.

Units: Reaktor pitch P in semitones, `Exp(P) = 440 · 2^((P − 69)/12)` Hz (module 117, "Exp (P>F)");
`Exp_dB(L) = 10^(L/20)` (module 118, "Exp (Lvl → A)"); times in ms.

## 1. Panel and parameter mapping

Panel knobs of the macro [observed: parser, Properties strings; capture 000552]; all six are IC
targets of the `Random` macro's "Rvrb" randomiser (`inventory.md` §7).

| Knob | Range | Info text | Feeds |
|---|---|---|---|
| Size | −48 … 60 | "Room size" | `S' = 30 − Size` (Add −30, Negate) → the four delay pitches per channel; `Dffs = Size/240 + 0.5` → diffusion of all six allpasses |
| Decay (structure label empty; panel "Decay") | 0 … 120 | "Reverb time" | `P_RT = −Decay` → `RT = 1000 / Exp(−Decay)` ms |
| HiCut | 0 … 30 | "Damping of hi frequenties" | Hi Shelf gain `B = −HiCut` dB in both `Damp` macros |
| LoCut | 0 … 30 | "Damping of lo frequenties" | Lo Shelf gain `B = −LoCut` dB in both `Damp` macros |
| Daub | 0 … 2 | "Time jitter." | delay-time modulation (`phases`, §4) |
| Mix | 0 … 1 | "Reverb mix." | Smoother 100 ms → X of the output Crossfade (Sine curve) |

A second Size path `−(Size − 65)` (Add −65, Negate) ends unconnected [observed: parser + capture
000552]: dead.

**Size and Decay are pitch scales**: both end in `1000 / Exp(P)`, i.e. the period in ms of the pitch
P. +12 on Size doubles every delay time; +12 on Decay doubles the reverb time.

```
RT(Decay) = 1000 / Exp(−Decay) ms = 122.3 ms · 2^(Decay/12)                         [code]
Decay:  0 → 0.12 s, 12 → 0.24 s, 24 → 0.49 s, 36 → 0.98 s, 48 → 1.96 s, 60 → 3.9 s,
        72 → 7.8 s, 84 → 15.7 s, 96 → 31.3 s, 108 → 62.6 s, 120 → 125 s
Dffs(Size) = Size / 240 + 0.5:  −48 → 0.30,  0 → 0.50,  60 → 0.75
```

## 2. Signal flow

Two halves, `Diff L` and `Diff R`, with different delay sets, joined into **one loop through both
channels (a figure of eight)**: the feedback of `Diff L` goes through one `Damp` into the **R** input
sum, the feedback of `Diff R` through the other `Damp` into the **L** input sum. *(Corrected
2026-12-01; the first reading, "two independent mono reverbs", followed the layout, in which each
`Damp` sits next to the half it feeds.)* Evidence [observed: parser]: `tg1s.txt` line 54 (`Diff L`
`out1 'Feed' -> 12:Damp.in0`) and line 311 (`Diff R` `out1 'Feed' -> 11:Damp.in0`); lines 562–566
(`11: Damp`, at the top, `out0 -> 28:t110.in1`) and 589–593 (`12: Damp`, at the bottom,
`out0 -> 27:t110.in2`); lines 662 and 667 (Add 27 `-> Diff R.in0`, Add 28 `-> Diff L.in0`); the same in
`tg1s-net.txt` lines 142, 229, 294, 303, 105, 106. [observed: capture 000552, enlarged] the two
feedback wires run straight behind the modules: from `Diff R`'s Feed up to the top `Damp`'s In and
from `Diff L`'s Feed down to the bottom `Damp`'s In. It also explains the single "Z" below: one loop
needs one.

```
b_L ─► (+) ─► AP1_L ─► AP2_L ─► AP3_L ─┬─► [Z] D4_L ─► × g_L ─► Damp(hi P 96) ──┐
        ▲                              └─► wet_L                                 │
        │                                                                        ▼
        └── Damp(hi P 112) ◄─ × g_R ◄─ D4_R ◄─┬─ AP3_R ◄─ AP2_R ◄─ AP1_R ◄─ (+) ◄─ b_R
                                              └─► wet_R                    (+ 1e-4 in both sums)

out_c = Crossfade(Sine, X = S100(Mix); dry = b_c, wet = wet_c)
```

- `b_c` = the Boost's output for channel c (§6); it is both the reverb input and the dry signal.
- Sums: `x_L = b_L + fb_R + 0.0001`, `x_R = 0.0001 + b_R + fb_L` (one Add with three inputs each; the
  constant 0.0001 is a DC offset, presumably against denormals) [observed: parser + capture 000552].
  A signal on L reaches the R wet output only after the L loop delay, and the other way round.
- AP1..AP3: Reaktor **Diffuser Delay** (type 342), **Linear Interpolation**, **Max Delay 1000 ms**,
  inputs Dly (ms), Dffs, In [observed: capture 000653]. Info text: "Diffuser delay, containing a
  feedback delay. This is an allpass filter as used for constructing reverb effects. When Dly=0 this
  is a 1-pole allpass" [observed: capture 000654].
- `wet_c` = AP3's output = the main output of `Diff c` [observed: parser + capture 000642].
- D4: Reaktor **Single Delay** (type 340), **Linear Interpolation**, **Max Delay 1500 ms** (36000
  events) [observed: capture 000655]; info: delay time in ms at Dly, fractional times interpolated
  [observed: capture 000656].
- Loop gain `g_c` (RT law, §3), then a `Damp` (two shelves, §5), into the **other** channel's sum.
- **Implicit one-sample delay ("Z")**: in `Diff L` Reaktor shows its feedback marker at the
  Single Delay's In [observed: capture 000642]. In `Diff R`, the reverb level and the `Damp` macros no
  Z is visible at the Single Delay, the two Adds, the shelves or AP1's In [observed: capture 000934,
  000552, 000612]: the one loop through both halves is broken once, at `Diff L`'s Single Delay. So
  per sample Reaktor computes the R half first (fed by D4_L's output) and the L half after it, and
  the whole figure of eight holds exactly one extra sample.
- Output: a **Crossfade** (type 158, stereo instance: X, In0/In1 for L, In0/In1 for R), **Curve
  Sine**, Min Num of Ports 2 [observed: capture 000600, 000601]; X = Mix through a Smoother of
  **100 ms** [observed: capture 000602 `rv-mixS`]; In0 = dry `b_c`, In1 = `wet_c`. The crossfade's
  outputs go straight into the stereo `inf norm` [observed: parser].

Formulas, per sample n (delays in samples; `AP3(x; D)` = the three allpasses in series):

```
fb_L[n]  = Damp96 ( g_L · wet_L[n − 1 − D4_L] )      (Z + Single Delay; linear interpolation)
x_R[n]   = b_R[n] + fb_L[n] + 1e-4
wet_R[n] = AP3(x_R; D1_R, D2_R, D3_R, Dffs)
fb_R[n]  = Damp112( g_R · wet_R[n − D4_R] )
x_L[n]   = b_L[n] + fb_R[n] + 1e-4
wet_L[n] = AP3(x_L; D1_L, D2_L, D3_L, Dffs)
out_c[n] = b_c · w0(Xm) + wet_c · w1(Xm),     Xm = S100(Mix)
```

**Allpass form** [hypothesis: the info text says "allpass" and "feedback delay"; the sign
convention is not documented]: Schroeder allpass with coefficient Dffs,

```
v[n] = x[n] + Dffs · v[n − D]
y[n] = v[n − D] − Dffs · v[n]
```

(unity magnitude at all frequencies; the mirrored sign choice has the same magnitude response and a
different phase) [open: an impulse render through one Diffuser Delay pins the sign].

**Crossfade Sine curve** [hypothesis: the exact law]: equal-power,
`w0 = cos(π/2 · X)`, `w1 = sin(π/2 · X)`. Mix 0 = dry only, 1 = wet only. At Mix = 1 the output is
**only the allpass chain** (AP3), not the loop delay: D4's output only feeds back.

## 3. Delay times and the RT (decay) law

Each delay time comes from a `DMod` macro, `D = 1000 / Exp(P) + Mod` ms (`P2D` = Exp then
1000 / F), then an audio **Smoother of 100 ms** before the Dly input [observed: parser + capture
000642, 000656 `rv-dmodS`]. `P = S' + k`, with `S' = 30 − Size` and the per-delay offset k
[observed: parser; capture 000642 (L) and 000934 (R) show the constants]:

| Delay | k (L) | k (R) | modulation input |
|---|---|---|---|
| AP1 | +8 | +10 | M 1 (`phases` Mod 1) |
| AP2 | +4 | +6 | M 2 (Mod 2) |
| AP3 | 0 | +2 | M 3 (Mod 3) |
| D4 loop | −7 | −5 | M 4 (Mod 4) |

So `D = 1000/440 · 2^((39 + Size − k)/12)` ms. Within a channel AP1 : AP2 : AP3 : D4 =
1 : 2^(4/12) : 2^(8/12) : 2^(15/12) = 1 : 1.260 : 1.587 : 2.378; R is the same set × 2^(−2/12)
= 0.891. Unmodulated times in ms [code]:

| Size | L AP1 | L AP2 | L AP3 | L D4 | R AP1 | R AP2 | R AP3 | R D4 | Dffs |
|---|---|---|---|---|---|---|---|---|---|
| −48 | 0.85 | 1.07 | 1.35 | 2.02 | 0.76 | 0.96 | 1.20 | 1.80 | 0.300 |
| −24 | 3.41 | 4.29 | 5.41 | 8.10 | 3.03 | 3.82 | 4.82 | 7.22 | 0.400 |
| 0 | 13.62 | 17.16 | 21.62 | 32.40 | 12.13 | 15.29 | 19.26 | 28.86 | 0.500 |
| 12 | 27.24 | 34.32 | 43.24 | 64.79 | 24.27 | 30.58 | 38.53 | 57.72 | 0.550 |
| 24 | 54.48 | 68.65 | 86.49 | 129.59 | 48.54 | 61.16 | 77.05 | 115.45 | 0.600 |
| 36 | 108.97 | 137.29 | 172.98 | 259.17 | 97.08 | 122.31 | 154.10 | 230.89 | 0.650 |
| 48 | 217.94 | 274.58 | 345.95 | 518.34 | 194.16 | 244.62 | 308.21 | 461.79 | 0.700 |
| 60 | 435.87 | 549.16 | 691.90 | 1036.68 | 388.32 | 489.25 | 616.41 | 923.58 | 0.750 |

In samples at 48 kHz multiply by 48 (Size 0: L 654 / 824 / 1038 / 1555; Size 60: L D4 = 49 761
samples). All stay below the modules' Max Delay (1000 ms diffusers, 1500 ms loop), modulation
(±2 ms) included. At Size −48 every delay is 1–2 ms: the "reverb" becomes a metallic
comb/allpass resonator around 500–1000 Hz.

**RT law** (`RT` macro, one per channel) [observed: parser + capture 000642, 000657 `rv-loopgainS`]:

```
Lv = −60 · D4 / RT            dB per pass (D4 = the modulated D4 in ms, before its smoother)
g  = S100( 10^(Lv/20) ) = S100( 10^(−3 · D4 / RT) )      (Smoother 100 ms)
```

The standard "−60 dB after RT" loop gain, but computed from **D4 only**. The loop also runs
through AP1..AP3 and the shelves, so the real decay is longer than RT (more passes' worth of delay
per pass), shortened again by the shelves in their bands. One round trip of the figure of eight
passes both halves: gain `g_L · g_R`, mean delay `ΣD_L + ΣD_R` (an allpass delays by its D on
average), so the decay time is about `RT · (ΣD_L + ΣD_R) / (D4_L + D4_R)` = **2.62 · RT** at every
Size [code]; the reference model measures 2.5 … 2.8 · RT (§11).
Because RT and D4 both scale ×2 per 12 steps, the loss per pass depends only on `Size − Decay`:
`dB per pass = −60 · (D4/RT)`, with `D4/RT = 0.265 · 2^((Size − Decay)/12)` (L; R × 0.891) [code].
Examples (L) [code]: Size 0 / Decay 0 and Size 60 / Decay 60: g = 0.160 (−15.9 dB per pass);
Size 0 / Decay 60 and Size 60 / Decay 120: 0.944 (−0.50 dB); Size 0 / Decay 120: 0.9982;
Size 60 / Decay 0: g ≈ 0 (no loop at all, only the allpasses).

## 4. Modulation (Daub) — `phases` and `Mod`

From Daub (0 … 2) [observed: parser + capture 000552]:

```
F      = 0.5 · Daub            Hz: LFO rate and Slow Random cutoff        (Const 0.5 × Daub)
Spin   = Daub                  LFO amplitude A
Wander = (0.5 · Daub)²         Slow Random amplitude A                   (F × F)
```

`phases` holds four `Mod` macros and four Step Filters [observed: capture 000803]. One `Mod`
[observed: capture 000814]: an **LFO** (inputs F, A, W, Snc, Ph; outputs Sin, Tri, Pls) with
F = F, A = Spin, W unconnected, Ph = −0.125 constant, Snc = the previous Mod's LFO Sin; plus a
**Slow Random** (F, A) with F = F, A = Wander; output `m_k = LFO.Sin + SlowRandom`, and the LFO's Sin
also leaves as the macro's Snc output.

- LFO: Properties only Mono/Mute; info "Low frequency oscillator providing three different
  waveforms simultaneously. The symmetry of the waveforms is adjustable by (W)" [observed: capture
  000822, 000823].
- Slow Random: Properties only Mono/Mute; info "Generator for a smoothed, slowly varying random
  signal. The rate of the steps of the output signal is set by the System Control Rate. The speed of
  change of the values can be adjusted by (F) as the cutoff frequency of an internal (1-pole)
  lowpass filter" [observed: capture 000824, 000825].
- **Step Filter** ("StpFlt", type 418; In, Tol): "An event is only passed if the input value is
  larger/smaller than the previous input value +/- Tol" [observed: capture 000900]; Tol is
  unconnected (0), so it only drops repeated equal values: transparent.
- Routing [observed: parser + capture 000803]: `Ph k = StepFilter(m_k)` → `Diff L` M k;
  `Ph k+4 = −Ph k` (Negate) → `Diff R` M k. M 1..3 modulate AP1..AP3, M 4 the loop delay D4.
- Sync chain: Mod 1's Snc input is unconnected, so LFO 1 runs free; LFO 2's Snc is LFO 1's Sin,
  LFO 3's is LFO 2's, LFO 4's is LFO 3's; Mod 4's Snc output is unconnected [observed: capture 000803,
  zoomed]. (This corrects `signal-flow.md` §5 "Dead or odd wiring": nothing is mis-routed; the chain
  simply ends at Mod 4.) All four run at the same F, so the sync only fixes their relative phase:
  each LFO restarts at phase Ph = −0.125 when the previous one starts a cycle [hypothesis: Reaktor's
  LFO resets on a rising zero crossing at Snc; Ph in cycles (−45°) or in half-cycles (−22.5°) is
  [open]]. Result: four equal sines, each lagging the previous by a fixed step.

Formulas:

```
m_k(t) = Daub · sin(2π · (0.5·Daub) · t + φ_k) + r_k(t)        ms, at the control rate (400 Hz)
         φ_1 free, φ_{k+1} = φ_k − Δ,  Δ = 0.125 cycle [hypothesis]
r_k    = LP1(fc = 0.5·Daub Hz)( white steps of amplitude ≤ (0.5·Daub)² at 400 Hz ) [hypothesis:
         amplitude scaling of Slow Random]
D_k,L  = D_k(Size) + m_k,   D_k,R = D_k(Size) − m_k,   each then through the 100 ms Smoother
```

The LFO and Slow Random run at the control rate (events into the event-only Step Filter)
[hypothesis: from the Step Filter and the "System Control Rate" in the Slow Random info]; the 100 ms
smoother before each Dly turns the 2.5 ms steps into a smooth glide (roughly a first-order lag with
τ ≈ 100 ms [hypothesis]). Depth: ±Daub ms (≤ ±2 ms) at ≤ 1 Hz; the pitch wobble that causes is at
most `2π · 1 Hz · 2 ms` ≈ 1.3 % (≈ ±22 cents) at Daub = 2 [code]. At Daub = 0 all modulation is off.

## 5. Damping shelves (`Damp`, two in the loop)

Two `Damp` macros, each a Hi Shelf then a Lo Shelf in series [observed: parser + capture 000612,
000621, 000622, 000623]:

```
Damp(x) = LoShelf( HiShelf(x; P = P_hi, B = −HiCut dB);  P = 60, B = −LoCut dB )
Damp 12 (bottom): P_hi = 96  → 2093 Hz    fed by Diff L's Feed, feeds the R input sum
Damp 11 (top):    P_hi = 112 → 5274 Hz    fed by Diff R's Feed, feeds the L input sum (the constant
                                          is labelled "96" but its Value is 112 [observed: capture 000621])
P_lo = 60 → 261.6 Hz (both)
```

*(Corrected 2026-12-01, RV1.)* The first reading here said "L = P 96, R = P 112"; Gemini's cross-check
said "L = P 112, R = P 96". Both describe one half of the same wiring: the P 96 `Damp` takes the
**L** half's feedback and the P 112 `Damp` feeds the **L** half's input, because the loop is crossed
(§2). Evidence [observed: parser]: `tg1s-net.txt` line 142 (`Diff L` `Mult#34 → Damp#12`), 229
(`Diff R` `Mult#34 → Damp#11`), 287–294 (`Damp` #8720: `Const '=112'`, output `→ Add#28.i1`), 296–303
(`Damp` #8729: `Const '=96'`, output `→ Add#27.i2`), 105–106 (`Add#27 → Diff R`, `Add#28 → Diff L`);
the same values in `tg1s.json` (the constants named "96" with `min` 112.0 and 96.0). Every round trip
passes both corners once.

Hi/Lo Shelf EQ (types 316/318): Properties only Mono/Mute; info "Equalizer with high (low) frequency
shelving characteristic. With inputs for logarithmic (P) control of the corner frequency and for
boost/cut in dB (B)" [observed: capture 000622, 000623]. Order and slope are not stated:
[hypothesis] second-order (biquad) shelves; [open] measure their response in a test ensemble. The
different hi corner per channel may be a deliberate stereo decorrelation or a later edit (the stale
label "96" points to an edit) [hypothesis]. At HiCut = LoCut = 0 both shelves are flat.

## 6. Boost (before the reverb)

`Boost` = library macro "tiMbre" [observed: parser, info string], per channel, in series
[observed: parser; capture 17:51 of 2026-11-30, `inventory.md` §2]:

```
b_c = HiShelf( LoShelf(v_c; P = Log(500 Hz) = 59.21, B = +9 dB);  P = Log(2000 Hz) = 83.21, B = +9 dB )
```

`v_c` = the voice combiner's sum for channel c; Log = module 120 (Hz → pitch). Both shelves are +9 dB
and identical on L and R. Net: +9 dB below about 500 Hz and above about 2 kHz, i.e. a mid scoop of
about 9 dB relative [hypothesis: shelf shape as in §5]. The fixed +9 dB matters little for level:
the stereo `inf norm` after the reverb renormalises (`signal-flow.md` §2).

## 7. What to build (GenExpr)

*(The research's list; what was built, with every decision, is §10. Items 1 and 5 are corrected for
the crossed loop.)*

1. **One loop through two halves** (L, R), each half: input sum (+ optional 1e-4) → three Schroeder
   allpasses (coefficient Dffs, linearly interpolated delays) → tap `wet` → loop delay D4 (linear
   interpolation; + 1 sample once in the loop) → gain g → Hi Shelf → Lo Shelf → the **other** half's
   sum.
2. **Delay lengths**: `D = 1000/440 · 2^((39 + Size − k)/12)` ms, k = (8, 4, 0, −7) for L and
   (10, 6, 2, −5) for R; at 48 kHz Size 0 gives L 654 / 824 / 1038 / 1555 samples, R 582 / 734 /
   924 / 1385. Buffers: 1000 ms (48 000 samples, + modulation headroom) for the allpasses, 1500 ms
   (72 000) for D4; double at 96 kHz. Smooth every delay time with a ~100 ms glide.
3. **Diffusion** `Dffs = Size/240 + 0.5` (0.30 … 0.75).
4. **Feedback gain** `g = 10^(−3 · D4_ms / RT_ms)`, `RT_ms = 122.3 · 2^(Decay/12)`, D4 including its
   modulation, smoothed ~100 ms.
5. **Damping**: hi shelf at 2093 Hz (after the L half) / 5274 Hz (after the R half), cut −HiCut dB;
   lo shelf at 261.6 Hz, cut −LoCut dB; shelf order to be measured (built as first-order shelves,
   RV9).
6. **Modulation**: four sines at `0.5·Daub` Hz, amplitude `Daub` ms, successive phase lag
   (0.125 cycle as a first guess), plus a small low-passed random term; added to the L delays,
   subtracted from the R delays; update at control rate or per sample, then the 100 ms glide.
7. **Output**: equal-power crossfade dry/wet by Mix (smoothed 100 ms), wet = AP3 output.
8. **Decide in the port** (not a measurement question): the 1e-4 DC injection builds a DC offset of
   `1e-4 / (1 − g · 10^(−LoCut/20))` in the loop, e.g. 0.056 at Size 0 / Decay 120 / LoCut 0 [code];
   the stereo `inf norm` after the reverb then normalises against it in silence. Keep for fidelity or
   drop it (the device already has a DC Block switch, `engine-interface.md`, `gui.md`).

## 8. Certainty per stage

| Stage | Certain | Guessed / open |
|---|---|---|
| Knob mappings (Size, Decay, Dffs, shelves' B, Mix smoother) | wiring and constants [observed: parser + capture] | — |
| Allpass chain | module, interpolation, max delay, delay formula [observed] | sign convention [hypothesis/open] |
| Topology | one crossed loop: each half's feedback enters the other half [observed: parser, two dumps; capture 000552] | — |
| Loop delay + Z | module, interpolation, the one Z at `Diff L`'s Single Delay [observed] | — |
| RT law | formula [observed: parser + capture]; decay about 2.6 · RT [measured: reference model, §11] | the original's true decay [open] |
| Damping | corners, gains, order Hi → Lo, which `Damp` sits where [observed] | shelf order/slope and what "corner" means [open] |
| Modulation | sources, amounts, routing, sign flip for R [observed] | LFO sync/phase units, Slow Random amplitude scale, control-rate timing [hypothesis] |
| Output crossfade | Sine curve, 100 ms smoother [observed] | exact Sine law (equal power) [hypothesis] |
| Boost | shelves, corners, +9 dB [observed] | shelf shape [open] |

## 9. Incidents

None. Every click landed on structure modules, breadcrumbs or the side-pane tabs; no panel control
and no value field was touched. Two side-pane tabs tried first showed the MIDI/OSC learn list and the
Panelsets (no change). Two captures selected the parent macro instead of the intended module
(`000602-rv-0.0001-function`, `000813/000814-rv-stepfilter-*` show the macro Properties); they were
retaken where needed (`000900`, `000901`). Reaktor was left at the ensemble's top-level structure
(`TG-1S PARLABALL`) with the side pane back on the snapshot list (`001017-end-state`); the panel
values were the same as at the start (X 0.4189, Y 0.5071; snapshot "006 gootch*", already marked
modified at the start).

## 10. Port decisions (GenExpr library, 2026-12-01)

The reverb and the Boost as tg's own code: `gen/lib/tg_reverb.genexpr` (the library, called from
`gen/tg.genexpr` between the voice sum and the output normaliser), `test/reverb/reverb_ref.py` (the
same algorithm in Python, sample by sample), `test/reverb/check_reverb.py` (the design check, §11),
`test/reverb/genexpr_xcheck.py` (runs the library's text against the reference) and scenario 18 of the
engine's host test (`test/host/run.sh`). Written from §1–§6; no source is copied. No reference render of
the original exists, so structure and formulas decide and everything about the sound is open until the
A/B (§12).

State: gencheck passes for Max 9.1.5 and 9.2.0 (`--strict`) on the library, on the engine and on the
engine with the library inlined [code]; the library's text gives the reference's output sample for
sample in five scenarios [measured: `build/tg/reverb/xcheck.json`]; Max 9.2.1 compiles and exports
the engine with the reverb, and the host test passes (§11) [measured: host]. Live's bundled Max 9.1.5
compiles and runs the inlined `tg.gendsp` (clean console, ten healthy silent takes with the reverb at
its defaults) [measured: Live harness 2026-12-01, `live-test-2026-12-01.md` §2]. The compiled reverb is
checked by its behaviour, not sample by sample against the reference [open], and nobody has heard it.

| # | Decision | Why, evidence | Against the original |
|---|---|---|---|
| RV1 | **One loop through both channels** (§2): L sum → three allpasses → wet L → loop delay → gain → `Damp` (P 96) → R sum → three allpasses → wet R → loop delay → gain → `Damp` (P 112) → L sum | [observed: parser, `tg1s.txt` and `tg1s-net.txt`, lines in §2 and §5; capture 000552]. The brief ("two independent mono loops") followed the first reading of §2 | as the original. A signal on L appears in wet R after the L loop delay [measured: reference, `cross`: first R sample 1556 at Size 0, 48 kHz = ⌊D4_L⌋ + 1] |
| RV2 | **Order per sample:** the R half first, fed by the L loop delay read *before* this sample's write (delay D4_L + 1 sample, the original's "Z"); then the L half, fed by the R loop delay read *after* its write (delay D4_R) | the one Z sits at `Diff L`'s Single Delay In [observed: capture 000642] | as the original [hypothesis: Reaktor's sort order follows the Z] |
| RV3 | **Delay lines:** eight rings in one `Data` (200 000 samples × 8 channels), linear interpolation between the two neighbouring samples, delay clamped to 1 sample … ring − 3 | Diffuser and Single Delay are set to linear interpolation [observed: capture 000653, 000655]. A `Data` passed as an argument works in both Max versions (RV16) | the original's buffers are 1000 / 1500 ms; ours 1040 ms at 192 kHz, 2.08 s at 96 kHz. Delays below 1 sample (Size −48 with Mod 2) stop at 1 sample; what Reaktor does there is [open] |
| RV4 | **Allpass:** `v = x + Dffs·rd; y = rd − Dffs·v; write v` with `rd = v[n − D]`, D ≥ 1 | Schroeder form; "contains a feedback delay … when Dly = 0 a 1-pole allpass" [observed: capture 000654] fits D + 0 with a minimum of one sample or D + 1 | sign convention and the exact minimum [hypothesis]; the mirrored sign has the same magnitude and another phase |
| RV5 | **Delay times and diffusion** as §3: `D = 1000/440 · 2^((39 + Size − k)/12)` ms, k = 8, 4, 0, −7 (L), 10, 6, 2, −5 (R); `Dffs = Size/240 + 0.5` | [observed: parser + capture]. Size is clamped to −48 … 60, so Dffs stays in 0.30 … 0.75 | as the original |
| RV6 | **Smoothers:** 100 ms **linear ramps** on the eight delay times, the two loop gains and Mix; a new target starts a new ramp from the current value; a reset jumps | Smoother, Transition Time 100 ms [observed: capture 000602, 000656, 000657]; the same reading as the engine's 500 ms smoothers (`port-decisions.md` §3.2) | restart rule [hypothesis]. With Mod > 0 the targets move every sample, so the ramp acts as a one-pole lag of 100 ms (the original: a restart every control tick, the same to first order) |
| RV7 | **RT law:** `g = 10^(−3·D4/RT)` per half, from the modulated, unsmoothed D4 target (not below 0 ms), `RT = 1000/440 · 2^((69 + Decay)/12)` ms; **ceiling 0.99995** | §3 [observed]. The ceiling keeps each half strictly below unity when the modulation pushes a small D4 to 0; the largest unmodulated value is 0.99990 (Size −48, Decay 120), so no unmodulated setting changes | the ceiling is ours. The decay time is about 2.6 · RT (§11); the Decay dial is not rescaled |
| RV8 | **Modulation:** one LFO phase at `0.5·Daub` Hz, read at four taps 1/8 cycle apart (`m_k = Daub·sin(2π(φ − (k − 1)/8))` ms), computed per sample; plus four **slow randoms**: every 1/400 s a new uniform value in ±`(0.5·Daub)²` ms into a one-pole at `0.5·Daub` Hz. L delays + m, R delays − m. Random numbers from a seeded generator in the state | §4. The sync chain only fixes the phase steps, so one phase with fixed offsets gives the same four sines | LFO per sample instead of per control tick (smoother, same after the 100 ms ramp); phase step 1/8 cycle, the random's amplitude (about 0.05 ms rms at Daub 2, no make-up gain) and its 400 Hz rate [hypothesis]. Reproducible after a reset; the original's random is not |
| RV9 | **Damping:** per `Damp` a hi shelf then a lo shelf, both **first order**: `lp += c·(x − lp)`, `c = 1 − e^(−2π·fc/sr)`; hi: `y = x + (G − 1)·(x − lp)`, lo: `y = x + (G − 1)·lp`, `G = 10^(−cut/20)`. Corners: P 96 after the L half, P 112 after the R half, P 60 both | corners and wiring §5 [observed]. For a cut both forms are a convex mix of the input and its low-pass, so their gain never exceeds 1 at any frequency or coefficient (no loop gain above `g`) [code] | order, slope and where the "corner" lies [hypothesis]. In this form the cut starts at the corner (−3 dB there for a deep cut) and is complete at corner/G above it (hi) or corner·G below it (lo). A symmetric shelf (half the dB at the corner) or a second-order one would cut more of the mid range; one white-noise render through one shelf in Reaktor decides |
| RV10 | **No DC constant** in the sums; `fixdenorm` on every ring write and filter state, `fixnan` on the two inputs and the two sums | brief; the 1e-4 would add up to 0.056 of DC in the loop at Size 0 / Decay 120 (§7.8) and the stereo normaliser would lift it to full scale in silence | deviation by design. Silence in gives exactly 0 out [measured: reference, `dc`] |
| RV11 | **Feedback limiter** on each `Damp` output before the sum: identity up to ±2^20 (1 048 576), then a knee `e/(1 + e/2^20)` bounded by ±2^21 | delay lines that move are not strictly passive, and the smoothed gains can sit near 1; with the limiter each sum is bounded by `|input| + 2^21` whatever the parameters do. The threshold lies above everything the loop can reach as a linear system: the engine's largest input (16 per channel, 45 after Boost) times the largest resonance (4800 at Size −48 / Decay 120) is 2.2·10^5. *(Phase 1 used 4096; the host test showed the engine driving the loop to 534 within 4 s, and a drone held at Decay 120 would have reached 4096 in normal use.)* No sweep or extreme in §11 comes near it | ours; it acts only if the loop is unstable, which no test has produced. A `tanh` was not used: it would colour normal levels, and the chain before the saturator is level-independent |
| RV12 | **Mix:** `out = dry·cos(π/2·X) + wet·sin(π/2·X)`, X = Mix through the 100 ms ramp; dry = the boosted input, wet = the third allpass of each half | Crossfade, Curve Sine [observed: capture 000600]; the law [hypothesis] | at Mix 0 the weights are exactly 1 and 0, so the output equals the input bit for bit (with Boost off) [measured: reference, `mix0`]. The reverb keeps running at Mix 0, as in the original |
| RV13 | **Boost:** per channel lo shelf 500 Hz then hi shelf 2 kHz, +9 dB each, the same first-order form with `G = 10^(9/20)`; Param **`boost`** 0/1, default **1** (as the original), not on the face. `boost 0` passes the input unchanged (`x + 0·(y − x)`) | §6 [observed]; switch asked for in the brief | shelf shape [hypothesis]: in this form the two shelves overlap and leave a dip of only about 1.5 dB at 1 kHz (+7.6 dB there, +9 dB at both ends) [code]; a symmetric or second-order shelf would give a 5 … 7 dB scoop. Morning A/B item |
| RV14 | **Parameters** (the face's ranges, `gui.md` §3.4): `rvsize` −48 … 60, `rvdecay` 0 … 120, `rvmod` 0 … 2, `rvmix` 0 … 1, `rvlocut`, `rvhicut` 0 … 30 dB, `boost` 0/1. **Defaults: Size 12, Decay 36, Mod 0.5, Mix 0.3, Lo Cut 0, Hi Cut 6, boost 1** | no snapshot values in the parser's dumps and the panel knobs in the captures are too small to read, so the defaults are ours: Size 12 gives delays of 27 … 65 ms, Decay 36 a decay of about 2.5 s [measured: reference, §11], Hi Cut 6 a darker tail, Mix 0.3 weights of 0.89 dry / 0.45 wet. The brief's Decay 60 would decay for about 10 s | ours; the original's values are per snapshot |
| RV15 | **Reset** (`rst` = 1 for one sample: load, sample-rate change, the engine's On): ramps at their targets, filters, LFO phase and slow randoms at 0, the random seed restarts, the rings count as empty. The rings are **not cleared**: a counter of samples written since the reset makes every older sample read as 0 | the engine promises the same trajectory after every switch-on (`port-decisions.md` §4); clearing 1.6 million samples in one sample would stall the audio thread | [measured: reference, `reset`: a reset after a different history repeats a fresh start bit for bit] |
| RV16 | **Code structure:** a `require` library of four functions (`rv_process`, `rv_right`, `rv_lim`, `rv_lcg`), all **branch-free**; state and delay memory are `Data` declared by the caller and passed as arguments; no `History`, no `Delay`, no nested `require`. The right output is read from the state (`rv_right`), not returned as a second value. The library lies in **`gen/lib/`**, and `tools/check.sh` writes its text into `tg.gendsp` in place of the `require` line (`tools/gen_inline.py`; `engine-interface.md` §6), so no library file is needed at run time. No separate test wrapper: the reverb is tested through the engine (the wrapper of phase 1 would have put a second `.gendsp` into the device folder) | measured rules of gen-pitfalls: a function cannot see a `Data`, `History` or `Delay` by name, a `Data` argument works on 9.1.4 and 9.2.0 (R313); a function with a branch fails on 9.1.x inside the value of a poke (R1520 …); nested `require` fails on 9.1.x (R1401). A `Data` handed on from one function to another is not measured on 9.1.x, so `rv_process` is one flat function. Max 9.2.1 compiles the inlined text [measured: host] | — |
| RV17 | **Sample rate:** everything from `samplerate`; the rings hold the longest delay (Size 60 + modulation, 1040 ms) up to 192 kHz; 12.8 MB per instance | brief ("192 kHz if cheap") | above 192 kHz the longest delays stop at the ring length |
| RV18 | **CPU:** nothing is skipped at Mix 0; per sample 11 ramps, 8 interpolated reads, 6 allpasses, 8 one-poles and 6 transcendental calls | structure over economy for v0.1 | [measured: host, development machine] 60 s at 48 kHz render in 1.42 s with the reverb, 1.02 s for the engine before it: the reverb costs about 0.7 % of one core (96 kHz: 2.88 s against 2.10 s). In Live: the whole device's DSP about 5 % on Live's meter [measured: Live harness 2026-12-01, `live-test-2026-12-01.md` §2.6]; the reverb's share [open] |

### 10.1 Gemini's points (consult of 2026-12-01), weighed

| Point | Verdict | Reason |
|---|---|---|
| 1 Hi shelf corners the other way round (L = P 112, R = P 96) | **half right, and so was §5** | the P 112 `Damp` feeds the L sum, the P 96 `Damp` takes the L half's feedback: the loop is crossed (RV1). Neither reading had seen that |
| 2 The smoothers are linear 100 ms ramps, not one-poles | taken (RV6) | [observed: capture 000656] and the engine's reading of the same module |
| 3 Cascaded first-order cut shelves that cannot exceed unity | taken (RV9), order and corner convention stay [hypothesis] | the unity bound holds for this form [code]; nothing observed contradicts first order, nothing confirms it |
| 4 Allpass `v = x + g·rd; y = rd − g·v`, delay ≥ 1 sample | taken (RV4) | sign [hypothesis] |
| 5 Slow Random = held noise at about 400 Hz through a one-pole at `0.5·Daub` Hz | taken (RV8) | matches the module's info text [observed: capture 000825]; amplitude [hypothesis] |
| 6 Clamp `Dffs ≤ 0.75`; soft clip in the feedback | Dffs: holds by the Size range (RV5). Clip: taken as a limiter that is exactly linear in use (RV11) | a soft clip that acts at normal levels would be heard |
| 7 GenExpr forbids `Delay`/`History` inside functions and nested `require` on 9.1.5 | nested `require`: **true** [sourced: gen-pitfalls R1401]. `History` in a function: **false**, it works on 9.1.4 and 9.2.0 with one state per call [sourced: gen-pitfalls R632]. `Delay`: a function cannot read one by name (R1044); one declared inside a function is not measured | the library uses neither (RV16) |
| Not taken: the 1e-4 DC constant | RV10 | |
| Loop gain below 1 | RV7 (ceiling), RV11 (limiter) | |

### 10.2 Interface

```
require("tg_reverb");                       // first line of the caller; gen/lib/tg_reverb.genexpr
Data rvbuf(200000, 8);                      // the caller declares the memory
Data rvst(64, 1);
yl = rv_process(rvbuf, rvst, 200000, xl, xr, rvsize, rvdecay, rvmod, rvmix, rvlocut, rvhicut, boost, rst);
yr = rv_right(rvst);                        // the right output of the call before it
```

`xl`, `xr`: the voice sums; `yl`, `yr`: Boost → reverb → crossfade, to the stereo normaliser. `rst`: the
caller's reset sample. The state layout is in the library's header.

## 11. Reference model: numbers

`check_reverb.py` on `reverb_ref.py`, 2026-12-01; all numbers in `build/tg/reverb/results.json`, the
summary in `build/tg/reverb/summary.txt` [measured: reference model]. They describe **our** algorithm,
not the original.

- **Corners:** all 32 corners of Size −48/60 × Decay 0/120 × Mod 0/2 × Lo Cut 0/30 × Hi Cut 0/30, at
  44.1, 48 and 96 kHz, impulse plus a 0.3 s noise burst at full scale, Boost on, Mix 1: every output
  finite; largest |out| 14.2, largest loop sum 14.9; the limiter never acts; after the burst the level
  falls in every corner (the render's last quarter second lies at least 1.2 dB below the quarter
  second that starts 0.25 s after the burst; the slowest corners decay over minutes).
- **Decay time against the RT formula** (impulse, Mod 0, Schroeder integration, fit −5 … −35 dB):

  | Size | Decay | Lo / Hi Cut | RT formula | measured | measured / RT |
  |---|---|---|---|---|---|
  | 0 | 24 | 0 / 0 | 0.49 s | 1.30 s | 2.66 |
  | 0 | 36 | 0 / 0 | 0.98 s | 2.56 s | 2.61 |
  | 0 | 48 | 0 / 0 | 1.96 s | 5.05 s | 2.58 |
  | 0 | 60 | 0 / 0 | 3.91 s | 10.02 s | 2.56 |
  | −24 | 24 | 0 / 0 | 0.49 s | 1.22 s | 2.48 |
  | 12 | 36 | 0 / 0 | 0.98 s | 2.68 s | 2.74 |
  | 12 | 36 | 0 / 6 | 0.98 s | 2.49 s | 2.54 (the default) |
  | 24 | 48 | 0 / 0 | 1.96 s | 5.56 s | 2.84 |
  | 48 | 72 | 0 / 0 | 7.83 s | 24.4 s | 3.12 |
  | 0 | 48 | 0 / 6 | 1.96 s | 4.84 s | 2.48 |
  | 0 | 48 | 6 / 0 | 1.96 s | 3.80 s | 1.94 |
  | 0 | 48 | 6 / 6 | 1.96 s | 2.85 s | 1.46 |

  The prediction `2.62 · RT` (§3) holds within −5 … +19 %; large rooms decay longer because the late
  tail lives at the frequencies the allpasses delay most. 44.1 and 96 kHz give the same time as 48 kHz
  (5.05, 5.04 s at Size 0 / Decay 48).
- **DC:** silence in → exactly 0 out. A zero-mean burst leaves a tail whose mean is 0.3 % of its rms.
  A DC input is amplified like any other frequency the loop holds (allpasses pass DC): 1.0 for 3 s at
  Size 0 / Decay 120 gives 18 and stays (decay time minutes); with Lo Cut 6 dB it is 2.7.
- **Sweeps** (noise running, Decay 120, Mod 2): Size toggling −48/60 every 150 ms, random Size every
  20 ms and every sample, Size ramping over the whole range in 1 s, Decay toggling 0/120 every 50 ms,
  everything random every 10 ms, at 44.1 / 48 / 96 kHz: finite, largest loop sum 15.8; Size −48 with
  Mod 2 for 4 s: 31.7. The limiter never acts.
- **Limiter** (threshold 2^20 = 1 048 576): a sine on a loop resonance at Size −48 / Decay 120
  reaches a loop level of 67 after 6 s (still rising towards 4800); the same sine at 26 214 × full
  scale (1/40 of the threshold) runs into the limiter: loop sum 1.26 million at most, below the bound
  of 2^21 plus the input.
- **Mix 0** (Boost off): output = input bit for bit, also 100 ms after Mix is moved from 1 to 0.
- **Reset:** bit-identical to a fresh start. **Cross-feed:** as RV1.
- **GenExpr text against the reference** (`genexpr_xcheck.py`: the library translated line by line):
  0 difference in 5 scenarios (default, long wet tail with Mod 2, Size −48 at 44.1 kHz, Size 60 at
  96 kHz with both cuts at 30, all dials jumping every 30 ms), each with a tail and one with a reset
  [measured: `build/tg/reverb/xcheck.json`]. Three deliberate slips in the text (a wrong state slot, a
  wrong ring, a wrong sign) were each caught.

### 11.1 In the engine: host test (Max 9.2.1 export, `test/host/run.sh` scenario 18)

[measured: host, 2026-12-01, log `build/tg/log/host-run.log`; 105 checks, all passed]

- **Mix 0, Boost off = the engine before the reverb:** the 13 renders that have a v0.1 reference
  equal it sample for sample (two of them only below the output ceiling's knee, which came with this
  round: `port-decisions.md` §3.9); the same with Size 60, Decay 120, Mod 2 and both cuts at 30.
- **Defaults:** two renders equal sample for sample (the seeded random); Off cuts the tail after the
  20 ms fade and the restart repeats the first second exactly.
- **Tail** (wet only, every voice level to 0 at 2 s, measured before the normaliser): falls in every
  half second (−0.3, −12.0, −21.9, −31.3 dB …), decay time 2.95 s for the engine's tone (the
  reference's impulse: 2.5 s), 95 dB down after 5 s. At Size 24 / Decay 120 / Mod 2 the tail holds
  without growing (8.9 dB at 2 s, 6.2 dB at 7.5 s).
- **Extremes at 44.1 / 48 / 96 kHz**, wet only, and all dials jumping: finite; largest level before
  the normaliser 534 (the engine's loudest state into Size −48 / Decay 120 / Mod 2 at 96 kHz), 503
  for the engine's DC plateau into Decay 120 after 4 s (it keeps rising: the loop holds DC, RV10,
  §11 "DC"; Lo Cut is the remedy).
- **Output:** no render touches the safety clip (largest peak 0.99896); the default state peaks at
  0.979 in its start transient and at 0.46 after the first second (`port-decisions.md` §3.9).
- **Cost:** RV18.

## 12. Deviations and what the A/B has to settle

Deviations by design:

1. No 1e-4 DC constant in the loop (RV10).
2. A feedback limiter above ±2^20 and a loop-gain ceiling of 0.99995 (RV7, RV11): the limiter never
   acts while the loop behaves as a linear system.
3. The LFOs run per sample; the random term is seeded and repeats after a reset (RV8).
4. Delay times stop at 1 sample and at the ring length (RV3).
5. Reset behaviour: the reverb starts empty with the engine's On (RV15); the original has no such reset.
6. `boost` can be switched off (RV13).

Open, to be settled by ear or by one render each in Reaktor (in the order of how much they change the
sound):

1. **Shelf shape** in Damp and Boost: order and corner convention (RV9, RV13). Test: white noise
   through one Hi Shelf EQ at P 96, B −12, and one Lo Shelf EQ at P 60, B +9.
2. **Slow Random amplitude** (RV8): with a make-up gain the wander would be about 20 times larger.
3. **LFO phase step**: 1/8 cycle or 1/16 (Ph = −0.125 in cycles or half-cycles, §4).
4. **Allpass sign** and whether a Diffuser Delay adds a sample to its Dly (RV4): an impulse through
   one Diffuser Delay.
5. **Smoother restart rule** (RV6): a step into a Smoother, a second step during the ramp.
6. **Sine crossfade law** (RV12): two DC values through the Crossfade at X = 0.5.
7. The defaults (RV14) and whether Decay should show seconds (2.6 · RT) on the face.

Done in phase 2 (2026-12-01): the library is called from `gen/tg.genexpr` (six Params and `boost`,
between the voice sum and the output normaliser, reset with the engine); `tg.gendsp` carries the
library's text (`engine-interface.md` §6); Max 9.2.1 compiled and exported it; the host test passes.

Done in Live (2026-12-01): the first load on Live's bundled Max 9.1.5 compiles and runs the engine
with the inlined library; console clean, takes healthy [measured: Live harness 2026-12-01,
`live-test-2026-12-01.md` §2]. The whole device's DSP takes about 5 % on Live's meter [measured: same,
§2.6]; the reverb's own share in Live was not separated.

Still open besides the list above: listening (nothing has been heard); a sample-by-sample comparison of
the compiled reverb with the reference (it would need the reverb's two inputs as test outlets); the
reverb's own cost in Live.
