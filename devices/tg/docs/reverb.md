# tg — the original's reverb (R60L Reverb) and Boost, re-derived

Status: derived 2026-12-01 00:20 from the parser and a read-only capture session (00:05–00:10).
Open: allpass sign convention, shelf order/slope, LFO phase units, where the R loop's implicit sample
sits (§8).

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
| HiCut | 0 … 30 | "Damping of hi frequenties" | Hi Shelf gain `B = −HiCut` dB in both loops |
| LoCut | 0 … 30 | "Damping of lo frequenties" | Lo Shelf gain `B = −LoCut` dB in both loops |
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

Per channel c ∈ {L, R}; the two channels are **two independent mono reverbs** with different delay
sets and a different damping corner, joined only by the shared knobs and the (sign-flipped)
modulation [observed: parser; capture 000552, 000642, 000934].

```
              ┌──────────── fb_c ◄── Damp_c ◄── × g_c ◄── D4_c (Single Delay) ◄──┐
              ▼                                                                    │
b_c ──────► (+) ──► AP1_c ──► AP2_c ──► AP3_c ──┬──────────────────────────────────┘
   │         ▲ 1e-4                              └──► wet_c
   │                                                      ▼
   └────────────────────── dry_c ────────────► Crossfade(Sine, X = S100(Mix)) ──► out_c
```

- `b_c` = the Boost's output for channel c (§6); it is both the reverb input and the dry signal.
- Sum: `x_c = b_c + fb_c + 0.0001` (one Add with three inputs; the constant 0.0001 is a DC offset,
  presumably against denormals) [observed: parser + capture 000552].
- AP1..AP3: Reaktor **Diffuser Delay** (type 342), **Linear Interpolation**, **Max Delay 1000 ms**,
  inputs Dly (ms), Dffs, In [observed: capture 000653]. Info text: "Diffuser delay, containing a
  feedback delay. This is an allpass filter as used for constructing reverb effects. When Dly=0 this
  is a 1-pole allpass" [observed: capture 000654].
- `wet_c` = AP3's output = the main output of `Diff c` [observed: parser + capture 000642].
- D4: Reaktor **Single Delay** (type 340), **Linear Interpolation**, **Max Delay 1500 ms** (36000
  events) [observed: capture 000655]; info: delay time in ms at Dly, fractional times interpolated
  [observed: capture 000656].
- Loop gain `g_c` (RT law, §3), then `Damp_c` (two shelves, §5), back into the sum.
- **Implicit one-sample delay ("Z")**: in `Diff L` Reaktor shows its feedback marker at the
  Single Delay's In [observed: capture 000642]. In `Diff R`, the reverb level and the R `Damp` no Z
  is visible at the Single Delay, the two Adds, the shelves or AP1's In [observed: capture 000934,
  000552, 000612]; Reaktor must still break that loop once, somewhere not found [open]. Either way
  each loop holds exactly one extra sample.
- Output: a **Crossfade** (type 158, stereo instance: X, In0/In1 for L, In0/In1 for R), **Curve
  Sine**, Min Num of Ports 2 [observed: capture 000600, 000601]; X = Mix through a Smoother of
  **100 ms** [observed: capture 000602 `rv-mixS`]; In0 = dry `b_c`, In1 = `wet_c`. The crossfade's
  outputs go straight into the stereo `inf norm` [observed: parser].

Formulas, per sample n (channel index dropped):

```
x[n]   = b[n] + fb[n] + 1e-4
a1     = AP(x;  D1, Dffs)
a2     = AP(a1; D2, Dffs)
wet[n] = AP(a2; D3, Dffs)
d4[n]  = wet[n − 1 − D4·SR/1000]         (Z + Single Delay; linear interpolation)
fb[n]  = Damp( g · d4[n] )
out[n] = dry · w0(Xm) + wet · w1(Xm),     Xm = S100(Mix)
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
per pass), shortened again by the shelves in their bands [hypothesis; measure with a render].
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

## 5. Damping shelves (`Damp`, inside each loop)

Per channel, in series [observed: parser + capture 000612, 000621, 000622, 000623]:

```
Damp_c(x) = LoShelf( HiShelf(x; P = P_hi,c, B = −HiCut dB);  P = 60, B = −LoCut dB )
P_hi,L = 96  → 2093 Hz       (Damp in the L loop; constant 96 [observed: parser])
P_hi,R = 112 → 5274 Hz       (Damp in the R loop; the constant is labelled "96" but its Value is 112
                              [observed: capture 000621])
P_lo   = 60  → 261.6 Hz      (both)
```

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

1. **Two independent mono loops** (L, R), each: input sum (+ optional 1e-4) → three Schroeder
   allpasses (coefficient Dffs, linearly interpolated delays) → tap `wet` → loop delay D4 (linear
   interpolation) + 1 sample → gain g → Hi Shelf → Lo Shelf → back to the sum.
2. **Delay lengths**: `D = 1000/440 · 2^((39 + Size − k)/12)` ms, k = (8, 4, 0, −7) for L and
   (10, 6, 2, −5) for R; at 48 kHz Size 0 gives L 654 / 824 / 1038 / 1555 samples, R 582 / 734 /
   924 / 1385. Buffers: 1000 ms (48 000 samples, + modulation headroom) for the allpasses, 1500 ms
   (72 000) for D4; double at 96 kHz. Smooth every delay time with a ~100 ms glide.
3. **Diffusion** `Dffs = Size/240 + 0.5` (0.30 … 0.75).
4. **Feedback gain** `g = 10^(−3 · D4_ms / RT_ms)`, `RT_ms = 122.3 · 2^(Decay/12)`, D4 including its
   modulation, smoothed ~100 ms.
5. **Damping**: hi shelf at 2093 Hz (L) / 5274 Hz (R), cut −HiCut dB; lo shelf at 261.6 Hz, cut
   −LoCut dB; shelf order to be measured (start with RBJ biquad shelves, S = 1).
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
| Loop delay + Z | module, interpolation, Z at L's input [observed] | where R's Z sits [open] (loop length is the same) |
| RT law | formula [observed: parser + capture] | true decay vs nominal RT [hypothesis] |
| Damping | corners, gains, order Hi → Lo [observed] | shelf order/slope [open] |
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
