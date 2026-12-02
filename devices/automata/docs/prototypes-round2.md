# automaton — offline prototypes, round 2 (2026-12-01)

Round 2 tests the claims of `gemini-evaluation-2026-12-01.md` and the open questions of
`prototypes.md` (round 1) with eight experiments, R1–R8. Same model world as round 1: Python, 48 kHz,
the user's rule bit-exact; nothing was loaded in Max or Live and **nobody has listened**.

**Evidence markers** as in `AGENTS.md`. **[measured: r2]** = a number written by `round2.py` into
`build/automata/proto/round2/round2.json` / `tables.md` (the model, not Max). Every statement about
how something sounds is **[hypothesis]**. Operation counts are **[code]** estimates (20 ops per cell and
generation, as round 1).

## 0. Re-run, files, verification

```
UV_CACHE_DIR=.uv-cache uv run --project tools python devices/automata/scripts/proto/round2.py
```

Options: `--only r1 r3 …`, `--out DIR`, `--quick`, `--no-png`. About 75 s. New files only (round-1
modules and renders untouched; another agent works on `gen_sketch_*` beside them):

| File | Content |
|---|---|
| `scripts/proto/ca2.py` | the user's rule with per-cell survival (4 × 4 Bayer, `concepts.md` §2.2), edges Mixed / Torus, a batch core stepping 64 rules at once, the frontier mask |
| `scripts/proto/r2_engines.py` | strike selection (all / hash density / cap by lowest neighbour count or stride / frontier), rotor bank static and retuned per slot, E1 tuned pickup with explicit phase, ROI-change crossfade, orbit inscribed in the ROI, strike-opened LPG, causal gate laws, LASy ring re-injected from the window |
| `scripts/proto/round2.py` | R1–R8, WAV/PNG/JSON/tables |

Output (local, gitignored): `build/automata/proto/round2/` — 68 WAVs (24-bit stereo, −6 dBFS peak,
safety stage), 78 PNGs (one per WAV in round 1's layout, plus 7 contact sheets and 3 survival plots),
`round2.json`, `tables.md` (every table in full; this document condenses some).

**Verification** [measured: r2]:
- `ca2.UserCA2` equals round 1's `ca.UserRuleCA` (itself bit-exact against `ca_stats.mjs`) for all 8
  directions × survival 1–8 on 16², 32², 64², 24 generations each: 192 configurations, 0 differences
  (checked at the start of every run).
- Two clean runs (`build/…/round2/` and a scratch folder): all 148 files byte-identical.
- `m4l-analyze` health on all 68 WAVs: all finite, peak −6.0 dBFS, none silent, |DC| ≤ 0.0063.

---

## R1 — keeper audit on small grids

All 64 rules (8 directions × survival 1–8), lattice seed, 4000 generations, exact whole-grid cycle
detection; 16², 32², 64² at spacing ≈ N/6 (3, 5, 11), Mixed and Torus edges, plus 32² Mixed at spacing
11 (`concepts.md`'s N/3). Births counted over the whole grid and in an 8 × 8 and a 16 × 4 window at the
centre, generations 300–4000. **Keeper** = active, no repeat or period ≥ 64, ≥ 1 birth per generation
in the 8 × 8 window; **short period** = 2–63; **sparse** = 0.3–4 births/gen in 8 × 8 and ≥ 20 % empty
generations. [measured: r1]

| Grid / edges / spacing | Keepers | Short periods (P) | Sparse | Dead / frozen / flood (of 64) |
|---|---|---|---|---|
| 16² Mixed / 3 | **none** | NW6–8, NE6–8, SW6–8, N7–8, W7–8: P16; SE6 P8; SE7 P4; survival 5: P2/P4 | – | 45 |
| 16² Torus / 3 | none | the 4 diagonals 6: P16; 5: P4 | diagonals 5 | 56 |
| **32² Mixed / 5** | **NW6, NE6, SW6, SE6, NE7, SW7, SE7** (NE7/SW7 period 768) | N6, W6, E6, S6: P4; NW7–8, N7–8, W7–8, NE8, SW8: P32; survival 5: P2/P4 | **SE7** (1.9 births/gen, 45 % empty) | 41 |
| 32² Torus / 5 | NW6, NE6, SW6, SE6 | orthogonals 6: P4; diagonals 5: P2 | diagonals 5 | 52 (all survival 7–8 flood) |
| 32² Mixed / 11 | NW6, NE6, SW6, NE7, SW7 (NE7/SW7 P64) | N/W/E/S 6: P8, **SE6: P2** (96 % alive, 0 births in 8 × 8), NW7–8, N7–8, W7–8, NE8, SW8: P32; all 5: P2 | E6, S6 | 38 (**SE7 floods**) |
| 64² Mixed / 11 | 14: NW6–8, NE6–8, SW6–8, N7–8, W7–8, SE6 (NW7 P128; N7, W7 and all the 8s P64) | orthogonals 6: P8; all 5: P2 | – | 37 |
| 64² Torus / 11 | NW6, NE6, SW6, SE6 | as Mixed | – | 48 (all survival 7–8 flood) |

Survival 1–4 freezes (or floods) everywhere; E7/E8/S7/S8 flood (all alive) on every grid. NE and SW give identical
grid statistics (transposes, as the source analysis said).

**Breathing** (keepers, births per generation in the 8 × 8 window, mean ± sd, "breath" = sd of a
16-generation moving mean / mean) [measured: r1]: the dense keepers stream: NW6 32² 15.1 ± 5.3
(breath 0.10, 0.1 % empty), NE7/SW7 16.6 ± 4.1 (breath 0.02). Breathing appears with SE: SE6 32² 10.4 ±
6.2 (breath 0.43), SE7 32² 1.9 ± 2.2 (breath 0.54, 45 % empty), SE6 64² Torus 5.9 ± 6.0 (breath 0.89,
33 % empty); and with the 64² orthogonal 7/8 rules (N7, W7: 12.8 ± 11.6, 23 % empty generations).

Contact sheets (generation 300, red title = keeper, blue = short period):
`build/automata/proto/round2/r1_contact_{16,32,64}_{mixed,torus}.png`, `r1_contact_32_mixed_d11.png`.

**Verdict.** The reviewer's claim holds and is sharper than stated: the pool depends on grid size,
edges **and seed spacing**. 16² has no non-periodic rule at all (it is a loop grid: P16 everywhere
useful); Torus keeps only the four diagonals at 6 and floods every survival 7–8; spacing 11 on 32²
loses SE6 (P2 blink) and SE7 (flood), spacing 5 keeps both. Every dense keeper streams births at
10–17 per generation in an 8 × 8 window with almost no empty generations: **rests do not come from the
rule pool**, except SE7 on 32² and the bursty 64² orthogonals.

## R2 — continuous Survival by 4 × 4 Bayer dither

`concepts.md` §2.2 exactly: cell (x, y) uses `floor(s) + (bayer4(x, y)/16 < frac(s))`, 1/16 resolution.
32², spacing 5, directions NW, N, SE. (a) Static scan: every 1/16 from 1.0 to 8.0, from the seed,
generations 300–400. (b) 20-s sweeps 1 → 8 and 8 → 1 at 8 gen/s through Struck (E3, pentatonic from
110 Hz, ROI 16 × 16 at the centre, 1/√cells, all births) and the raw pickup (E1 tuned C2, linear, 5 ms
crossfade). [measured: r2]

| Dir | Class by survival (static scan; "nr" = no repeat within 400 generations) | Jumps between neighbouring 1/16 steps | Dither imprint dB: integer s / fractional s (median) / fractional max |
|---|---|---|---|
| NW | 1–4.06 frozen · 4.13–5.25 P2/P4 · 5.31–5.69 P8/P16 · 5.75 P96 · 5.81–6.75 nr · 7–8 P32 | 8 (births step up to +22/gen at 5.69 → 5.75) | −0.05 / 1.1 / 4.5 |
| N | 1–5 frozen · 5.06–5.75 P2 · 5.81–6.44 P4…P96 · 6.5–6.69 nr · 6.75–6.94 P64/P128 · 7–8 P32 | 6 | 3.1 / 3.7 / 6.9 |
| SE | 1–3 frozen · 3.06–5.06 P2 (frozen 3.94–4.13) · 5.13–5.81 P4…P160 · 5.88–7 nr · 7.06–7.94 P2/P4/P8 · 8 flood | 13 (births −27/gen at 6.44 → 6.5) | 1.2 / 2.2 / 5.2 |

| Sweep | Births in the ROI resume / stop at s | Struck silence | Pickup silence |
|---|---|---|---|
| NW up / down | 4.25 / 4.56 | 0.44 / 0.50 | 0 / 0 |
| N up / down | 5.13 / 5.06 | 0.56 / 0.58 | 0 / 0 |
| SE up / down | 4.13 / 5.44 | 0.42 / 0.63 | 0 / 0 |

PNGs: `round2/r2_survival_{NW,N,SE}.png` (density, births, centroid and imprint against survival,
grids at 5.5–7.5); renders `round2/r2_sweep_{NW,N,SE}_{up,down}_{struck,pickup}.png`.

**Verdict.** Deterministic, as claimed, but **not smooth**: the knob has three zones. Below ≈ 4.2
(NW, SE) or 5 (N) the grid is frozen: Struck is silent, the pickup plays a static table (a steady
tone, centroid flat). Between ≈ 4.2 and 6 the class changes at almost every 1/16 step (P2 → P4 → P8 →
P16 → P96 → no repeat) and births jump by ±20 per generation between neighbours — a bifurcation
staircase, not a fader. Above ≈ 6.3 (NW, N) births plateau (~60/gen in 16 × 16) and 7–8 is one P32
class. A sweep is hysteretic only by a fraction of a step (resume 4.1–5.1 up, stop 4.6–5.4 down); the
all-alive flood is a fixed point for every s, but the seed never reached it here. The 4 × 4 dither
leaves a weak spatial imprint (median +0.6 to +1.1 dB over integer s, up to +4.5 to +6.9 dB at single
values); the grids in the PNGs show the seed lattice, not a 4 × 4 pattern [observed: r2 PNG].
**Design:** keep the dither (cheap, deterministic), but give the Survival dial a range of about 4–7.5 or
a curve that spends its travel there [hypothesis: feel]; the integer survival values stay the
reference points.

## R3 — Struck: strike cap, frontier-only, thinning

Struck (E3 rotor bank, ROI rows → minor pentatonic from 110 Hz, T60 0.8 s, strum 0.9) after 200
warm-up generations, 10 s. NW6 on 32² and 64², SE7 (R1's sparse keeper) on 32²; ROI 16 × 16 and 8 × 8
at the centre; 1/16 at 120 BPM (8 gen/s) and free 20 Hz. Variants: all births; deterministic hash
thinning to 40 %; hard cap 4 / 8 per generation chosen by lowest neighbour count or by an even stride
through the raster-ordered births; frontier-only births (born cells that are the artwork's black state).
"Onset ratio" = RMS 10 ms after vs 10 ms before each strike time (median, dB). 84 configurations; the
full table is `tables.md` → "R3"; key rows [measured: r3]:

| Rule / grid / ROI / clock | Variant | Strikes/s | Strikes per gen (births) | Empty gens | Level p10–p90 dB | Onset ratio dB | Onsets/s | Pitch coverage / entropy |
|---|---|---|---|---|---|---|---|---|
| NW6 32² 16×16 8 gen/s | all | 322 | 40.8 (40.8) | 0 | 3.2 | 0.4 | 5.9 | 1.0 / 0.97 |
| | dens 40 % | 128 | 16.3 | 0 | 4.6 | 0.7 | 6.3 | 1.0 / 0.97 |
| | cap 4 lownb | 32 | 4.0 | 0 | 7.5 | 3.2 | 13.1 | 1.0 / 0.92 |
| | **cap 4 stride** | 32 | 4.0 | 0 | **5.1** | **3.0** | **13.9** | 1.0 / 0.90 |
| | cap 8 stride | 63 | 8.0 | 0 | 4.1 | 1.7 | 10.2 | 1.0 / 0.97 |
| | frontier | 162 | 20.5 | 0 | 3.9 | 0.8 | 6.5 | 1.0 / 0.95 |
| NW6 32² 16×16 20 Hz | all / cap 4 stride | 886 / 80 | 44.5 / 4.0 | 0 | 4.0 / 3.6 | 0.1 / 1.1 | 5.3 / 7.9 | 1.0 |
| NW6 32² 8×8 8 gen/s | all / cap 4 stride / frontier | 66 / 29 / 34 | 8.3 / 3.7 / 4.4 | 0.04 | 10.0 / 5.7 / 9.3 | 2.4 / 3.5 / 2.9 | 9.1 / 13.6 / 11.7 | 1.0 |
| NW6 64² 16×16 8 gen/s | all / cap 4 stride | 366 / 32 | 46.3 / 4.0 | 0 | 4.3 / 4.9 | 0.4 / 2.7 | 5.2 / 12.4 | 1.0 |
| SE7 32² 16×16 8 gen/s | all / cap 4 stride / frontier | 177 / 32 / 49 | 22.4 / 4.0 / 6.2 | 0 | 4.7 / 4.3 / 5.0 | 0.5 / 2.5 / 2.2 | 6.4 / 12.4 / 10.5 | 1.0 |
| SE7 32² 8×8 8 gen/s | all | 26 | 3.3 | 0.14 | 11.7 | 2.5 | 12.6 | 1.0 / 0.90 |
| | **frontier** | **2.8** | **0.35** | **0.66** | 18.5 | **18.7** | 2.7 | **0.38** / 0.48 |

Renders (`round2/r3_*.wav/.png`): all seven variants for NW6 32² 16 × 16 at 8 gen/s and 8 × 8 at
20 Hz; SE7 32² 16 × 16 (all, cap 4 stride, frontier) and SE7 8 × 8 frontier.

**Verdict.** The reviewer's claim holds: all births on a 16 × 16 window are a wash (41–48 strikes per
generation, 322–957/s, onset ratio 0.1–0.4 dB). A **hard cap of 4 with stride selection** is the best
single rule: onsets/s more than double (5.9 → 13.9; the counter merges events < 30 ms apart), the
onset ratio rises to ~3 dB, pitch coverage stays complete, and stride keeps the level steadier than
lowest-neighbour-count (5.1 vs 7.5 dB p10–p90) [hypothesis: rhythm instead of wash]. Hash thinning
keeps the wash (onset ratio 0.7 dB). Frontier-only halves the strikes of the dense rules and gives
nothing else; on the sparse SE7 in a small window it is the only variant with **real rests** (66 %
empty generations, 18.7 dB onsets) but plays only 38 % of the pitches. **No selection rule creates
rests on NW6** (0–4 % empty generations): rests must come from the Gate (R4), a sparse rule or a small
window. The 20 Hz clock always blurs onsets (≤ 1.1 dB): 1/16 at 120 BPM is the better default.

## R4 — a causal silence gate ("Gate" control)

Per generation tick, the ROI's **activity** (fraction of flipped cells) and **density**; four rules
(NW6 dense, NE7 P768, SE7 sparse, N7 P32/P64) × 32² and 64² under round 1's gesture trajectory scaled to
the grid (`gesture_roi(32, 16)`, `gesture_roi(64, 32)`), 8 gen/s, 160 ticks. Laws for one control g:
`abs` (threshold 0.5 (1 − g), hysteresis 0.8); `ema` (open above 2^(1−2g) × the running mean, α = 1/16);
`ema_floor` (and activity > 0.02); `quant` (a causal quantile tracker: the threshold moves by 0.2 ×
the running mean absolute deviation per tick toward an open fraction g, hysteresis ± 0.2 × MAD);
`quant_floor` (and activity > 0.02). "Stuck closed" = closed ≥ 95 % or one closed run ≥ 4 s;
"stuck open" = open ≥ 95 %. Distribution over the 8 conditions [measured: r4]:

| Feature / law | g | Closed fraction median [min–max] | Openings/s | Longest closed s | Stuck closed / open (of 8) |
|---|---|---|---|---|---|
| activity abs | 0.1 / 0.5 / 0.9 | 0.49 [0.01–0.81] / 0.02 [0–0.74] / 0 [0–0.08] | 0.05–2.0 | 16.3 | 2/1 · 2/5 · 0/6 |
| activity ema | 0.3 / 0.5 / 0.7 | 0.78 [0.67–0.86] / **0.29 [0.01–0.48]** / 0.06 [0–0.30] | 0.1–1.8 | 16.3 / 4.4 / 3.6 | 6/0 · 2/1 · 0/4 |
| activity **quant_floor** | 0.1 | 0.79 [0.73–0.87] | 0.62 [0.10–1.14] | 17.1 | 4/0 |
| | 0.3 | 0.62 [0.58–0.80] | 0.99 [0.35–2.29] | 8.6 | 2/0 |
| | **0.5** | **0.47 [0.35–0.53]** | **1.06 [0.60–1.79]** | **4.5** | **1/0** |
| | 0.7 | 0.26 [0.15–0.42] | 0.82 [0.50–1.39] | 3.6 | 0/0 |
| | 0.9 | 0.10 [0.02–0.22] | 0.23 [0.10–0.84] | 2.3 | 0/3 |
| density abs | any | 0–0.10 | – | ≤ 0.25 | 0 / 6–8 |
| density quant_floor | 0.5 | 0.53 [0.33–0.60] | 1.19 [0.55–1.99] | 3.9 | 0/0 |

`ema_floor` = `ema` and `quant_floor` = `quant` in every condition (no ROI here went below 2 %
activity; the floor matters for frozen windows, R2). The one "stuck closed" condition at g = 0.5 is SE7
on 64² (a 4.5-s closed run): the sparse rule's own long rests.

Renders: the event layer of round 1 (clicks, density sine, bit bursts) with the activity gate as the
shared master (the sine also needs its density gate), `quant_floor`, NW6 and SE7 on 32² under the
gesture [measured: r4]:

| Render | g | Activity gate closed | Silence (< −60 dBFS) | Onsets/s |
|---|---|---|---|---|
| `r4_events_gate50_NW6_32` | 0.5 | 0.45 | 0.40 | 6.9 |
| `r4_events_gate25_NW6_32` | 0.25 | 0.64 | 0.60 | 5.1 |
| `r4_events_gate50_SE7_32` | 0.5 | 0.52 | 0.48 | 5.5 |
| `r4_events_gate25_SE7_32` | 0.25 | 0.78 | 0.75 | 2.8 |

**Verdict.** The reviewer's risk was real for fixed thresholds: an absolute threshold is either stuck
or rule-dependent (closed 0–81 % at the same g), and the EMA-relative law swings 1–48 % between rules.
The **causal quantile tracker** reproduces round 1's offline quantiles causally: the median closed
fraction sits 0–0.11 below 1 − g and the spread across rules, grids and the gesture is ±0.17 at most, the gate opens about once per second
and does not stick at mid settings. The silence it makes is still the CA's: it opens on the window's
more active moments. **Recommended law:** Gate g ∈ [0, 1] = the target fraction of open generations,
`quant_floor` on ROI activity (threshold step 0.2 × MAD per tick, hysteresis ± 0.2 × MAD, EMA α = 1/16,
floor 0.02), g = 1 bypasses the gate; the activity gate is the master for every event source (strikes,
LPG, clicks, bits), the density gate only adds to the sine. Silence in the renders: 40–75 %.

## R5 — E2 (CA as oscillator) at fixed N

Cyclic n8 t1, Greenberg–Hastings R3, Brian's Brain, user NW6 on 8² and 16², probe readout (mean of the
4 × 4 centre), N = round(sr / (f0 · P)) for f0 ≈ 55 / 110 / 220 Hz, P = the probe series' period,
12 s. "After" = from the end of the transient + 0.25 s. Ops = 20 × cells / N + 10 [code].
[measured: r5] (full table `tables.md` → "R5")

| Rule, grid | P | Transient ms (55/110/220) | 220 Hz: N exact → N, f0 (error) | Cents per N step at 55 / 220 Hz | Novelty dB after | Pitched after | Ops/sample at 55 / 220 Hz |
|---|---|---|---|---|---|---|---|
| cyclic 8² / 16² | 8 | 20 / 10 / 5 | 27.27 → 27, 222.2 Hz (+17 c) | 16 / 63 | 0.0 | 1.0 | 22–57 / 57–200 |
| GH R3 8² / 16² | 6 | 24–51 / 12–26 / 6–13 | 36.36 → 36, 222.2 (+17 c) | 12 / 47 | 0.0–0.01 | 1.0 | 19–45 / 46–152 |
| Brian 8² | 1 | – | dies (silent) | – | – | – | – |
| Brian 16² | 16 | 30 / 15 / 8 | 13.64 → 14, 214.3 (−46 c) | 31 / 119 | 0.0 | 1.0 | 103 / 376 |
| user NW6 8² | 2 | 18 / 9 / 5 | 109.09 → 109, 220.2 (+1 c) | 4 / 16 | 0.0 | 1.0 | 13 / 22 |
| user NW6 16² | 16 | 12 / 6 / 3 | 13.64 → 14, but heard at **428.6** (2 × f) | 31 / 119 | 0.0 | 1.0 | 103 / 376 |

Perturbations, 16², N for ~110 Hz [measured: r5]:

| Rule | Perturbation | Pitched | Distinct f0 (semitone bins) | Novelty dB | Silence |
|---|---|---|---|---|---|
| cyclic | reseed every 0.5 s (new soup) | 0.91 | 110 only | 1.24 | 0.03 |
| cyclic | 2 × 2 defect every 0.25 s | 1.0 | 110 only | 0.0 | 0 |
| GH R3 | reseed / defects | 0.84 / 1.0 | 110 **and 131** (P 6 ↔ 5) | 0.11 / 0.03 | 0 |
| Brian | reseed / drawn cells | 0.18 / 0.04 | 110 | 0.0 | **0.59 / 0.70** (dies between) |
| user NW6 | reseed (same lattice) | 0.87 | 110, 220 | 0.0 (exact 0.5-s loop) | 0 |
| user NW6 | XOR 2 × 2 every 0.25 s | 0.96 | **110, 220** (octave jumps) | 0.03 | 0 |
| user NW6 | survival 5 → 8 over 12 s (Bayer) | 0.99 | **220, 440, 880** | 0.0 | 0 |

Renders: `round2/r5_fixed_{cyclic_n8_t1,GH_R3,brian,user_NW6}_16_110.wav`, `round2/r5_perturb_*.wav`.

**Verdict.** The reviewer's claim holds. At fixed N every rule becomes an exactly periodic wave
after 3–51 ms (novelty 0.0 dB: nothing new, ever). Perturbations do not animate the timbre, they
**switch the period**: the pitch jumps by octaves (user rule), by a minor third (GH, P 6 ↔ 5) or the
field dies (Brian). Tuning with integer N is coarse wherever P is large: 119 cents per step at 220 Hz
for P = 16 (−46 c error); a ±5-cent tuning there needs N in steps of ~0.04 samples, i.e. a fractional
generation clock (round 1 found the probe readout stays pitched with one). The user rule's 16² probe
sounds an octave above sr/(N·P). Cost is honest at 13–376 ops/sample for 55–220 Hz, mono. **E2 is a
curiosity, at most a mode** ("loop grid": 16², an exact pitch from period × N), not the device's
engine; round 1's ranking (#1) came from the sweep.

## R6 — LASy ring re-injected from the 2-D window

A ring of D = sr / f0 cells is the loop (read one cell per sample, two-point average); the 1-D user
rule (radius 2, survival 3, reference left) rewrites it once per m passes; at the first pass after
each 2-D generation (NW6 32², 8 gen/s, gesture `gesture_roi(32, 16)`), ring cells under a fixed hash
mask of size `amount` are overwritten by ROI row (k mod h), stretched to D. [measured: r6]

| Render | f0 | Amount | Passes per ring gen | Ring flips/gen | Pitched / f0 | Centroid Hz | Centroid per segment drag/width/height/jumps | ROI-change step pct |
|---|---|---|---|---|---|---|---|---|
| `r6_lasy2d_110_a000` | 110 | 0 | 4 | 0.12 | 1.00 / 110.1 | 6852 | 7998 / 6878 / 6621 / 6537 | 46 |
| `r6_lasy2d_110_a025` | 110 | 0.25 | 4 | 0.34 | 0.72 | 6498 | 6489 / 6622 / 6493 / 6378 | 49 |
| `r6_lasy2d_110_a050` | 110 | 0.5 | 4 | 0.29 | 0.58 | 5931 | 5904 / 5925 / 5980 / 5915 | 50 |
| `r6_lasy2d_110_a100` | 110 | 1.0 | 4 | 0.14 | 0.07 | 3767 | 4244 / 3350 / 4443 / 3201 | 58 |
| `r6_lasy2d_55_a050` | 55 | 0.5 | 2 | 0.29 | 0.03 | 5858 | 5864 / 5822 / 5867 / 5858 | 46 |
| `r6_lasy2d_55_a050_p4` | 55 | 0.5 | 4 | 0.36 | 0.29 | 5855 | 5889 / 5764 / 6134 / 5747 | 58 |
| `r6_lasy2d_220_a050` | 220 | 0.5 | 8 | 0.28 | 1.00 / 220.2 | 6007 | 6055 / 5982 / 6091 / 5926 | 59 |
| `r6_lasy2d_220_a100` | 220 | 1.0 | 8 | 0.14 | 0.35 | 5728 | 6092 / 5228 / 6202 / 5355 | 44 |

**Verdict.** Cheap (≈ 10 ops/sample plus the CA) and pitched **only with enough passes per ring
generation** (8 passes: 100 %; 4: 58 %; 2: 3 %), so the ring rate must follow the note, not stay fixed.
The window does little at amounts ≤ 0.5 (segment centroids within ±2 %: the 1-D rule rewrites the
injected row within a few passes); at amount 1 the gesture is drastic (centroid 3.2–4.4 kHz per
segment, 1.8 octaves of spread) but the pitch collapses (7–35 %). No clicks beyond the material (ROI
changes at the 44th–59th percentile). The reviewer's "overlooked" was fair to test; the result is a
texture option, not the gesture engine.

## R7 — gesture renders round 1 lacked

NW6 32², 8 gen/s, `gesture_roi(32, 16)`, 20 s. X1 orbit inscribed in the ROI (centre = ROI centre,
radii = half the ROI minus half a cell), 110 Hz, ROI hard or slewed 20 ms. Pickup = E1 tuned (C2,
linear, 5 ms generation crossfade), ROI hard or with a 5 ms readout crossfade on every ROI change.
Struck = cap 4 stride (R3), grid rows = pentatonic keyboard from C2 (2 rows per degree), T60 0.8 s,
1/√cap. Weaver = Pickup (ROI crossfade) + Struck on the same window, each RMS-matched, 50 %; Hybrid =
the raw path through an LPG opened by every strike (velocity, 80 ms decay, 1 ms attack) + Struck; with
the Gate = Hybrid where strikes (and so the LPG) pass only while R4's gate is open. [measured: r7]

| Render | Silence | Onsets/s | Pitched / f0 | Centroid per segment drag/width/height/jumps Hz | Centroid p10–p90 oct per segment | RMS per segment dBFS | ROI-change step pct / > p95 |
|---|---|---|---|---|---|---|---|
| `r7_orbit_gesture_hard` | 0 | 9.5 | 0.97 / 110 | 1066 / 995 / 944 / 974 | 0.76 / 0.78 / 0.76 / 1.55 | −13.1 / −13.2 / −12.9 / −13.1 | **99.7 / 74 %** |
| `r7_orbit_gesture_slew20` | 0 | 9.2 | 0.97 / 110 | 1063 / 985 / 942 / 974 | 0.82 / 0.78 / 0.75 / 1.51 | same | 47.8 / 4 % |
| `r7_pickup_gesture_32` | 0 | 9.0 | 0.79 / 65.4 | 3414 / 2252 / 1904 / 1892 | 0.31 / 1.24 / 1.32 / 2.84 | −11.2 ± 0.1 | **99.7 / 57 %** |
| `r7_pickup_gesture_32_roixf5` | 0 | 9.2 | 0.80 / 65.4 | 3413 / 2249 / 1909 / 1892 | same | same | 59.9 / 7 % |
| `r7_struck_gesture_32` | 0.006 | 13.3 | polyphonic | 181 / 183 / 232 / 200 | 1.46 / 0.71 / 0.69 / 2.02 | −21.4 / −20.9 / −21.6 / −21.2 | 47.3 / 9 % |
| `r7_weaver_mix50` | 0 | 9.2 | 0.09 | 2168 / 1310 / 1280 / 1181 | 1.02 / 1.51 / 1.34 / 2.21 | −20.1 / −19.9 / −20.2 / −20.0 | 60.8 / 2 % |
| `r7_weaver_hybrid` | 0.006 | 8.2 | 0.03 | 2057 / 1277 / 1262 / 1107 | 0.79 / 1.39 / 1.31 / 2.18 | −21.2 ± 0.2 | 51.9 / 7 % |
| `r7_weaver_hybrid_gate50` | **0.17** | 6.8 | – | 2016 / 1041 / 1338 / 1038 | 1.11 / 1.85 / 1.38 / 2.28 | −22.3 / −24.0 / −24.4 / −23.7 | 58.7 / 11 % |
| `r7_weaver_hybrid_gate25` | **0.39** | 4.6 | – | 1893 / 726 / 1047 / 741 | 1.96 / 3.56 / 1.67 / 3.91 | −23.0 / −26.7 / −27.3 / −27.2 | 64.0 / 9 % |

Raw path vs Struck: the raw pickup is **14.9 dB** louder (RMS) than the cap-4 bank; the Hybrid's LPG
is open 99.4 % of the time without the Gate (strikes every generation) and takes 7.4 dB off the raw
path. Struck level vs cells: +0.6 dB per doubling (cap and 1/√cap: no further compensation).

**Verdict.** *Orbit:* it follows the window by construction, but the window barely changes its sound
(segment centroids within ±6 %, against the pickup's 0.85 octave from drag to jumps), and every ROI
change clicks (99.7th percentile, 74 % above p95) until the centre and radii are slewed (20 ms →
47.8th, 4 %). The reviewer is right: a `Path` option inside Pickup, not a rival. *Pickup on 32²* with
linear read: ROI changes are the biggest steps in the signal (99.7th percentile) — unlike round 1's 64²
renders, where the material hid them; a 5 ms readout crossfade on ROI changes fixes it (59.9th, no
level or timbre cost) and belongs in the chassis. *Weaver* keeps the pickup's gesture response (centroid
2168 → 1181 Hz, within-segment spread 1.0–2.2 octaves) with a level that stays within 0.3 dB across
segments; Hybrid alone does not make rests (LPG always open); **Hybrid + Gate** does: 17 % (g 0.5) and
39 % (g 0.25) silence, and the gated level drops 1–6 dB in the closed-heavy segments, which a fixed trim
need not chase [hypothesis].

## R8 — slot jumps

Weaver (mix, R7 settings) on 32², 8 gen/s, 6 slots (direction, survival incl. 6.5 and 7.5, ROI, note,
T60, mix: `round2.py` → `SLOTS`), a jump every 1/2 bar at 120 BPM (1 s) through the order
0 1 2 3 4 5 0 1 2 3 4 5 3 0 5 2, 16 s. *Kept*: the CA continues, the rule changes at the cut tick.
*Restart* (Deck): the CA restarts from the slot's stored seed (a captured moment of its own evolution)
and the read phase restarts. *Hard*: everything switches at the cut; *glide 20 ms*: the outgoing slot's
readout (its ROI, pitch and continued phase) crossfades into the new one, mix and bank tuning ramp,
the rotor state is kept. Clicks = the largest sample step within ± 1 ms of a cut, ranked against 2000
random 2-ms windows. [measured: r8]

| Render | Cut step percentile (median) | Cuts > p95 | Level jump abs dB mean / max | Spectral distance same slot / different slots dB |
|---|---|---|---|---|
| `r8_slots_kept_hard` | **88.4** | 33 % | 1.7 / 3.9 | 1.75 / 8.18 |
| `r8_slots_kept_glide20` | 59.5 | 0 % | 1.8 / 3.5 | 1.75 / 8.20 |
| `r8_slots_restart_hard` | **95.2** | 67 % | 2.0 / 5.1 | 0.10 / 9.08 |
| `r8_slots_restart_glide20` | 58.4 | 33 %* | 1.5 / 4.6 | 0.12 / 9.12 |

\* With the glide, the largest steps near the cuts lie before the cut (the outgoing material) and
reach at most 1.06 × the p95 step: no cut click (checked per cut).

| Render | Identical repeats (slots played 2–3 times): CA states | Strike lists | Strike lists without the cut generation | Raw path from +25 ms (max diff) | Full-mix correlation |
|---|---|---|---|---|---|
| kept (hard / glide) | 0/6 | 0/6 | 0/6 | 0/6 (2.0) | 0.01 |
| restart (hard / glide) | **6/6** | 2/6 | **6/6** | **6/6** (3.6e−13) | **0.99** |

**Verdict.** Six slots are clearly different sounds (8–9 dB mean band distance between slots, 0.1 dB
between repeats with restart). **Hard cuts click** (88th–95th percentile, up to 67 % of cuts above
p95), a **20 ms readout glide removes it**; level jumps stay ≤ 5 dB. "Seed restarted" repeats
**exactly** — CA, raw path (to 3.6e−13, float rounding of the model's tick clock) — with two
conditions the device must meet: the read phase restarts with the slot, and the births of the cut
generation are computed against the previous slot's grid (2/6 identical); computed against the seed
itself (or suppressed) they repeat 6/6. Struck tails of the previous slot ring into the next (mix
correlation 0.99, not 1): wanted, or choke them [hypothesis]. Gemini's one-toggle `Seed` (Keep /
Restart) is supported by the numbers.

---

## Which reviewer claims held

| Claim (`gemini-evaluation-2026-12-01.md`) | Result |
|---|---|
| E2's #1 rank is a sweep artefact; fixed N is a static wave; integer N coarse; costly | **Held** (R5: novelty 0.0 dB after 3–51 ms; 119 c steps at 220 Hz, P 16; 13–376 ops/sample mono) |
| X1 is a `Path` option, not #2 | **Held** (R7: weak window response, clicks without slew) |
| The keeper pool does not transfer (↘6 freezes on 32²) | **Held and refined** (R1: depends on N, edges and spacing; at spacing 11 SE6 is P2, SE7 floods; Torus floods 7–8) |
| Struck needs a cap / thinning; frontier-only as sparsity | **Cap held** (cap 4 stride); thinning by hash does not help; **frontier helps only on a sparse rule** (R3) |
| Real silence fails without the offline quantile | **Refuted for a causal tracker** (R4: quant law, closed ≈ 1 − g ± 0.12), held for absolute and EMA thresholds |
| Bayer Survival is a strong idea, needs measurement | **Partly**: deterministic, weak imprint, but a staircase of bifurcations in 4.2–6 and a plateau above ~6.3 (R2) |
| LASy 2-D hookup was overlooked | Tested: pitched with ≥ 8 passes per ring generation, gesture weak unless amount ≈ 1, which kills the pitch (R6) |
| Weaver with a unified Gate is the v1 | **Supported** (R7: gesture response kept, level flat, silence 17–39 % with the Gate) |
| Slots: one `Seed` toggle | **Supported** (R8), with the phase-restart and cut-birth conditions |

## Conclusions

### (1) Revised engine ranking (both rounds) [hypothesis from the numbers; nobody has listened]

| Rank | Engine | Why | Cost [code] |
|---|---|---|---|
| 1 | **Weaver Hybrid + Gate** (Pickup tuned + Struck cap 4 on one window, LPG and strikes behind the shared Gate) | keeps the pickup's drastic window (centroid 0.85 oct across the gesture segments, 1.0–2.2 oct within one), Struck's transposition, a flat level, and real rests (17–39 % with the Gate) | ~520 ops/sample (16 modes × 2 ch, two pickup reads, LPG, gate per tick) |
| 2 | Struck alone (cap 4 stride) | click-free, rhythmic (13–14 onsets/s), complete pitch coverage; = Weaver's Blend at "Struck" | ~460 |
| 3 | Pickup alone (E1 tuned, ROI crossfade) | the user's lineage and the strongest timbre gesture; static tone on frozen grids; = Blend at "Raw" | ~50 + CA |
| 4 | E5 event layer with the causal gate | 40–75 % silence, the "Ikeda" contrast; a layer, not an engine | ~60 |
| 5 | X1 orbit | pitched and click-free with a 20 ms slew, weak window response: a `Path` of Pickup | ~80 |
| 6 | E4b LASy ring (2-D re-injection) | cheapest pitched engine; window weak; ring rate must follow the note | ~10–30 |
| 7 | E2 CA as oscillator | exact pitch law but a static wave; perturbations jump octaves or kill the field | 13–376 |
| 8–10 | E7 additive, E6 FDN, X2 scanned ring | round 1's verdicts, not re-tested | – |

### (2) Recommended defaults for a first version

| Setting | Default | Evidence |
|---|---|---|
| Grid | **32 × 32**, Edges **Mixed**, lattice seed spacing **5 (N/6)**; 16² offered as a "loop" size, 64² optional | R1: 7 keepers at spacing 5 vs 5 at spacing 11; Torus keeps only 4 |
| Rule pool 32² (Mixed, spacing 5) | keepers NW6, NE6, SW6, SE6, NE7, SW7, SE7 (the randomiser's pool; SE7 = the sparse one); loops: N6/W6/E6/S6 (P4), NW7–8, N7–8, W7–8, NE8, SW8 (P32), survival 5 (P2/P4); never offered by the randomiser: survival 1–4, E7–8, S7–8, SE8 | R1 |
| Rule pool 16² | periodic only: NW/NE/SW 6–8 and N/W 7–8 (P16), SE6 (P8) | R1 |
| Rule pool 64² (Mixed, spacing 11) | 14 keepers: NW6–8, NE6–8, SW6–8, N7–8, W7–8 (bursty), SE6 | R1 |
| Survival dial | continuous with the 4 × 4 Bayer dither; range ≈ 4–7.5 or a curve that spends its travel there | R2 |
| Clock | synced **1/16** (8 gen/s at 120 BPM); free mode up to ~20 Hz blurs onsets | R3 |
| Struck strike selection | **cap 4 per generation, stride** through the raster-ordered births; velocity = neighbours/8; strum 0.9; `Sparse` option = frontier-only births | R3 |
| Gate | **`quant_floor` on ROI activity**: Gate = target fraction of open generations (default 0.5; 1 = off); threshold step 0.2 × MAD per tick, hysteresis ± 0.2 × MAD, EMA α 1/16, floor 0.02; master for strikes, LPG, clicks, bits | R4 |
| Level compensation | Struck: 1/√cap (fixed; +0.6 dB per doubling of cells left); Pickup: none; Weaver trim: raw −15 dB against the cap-4 bank (concept's −18 dB raw default is close) | R7 |
| ROI changes | 5 ms readout crossfade on every ROI change (Pickup); 20 ms slew of centre/radii (orbit); none needed for Struck | R7 |
| Slots | 20 ms glide by default (hard cut clicks); `Seed` Keep / Restart; Restart also restarts the read phase and takes the cut generation's births against the seed | R8 |

### (3) Hear these first (10, both rounds)

**Safety:** every WAV is normalised to a −6 dBFS peak; the raw ones (Pickup, LASy, E2, the event layer
with bit bursts) sit at −11 to −14 dBFS RMS with energy up to 20 kHz. **Limiter after the player,
monitor turned down, start quiet.**

1. `build/automata/proto/round2/r7_weaver_hybrid_gate50.wav` — the proposed v1 chain: Weaver Hybrid with the Gate at 0.5, under the gesture.
2. `build/automata/proto/round2/r7_weaver_mix50.wav` — Weaver without LPG or Gate: raw and struck from the same window.
3. `build/automata/proto/round2/r3_NW6_32_16x16_8gps_cap4_stride.wav` — Struck with the recommended cap …
4. `build/automata/proto/round2/r3_NW6_32_16x16_8gps_all.wav` — … against all births (the wash).
5. `build/automata/proto/round2/r7_pickup_gesture_32_roixf5.wav` — the raw pickup on 32² under the gesture, ROI crossfade.
6. `build/automata/proto/round2/r3_SE7_32_8x8_8gps_frontier.wav` — sparse rule, small window, frontier-only: strikes with rests.
7. `build/automata/proto/round2/r4_events_gate50_NW6_32.wav` — the event layer with the causal gate (40 % silence).
8. `build/automata/proto/round2/r8_slots_restart_glide20.wav` — six slots, Deck restart, 20 ms glide (then `r8_slots_restart_hard.wav` for the cut clicks).
9. `build/automata/proto/round2/r2_sweep_NW_up_struck.wav` — the Bayer survival sweep 1 → 8: silence, staircase, plateau.
10. `build/automata/proto/e1_gesture_poc.wav` (round 1) — the web PoC's sound with size = pitch, for reference.

Then: `round2/r5_perturb_user_NW6_draw.wav` (E2 jumping octaves), `round2/r6_lasy2d_220_a100.wav`,
`round2/r7_orbit_gesture_hard.wav` vs `…_slew20.wav`, round 1's `e3_gesture_pent_grid_sqrt.wav`.

## Left out, limits

- R1 classifies by exact whole-grid repeats within 4000 generations ("no repeat" may be a longer
  period); window statistics are for the centre windows only. R2's static scan looks for repeats within
  400 generations.
- R3 normalises capped variants by 1/√cap and the others by 1/√cells; WAVs exist for 17 of the 84
  configurations (the rest are in the table only).
- R4 runs 160 generations per condition, including the tracker's first seconds; its floor never bound
  (no frozen window under the gesture), so `quant_floor` = `quant` here; the recommended constants are
  the first ones tried, not tuned.
- R5 writes WAVs only for 16² at 110 Hz and the perturbations; the fractional-N clock was not rendered
  at fixed N (round 1's sweep only).
- R6 fixes the ring rule (radius 2, survival 3) and injects at pass boundaries.
- R7/R8 RMS-match the two Weaver paths over the whole render (offline); the device needs the fixed trim
  measured here (14.9 dB). The slot model retunes a ringing bank at the cut (state kept); a choke or
  per-slot banks were not tried.
- Gemini's UI points (hit bands, clamping, Alt-click), the `Size` pitch mode's flood-muting and the
  `Ghost` concept were not modelled. No GenExpr, no Max, no listening.
- No existing round-1 module was changed; round 1's renders were not rewritten.
