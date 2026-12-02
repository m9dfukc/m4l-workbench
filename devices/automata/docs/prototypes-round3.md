# automaton — offline prototypes, round 3 (2026-12-02)

Round 3 answers the user's first reaction to rounds 1–2 (2026-12-02). In short:

- the edge and seed border should never be in view;
- a full-resolution square, 160 × 160 cells at 1 px per cell, filling the device;
- a first sketch with the raw readout;
- only the user's own rule family;
- a possible 1-D variant;
- the artwork's blue/black/white colours and a pure black/white variant;
- two open ideas: zones with different rules, and "lifetime exposure".

Six experiments, T1–T6. The model world is the same as in rounds 1–2: Python, 48 kHz, the user's
rule bit-exact. Nothing was loaded in Max or Live, and **nobody has listened**.

**Evidence markers** as in `AGENTS.md`. **[measured: r3]** = a number that `round3.py` wrote into
`build/automata/proto/round3/round3.json` or `tables.md`. These are numbers about the model, not
about Max. **[bench, not Max]** = the C micro-benchmark in T2. Every statement about how something
*sounds* is **[hypothesis]**, and so is every judgement of a picture.

## 0. Re-run, files, verification

```
UV_CACHE_DIR=.uv-cache uv run --project tools python devices/automata/scripts/proto/round3.py
```

Options: `--only t1 t3 …`, `--out DIR`, `--quick`, `--no-png`. A full run takes about 11 minutes;
T1's rule audit takes most of it. Only new files were added. No module from rounds 1–2 was changed,
and none of their renders was rewritten.

| File | Content |
|---|---|
| `scripts/proto/r3_ca.py` | A fast step on large fields (padded copy instead of index maps), per-cell rule maps (zones), all 64 rules at once, seedings (lattice, jittered lattice, dots, single line, margin-only), the view of a field with a hidden margin, texture statistics |
| `scripts/proto/r3_audio.py` | The raw readout of a value stack (tuned and "Size" mode, the web PoC's mapping), age and exposure weights, analytic spectra of a window's table, the 1-D rule (ring, Wolfram number, LASy), the C benchmark runner |
| `scripts/proto/r3_pics.py` | Exact-pixel PNGs (1 px per cell, 3× nearest neighbour), contact sheets, run counts, age-as-grey, space-time pictures |
| `scripts/proto/r3_bench.c` | C micro-benchmark of one generation (not gen~) |
| `scripts/proto/round3.py` | T1–T6: WAV, PNG, JSON and tables |

Output (local, gitignored): `build/automata/proto/round3/`. It holds 96 WAVs (24-bit stereo, −6 dBFS
peak, safety stage), 165 PNGs, `round3.json`, `tables.md` (every table in full; this document shortens
some) and `t2_bench.md/.json` (timings).

**Verification** [measured: r3]:
- **Same rule as before.** `r3_ca.step` matches round 2's `ca2.UserCA2` bit for bit: 8 directions ×
  survival 1–8 × both edge modes × two grid sizes, 40 generations each, plus the 64-rule batch core.
  That is 384 configurations with 0 differences, checked at the start of every run. `UserCA2` was
  itself checked against round 1 and the artwork's kernel.
- **Deterministic.** Two clean runs (the build folder and a scratch folder) gave 263 of 263 files
  byte-identical. Only the benchmark timings (`t2_bench.*`) were left out; they change from run to
  run by design.
- **Healthy WAVs.** `m4l-analyze` health on all 96 WAVs: all finite, peak −6.0 dBFS, none silent,
  |DC| ≤ 0.0005.

**Terms.**
- *Field*: the simulated grid.
- *View*: the 160 × 160 cells shown.
- *Margin*: hidden cells around the view.
- *Torus*: edges that wrap on all four sides.
- *Mixed*: the artwork's edges (left and top clamp, right and bottom wrap).
- *Jittered lattice*: dead lines whose spacing varies at random between 0.7 and 1.4 × the mean
  spacing, with a random phase. This is the artwork's `poc-varied-reseed-spacing` idea applied to
  the whole field.
- *Cells read per sample*: how many table cells the tuned readout moves per output sample
  (= f0 × window cells / sr). Above 1 the readout skips cells.

---

## T1 — the automaton at 160² and where the border comes from

### T1a Rule audit (64 rules × 96/128/160 × mixed/torus × 6 seedings, 3000 generations)

A *keeper* is defined as in round 2: the rule stays active, never repeats (or repeats only with a
period of 64 or more), and makes at least 1 birth per generation in the centre 8 × 8 window
[measured: r3] (`tables.md` → "T1 audit summary"):

| Field / edges / seed | Keepers | Remarks |
|---|---|---|
| 160 mixed, lattice 27 (N/6 = the artwork's 100/600 scaled) | 20 | All diagonals 6–8; orthogonals at 7–8 (period 256 or 480); N6, W6, E6, S6 have period 16 |
| 160 torus, lattice 27 | 20 | Same as mixed: the spacing 27 does not divide 160, so the wrap leaves an uneven gap ("seam") |
| 160 torus, lattice **32** (divides 160) | 20 at gen ≤ 3000 by the hash test, **but** every rule at 6–8 floods to all-blue: activity 0.00 (edge table) | A perfectly regular lattice on a torus has no defect, so no fronts start |
| 160 torus/mixed, **dots** (2 % dead) | 16 | Only survival 7–8; survival 6 freezes (isolated dead cells stay put) |
| 160 torus/mixed, single line | 18 | — |
| **160 torus, jittered lattice 27** (the recommended default) | **23** | All 8 directions at 6 (S6 has no births in the centre 8 × 8; N6 is sparse: 1.8 births per generation, 31 % empty generations), all at 7 (diagonals never repeat, orthogonals period 480), all at 8 (period 480). Survival 5 = a period-2 blink; 1–4 flood |
| 128 torus, jittered | 10 | Diagonals 6–7, W6, E6 |
| 96 torus, jittered | 23 | — |
| 96 torus, lattice 16 or 32 | **0** | — |

The pool is large at 160 and depends on the seed more than on the edges. Survival 7 at 160 ages
into fine pixel noise within about 150 generations. In the artwork's own tally that is "flood-like",
but here it is a keeper (see T1d and the contact sheets).

### T1b Where the border shows

Two measures [measured: r3]:

1. **Edge depth.** How many cells in from each edge the view looks different from its own interior
   (activity, density, blue share, edge shares, ±4 spreads; `tables.md` → "T1 edge depth").
2. **Edge band.** How deep the band made by the true edges reaches on a large 416² mixed field. That
   depth is the margin that would hide it.

| Rule | Mixed, no margin (the artwork as is): depth L/T | Edge band on 416² by gen 50 / 300 / 1000 / 3000 | Margin that hides it through gen 3000 | Torus + jittered lattice |
|---|---|---|---|---|
| NW6 | 23–30 cells at every generation | 45 / 28 / 39 / 35 | **64** (32 still shows 4–13 cells) | 0 |
| NW7, NW8 | 18–33 | 49 / 45 / 72–74 / 56–58 | **> 128** (128 still shows 9 cells at gen 3000) | 0 |
| SE6 | 0 (its band is R/B, 44 cells at gen 50, then 0) | 44 / 0 / 1 / 0 | 64 | 0 |
| SE7 | 2 | 0 / 1 / 2 / 2 | 16 | 0 |
| N6, W6, N7, NW5 | 0–2 | ≤ 2 (N7 once 27) | 16–32 | 0 (N6 flags 18–31 at the top at gen 50–300: its own horizontal row of triangles, not an edge, since a torus has none) |

Causal reach [measured: r3]: with margin M, the first shown cell changes because of the edge rule at
generation M + 1 (NW rules) up to M + 90 (SE rules). By generation 300, 28–49 % of the shown cells
differ between mixed edges and a torus; 50 % means unrelated. So **a margin hides the edge's
*texture*, but never its influence**: the edges decide *which* fronts you see.

Three things make the border:
- the **clamped top and left edges**, where the seed lattice survives as an L-shaped plaid band
  (`t1_sheet_asis_bbw_3x.png`);
- the **artwork's colouring rule**: row 0 and column 0 are always black, a 1-px frame;
- for the NW/NE rules, **noise fronts that start at those edges** and sweep inward.

The plain torus with a regular lattice (spacing 27, which does not divide 160) shows no band
(depth 0) and is alive, but its first front starts at the seam.

The most important finding: **the fronts need a defect.** A perfectly regular lattice on a torus
(spacing 32, which divides 160) floods to solid blue for every rule at survival 6–8
(`t1_view_torus32_NW6_g300_3x.png`, activity 0.00). Dots freeze at survival 6. In the artwork, the
clamped edges are the defect. The **jittered lattice** puts a defect at every uneven crossing, so
fronts start everywhere and need no edge.

### T1c Seedings without a visible border: does the look survive?

"Look distance" = the mean difference in percentage points over white, black and blue share, edge
share, rails share and activity, compared with the artwork itself (600², spacing 100, centre 400²)
at the same generation [measured: r3]:

| NW6 | gen 50 | 300 | 1000 | 3000 |
|---|---|---|---|---|
| Mixed, no margin, lattice 27 (as is) | 18.8 | 8.6 | 4.0 | 5.5 |
| Mixed + margin 32, lattice 27 | 27.4 | 13.8 | 1.9 | 1.9 |
| Torus, lattice 27 (with seam) | 29.2 | 12.7 | 3.2 | 1.4 |
| **Torus, jittered lattice 27** | **11.8** | **8.0** | 2.7 | 1.4 |
| Mixed + margin 32, jittered | 8.4 | 5.5 | 2.0 | 1.4 |
| Torus, dots | 12.1 | 21.9 (frozen) | 29.6 | 30.8 |
| Margin-only lattice (view starts solid blue) | 11.9 | 18.1 | 21.4 | 15.2 |

The jittered lattice is the closest to the artwork early on. It keeps its rails longer: the lattice
"ghost" (the dead-share difference between the seed's lines and the rest) is 44 / 20 / 0.8
percentage points at gen 50 / 300 / 1000, against 33 / 2 / 0.2 for the regular lattice on a torus.
So **the lattice matters only for the first ~100–300 generations**: rails, blue fields and the plaid.
After that the look is the rule's own (blue 40 %, black 21 %, activity 34–35 % for NW6 in every
working seeding).

Exceptions:
- N6 and W6 keep their lattice for good: they build Sierpinski triangles on it (ghost 44).
- NW8 rebuilds its lattice (ghost 65 at gen 1000, period 480).

### T1d Warm-up and aging

The 160² field ages faster than the artwork, because its lines are 27 cells apart instead of 100.
Closest artwork generation by look [measured: r3] (`tables.md` → "T1 aging"):

| NW6 at 160² (torus, jittered) | gen 0 | 16–32 | 48–64 | 100–200 | 300 | 500 |
|---|---|---|---|---|---|---|
| Looks like the artwork at | 0 | 200 | 300 | 500 | 1000 | 2000 |

The first 30 or so generations are a hatching and checkerboard phase. By generation 64 the field
looks like the artwork at about generation 300 (blue 63 %, black 13 %, activity 31 %). NW7 and SE7
look like the artwork until about generation 100, then turn to fine noise (look distance 10–11).

### Contact sheets (rows = 9 rules, columns = generation 50 / 300 / 1000 / 3000, 160 × 160 at 1 px per cell)

Each sheet exists for "as is" (mixed, no margin, lattice 27) and "default" (torus, jittered lattice
27), in three colourings, at 1× and 3×:
- `t1_sheet_{asis,default}_bbw_{1,3}x.png`: blue/black/white, coloured from the state shown, exactly
  as the artwork; in the default, the left neighbour of column 0 is the wrapped column 159, so there
  is no black frame;
- `…_bw_…`: alive black, dead white;
- `…_frontier_…`: only the artwork's black "frontier" cells black.

The single views are `t1_view_{asis,default,torus32}_NW6_g{300,1000}_{1,3}x.png`. The activity
profiles against the distance from each edge are in `t1_edge_profiles.png`.

The 9 rules (one per class at 160): NW6 (the artwork), SE6 (bursty), NW7 and SE7 (dense noise), NW8
(period 480, plaid), N6 (sparse Sierpinski triangles), W6 (sideways triangles), N7 (bands, period
480), NW5 (period-2 blink).

**Verdict (T1).**
- **The border is made by the artwork's mixed edges and its colouring rule, not by the lattice.**
- A margin hides it only when it is large: 64 cells for NW6, more than 128 for NW7/NW8. That means
  2.5–6× the cells.
- **Torus + jittered lattice** shows no edge at all: depth 0 for every rule. It costs nothing
  extra, keeps the artwork's look best early on, and keeps 23 of 64 rules alive.
- A regular lattice on a torus floods, because nothing breaks its symmetry.
- **Recommended default:** 160² torus, jittered lattice with mean spacing 27 (N/6), a 64-generation
  warm-up before the first frame. Colour column 0 from the wrapped column. Do not use the artwork's
  row 0 / column 0 rule.

## T2 — cost at 160² (not gen~)

Operation counts [code]: 20 operations per cell → 512 k operations per generation at 160² (96²: 184 k;
128²: 328 k).

C benchmark, clang -O2, this machine, mixed edges with index maps, NW6, median of 41 runs
[bench, not Max] (`t2_bench.md`; the values change slightly from run to run):

| Grid | µs per generation | ns per cell |
|---|---|---|
| 96² | 17 | 1.9 |
| 128² | 32 | 1.9 |
| **160²** | **49** (min 29) | 1.9 |

These are close to the architecture note's 128² figure (46–74 µs, a different benchmark).

At 160², 48 kHz and 64-sample vectors [code + bench, not Max]:

| gen/s | Samples per generation | Vectors per generation | Cells per sample if spread | Mean CPU of one core (C / ×3 guess for gen~) |
|---|---|---|---|---|
| 4 | 12000 | 188 | 2.1 | 0.02 % / 0.06 % |
| 8 | 6000 | 94 | 4.3 | 0.04 % / 0.12 % |
| 16 | 3000 | 47 | 8.5 | 0.08 % / 0.24 % |
| 32 | 1500 | 23 | 17 | 0.16 % / 0.47 % |
| 64 | 750 | 12 | 34 | 0.32 % / 0.95 % |

- **One-shot.** One whole generation inside one 64-sample vector takes 3.7 % of that vector in C
  (about 11 % at ×3).
- **Spread ahead.** The "spread ahead" scheme from the note (K cells per sample) flattens this to
  4–34 cells per sample at 8–64 gen/s.
- **Highest rate.** At 10 % of one core: about 2000 gen/s in C, about 680 gen/s at ×3. Any musical
  rate (≤ 64 gen/s) is far below that.

**The display, not the automaton, is the cost** [measured: r3 + hypothesis]:
- A 160² frame has **7300–9700 horizontal runs** to draw in blue/black/white, and 4600–6400 in
  black/white. At 32² it was about 260. tg measured 640 squares at about 3 ms per paint.
- 34–50 % of the cells change every generation (8600–12800), so redrawing only the changed cells
  saves little.
- So a 160² view should be drawn **as an image** (a 160 × 160 pixel matrix: `jit.pwindow`, or an
  `MGraphics` image surface), not as rectangles [hypothesis; open in Max].

**Verdict.** The CA step at 160² is cheap at every musical rate (< 1 % of a core even with a ×3
gen~ overhead). The risk is the display path. It is not gen~ either way: the C figures only bound it.

## T3 — raw readout on the 160² field (the user's first sketch)

**Setup.**
- Field: NW6 on the default field after the warm-up. For comparison, round 2's field (32², mixed
  edges, spacing 5, same warm-up).
- Window at the centre, 10 s per render.
- *Tuned* = C2 (65.41 Hz), linear interpolation, 5 ms generation crossfade.
- *Size* = one cell per sample, so the pitch is sr / cells, as in the web version.

[measured: r3] (`tables.md` → "T3 raw readout"; selected rows):

| Window (tuned, 8 gen/s) | Cells read per sample | Pitched | Flatness | Centroid Hz | Crest dB |
|---|---|---|---|---|---|
| 8 × 8 | 0.09 | 1.00 | 0.001 | 750 | 7.3 |
| **16 × 16** | 0.35 | 1.00 | 0.08 | 3000 | 5.9 |
| 64 × 4 / 4 × 64 | 0.35 | 1.00 | 0.06–0.07 | 2200–2800 | 5.4–5.9 |
| 128 × 1 / 1 × 128 | 0.17 | 1.00 | 0.01 | 1450–1510 | 7.0 |
| 32 × 32 | **1.40** | 0.99 | **0.39** | 10250 | 4.8 |
| 64 × 64 | **5.58** | 0.00 | **0.47** | 10860 | 5.4 |
| *32² field:* 16 × 16 / 32 × 32 | 0.35 / 1.40 | 0.98 / 0.98 | 0.08 / 0.35 | 3290 / 9610 | 4.6 / 4.3 |
| *Size mode:* 16 × 16 / 32 × 32 / 64 × 64 | 1 | 1.00 / 0.70 / 0.00 | 0 / 0.46 / 0.46 | 10570 / 10790 / 9290 | 4.2 / 3.3 / 4.8 |
| *The PoC's exact mapping* (32 × 32, ±0.9, hard swap) | 1 | 0.63 | 0.46 | 10830 | 3.3 |

The 32² field gives the same numbers as 160² for the same window.

In Size mode the pitch of a 16 × 16 window is sr/256 = 187.5 Hz. A flatness of 0 there means a pure
line spectrum at 2048-point resolution.

**Generation rate**, tuned, pitched fraction for 16 × 16 at 4 / 8 / 16 / 32 / 64 gen/s
[measured: r3]: 1.00 / 1.00 / 0.97 / 0.10 / 0.00. The 32² field: 1.00 / 0.98 / 0.84 / 0.00 / 0.00.
Spectral flux rises steadily with the rate (1.0 → 3.9). Flatness does not change (about 0.08): a
faster rate makes the sound move faster, not noisier.

**Clicks.** The biggest sample step near a generation swap or window change, ranked against random
moments (50 = an ordinary moment): 36–60 for every render, including the PoC's hard swap. In a ±1
binary table every cell edge is already a full-scale step, so a swap is not the loudest event.

**Places: how many clearly different sounds the window finds.** This uses the analytic tuned
spectrum of every position, averaged over 8 generations, grouped at 3 dB [measured: r3]:

| Field, age | 8 × 8 | 16 × 16 | 32 × 32 |
|---|---|---|---|
| 160², 16 generations after the seed | 19 places (1521 positions) | 3 (17 at 2 dB) | 7 |
| 160², 400 generations | 17 (58 at 2 dB) | 7 (22 at 2 dB) | 3 |
| 32², 16 generations | 1 | 1 (3 at 2 dB) | — |
| 32², 400 generations | 4 | 2 | — |

How far the window must move [measured: r3]: on 160² the spectral distance between two positions
grows up to about 16 cells apart and then stays flat (16 × 16: 1.0 dB at 4–8 cells, 1.5 at 8–16,
1.7 beyond).

**Moving and resizing on 160²** [measured: r3] (the gesture of rounds 1–2, scaled to 160 with a window
of up to 32; 5 ms crossfades):
- Centroid per segment (drag / width / height / jumps): 7560 / 6790 / 6210 / 8690 Hz, with a spread
  of 0.9–2.0 octaves inside each segment.
- Level within ±0.3 dB across all segments.
- The window-change step sits at the 60th percentile, with 10 % of changes above p95. The 64-window
  gesture stays near 10 kHz and unpitched.
- A slow drag along a row (32 × 32, 1 cell per generation) met only 2 distinct places in 128 cells:
  the field there was homogeneous at that age.

**Verdict (T3).**
- **Full resolution does not make the raw sound noisier.** The same window gives the same numbers
  on 160² and 32².
- **The noise comes from the readout, not the automaton.** A tuned readout that has to move more
  than one cell per sample (32 × 32 at C2 = 1.4, 64 × 64 = 5.6) skips cells and aliases into a flat,
  10 kHz hiss (flatness 0.39–0.47). Windows up to about 256 cells at C2 (16 × 16, 64 × 4, strips of
  128) stay pitched and bright, not noisy.
- **Rule of thumb:** window cells × pitch ≤ about half the sample rate.
- The window does not have to be small relative to the field; it has to be small relative to
  sr / f0. On 160² it can sit in many more places: 7–19 distinct places against 1–4 on 32².
- **Liveliest without noise:** 16 × 16 or strips at 4–16 gen/s. Above 16 gen/s the pitch breaks up.
- Use the tuned mode as the default. Size mode is cleaner (no aliasing) but its pitch is tied to the
  window (32 × 32 = 47 Hz, 64 × 64 = 12 Hz, out of the pitched range).

## T4 — 1-D variants

**(a) Slits.** One line of the default field over 160 generations: row 80, column 80, the diagonal
along NW6's travel, the anti-diagonal across it. Each is read tuned as a 160-cell wavetable
[measured: r3]:
- Every slit stays pitched (≥ 0.998): flatness 0.02, centroid 1760–1880 Hz.
- The space-time pictures keep the artwork's colours: blue 46–53 %, black 17–19 %, white 30–35 %.
- Along and across the travel direction differ little (flips per generation 0.26 vs 0.31; centroid
  1880 vs 1840 Hz).
- PNGs: `t4a_slit_{row80,col80,diag_along,antidiag_across}_{bbw,bw}_{1,3}x.png`.

**(b) The rule reduced to 1-D.** Truth table, radius 1, sum = left + right [measured: r3]:

| ref | survival 0 | 1 | 2 | ≥ 3 |
|---|---|---|---|---|
| left | 207 | **203** | **195** (= NOT rule 60) | 195 |
| right | 221 | **217** (mirror of 203) | **153** (= NOT rule 102) | 153 |

**The lead's derivation is correct.** Survival 2 with ref left is `next = XNOR(cur, left)` = rule
195, the complement of rule 60 (Sierpinski). Survival 1 is rule 203. The mirrors (ref right) are 153
(the complement of 102) and 217.

New finding: **for every radius r, survival = 2r is exactly the same XNOR rule.** A live cell then
survives only if its ref neighbour is alive, so the sum never counts.

Wider neighbourhoods on a 160-cell ring, 2000 generations [measured: r3]:

| Survival | Behaviour |
|---|---|
| ≤ 2r − 2 | Always freezes |
| 2r − 1 at r ≥ 2 (r2 s3, r3 s5, r4 s7; also r4 s6) | Never repeats from a random 20 % or 50 % seed; **freezes from the sparse jittered seed** |
| 2r | Rule 195, period 480 |

So the 1-D family has one linear rule plus a few seed-dependent ones (`t4b_rings_{1,3}x.png`).

Raw renders [measured: r3]:
- LASy, a 436-cell ring = 110 Hz, 8 passes per rewrite, reset every 16 generations: always pitched
  (1.00), 6700–7250 Hz, novelty 0.0 dB. The reset makes an exact loop.
- A 64-cell ring read tuned: pitched 0.81–0.98, 870–930 Hz.

**(c) The user's cut-out.** A 1 × 64 strip pulled from the 2-D field and dragged across 160 rows (or
96 columns) in 20 s. It is shown as a space-time picture with each cell stretched to 2–3 px
(`t4c_cutout_{vertical,horizontal}_history_{1,3}x.png`). [measured: r3]:
- It meets **11 distinct places** on either path, with a median spectral step of 2.7–2.8 dB per 2
  generations.
- It stays pitched 0.71 (vertical) or 0.86 (horizontal), against 1.00 held still.
- Centroid about 740 Hz.

**Verdict (T4).**
- (a) and (c) keep the artwork's identity: the same rule, the same colours and textures, the
  drawing seen through a slit.
- (b) does not. The 1-D reduction is degenerate: rule 195 or a frozen line. It needs random seeds
  rather than the artwork's lattice to do anything else [hypothesis on identity].
- (c) is the best 1-D instrument. It plays like a strip window with a scrolling history display:
  pitched, warm (700–1900 Hz), and the drag finds new material.
- In this model, (c) is the same as the strip windows of T3 (128 × 1, 1 × 64). So it needs no
  second automaton, only a strip shape and a scroll view.

## T5 — zones

Each layout is a per-cell map of direction and survival on the default field, run for 3000
generations [measured: r3] (`t5_zones_{1,3}x.png`: zone map plus generation 50 / 300 / 1000 / 3000):

| Layout | Class | Activity (late) | Distinct 16 × 16 textures at gen 50 / 300 / 1000 / 3000 | Over all shots | Activity at the vertical seam (vs the two sides) |
|---|---|---|---|---|---|
| quad_in (four diagonals, all travelling toward the centre) | no repeat | 0.35 | 35 / 42 / 36 / 35 | 75 | 0.38 (0.35 / 0.33) |
| quad_out (travel away from the centre) | no repeat | 0.33 | 39 / 51 / 50 / 47 | **101** | 0.34 (0.39 / 0.33) |
| quad_slots (NW6, NE7, SW7, SE6) | no repeat | 0.35 | 33 / 43 / 35 / 49 | 93 | **0.45** (0.36 / 0.35) |
| stripes4 (NW6 / NE6, 40 cells wide) | no repeat | 0.37 | 34 / 47 / 40 / 35 | 90 | **0.29** (0.40 / 0.37) |
| blob (SE7 inside, NW6 outside) | no repeat | 0.33 | 50 / 49 / 41 / 35 | 79 | — |
| radial_surv (NW7 in a disc, NW6 outside) | no repeat | 0.39 | 47 / 33 / 18 / 16 | 46 | — |
| One rule: NW6 / NE6 / SE6 | no repeat | 0.35 | 47 / 35 / 18 / 19 (NW6) | 41–45 | — |
| One rule: SE7 / NW7 | no repeat | 0.49 | 38 / 12 / 13 / 12 (SE7) | 16–18 | — |

What happens at the seams [measured: r3 + hypothesis from the pictures]:
- None of the layouts freezes or floods.
- Where travel directions **diverge** (quad_out, the outer seams of stripes4), the seam keeps a
  **band of the seed lattice alive for 3000 generations**: a rail cross that never erodes.
- Where they **converge** (quad_in), fronts meet and mix (seam activity +10 %).
- A survival change at a seam (quad_slots) **creates** activity: 0.45 against 0.35.
- The blob leaves diagonal SE7 trails in the NW6 field.

A window dragged across the vertical seam (32 × 32, 12 s, tuned) [measured: r3]:

| Layout | Spectral distance within one side / across the seam |
|---|---|
| quad_slots | 4.9 / **7.4 dB** (centroid 9750 → 5500 Hz) |
| quad_in (direction change only) | 2.5 / 2.8 dB |
| One rule (NW6) | 2.1 / 2.7 dB |

**Verdict (T5).**
- Zones about **double the variety late on**: 35–49 distinct local textures at generation 3000,
  against 12–21 for one rule. Divergent seams keep the artwork's rails alive indefinitely, which one
  rule cannot.
- For the ear, only **survival differences** make a seam audible. Direction-only seams sound like
  moving within one rule.
- Worth offering: **4 quadrants, each following one preset slot's rule** (quad_slots: the most
  audible, never stuck), and a *diverging* layout as a "keep the order" option.
- Radial and blob layouts add little that a quadrant map does not.

## T6 — exposure and lifetime

**(a) Age-weighted raw readout.** NW6, 32 × 32 at the centre: the noisiest tuned window of T3. C2,
8 gen/s [measured: r3]:

| Weighting | K (gens) | Flatness | Centroid Hz | Crest dB | Values between the extremes | At 0 | Pitched |
|---|---|---|---|---|---|---|---|
| plain ±1 | — | 0.39 | 10250 | 4.8 | 0 | 0 | 0.99 |
| alive-age (dead silent; young cells quiet, full after K) | 2 / 8 / 32 | 0.33 / **0.19** / **0.13** | 9150 / 7140 / 6620 | 8.1 / 8.5 / 9.0 | 17 / 36 / 44 % | 38 % | 1.00 |
| settled (±1 × min(time unchanged / K, 1)) | 2 / 8 / 32 | 0.34 / 0.28 / 0.25 | 9230 / 8730 / 8820 | 7.0 / 8.3 / 9.1 | 15 / 34 / 43 % | 33 % | 1.00 |
| fresh (only fresh changes sound, fading over K) | 2 / 8 / 32 | 0.44 / 0.43 / 0.43 | 11270 / 11040 / 10760 | 7.6 / 6.2 / 5.5 | 15 / 34 / 43 % | 51 / 33 / 23 % | 0.46–0.64 |

For SE6 at K 8, alive-age halves the flatness (0.21 → 0.08) and the centroid (5000 → 2700 Hz). The
raw level falls by 4–6 dB. **No variant made silence** (silence fraction 0 in every render).

**(b) Exposure as a window property.** A cell sounds with weight min(generations inside the window
/ K, 1). Gesture with a window of up to 32 on the default field [measured: r3]:

| K | RMS per segment (drag / width / height / jumps) dBFS | Window changes above p95 |
|---|---|---|
| 0 (plain) | −13.1 / −13.1 / −12.9 / −12.8 | 10.5 % |
| 4 | −15.0 / −12.7 / −12.4 / −13.2 | 1.6 % |
| 8 | −18.2 / −12.8 / −12.4 / −14.6 | **1.1 %** |
| 16 | **−24.1** / −13.5 / −13.0 / −19.1 | 2.1 % |

New territory enters silently and "develops". A continuous drag at K 16 sounds 11 dB quieter than
holding still, and jumps 6 dB quieter. As a side effect, exposure removes the window-change clicks
(10.5 % → 1–2 % above p95). The timbre is unchanged (centroids within 3 %).

**(c) Age as a picture.** `t6c_age_{NW6,SE6,NW7}_g{300,1000}_{1,3}x.png`: black/white with live
cells grey by age (light = just born, black = alive ≥ 32 generations). `t6c_held_…` shows how long
each cell has held its state. NW6's age picture shows its diagonal travel as grey trails; the colour
pictures do not [observed: r3 PNG].

**Verdict (T6).**
- **alive-age with K about 8** is the musically most promising by the numbers. It tames the raw
  noise of large windows (flatness 0.39 → 0.19, centroid 0.6 octave lower at K 32), turns the ±1 square
  wave into a multi-level wave (36 % of the values between the extremes) and keeps the pitch (1.00).
  It does not make rests.
- **fresh** is the opposite: noisier and less pitched. It suits an "edge-only" or event layer
  rather than the raw path.
- **Exposure** gives the drag gesture a meaning (moving = quiet, staying = develops) and de-clicks
  window changes for free.
- Both need one age counter per cell: about 2 more operations per cell per generation [code
  estimate].

---

## Conclusions

### (1) Recommended configuration: a raw-first, full-resolution sketch [hypothesis from the numbers; nobody has listened]

| Setting | Value | Evidence |
|---|---|---|
| Field | **160 × 160 cells, 1 px per cell**, filling the 160-px square | T1, T2 |
| Edges | **Torus** (no clamp, no visible wrap seam) | T1b: edge depth 0 for every rule |
| Margin | **none** (a mixed-edge field would need 64 to more than 128) | T1b |
| Seeding | **Jittered dead-line lattice**: mean spacing 27 (N/6), gaps 0.7–1.4 × the mean, random phase, one stored random-generator seed per Seed action (so a seed can be recalled) | T1a–c: alive (23 keepers), closest to the artwork's look, no lattice "ghost" after about 300 generations |
| Warm-up | **64 generations** computed at once on Seed (about 3 ms in C, ×3 in gen~ [bench, not Max]); a 0–200 "pre-roll" control if the bloom should be heard | T1d: gen 64 looks like the artwork at about gen 300 |
| Colours | Blue/black/white from the state shown, left neighbour of column 0 = column 159; pure black/white (alive) and frontier-only as alternatives; no forced black row 0 / column 0 | T1 sheets |
| Rule pool at 160 | Randomiser: the four diagonals at 6 (the artwork, longest-lived look) + N6, W6, E6 (triangles, sparse); "noise" style: diagonals at 7 (fine noise after about 150 gens); "plaid/bands" style: orthogonals at 7–8 and diagonals at 8 (period 480 = 60 s at 8 gen/s). Never: survival 1–5. | T1a (160 torus jittered) |
| Generation rate | **4–16 gen/s**, default 8 (1/16 at 120 BPM) | T3: pitched 1.00 → 0.97 up to 16, 0.10 at 32 |
| Window | Sides 1–64 cells, any aspect, default **16 × 16**; cap the tuned readout at window cells × f0 ≤ sr/2 (C2: ≤ about 360 cells), or switch to the age weighting above it | T3 |
| Readout | **Tuned** (pitch independent of the window), linear; "Size" (sr / cells) as a second mode | T3 |
| Level | Raw ±1 is −1.4 dBFS RMS before the trim; use a fixed trim of about −18 dB (the PoC's default), flat across window sizes (±0.3 dB in the gesture) | T3, T6a |
| Crossfades | 5 ms on each generation and on each window change (as round 2) | T3: steps at the 36th–60th percentile |
| Display | Draw the 160² view as an image, not as rectangles | T2: 7300–9700 runs per frame |

### (2) 1-D, zones, exposure: when

| Idea | Where | Why |
|---|---|---|
| **Age weighting** (alive-age, one "Age" control, K 1–32) | **first sketch** | Tames large windows without losing pitch; one counter per cell (T6a) |
| **Exposure** (window "develops") | first sketch if cheap, else second | Gives the drag a meaning and de-clicks window changes (T6b); same counter idea, but per window |
| **Strip windows + scrolling history view** (= the 1-D cut-out (c)) | second sketch | The best 1-D instrument and the artwork's own material (T4c); needs only a strip shape and a scroll display |
| **Zones as 4 quadrants = 4 slot rules** | later (with the slots) | Twice the variety late on; seams audible only with survival changes (T5) |
| Diverging zone layout ("keep the rails") | later, maybe | Keeps the plaid alive for good (T5) |
| 1-D rule on its own ring (LASy, rule 195) | **not** | A degenerate reduction (rule 195 or frozen); loses the artwork (T4b) |
| fresh weighting on the raw path | not (maybe for an event layer) | Noisier and less pitched (T6a) |

### (3) The 10 renders to hear first

**Safety:** every WAV is normalised to a −6 dBFS peak. The renders sit at −9 to −16 dBFS RMS
with energy up to 20 kHz; the 32 × 32 and 64 × 64 tuned ones are a bright hiss. **Put a limiter
after the player, turn the monitor down, start quiet.** All files are in
`build/automata/proto/round3/`.

1. `t3_160_16x16_tuned_8gps.wav`: the recommended default (160², 16 × 16, C2, 8 gen/s).
2. `t3_160_gesture32_tuned.wav`: drag, resize and jumps on the 160² field.
3. `t3_160_32x32_tuned_8gps.wav`: a large window at C2, the readout aliasing into hiss …
4. `t6a_NW6_alive_age_K8.wav`: … the same window with the age weighting (K 8).
5. `t6b_exposure_K8.wav`: the gesture with exposure. Moving goes quiet, holding still develops.
6. `t3_160_128x1_tuned_8gps.wav`: a 128-cell strip, pitched and warm.
7. `t4c_cutout_vertical_drag.wav`: the user's 1 × 64 cut-out dragged down the field.
8. `t5_seamdrag_quad_slots.wav`: a window crossing from an NW6 zone into an NE7 zone.
9. `t3_160_poc_exact_32x32.wav`: the web PoC's mapping on the 160² field, for reference.
10. `t3_160_16x16_tuned_32gps.wav`: the same as no. 1 at 32 gen/s, where the pitch breaks up.

Then: `t3_160_16x16_size_8gps.wav` (Size mode), `t6a_NW6_alive_age_K32.wav`, `t6b_exposure_K16.wav`,
`t4b_lasy_r1s2.wav` (rule 195 as LASy), `t4a_slit_diag_along.wav`.

### (4) The 8 most telling pictures (`build/automata/proto/round3/`)

1. `t1_sheet_asis_bbw_3x.png`: the problem. The artwork's edges at 160²: an L-shaped plaid band at
   the top and left, a black frame, fronts that start at the edges.
2. `t1_sheet_default_bbw_3x.png`: the recommended default, 9 rules × 4 generations, no border.
3. `t1_sheet_default_bw_3x.png`: the same in pure black/white (alive black).
4. `t1_view_torus32_NW6_g300_3x.png`: a perfectly regular lattice on a torus floods to solid blue.
   The fronts need a defect.
5. `t5_zones_3x.png`: zone layouts. Diverging seams keep rails alive; survival seams make activity.
6. `t6c_age_NW6_g300_3x.png`: age as grey shows the direction of travel.
7. `t4c_cutout_vertical_history_3x.png`: the 1 × 64 cut-out over time, stretched: the 1-D view of the
   2-D artwork.
8. `t4b_rings_3x.png`: the 1-D reduction of the rule (radius 1–4 × survival). Mostly frozen, plus
   rule 195.

## Left out, limits

- **Audit length.** The audit runs 3000 generations (round 2: 4000). "No repeat" can mean a longer
  period. Windows are only at the centre.
- **Edge measures.** The edge depth is a statistical proxy (±4 spreads of the interior's column and
  row means). It flags N6's own row of triangles on a torus (T1b) and can miss a faint band. The
  pictures are the check.
- **The artwork reference** is the centre 400² of the 600² artwork at the same generation number.
  Since the 160² field ages 4–5× faster, T1d matches by look instead.
- **Places** (T3) are counted from analytic spectra: the linear-interpolation harmonics up to
  20 kHz, without the aliasing that a real readout makes above 1 cell per sample. The cluster counts
  depend on the threshold (both 2 and 3 dB are given).
- **Flatness** is limited by the 2048-point resolution: a line spectrum with less than about 50 Hz
  spacing already reads as flat-ish. The Size-mode 0.0 values are pure line spectra.
- **Texture counts** in T5 use one ad-hoc threshold (0.08 in a 6-feature space). Read them as
  relative numbers.
- **1-D renders.** LASy and the ring renders reset to their seed (16 and 32 generations), so they
  loop exactly (novelty 0). (a) slits were not dragged; (c) covers that.
- **Not tried:** the resonator bank (the user asked for raw first), a combined age + exposure
  readout, auto re-seed by entropy, the Bayer-dither survival at 160. Gemini was not consulted. No
  GenExpr, no Max, no listening.
- The C benchmark is not gen~. The display cost at 160² is an estimate from tg's measurement and must
  be measured in Max ([open]).


## Round 3b — framed fields (2026-12-02)

The user's feedback after round 3: at full resolution the artwork's own border is no longer so bad, but a start
sequence with a border **all the way round** (four sides, symmetric) would be nicer, and ideally the field keeps it
while running. This round audits edge and frame modes for the same rule on 160 × 160 and the wide fields 320 × 160
and 480 × 160. Python model only; nobody has listened; nothing was loaded in Max or Live. Numbers marked
**[measured: r3b]** come from `build/automata/proto/round3b/` (`cache/*.json`, `tables.md`, `symmetry.md`,
`audio.json`). Every statement about looks is **[hypothesis]**.

### Re-run

```
UV_CACHE_DIR=.uv-cache uv run --project tools python devices/automata/scripts/proto/round3b.py check audit160 audit_wide extra_seeds tables
UV_CACHE_DIR=.uv-cache uv run --project tools python devices/automata/scripts/proto/round3b.py pics audio symmetry
UV_CACHE_DIR=.uv-cache uv run --project tools python devices/automata/scripts/proto/round3b.py rules --best fixA2:jit27 fixD2:jit27   # per-rule table
```

New file only (`scripts/proto/round3b.py`; it imports `r3_ca`, `r3_audio`, `r3_pics` and round3's `Out`). A full audit
of one configuration (64 rules, 3000 generations) takes 30–40 s at 160²; results are cached per configuration.
`check` proves the new step (clamp, reflect, torus, fixed ring) against a brute-force per-cell step and against round
3's `Batch64` (153 configurations, 0 differences). Deterministic: the audio stage was run twice, 0 of 6 WAVs differ.

### Modes

| Name | Outside neighbours of the outermost cells | Frame cells |
|---|---|---|
| `wrap` | torus (round 3's default, the reference) | none |
| `mixed` | the artwork's edges: left/top clamp, right/bottom wrap; row 0 / column 0 drawn black | black row 0 / column 0 |
| `clamp` (F1) | every edge cell is its own outside neighbour | none |
| `refl` (F2) | outside = the cell one further in. A mirror with the edge cell repeated equals `clamp` at pad width 1, so only this variant is distinct | none |
| `fixA1/A2` (F3) | outermost 1 or 2 rings **held alive**, never updated | alive ring, **painted black** (the artwork's black edge, now on four sides) |
| `fixD1/D2` (F3) | the same, held **dead** | dead ring, painted white |
| `*_fl` (F5) | seed has a dead line on all four edges (on `clamp`, `refl`, `torus`) | the seed's lines |
| `*_symfl` (F5) | seed mirrored in both axes about the centre, plus the edge lines (four-fold start) | the seed's lines |

Colouring of the pictures: the artwork's (white dead, blue = alive with alive left neighbour, black = alive otherwise);
the left neighbour of column 0 is the one the mode uses (clamp: itself, reflect: column 1, torus: column W−1); a fixed
ring is drawn black (alive) or white (dead). Seeds: `lat27`, `lat32` (regular lattice, phase 0), `jit27` (round 3's
jittered lattice, seed 1), `jit20`, `jit34`.

### Measures

- **Keeper**: exactly round 3's definition (active, no repeat or period ≥ 64, ≥ 1 birth per generation in the centre
  8 × 8 over generations 300+). The model reproduces round 3's wrap figure: **23** keepers (wrap, `jit27`, 160²).
- **Border**, sampled every 4 generations on the *displayed* picture: per side the outer 3 rings and the outermost line
  (shares of black / blue / alive, edge density) against 8 interior strips of the same shape (mean and spread, floor
  0.03). A side *shows a border* when a feature lies ≥ 4 interior spreads away. *Framed* = all four sides show it and
  the outermost lines of the four sides agree within 3 spreads (symmetry distance < 3). `bbw` = the blue/black/white
  picture, `bw` = pure black/white (alive black). *Keeps* = a keeper that is framed in ≥ 90 % of the samples from
  generation 64 on. **Persistence** here: a held ring does not go away, the question is whether the picture still
  *reads* as framed; the table gives the keepers that do.

### Results, 160 × 160, seed `jit27` (round 3's recommendation)

| Mode | Keepers | Active (any period) | bbw framed at gen 0 | bbw keeps | bw keeps | Interior activity % (gen 300 / 1000+) | Lattice ghost pp (64 / 300 / 1000) |
|---|---|---|---|---|---|---|---|
| wrap | 23 | 32 | 0 | 0 | 0 | 37.2 (1000+) | see 320 table: 61 / 12 / 17 |
| mixed | 22 | 32 | 0 | 0 | 0 | 35.6 | — |
| clamp | 22 | 32 | 0 | 0 | 0 | 32.8 | — |
| refl | 22 | 32 | 0 | 0 | 0 | 32.8 | — |
| clamp_fl, refl_fl | 23 | 32 | 0 | 0 | 0 | 36.0 / 36.4 | — |
| torus_fl | 24 | 34 | 0 | 0 | 0 | 38.9 | — |
| **fixA1** | 22 | 32 | 22 | 11 | 0 | 32.2 | — |
| **fixA2** | **23** | 32 | **23** | **17** | 0 | 32.0 | — |
| fixD1 | 24 | 46 | 0 | 0 | 7 | 36.6 | — |
| fixD2 | 23 | 42 | 23 | 1 | 6 | 36.1 | — |
| clamp_symfl / refl_symfl | 20 | 32 | 20 | 0 | 0 | 32.6 / 33.9 | — |
| torus_symfl | 24 | 32 | 24 | 0 | 0 | 36.1 | — |

(`tables.md` holds every column for every seed and field; the ghost and 300-generation activity columns are given there
for all modes.) In words [measured: r3b]:

- **No unfixed mode keeps a border.** `clamp`, `refl`, `mixed`, `torus` never show a border on all four sides in the
  audit (bbw keeps 0). The `_fl` and `_symfl` seeds show one at generation 0 (the seed's own lines) and lose it within
  the first generations, because the lines are just lattice lines that the rule rewrites.
- **A held ring keeps it.** `fixA2` (alive ring, 2 wide, painted black): framed at gen 0 for all 23 keepers, framed in
  ≥ 90 % of samples for 17 of 23 on 160² (18 of 22 on 320 × 160, 17 of 23 on 480 × 160). The keepers that lose
  it: NE8, SE8, W7, W8, E7, E8 (160²; the horizontal-only rules W/E 7–8 build vertical black stripes everywhere, so
  the ring is no longer unique, a measure effect, see the pictures). `fixA1` (1 wide) keeps it for 11 of 22 only.
- **Pure black/white: only a dead ring** (`fixD`) can show up, since the alive field is mostly black; and it keeps
  it only for 5–7 rules (the white noise of the interior fills up against it). An alive ring in pure b/w is
  invisible (bw keeps 0). So **pure b/w has no good framed mode**; the frame would be coloured by the artwork's colour
  rule (see the verdict).
- **Rule pool: no cost.** fixA2 keeps 23 keepers on `jit27`, as wrap; the only change is N6 out, S6 in. With the
  regular lattice `lat32` (which floods on wrap: 0 keepers on 160², 320 and 480) fixA1/A2 keep 19, `clamp` 24: **the
  ring is a defect supplier**, like the artwork's clamped edges, and the regular lattice becomes usable. Dead-ring
  modes enlarge the pool (46 active on `jit27`) but with more short-period and freezing rules (fixD2: 10 freeze).
- **Liveliness: slightly lower.** Interior activity (cells changed per generation in the middle, gens 1000+) is
  32.0 % for fixA2 against 37.2 % for wrap (−5 pp); the clamp modes 32.8 %. Not a kill.
- **Ageing: slower.** The seed lattice stays visible longer next to a held ring: its ghost (dead-share difference between
  the seed's lines and the rest) at gen 300 is 35 pp for fixA2 against 12 pp for wrap (round 3's tables for the wrap),
  at gen 1000 36 against 17. So the framed field keeps its rails and plaid for longer, a field "ages" about 2–3× slower
  than the wrap default by that measure [measured: r3b, 320 × 160 table: wrap 61/12/17, fixA2 70/35/36].
- **Wide fields:** same picture. 320 × 160, `jit27`: wrap 23 keepers, fixA2 22 (18 keep the frame); 480 × 160: wrap 24,
  fixA2 23 (17 keep it). The ring-and-seed effect does not depend on width.
- **Other seeds (`jit20`, `jit34`, 160²).** fixA2: 21 and 20 keepers (wrap 22 and 21), framed in 13 and 12 keepers. The
  recommendation does not depend on the spacing.

### The four-fold symmetric start (F5)

A seed mirrored in both axes is exactly symmetric at generation 0, but the rule has a direction, so **every rule
breaks the four-fold symmetry in generation 1**. One mirror axis survives for the orthogonal rules only: N, S (left–right
mirror) and W, E (up–down mirror) keep it for the whole run (`symmetry.md`: "None" up to generation 3000 for N7, N8, S7,
S8, W7, W8, E7, E8 on all three edge types; N6/S6 and W6/E6 also on the torus). The 180° turn goes at generation 1 for
all rules. The cell-equality share with the mirror images falls to 0.50–0.60 (= independent) by generation 300 for the
diagonal rules. So **a symmetric start does not make a lasting border**, and as a start picture it is no better than
the lattice with edge lines.

### Raw readout near the frame (fixA2, `jit27`, 16 × 16 tuned C2, 6 s, 8 gen/s, after a 64-generation warm-up)

[measured: r3b] (`m4l-analyze` health on all 6 WAVs: finite, peak −6 dBFS, no DC, deterministic).

| Rule | Window | Centroid Hz | Pitched fraction | Flatness | Raw level dBFS |
|---|---|---|---|---|---|
| NW6 | interior (72,72) | 3106 | 1.00 | 0.079 | −1.4 |
| NW6 | left edge (0,72), takes in the ring | 2213 | 0.98 | 0.040 | −0.5 |
| NW6 | corner (0,0) | 1674 | 1.00 | 0.023 | −0.4 |
| NE7 | interior | 2838 | 0.84 | 0.044 | −1.3 |
| NE7 | left edge | 2919 | 0.96 | 0.064 | −1.4 |
| NE7 | corner | 2159 | 0.98 | 0.031 | −0.7 |

A window on the ring is **darker** (centroid −30 % at the edge, −45 % at the corner for NW6; −25 % at the corner for
NE7) and **more pitched or cleaner**, because the ring is a constant stretch of the table (2 of 16 columns, 4 of 16
rows in the corner). Level differs by about a dB before the output stage. That is a different place to read, not a
problem [hypothesis]: the frame adds an "edge" timbre, and a window never takes in a quiet table because the ring
contributes a constant that the DC block removes.

### Pictures (`build/automata/proto/round3b/`)

Strips (rows NW6, NW8, NE7, E7; columns generation 0 / 64 / 300 / 1000 / 3000; 1 px per cell and 3×), blue/black/white
and pure black/white, seed `jit27`:

- `strip_fixA2_jit27_bbw_1x.png`, `…_bbw_3x.png`, `…_bw_1x.png`, `…_bw_3x.png` (best mode)
- `strip_fixA1_jit27_*`, `strip_fixD2_jit27_*` (the other two), `strip_wrap_jit27_*` (reference)
- `strip_fixA2_jit27_w320_*` (320 × 160)
- Contact sheets of all active rules at generation 300: `contact_{fixA2,fixA1,fixD2}_jit27_160x160_g300_{1x,3x}.png`,
  `contact_fixA2_jit27_160x320_g300_{1x,3x}.png`.

What I see (1× and 3×, [hypothesis]): in `fixA2` bbw a 2-px black line runs around the whole picture, equal on all four
sides, in every strip and for all four rules through generation 3000; the interior is blue with white rails at the
start and becomes noise with blue patches (NW6, NE7), plaid (NW8) or vertical stripes (E7). The ring is the only black
that is not frontier, so it reads as a deliberate frame. In pure b/w `fixA2` shows no frame (black on black), `fixD2`
shows a white 2-px frame on black through generation 300 and a contour on noise later. The sheet's own grey gap makes
the strip frames look like frames; the ring is separately visible in the panels.

### Verdict

[measured: r3b] unless marked.

1. **Recommended framed configuration, 160 × 160:** edge mode **`fixA2`**, a ring of 2 cells held alive on all four
   sides and never updated, drawn black in the artwork's colouring (blue/black/white); seed: round 3's jittered lattice
   `jit27` (mean spacing 27, seed 1); the interior is the plain rule with clamp edges under the ring (any edge type
   gives the same result, the ring cells are overwritten). Warm-up: not needed to hide anything, since the border is in
   view from generation 0 and the first frames are the lattice; a short warm-up (round 3's 64) only skips the hatching
   phase. Rule pool: the 23 keepers of round 3 (NW 6–8, N 6–8, NE 6–8, W 6–8, E 6–8, SW 6–8, S 7–8, SE 6–8 on wrap;
   with the ring N6 drops out and S6 comes in), of which **17 keep the frame readable for the whole run**; the ones where
   the measure no longer reads it are NE8, SE8 and the orthogonal W7, W8, E7, E8.
2. **Wide fields 320 × 160 and 480 × 160:** the same: `fixA2`, `jit27` with mean spacing 27, 22 and 23 keepers (wrap 23
   and 24), 18 and 17 of them keep the frame.
3. **Cost of the frame:** pool unchanged (±1 rule); interior activity −5 pp (32 against 37 %); ageing about 2–3× slower
   (the lattice rails persist at generation 300: ghost 35 against 12 pp). That slower ageing may even help the look
   (rails and plaid stay longer), but it is also what makes a long-running field look less "natural".
4. **The regular lattice becomes usable** with a ring (19 keepers with `lat32` where wrap floods): the frame supplies
   the defect that round 3 found necessary.
5. **Which rules keep a symmetric border:** with `fixA2` on jit27 at 160²: NW6, NW7, NW8, N7, N8, NE6, NE7, W6, E6, SW6,
   SW7, SW8, S6, S7, S8, SE6, SE7 (17 of 23) for the whole run to generation 3000 (framed in ≥ 90 % of samples); NE8,
   SE8, W7, W8, E7, E8 are flagged by the measure (framed in 48–94 %). The border is held by construction, so it lasts
   until the user changes the rule; "symmetric" holds exactly for the held ring (the four sides are identical cells).
6. **Default: "framed" or "wrap without border"?** My recommendation [hypothesis]: **framed (`fixA2`, bbw colouring) as
   the default**, with the wrap field as a switch ("Frame off"). The user's feedback asked for a visible frame, the
   frame is free in rule pool, a symmetric start picture is impossible without it, and it adds a clean cell-exact edge to
   the picture. The caveats: in pure black/white the frame is nearly invisible with an alive ring (use the dead ring, or
   draw the frame in a third colour in the face, outside the simulation), and a window across the frame sounds darker.
   An alternative without any cost in colour: **draw** a frame over the wrap field in the face (UI, not simulation);
   that keeps the field border-free and gives every rule the frame, but it hides 2 outer cell rings and has nothing to
   do with the rule, which the user may not want.

### Left out, limits

- **Persistence is a statistic.** The border measure reads the displayed picture against 8 interior strips; the rules
  W7/W8/E7/E8 (vertical stripes) and the 8-survival diagonals fail it, even though the pictures still show the ring. Read
  the pictures.
- **Not simulated:** a ring that is held only for the first generations and then released; rings wider than 2; a
  third-colour frame; the colouring variant "ring black for clamp modes".
- **CPU limit.** The 42-configuration 160² audit ran with 9 worker processes before the instruction to cut to 2; all
  later stages are single-process (the script now defaults to 2 workers; `nice` is refused by the sandbox, so no nice
  value was set). Nothing was cut: every audit runs 3000 generations. Wide fields: two seeds (`lat32`, `jit27`) and
  11 modes (no `refl` modes); `jit20/jit34` for the same 11 modes.
- **Ageing** is measured by the lattice ghost, not by the look distance to the 600² artwork (round 3, T1d); the
  settle-time measure was dropped, since late density fluctuates by more than the threshold.
- Gemini was not consulted. No GenExpr, no Max, no listening.
