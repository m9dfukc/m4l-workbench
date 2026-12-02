# automaton — offline sound-engine prototypes (2026-12-01)

Numerical models of the candidate engines from the overnight research run
(`overnight-2026-12-01.md`), built so that the user can listen to short renders and read measured
facts about each engine before anything is written in GenExpr. They model what a gen~ version would
do sample by sample at 48 kHz on small grids (16–64 cells per side). Nothing was loaded in Max or
Live; nobody has listened to the renders.

**Evidence markers** as in `AGENTS.md`. In addition **[measured: proto]** = a number written by
`render.py` into `build/automata/proto/metrics.json` (the WAV itself or the engine model, not Max).
Every statement about how something *sounds* is **[hypothesis]** until the user has listened.
Operation counts for gen~ are **[code]** estimates from the research notes' figures, not timings.

**Safety for listening:** every WAV is normalised to a −6 dBFS peak and ends with the safety stage of
`.claude/rules/gen.md` (fixnan → fixdenorm → clip). That makes the raw engines (E1, E2 scan, E4b,
E5 bits, E7 noise) loud: their RMS is −9 to −15 dBFS, a crest factor of 3–9 dB, i.e. a near-full-scale
square-like signal with energy up to 20 kHz. **Limiter after the player, monitor turned down,
start quiet.**

## 1. What was built

`devices/automata/scripts/proto/` (Python, numpy/scipy/soundfile/matplotlib from the `tools/` uv
project; no new dependency):

| File | Content |
|---|---|
| `ca.py` | CA cores with one interface: the user's rule (`next = cur ? (sum >= survival || ref) : !ref`, 8 reference directions, survival 1–8, left/top clamp + right/bottom wrap, lattice/stripes seed), Conway Life, Brian's Brain, cyclic CA (Griffeath), Greenberg–Hastings; `run()` with exact cycle detection |
| `ca_dump.mjs`, `ca_check.py` | bit-exact check of the Python port against `scripts/ca_stats.mjs` (the kernel is evaluated from that script's own source) |
| `common.py` | generation clock, ROI (static and the scripted gesture), rotor resonator bank, pan, smoothing, DC blocker, output stage, cost model, scales |
| `e1_raster.py` … `e7_spectrum.py`, `x_extras.py` | one module per engine (formulas and sources in each docstring) |
| `metrics.py`, `plots.py` | measurements and the PNG per render |
| `render.py` | the CLI |

**Re-run** (from the repo root, ~25 s; deterministic):

```
UV_CACHE_DIR=.uv-cache uv run --project tools python devices/automata/scripts/proto/render.py
```

Options: `--list`, `--only e3 x1`, `--out DIR`, `--no-png`, `--quick` (2 s renders), `--skip-tables`.
Output in `build/automata/proto/` (gitignored): 38 WAVs (48 kHz, 24-bit, stereo), 38 PNGs
(spectrogram, waveform overview, 6 grid snapshots with the ROI in red; gesture renders add the
ROI trajectory), `metrics.json` (settings, metrics, cost, sha256 per render, the tables below).

**Verification** [measured: proto]:
- CA port bit-exact against `ca_stats.mjs`: 11 configurations (all 8 directions, survival 1–8,
  square and non-square, lattice and stripes seeds, 20–60 generations), 353 948 cells, 0 differences.
- Clean re-render twice (`build/automata/proto/` and a second folder): all 38 WAVs, 38 PNGs and
  `metrics.json` byte-identical. (Float WAVs were not: libsndfile writes a timestamp into the
  PEAK chunk, so the renders are 24-bit PCM.)
- `m4l-analyze` health on all 38 WAVs: exit 0, all finite, peak −6.0 dBFS, none silent, none
  clipped; final DC ≤ 0.017 (E3 bar, which has no DC blocker).
- FDN energy self-test (E6 core, lossless, a new CA-like routing every 64 samples): hard switching
  keeps the energy at 1.0000000000 of its start; with 5 ms crossfades the maximum is 1.0 and the
  energy then drains (convex mixes of orthogonal matrices are contractions) — the resonator note's
  norm argument holds in the model.

**Modelling shortcuts** (what a gen~ version would do differently): E5 thresholds are quantiles of the
render's own density/activity (a device needs an absolute threshold); E6 switches its matrix at the
start of the 64-sample block that contains the tick (≤ 1.3 ms late); E4a pitch changes keep the
delay-line contents (as one gen~ delay would); the CA runs on the whole grid even when only an ROI
is read (E1 race on 64² costs most of its operations in the CA).

## 2. The measurements

Per render, on the final normalised output (definitions in `metrics.py`):
peak, RMS, crest, DC; spectral centroid (median, spread in octaves) and spectral flux; **onsets/s**
(spectral-flux peaks, ≥ 30 ms apart: rates above ~30/s count per cluster, so strummed births count
about once per generation); **silence** = share of 10 ms frames below −60 dBFS; **novelty** = for each
STFT frame, the smallest mean band-energy difference (dB, 40 bands) to any frame 0.3–4 s earlier,
median over the second half (≈ 0 = "nothing new", a stationary loop or a small vocabulary of states;
> 1.5 dB = keeps producing new spectra); **settle** = time after which novelty stays < 1.5 dB;
**pitch**: McLeod NSDF (4096-sample frames, 30 Hz–2 kHz), pitched share = frames with clarity ≥ 0.8,
f0 = their median; **jumps/s** = sample-to-sample steps > 0.25 × peak (for raw binary engines every
cell edge is one, so it is a click count only for the smooth engines); CA cycle (first repeat of the
whole grid, exact); gen~ operations per sample (CA step at 20 ops per cell and generation, source
analysis §5.2, plus the engine's per-sample work from the resonator note).

## 3. All renders

**G** = gesture render (§4). Settings in full: `metrics.json` → `renders.<name>.settings`. "Novelty"
and the other columns as defined in §2. All [measured: proto].

| Render | Eng. | Settings | RMS dBFS | Crest dB | Centroid Hz | Onsets/s | Silence | Pitched / f0 Hz | Novelty dB | Jumps/s | gen~ ops/sample |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `e1_swap_poc_32x32` | E1 | PoC reference: 32x32 ROI, one cell per sample (46.9 Hz), table swapped hard 8x/s | -10.6 | 4.6 | 11107 | 7.5 | 0.00 | 0.58 / 46.9 | 1.82 | 21200 | 26 |
| `e1_swap_tuned_xf5_lin` | E1 | 32x32 ROI tuned to C2 (65.4 Hz), linear read, 5 ms crossfade between generations | -12.2 | 6.2 | 10496 | 8.1 | 0.00 | 0.89 / 65.4 | 1.85 | 28920 | 42 |
| `e1_race_d1002` | E1 | read/write race at drift 1.002: CA writes one generation per table pass, seam crawls | -9.2 | 3.2 | 11265 | 0.5 | 0.00 | 0.00 | 1.62 | 21640 | 124 |
| `e1_race_d0125` | E1 | race at drift 0.125: one generation per 8 table passes, the seam sweeps the table at 57 Hz | -10.6 | 4.6 | 11283 | 1.7 | 0.00 | 0.06 | 1.73 | 21507 | 26 |
| `e1_race_d075_strip` | E1 | 32x8 strip, race at drift 0.75 (careless speed), C3 | -10.0 | 4.0 | 8234 | 1.7 | 0.00 | 0.00 | 1.78 | 14115 | 179 |
| `e1_swap_edge_16x16` | E1 | 16x16 ROI, edge mapping (births +1, deaths -1, else 0), C3, 16 gen/s | -14.7 | 8.7 | 9442 | 15.9 | 0.00 | 0.53 / 130.8 | 2.05 | 14806 | 42 |
| `e1_gesture_poc` **G** | E1 | GESTURE, PoC pitch (one cell per sample: size = pitch), 5 ms crossfade | -11.3 | 5.3 | 10915 | 7.7 | 0.00 | 0.62 / 107.1 | 2.69 | 20687 | 30 |
| `e1_gesture_tuned` **G** | E1 | GESTURE, pitch held at C2 (size = timbre), linear read, 5 ms crossfade | -12.7 | 6.7 | 7256 | 9.6 | 0.00 | 0.71 / 65.4 | 2.43 | 21366 | 42 |
| `e2_sweep_user16_probe` | E2 | user NW6 16x16, N 4800 -> 8 samples/generation, 4x4 probe readout | -16.8 | 10.8 | 166 | 6.8 | 0.03 | 0.51 / sweep | 2.91 | 468 | 650 |
| `e2_sweep_user16_scan` | E2 | user NW6 16x16, N 4800 -> 8, scan readout (generation spread over its N samples) | -9.9 | 3.9 | 10524 | 1.6 | 0.00 | 0.00 | 2.21 | 15777 | 656 |
| `e2_sweep_cyclic16_probe` | E2 | cyclic CA n8 t1 16x16, N 4800 -> 8, probe | -12.9 | 6.9 | 106 | 8.8 | 0.01 | 0.51 / sweep | 4.95 | 468 | 650 |
| `e2_sweep_gh16_probe` | E2 | Greenberg-Hastings R3 16x16, N 4800 -> 8, probe | -20.6 | 14.6 | 134 | 5.4 | 0.01 | 0.56 / sweep | 5.31 | 467 | 650 |
| `e2_sweep_brian16_probe` | E2 | Brian's Brain 16x16, N 4800 -> 8, probe | -24.9 | 18.9 | 85 | 8.3 | 0.16 | 0.40 / sweep | 3.98 | 0 | 650 |
| `e3_harm_8gps_short` | E3 | 16x16 ROI rows -> harmonics of 110 Hz, T60 0.25 s, 1/16 at 120 BPM | -26.1 | 20.1 | 712 | 5.7 | 0.01 | 0.00 | 2.30 | 0 | 462 |
| `e3_pent_8gps_long` | E3 | rows -> minor pentatonic over 3 octaves from 110 Hz, T60 2.5 s, 8 gen/s | -19.9 | 13.9 | 310 | 5.2 | 0.01 | 0.01 | 1.70 | 0 | 462 |
| `e3_bar_32gps_short` | E3 | rows -> free-free bar ratios from 55 Hz, T60 0.3 s, free 32 gen/s | -23.4 | 17.4 | 949 | 3.9 | 0.00 | 0.00 | 2.43 | 11 | 473 |
| `e3_pent_births_deaths` | E3 | pentatonic, births +, deaths - (opposite sign), T60 1 s | -19.8 | 13.8 | 313 | 3.9 | 0.01 | 0.00 | 1.73 | 0 | 462 |
| `e3_pent_brian` | E3 | Brian's Brain instead of the user rule, pentatonic, T60 1 s | -28.7 | 22.7 | 243 | 6.4 | 0.02 | 0.10 | 3.01 | 0 | 462 |
| `e3_gesture_pent_grid` **G** | E3 | GESTURE, grid rows = fixed pentatonic keyboard (2 rows/degree, 55 Hz at the bottom), no normalisation | -29.2 | 23.2 | 456 | 6.0 | 0.01 | 0.04 | 2.61 | 0 | 921 |
| `e3_gesture_pent_grid_sqrt` **G** | E3 | GESTURE, as above, strikes scaled by 1/sqrt(ROI cells) (level compensation) | -28.9 | 22.9 | 456 | 5.8 | 0.01 | 0.04 | 2.52 | 0 | 921 |
| `e4_ks_table_pent` | E4a | KS, ROI row as the initial wavetable, row live count -> pentatonic note, 1/8 at 120 BPM | -17.6 | 11.6 | 1191 | 3.9 | 0.02 | 0.83 / 146.8 | 4.22 | 590 | 38 |
| `e4_ks_burst_fixed` | E4a | KS at 110 Hz, the 32 row cells as a 32-sample burst, 8 plucks/s | -25.9 | 19.9 | 3662 | 7.9 | 0.01 | 0.39 / 110.0 | 2.63 | 656 | 39 |
| `e4_lasy_raw` | E4b | 1-D ring of 436 cells = the loop, user rule along the ring (r2 s3, ref left), 1 gen per 4 passes | -15.4 | 9.4 | 6985 | 3.9 | 0.00 | 1.00 / 110.1 | 1.83 | 16264 | 8 |
| `e4_lasy_inject` | E4b | the ring's changes (+birth/-death) excite a KS loop of the same length every pass | -17.9 | 11.9 | 12484 | 1.1 | 0.00 | 0.00 | 1.71 | 16356 | 31 |
| `e5_clicks` | E5 | births in an 8x8 ROI -> 1-sample clicks, strummed, hard L/R | -50.4 | 44.4 | 12000 | 11.2 | 0.46 | 0.15 | 0.27 | 18 | 57 |
| `e5_sine_gate` | E5 | 55 Hz sine gated by ROI density above its 60 % quantile | -13.4 | 7.4 | 55 | 2.8 | 0.62 | 0.34 / 55.0 | 0.00 | 0 | 57 |
| `e5_bitburst` | E5 | raw ROI bits gated by activity above its 80 % quantile | -18.2 | 12.2 | 12370 | 3.1 | 0.76 | 0.26 | 0.00 | 4676 | 57 |
| `e5_mix` | E5 | clicks + density sine + bit bursts | -32.4 | 26.4 | 994 | 11.6 | 0.07 | 0.54 / 55.1 | 0.56 | 7 | 57 |
| `e5_gesture_mix` **G** | E5 | GESTURE, all three layers | -36.9 | 30.9 | 1174 | 5.5 | 0.02 | 0.18 | 1.59 | 11 | 72 |
| `e6_box_xf5` | E6 | 8 lines 2-9 ms, routing from an 8x8 ROI, 5 ms matrix crossfade, T60 1.5 s | -42.1 | 36.1 | 5153 | 10.0 | 0.01 | 0.00 | 2.41 | 32 | 153 |
| `e6_box_hard` | E6 | same, routing hard-switched at the tick | -41.8 | 35.8 | 4693 | 10.2 | 0.01 | 0.00 | 2.40 | 32 | 123 |
| `e6_room_xf5` | E6 | 8 lines 31-83 ms (a room), T60 3 s, 5 ms crossfade | -44.7 | 38.7 | 9084 | 7.6 | 0.04 | 0.00 | 1.74 | 30 | 153 |
| `e7_add_smooth` | E7 | 32 columns -> 32 harmonics of 110 Hz, 30 ms smoothing | -16.0 | 10.0 | 700 | 6.3 | 0.00 | 1.00 / 110.0 | 0.32 | 0 | 300 |
| `e7_add_stepped` | E7 | same, amplitudes stepped at the tick | -16.0 | 10.0 | 702 | 7.9 | 0.00 | 1.00 / 110.0 | 0.32 | 0 | 204 |
| `e7_noise_smooth` | E7 | 16 columns -> 16 noise bands 120 Hz-9 kHz, 20 ms smoothing | -20.1 | 14.2 | 6760 | 1.5 | 0.00 | 0.00 | 1.90 | 8240 | 281 |
| `e7_gesture_add` **G** | E7 | GESTURE, additive, columns -> harmonics (width = number of partials), no normalisation | -20.0 | 14.0 | 841 | 2.8 | 0.00 | 1.00 / 110.0 | 0.79 | 0 | 438 |
| `x1_orbit` | X1 | EXTRA: elliptic orbit pickup over the 32x32 grid at 110 Hz, bilinear, centre drifts | -13.2 | 7.2 | 771 | 8.0 | 0.00 | 1.00 / 110.0 | 2.35 | 0 | 79 |
| `x2_scanned` | X2 | EXTRA: scanned mass-spring ring pulled toward an ROI row, scanned at 110 Hz | -19.7 | 13.7 | 265 | 7.9 | 0.00 | 0.22 | 1.94 | 0 | 23 |

The user rule is ↖6 ("NW6") everywhere unless noted, seed spacing n/6 (5 on 32², 11 on 64², 3 on
16²). None of the 32² or 64² user-rule renders reached a whole-grid repeat within its length.

## 4. The ROI gesture (user's request, 2026-12-01)

The web version's most fun control is dragging and resizing the readout window. Each gesture render
(E1 ×2, E3 ×2, E5, E7) plays the same scripted ROI on a 64 × 64 grid
(`common.gesture_roi`, drawn in the PNG's bottom row):

| Segment | ROI |
|---|---|
| 0–5 s *drag* | 32 × 32 dragged diagonally from the top-left to the bottom-right corner, one cell per step |
| 5–10 s *width* | top-left corner at (16, 16), width 32 → 4, height 32 |
| 10–15 s *height* | width 32, height 32 → 4 (top edge fixed) |
| 15–20 s *jumps* | 32 × 32 centre, 48 × 6 wide strip near the bottom, 6 × 48 tall strip at the right, 12 × 12 top-left; 1.25 s each |

94 ROI changes per render. Per segment the script measures level, centroid, onset rate, f0 and
jumps; at the changes it ranks the largest sample step within ±1 ms of each change against 2000
random 2 ms windows (percentile 50 = a change looks like any other moment; near 100 = the change
itself clicks); and over the width and height segments it fits the engine's raw level against log2
of the cell count (dB per doubling of cells = what a level compensation has to undo).
All numbers [measured: proto], `metrics.json` → `renders.<name>.metrics.segments`.

| Render | Segment | RMS dBFS | Centroid Hz (p10–p90 spread, oct) | Onsets/s | f0 Hz (p10–p90) |
|---|---|---|---|---|---|
| `e1_gesture_poc` | drag / width / height / jumps | −11.3 / −11.2 / −11.2 / −11.4 | 10875 (0.94) / 10817 (0.24) / 11042 (0.22) / 10466 (0.38) | 2.4 / 10.4 / 10.4 / 7.6 | 46.9 / 88 (54–214) / 88 (54–214) / 167 (47–333) |
| `e1_gesture_tuned` | drag / width / height / jumps | −12.7 / −12.7 / −12.7 / −12.8 | 10132 (1.14) / 7108 (1.71) / 6527 (1.99) / 3140 (2.83) | 10.2 / 9.6 / 10.6 / 7.8 | 65.4 throughout |
| `e3_gesture_pent_grid` | drag / width / height / jumps | −26.9 / −29.4 / −30.5 / −31.2 | 407 (2.36) / 403 (0.84) / 729 (1.44) / 419 (4.33) | 5.4 / 5.0 / 6.4 / 7.2 | polyphonic |
| `e3_gesture_pent_grid_sqrt` | drag / width / height / jumps | −28.3 / −28.3 / −29.8 / −29.2 | as above | 5.2 / 5.2 / 6.4 / 6.6 | polyphonic |
| `e5_gesture_mix` | drag / width / height / jumps | −34.1 / −37.3 / −39.1 / −39.0 | 1444 (2.70) / 1246 (2.49) / 855 (2.22) / 1068 (3.45) | 5.2 / 5.2 / 4.0 / 7.8 | – |
| `e7_gesture_add` | drag / width / height / jumps | −19.9 / −20.7 / −19.7 / −19.7 | 877 (0.82) / 613 (1.71) / 895 (0.47) / 848 (2.26) | 5.0 / 1.2 / 2.4 / 2.4 | 110 throughout |

| Render | Level vs cells (dB per doubling) | Level range over width+height (dB) | ROI-change step percentile (median) | Changes above the 95th percentile |
|---|---|---|---|---|
| `e1_gesture_poc` | 0.0 | 0.0 | 43 | 2 % |
| `e1_gesture_tuned` | 0.0 | 0.8 | 63 | 6 % |
| `e3_gesture_pent_grid` | **+3.4** | 13.4 | 52 | 7 % |
| `e3_gesture_pent_grid_sqrt` | **+0.5** | 7.6 | 48 | 6 % |
| `e5_gesture_mix` | +2.3 | 13.7 | 63 | 12 % |
| `e7_gesture_add` | +0.6 | 5.0 | 51 | 0 % |

**What moving does vs what resizing does** [numbers measured: proto; the readings are hypotheses]:

- **E1 raw raster.** Moving changes the *material*: in the drag segment the pitch is fixed (32 × 32)
  but the centroid spreads over 0.94 (PoC) to 1.14 octaves (tuned) as the window crosses lattice,
  blue fields and noise fronts. Resizing depends on the pitch model:
  - *PoC pitch (one cell per sample):* size **is** pitch. Width 32 → 4 moves f0 from 47 to ~214 Hz
    (p10–p90 54–214), the jumps 47–333 Hz; the centroid barely moves (0.22–0.38 oct) because the
    cell rate is always 48 kHz.
  - *Tuned pitch:* size is **timbre**: f0 stays at 65.4 Hz, the centroid falls with the cell count
    (10.1 → 7.1 → 6.5 kHz, the jumps segment spans 2.8 octaves, down to 3.1 kHz for small windows):
    fewer cells per period = fewer edges per second.
  - Level does not depend on size (0.0 dB per doubling): a ±1 table is full scale at any L. **No
    compensation needed.** ROI changes do not stand out from the raw signal's own edges
    (percentile 43–63); the clicks are the material anyway.
- **E3 modal bank (grid rows = a fixed keyboard).** Moving **transposes**: the drag spreads the
  centroid over 2.4 octaves, the jumps over 4.3 (the bottom strip is low, the top-left square
  high). Resizing changes **how many** notes and which: shrinking the width thins the events (level
  −2.5 dB, centroid unchanged, pitch range kept); shrinking the height with the top edge fixed
  drops the low rows (centroid 403 → 729 Hz). Level grows **+3.4 dB per doubling of cells**
  (between random-phase √N = 3 dB and coherent N = 6 dB). **Compensation: scale strikes by
  1/√(cells)** — measured residue +0.5 dB per doubling, segment levels within 1.5 dB (−28.3 …
  −29.8) instead of 4.3 dB. ROI changes cause no clicks (percentile 48–52; changes take effect at
  the generation tick and only change which strikes happen).
- **E5 event layer.** Moving changes density and activity, so which layers fire; resizing changes
  the click count (level −5 dB from drag to height) and, through the bits layer, the scan length.
  Level +2.3 dB per doubling → **1/√(cells) on the click amplitude** is the obvious first try
  [hypothesis: not rendered]. The bits layer reads the ROI per sample, so its changes produce the
  only measurable ROI clicks of the set (12 % of changes above the 95th percentile).
- **E7 additive.** Moving changes the spectrum's shape only slightly (0.82 oct centroid spread):
  column counts average the CA out. **Width is the brightness control** (width = number of
  partials: centroid 877 → 613 Hz, the spectrogram's top edge falls with the width), height does
  almost nothing (0.47 oct, the amplitude is a *fraction* of the column). Level +0.6 dB per
  doubling: **no compensation needed** as long as the amplitude is the live fraction, not the
  count. No ROI clicks (smoothed amplitudes).

## 5. Per engine

### E1 — raw raster race (`e1_raster.py`)

- **Numbers** [measured: proto]: pitched only when the generation rate is well below the loop rate
  (swap at 8 gen/s under a 47–65 Hz loop: 58–89 % pitched frames; 5 ms crossfade + linear read
  89 %). The **read/write race near drift 1.0 is not pitched** (0 % at drift 1.002 and 0.75, 6 % at
  0.125): with the user rule about a third of the ROI's cells change per generation, so when one
  generation is written per table pass the table never repeats. Centroid 8–11 kHz, RMS −9 to −15
  dBFS, crest 3–9 dB, DC 0.12–0.20 of full scale before the DC blocker (mostly-alive tables).
  Onsets ≈ the generation rate (7.5–8.1/s at 8 gen/s): each swap is an audible event.
- **Edge mapping** (births +1, deaths −1, rest 0): sparser (crest 8.7 dB), more onsets (15.9/s at
  16 gen/s), DC ≈ 0, pitched 53 % at 130.8 Hz — the C3 loop with a strong first harmonic
  (f0 measured 130.8 vs. the 130.8 Hz loop).
- **Surprise:** the "careless speeds" race, the PoC's MVP-essential idea (I2), turns into noise with
  this rule; it only keeps a pitch if the CA writes much slower than the read (that is the swap
  model with a moving seam). Whether the race noise is interesting noise is for the ear [hypothesis].
- **Interesting region** [hypothesis]: swap at 4–16 gen/s with a 2–10 ms crossfade; tuned pitch for
  an instrument, PoC pitch as a "size = pitch" mode; race only with drift ≤ 0.25 or as a noise mode.
- **gen~ needs:** a read phasor, one or two `peek`s with linear interpolation, the crossfade read of
  the previous generation (triple buffer, engine note §1.1), a DC blocker; 26–42 ops/sample plus the
  CA (20 ops × cells × gen/s / sr: 64² at 8 gen/s = 14 ops; at the race's 65 gen/s = 111).
- **Listen first:** `e1_gesture_poc` **G**, `e1_gesture_tuned` **G**, `e1_swap_tuned_xf5_lin`,
  `e1_race_d1002`, `e1_swap_edge_16x16`.

### E2 — the CA as oscillator (`e2_oscillator.py`)

The CA does not depend on N; N only stretches time. A CA that repeats with period P generations
after T transient generations gives f0 = sr / (N · P) after T · N / sr seconds. That makes the
rate control a literal rhythm → pitch continuum, and the musical question is P.

**CA periods on small grids** (20 000 generations, exact; `metrics.json` → `e2_period_table`)
[measured: proto]:

| Rule | Grid | Transient (gens) | Period P | f0 at N = 64 | f0 at N = 8 |
|---|---|---|---|---|---|
| user NW6 | 8 / 12 | 2 | 2 (blink) | 375 Hz / – | 3 kHz / – |
| user NW6 | 16 | 95 | 16 | 46.9 Hz | 375 Hz |
| user NW6 | 32 | no repeat in 20 000 | – | noise | noise |
| user SW6 / NE7 / SE6 | 16 | 1358 / 30 / 96 | 16 / 16 / 8 | 46.9 / 46.9 / 93.8 | 375 / 375 / 750 |
| Life | 16 | 192 | 1 (frozen) | silent | silent |
| Brian's Brain | 16 / 32 | 28 / 116 | 16 / 32 | 46.9 / 23.4 | 375 / 188 |
| cyclic n8 t1 | 16 / 32 | 13 / 13 | 8 / 8 | 93.8 | 750 |
| cyclic n4 t2 | 16 | 69 | 1 (frozen) | silent | silent |
| Greenberg–Hastings R1 / R3 | 16 | 8 / 18 | 4 / 6 | 187.5 / 125 | 1500 / 1000 |
| Greenberg–Hastings R3 | 32 | 31 | 6 | 125 | 1000 |

(Period 1 = a frozen grid: DC, silent after the DC blocker. Period 2 on 8² and 12² with seed
spacing n/6 = 2: the user rule's period-2 blink.)

**Measured pitch against the prediction** (probe readout = mean of a 4 × 4 patch; fixed-N renders
and per second of the sweeps; `e2_fixed_N_measured`, `renders.e2_sweep_*.metrics.f0_track`):
- cyclic, Greenberg–Hastings, Brian's Brain: measured f0 = sr/(N·P) within 2 % with clarity
  0.98–1.00 wherever f0 > 30 Hz (the NSDF floor; the first pitched second of each sweep sits at the
  floor and reads high), e.g. GH R3 at N = 8: 999.97 Hz (predicted 1000).
- the user rule (16², P = 16): measured exactly **one octave above** the prediction (N = 64: 93.75 Hz;
  N = 8: 749.95 Hz) with clarity 0.91: the probe series nearly repeats after 8 generations.
- the **scan** readout (the generation spread over its N samples) is **not pitched** in the sweep
  (clarity 0.07–0.53): with a fractional N the sampled cells jitter from generation to generation.
  The probe readout with the same fractional N stays pitched (0.98). A scan readout needs integer N
  or interpolation [hypothesis from this contrast].
- Sweep onsets 5–9/s, novelty 2.2–5.3 dB (cyclic 4.95 and GH 5.31 are the highest of all renders:
  a sweep never repeats a spectrum).
- **Surprise:** periodic rules make a clean, exactly predictable pitch law; at slow N the same
  loop is a P-step rhythm (cyclic n8 at N = 4800: a 1.25 Hz, 8-step pattern). The user rule on 32²
  never repeats, so it gives noise, not pitch, on the audio clock.
- **Interesting region** [hypothesis]: 16² (or 8–32²) periodic rules; N 300–2400 for rhythm,
  N 8–150 for pitch; a seed or rule change resets the transient (an attack of T · N samples).
- **gen~ needs:** the CA step at audio rate. Cost is set by the fastest N: 16² at N = 8 = 640
  ops/sample for the CA alone (the engine note's bench: 8–12 % of a core for 16² every sample);
  at N ≥ 64 at most 80 + ~10 for the readout. Pitch resolution with integer N is coarse at the top (N 8 → 9 = 204 cents);
  a fractional-N accumulator worked in the model for the probe readout.
- **Listen first:** `e2_sweep_cyclic16_probe`, `e2_sweep_user16_probe`, `e2_sweep_gh16_probe`,
  `e2_sweep_brian16_probe`, `e2_sweep_user16_scan`.

### E3 — births → modal bank (`e3_modal.py`)

- **Numbers** [measured: proto]: no clicks (0 jumps/s except 11/s for the 32 gen/s bar render), no
  stable f0 (polyphonic: pitched frames 0–10 %), centroid 240–950 Hz. Event density is high: a 16 × 16
  ROI of the user rule gives **55 births per generation** (435 strikes/s at 8 gen/s, 1548/s at
  32 gen/s); Brian's Brain 12 per generation (94/s). The unnormalised bank peaks at **+9 to +26 dBFS**
  (render gains −15 to −32 dB): coherent strikes add, as the resonator note §6 predicted.
- Births + deaths of opposite sign: DC 0 instead of 0.08 (the births-only bank has a small DC),
  onsets 3.9 vs 5.2/s.
- **Surprise:** at 8 gen/s the user rule strikes most modes on every step: a 16-row bank hears a
  chord-cluster per step rather than a melody [hypothesis]. Brian's Brain (sparser) and the
  gesture's small or thin windows give fewer, more legible events.
- **Interesting region** [hypothesis]: small or thin ROIs (8 × 8, 16 × 4), Brian's Brain or a
  density control (probability per birth, cap per generation), T60 0.3–2.5 s, pentatonic or bar
  tuning, grid rows as a fixed keyboard so that moving the ROI transposes (§4).
- **gen~ needs:** births per tick over the ROI, a strum scheduler, 16–32 rotor modes per channel
  (14 ops each with `Data` traffic): ~460 ops/sample for 16 modes in stereo, ~920 for 32;
  coefficients only on parameter change; 1/√cells normalisation, clip last.
- **Listen first:** `e3_gesture_pent_grid_sqrt` **G**, `e3_pent_8gps_long`, `e3_pent_brian`,
  `e3_bar_32gps_short`, `e3_harm_8gps_short`.

### E4 — strings and LASy (`e4_string.py`)

- **KS** [measured: proto]: row-as-wavetable plucks are pitched (83 %, f0 median 146.8 Hz across the
  pentatonic notes); the 32-sample burst is brighter (centroid 3.7 vs 1.2 kHz) and less pitched
  (39 %) at 8 plucks/s with T60 0.8 s. 38 ops/sample for two strings.
- **LASy ring, raw** (the 1-D user rule along a 436-cell ring = the loop, one generation per 4
  passes): 100 % pitched at 110.1 Hz with a timbre that changes 27.5×/s (65 of 436 cells flip per
  generation, no repeat), centroid 7 kHz, **8 ops/sample** — the cheapest pitched engine of the set.
- **LASy inject** (the ring's flips excite a KS loop each pass): not pitched, centroid 12.5 kHz: 150
  flips per generation make the excitation dense noise.
- 1-D rule survey (436 cells, lattice seed every 7; a one-off run while building, not in
  `metrics.json`, re-run with `ring_step` in `e4_string.py`): radius 1 survival 2, radius 2 survival
  3–4 and radius 3 survival 5–6 never repeat within 3000 generations (39–51 % flips per
  generation); all lower survival values freeze at once. Reference left or right gives the same
  numbers (mirror images).
- **Surprise:** the 1-D ring keeps the 2-D rule's "copy-and-invert" character and stays pitched
  because the loop length, not the CA, sets f0. A 2-D ROI row fed back into the ring was not built.
- **gen~ needs:** one delay line per string (KS ~15 ops) or a `Data` ring plus a per-pass rule
  (~10 ops/sample). **Listen first:** `e4_lasy_raw`, `e4_ks_table_pent`, `e4_ks_burst_fixed`.

### E5 — event layer (`e5_events.py`)

- **Numbers** [measured: proto]: the only engine with **real silence**: 46 % (clicks), 62 % (sine
  gate), 76 % (bit bursts) of 10 ms frames below −60 dBFS; crest 44 dB for the clicks alone.
  134 clicks/s from an 8 × 8 ROI at 12 gen/s, counted as 11 onsets/s (clusters per generation).
  Novelty ≈ 0: a small vocabulary of states (silence, sine, burst) repeated — not a loop.
  Clicks of the same column in one generation land on the same sample and add: engine peak
  +14 dBFS → the click amplitude needs a per-tick normalisation.
- **Interesting region** [hypothesis]: as a layer over E1/E3 rather than alone; bit bursts and the
  sine as the "Ikeda" contrast to a continuous engine.
- **gen~ needs:** ROI density and activity per tick, a click scheduler, a gated sine, a gated scan:
  ~60 ops/sample. **Listen first:** `e5_gesture_mix` **G**, `e5_mix`, `e5_bitburst`, `e5_clicks`.

### E6 — CA-routed delay network (`e6_fdn.py`)

- **Numbers** [measured: proto]: the 8 × 8 ROI changes the routing on almost every generation
  (7.9 changes/s at 8 gen/s). Not pitched; crest 36–39 dB (the birth impulses dominate the peak);
  centroid 4.7–9 kHz. **Switch test** (one impulse, then only routing changes, no damping): hard
  switching leaves **+6.9 dB more energy above 8 kHz** than a 5 ms crossfade (−37.6 vs −44.5 dB)
  and the crossfaded network loses energy faster (−43.0 vs −35.9 dB RMS after 0.5 s): every
  crossfade is a contraction. Energy self-test: never above the start value.
- **Surprise:** the crossfade also acts as damping when routing changes often; T60 is no longer set
  by the gains alone.
- **gen~ needs:** 8 delay reads/writes, dampers, the matrix (Householder: 2N − 1 adds) and a second
  matrix product during crossfades: 120–150 ops/sample. **Listen first:** `e6_box_hard`,
  `e6_box_xf5`, `e6_room_xf5`.

### E7 — cells as spectrum (`e7_spectrum.py`)

- **Numbers** [measured: proto]: additive is 100 % pitched at 110 Hz with the lowest novelty of the
  continuous engines (0.32 dB): column live counts average the CA's activity out, so the spectrum
  barely moves. Smooth and stepped (30 ms vs 0) differ little in the metrics (flux 0.11 vs 0.19, no
  sample jumps either way: a stepped sine amplitude is a small step). The noise bank is unpitched,
  centroid 6.8 kHz. 200–300 ops/sample.
- **Surprise:** the most "musical-looking" mapping in the literature is the most static here.
- **Interesting region** [hypothesis]: thin ROIs (few rows) so counts swing; width as a brightness
  control (§4). **Listen first:** `e7_gesture_add` **G**, `e7_add_stepped`, `e7_noise_smooth`.

### X1 — orbit pickup (extra, `x_extras.py`)

The prior-art note's open ground #1 (a 2-D grid read along a path at audio rate). An elliptic orbit
(6 × 4 cells) at 110 Hz reads the grid bilinearly; the centre drifts slowly; generations crossfade
over 10 ms. [measured: proto] 100 % pitched at 110.0 Hz, **0 jumps/s**, novelty 2.35 dB (the timbre
keeps changing), centroid 771 Hz, 79 ops/sample. It combines E1's "the window chooses the material"
with a clean pitch and no clicks; the orbit centre is a natural drag target [hypothesis].
**Listen first:** `x1_orbit`.

### X2 — scanned ring (extra)

32 masses pulled toward an ROI row, updated every 64 samples, scanned at 110 Hz. [measured: proto]
only 22 % pitched (f0 110.1 Hz where pitched): at these settings the ring's shape changes too fast
for the scan; 23 ops/sample. Not pursued further. **Listen:** `x2_scanned`.

## 6. Ranking: evidence of musical interest per build cost

[hypothesis, from the numbers above; nobody has listened]

| Rank | Engine | Why | Cost (ops/sample, [code]) |
|---|---|---|---|
| 1 | **E2 CA as oscillator** (periodic rules on 16²) | one control spans rhythm → pitch with an exact, measured pitch law (f0 = sr/(N·P), clarity 0.98–1.0); the rule chooses the period; nothing like it was found in prior art (open ground #4, #5) | ≤ 90 at N ≥ 64, ~650 at N = 8 |
| 2 | **X1 orbit pickup** | pitched, click-free, timbre moves with the window; open ground #1; small | ~80 |
| 3 | **E3 modal bank** | polyphonic, click-free, the strongest *legible* gesture response (moving = transposing), level compensation solved by 1/√cells; open ground #2. Needs density control | ~460 (16 modes, stereo) |
| 4 | **E1 raw raster** | the PoC's sound and the strongest raw gesture response (size = pitch or timbre); cheap. Constant full-scale harsh signal, no silence, the race idea gives noise | 26–42 + CA |
| 5 | **E4b LASy ring** | pitched and evolving for 8 ops; a cheap self-rewriting wavetable | 8–31 |
| 6 | **E5 event layer** | the only real silence; best as a layer on 1–4 | ~60 |
| 7 | **E4a Karplus–Strong** | works, pitched, but the CA only colours the attack | ~40 |
| 8 | **E7 cells as spectrum** | static (novelty 0.32 dB); the CA averages out | 200–300 |
| 9 | **E6 CA-routed FDN** | unpitched, the CA's structure is not visible in any metric beyond the switch energy | 120–150 |
| 10 | X2 scanned ring | pitch unclear at these settings | ~25 |

## 7. Listen to these first (8)

Limiter after the player, monitor low; the raw ones (1, 2, 3) are near full scale and bright.

1. `e1_gesture_poc.wav` **G** — the web PoC's sound with the ROI dragged and resized (size = pitch).
2. `e1_gesture_tuned.wav` **G** — the same gesture with the pitch held (size = timbre).
3. `e2_sweep_cyclic16_probe.wav` — rhythm → pitch with one control, a periodic rule.
4. `e2_sweep_user16_probe.wav` — the same sweep with the user's rule (16²).
5. `e3_gesture_pent_grid_sqrt.wav` **G** — births strike a pentatonic modal bank; moving transposes; level-compensated.
6. `x1_orbit.wav` — the orbit pickup: pitched, click-free, the grid as a moving wave terrain.
7. `e5_gesture_mix.wav` **G** — clicks, density sine and bit bursts with real silence, under the gesture.
8. `e4_lasy_raw.wav` — the 1-D LASy ring: pitched, timbre rewritten 27× per second.

Then `e7_gesture_add` **G** (width as brightness), `e3_pent_8gps_long`, `e1_race_d1002` (the race as
noise), `e6_box_hard`.

PNGs worth opening (local only, `build/automata/proto/`):
`e1_gesture_poc.png`, `e1_gesture_tuned.png`, `e2_sweep_cyclic16_probe.png`,
`e2_sweep_user16_probe.png`, `e3_gesture_pent_grid.png`, `e5_mix.png`, `e7_gesture_add.png`,
`x1_orbit.png`, `e1_race_d1002.png`, `e6_box_hard.png`.

## 8. Open questions the renders raise

1. Is the race noise (E1 at drift ≈ 1) a sound the user wants, or should the race become a "seam"
   effect on a slowly written table (drift ≤ 0.25)? [open: listening]
2. E2 makes pitch from periodic rules; the user's own rule is periodic only on ≤ 16² (P = 16, heard
   an octave up) and noise on 32². Does the device need a second rule family for the oscillator
   (cyclic / Greenberg–Hastings / Brian's Brain), or a small grid for E2 next to the big visual one?
3. One CA for picture and sound, or a small audio-clock CA (E2) beside the visual CA (E1/E3/X1)?
   The ranking suggests both have a place [hypothesis].
4. E3 density: probability per birth, a cap per generation, or a rule with fewer births (Brian's
   Brain: 12 vs 55 per generation on 16²)? Which one keeps the picture legible as sound?
5. Gesture mapping for E3: grid rows as a fixed keyboard (moving transposes, measured) or ROI rows
   (resizing compresses the scale, not rendered)?
6. Level compensation: 1/√cells for E3 measured; for E5 assumed; E1 and E7 need none. Should the
   compensation be fixed or a "density" macro?
7. Pitch resolution of E2 with integer N (204 cents between N 8 and 9) vs. a fractional accumulator
   (pitched in the model with the probe readout, not with the scan readout).
8. The real gen~ cost of E2 at N ≤ 16 and of a 32-mode stereo bank: needs the host test via
   `tools/gen-export.sh` [open].

## 9. Left out or not working

- E4b's "2-D ROI row fed back into the loop" variant was not built (the 1-D ring was).
- E2, E4 and E6 have no gesture render (E2 reads the whole grid; E4/E6 use fixed ROIs).
- The NSDF pitch measure has a 30 Hz floor (E2's slow end shows no f0 by design) and means little for
  the polyphonic E3; the onset counter merges events closer than 30 ms.
- Novelty reads low for gated signals (silence matches silence): it measures "nothing new", not
  "a loop".
- No CA run here used the user rule's auto re-seed, drawing, or rule changes during a render.
