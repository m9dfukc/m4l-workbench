# automaton ("Automata Ten") — offline prototypes, round 4 (2026-12-02)

Round 4 tests the user's two-clock idea (2026-12-02) and prepares two more parts of the first sketch: the Width control
and the output limiter.

- **Rate** drives the automaton: a divider of Live's transport, or free in Hz.
- **Sample** decides when the sound takes a new snapshot of the window: coupled (every generation), or its own divider of
  Live's transport. The picture always shows the running automaton.
- Hypothesis of the user: with a separate Sample clock the automaton can run fast while the sound changes on the beat,
  and the pitch stays intact.

Five experiments, C1–C5. The model world is the same as in rounds 2–3b: Python, 48 kHz, the user's rule bit-exact, round
3b's framed field. Nothing was loaded in Max or Live, and **nobody has listened**.

**Evidence markers** as in `AGENTS.md`. **[measured: r4]** = a number that `round4.py` wrote into
`build/automata/proto/round4/round4.json` or `tables.md`. These are numbers about the model, not about Max. **[code]** =
derived from the model by arithmetic, not run. **[hypothesis]** = everything about how something *sounds* or looks, and
every design recommendation. **[open]** = to be checked in Max or Live.

## 0. Answers in short

| Question | Answer |
|---|---|
| Did the two-clock hypothesis hold? | **Yes for the pitch, with two corrections.** NW6, 16×16, C2: with Sample at 1/16 or slower (at most 8 snapshots/s) the pitched fraction is 0.92–1.00 at every Rate from 8 to 250 gen/s, the f0 error stays within −0.2…+0.1 cent and its IQR within 0.1 cent. With Sample *coupled* it is 1.00 / 0.93 at 8 / 16 gen/s and **0.005 / 0.00 / 0.00 / 0.00 at 32 / 64 / 128 / 250**. The pitch is decided by the **Sample** rate, not the Rate [measured: r4, C1]. |
| Correction 1: does a faster automaton give bigger jumps? | **No, hardly.** The spectral step between successive snapshots is 2.1–2.7 dB for 1 to 125 generations between them (2.41 dB at Rate 8 coupled, 2.45 dB at Rate 250 coupled). Only the fraction of changed cells rises, from 0.23–0.31 (1–4 generations) to 0.36–0.47 (30 or more), and 0.434 is the value for unrelated windows. So speed beyond 1–2 generations between snapshots gives nothing new [measured: r4, C1 and §3]. |
| Correction 2: is anything lost? | A little: the pitched fraction at Sample 1/4–1/16 falls from 1.00 (Rate 8) to 0.92–0.96 (Rate 250), because two snapshots 30–125 generations apart are as different as unrelated ones (Hamming 0.36–0.47), and the 5 ms crossfade leaves the detector's frames that straddle a change less periodic. A 20 ms crossfade brings 0.919 back to 1.000 with the same centroid [measured: r4, §4a]. Rougher rules (NE7, NW8) are less pitched at the same settings (NE7 at 8 gen/s, Sample 1/16: 0.82). |
| Decorrelation time | **NW6 and SE6: about one generation**, but the correlation never falls to zero: the interior's cell correlation is 0.37 at lag 1 and plateaus at 0.44 (NW6) / 0.40 (SE6) beyond 64 generations, with a parity ripple (0.26 at lag 3, 0.63 at lag 16). **NE7: about 5 generations** to the unrelated spectral distance, then a near-return every 64. **NW8: 2–3 generations** (Hamming; about 6 in the spectrum), then an **exact return every 128 generations** (Hamming 0.000 at 256 and 512). Details in §3. |
| Recommended clock design | Rate synced 1/1 … 1/64 (default 1/16 = 8 gen/s at 120 BPM) or free 0.25–128 Hz; Sample = *Rate* (coupled, capped at 8 snapshots/s by decimating) or 1/1, 1/2, 1/4, 1/8, 1/16; default Rate 1/16 + Sample = Rate (round 3's recommended sound); synced Rate and Sample reseed on loop or transport start; age counts in generations, exposure in snapshots (sound time). §8. |
| Width law | Offset of the second head in **cells**, not in fractions or rows: `offset_cells = 6·W²`, W = 0…1, default 0. It takes the L/R correlation from 1.00 to 0.02 over the knob, keeps the mono fundamental within −0.0 dB, and never reaches the octave trap at a table offset of 0.5. §6, §8. |
| Limiter structure | Fixed trim −18 dB → **Drive 0…+24 dB** → optional **tanh colour** (switch) → linked peak limiter (hard knee, ceiling −1 dBFS, attack 0.2–0.5 ms, release 100 ms, 1 ms look-ahead if the strip can be driven) → clip safety. No oversampling. About 16 operations per sample without the tanh (§7). A starting point to be judged by ear. |

---

## 1. Re-run, files, verification

```
UV_CACHE_DIR=.uv-cache uv run --project tools python devices/automata/scripts/proto/round4.py
```

Options: stages `check c1 decor c2 c3 c4 c5 figs tables` (default all), `--out DIR`, `--workers N` (at most 4; the
heavy stages run their tasks as separate Python processes, because the sandbox refuses multiprocessing semaphores),
`--quick`. A full run takes about 35 s. New file only (`scripts/proto/round4.py`); it imports rounds 2–3b read-only and
changes none of their modules or renders.

Output (local, gitignored): `build/automata/proto/round4/` with `c1/` … `c5/` (88 WAVs, 24-bit stereo), 20 PNGs,
`round4.json`, `tables.md` (every table in full; this document shortens some).

**Verification** [measured: r4]:
- **Same field as round 3b.** `check` proves that the framed field's simulation (fixA2, `jit27`, NW6) equals round 3b's
  `run_single` at generations 0, 64 and 300, that coupled ticks hit every generation, and that the two-clock readout of
  one table equals a direct phasor readout (|diff| < 1e-6, the float accumulation of the phase).
- **Deterministic.** Two clean runs gave 88 of 88 WAVs byte-identical, and identical `round4.json` and `tables.md`.
- **Healthy WAVs.** `m4l-analyze` health on all 88 WAVs: all finite, none silent. C1–C4 WAVs are peak-normalised to
  −6 dBFS (round 3's output stage); the C5 WAVs are not (see §7).

| Folder in `build/automata/proto/round4/` | Content |
|---|---|
| `c1/` | 48 WAVs and 8 PNGs: NW6 16×16 over Rate × Sample, 32×8 and 128×1 at Rate 8 / 32 / 250 |
| `c2/` | Sample faster than Rate, Hold, Step (7 WAVs, 2 PNGs) |
| `c3/` | age / exposure counted in generations or snapshots (17 WAVs, 4 PNGs) |
| `c4/` | Width: offsets as fractions (6 WAVs, 2 PNGs) and the recommended cells law (3 WAVs) |
| `c5/` | limiter renders (7 WAVs, absolute level) |
| `fig_c1_clocks.png`, `fig_decorrelation.png`, `fig_width.png`, `fig_c5_output.png` | summary figures |

**Model, shared by every experiment.**
- Field: round 3b's `fixA2` on 160 × 160 (a ring of 2 cells held alive), jittered lattice 27 (seed 1), one rule, started
  at generation G0 = 64 (the warm-up).
- Rate: generation at time t = 64 + floor(t · Rate). At 120 BPM the synced rates 1/16, 1/32, 1/64 are 8, 16, 32 gen/s;
  free 8, 16, 32 give the same numbers (the two differ only in how they drift when the tempo changes, §4a).
- Sample: ticks at multiples of the Sample period (at 120 BPM: 1/4 = 2 per s, 1/8 = 4, 1/16 = 8, 1/32 = 16) or at every
  generation (coupled). A snapshot is the window's cells at the generation current at the tick; between ticks the table is
  held; a new snapshot fades in over 5 ms.
- Readout: tuned at C2 (65.41 Hz), linear interpolation (rounds 2–3). Windows 16 × 16 at (72, 72), 32 × 8 at (64, 76),
  128 × 1 at (16, 80), 32 × 32 at (64, 64). Rules NW6, NE7, SE6, NW8.
- *Pitched fraction*: share of 85 ms frames whose clarity is ≥ 0.8 (round 3's NSDF detector). *Spectral step*: mean
  absolute dB difference of the 40-band tuned spectra of two successive tables. *Hamming*: share of cells that differ.
  *Flux*: the audio's STFT spectral flux (round 2's `spectral_flux`). *Click percentile*: the largest sample step within
  ±1 ms of a tick, ranked against 2000 random moments (50 = an ordinary moment, near 100 = a click).

---

## 2. C1 — Rate × Sample, tuned raw readout

NW6, 16 × 16, 8 s per render, tuned C2. The rows are the Rate in gen/s (free; the synced 1/16, 1/32, 1/64 at 120 BPM are
the rows 8, 16, 32). The first table holds the "pitched fraction".

| Rate (gen/s) | Sample coupled | Sample 1/4 | Sample 1/8 | Sample 1/16 | Sample 1/32 |
|---|---|---|---|---|---|
| 8 | 1.0 | 1.0 | 1.0 | 1.0 | 1.0 |
| 16 | 0.93 | 1.0 | 1.0 | 1.0 | 0.93 |
| 32 | 0.005 | 1.0 | 1.0 | 1.0 | 0.828 |
| 64 | 0.0 | 1.0 | 1.0 | 0.989 | 0.935 |
| 128 | 0.0 | 0.989 | 0.978 | 0.989 | 0.919 |
| 250 | 0.0 | 0.957 | 0.919 | 0.925 | 0.817 |

Generations between snapshots (mean), same layout:

| Rate (gen/s) | Sample coupled | Sample 1/4 | Sample 1/8 | Sample 1/16 | Sample 1/32 |
|---|---|---|---|---|---|
| 8 | 1.0 | 4.0 | 2.0 | 1.0 | 0.5 |
| 16 | 1.0 | 8.0 | 4.0 | 2.0 | 1.0 |
| 32 | 1.0 | 16.0 | 8.0 | 4.0 | 2.0 |
| 64 | 1.0 | 32.0 | 16.0 | 8.0 | 4.0 |
| 128 | 1.0 | 64.0 | 32.0 | 16.0 | 8.0 |
| 250 | 1.0 | 125.0 | 62.48 | 31.24 | 15.62 |

Spectral step in dB / Hamming between successive snapshots (repeats excluded):

| Rate (gen/s) | Sample coupled | Sample 1/4 | Sample 1/8 | Sample 1/16 | Sample 1/32 |
|---|---|---|---|---|---|
| 8 | 2.41 / 0.31 | 2.06 / 0.23 | 2.25 / 0.295 | 2.41 / 0.31 | 2.41 / 0.31 |
| 16 | 2.47 / 0.317 | 2.4 / 0.226 | 2.22 / 0.234 | 2.4 / 0.296 | 2.47 / 0.317 |
| 32 | 2.44 / 0.36 | 2.39 / 0.253 | 2.37 / 0.257 | 2.3 / 0.283 | 2.44 / 0.342 |
| 64 | 2.46 / 0.347 | 2.58 / 0.346 | 2.49 / 0.28 | 2.49 / 0.274 | 2.38 / 0.288 |
| 128 | 2.47 / 0.368 | 2.71 / 0.413 | 2.54 / 0.362 | 2.37 / 0.301 | 2.4 / 0.277 |
| 250 | 2.45 / 0.36 | 2.59 / 0.469 | 2.69 / 0.459 | 2.68 / 0.427 | 2.46 / 0.345 |

Flux of the audio (STFT spectral flux):

| Rate (gen/s) | Sample coupled | Sample 1/4 | Sample 1/8 | Sample 1/16 | Sample 1/32 |
|---|---|---|---|---|---|
| 8 | 1.3198 | 0.8119 | 0.9776 | 1.3198 | 1.3198 |
| 16 | 1.9716 | 0.8227 | 0.9626 | 1.3106 | 1.9716 |
| 32 | 3.2415 | 0.8328 | 0.9813 | 1.2948 | 2.0246 |
| 64 | 3.8987 | 0.8504 | 0.9845 | 1.2838 | 1.9128 |
| 128 | 3.9557 | 0.8653 | 1.0236 | 1.3052 | 1.8776 |
| 250 | 3.8032 | 0.8774 | 1.0621 | 1.4199 | 2.0126 |

Click percentile (median) / share of ticks whose step exceeds the 95th percentile of random moments (5 % by chance):

| Rate (gen/s) | Sample coupled | Sample 1/4 | Sample 1/8 | Sample 1/16 | Sample 1/32 |
|---|---|---|---|---|---|
| 8 | 54.4 / 0.159 | 55.3 / 0.133 | 59.6 / 0.258 | 54.4 / 0.159 | 52.4 / 0.118 |
| 16 | 44.8 / 0.079 | 59.0 / 0.067 | 45.6 / 0.065 | 49.4 / 0.111 | 44.8 / 0.079 |
| 32 | 51.6 / 0.11 | 60.2 / 0.133 | 51.0 / 0.129 | 48.7 / 0.095 | 45.6 / 0.15 |
| 64 | 57.1 / 0.102 | 41.4 / 0.267 | 45.1 / 0.065 | 45.5 / 0.127 | 48.2 / 0.063 |
| 128 | 61.2 / 0.089 | 52.9 / 0.2 | 76.9 / 0.29 | 44.5 / 0.159 | 55.7 / 0.15 |
| 250 | 55.4 / 0.099 | 54.9 / 0.267 | 43.8 / 0.226 | 57.4 / 0.222 | 49.2 / 0.157 |

Centroid in Hz (and its standard deviation in octaves):

| Rate (gen/s) | Sample coupled | Sample 1/4 | Sample 1/8 | Sample 1/16 | Sample 1/32 |
|---|---|---|---|---|---|
| 8 | 3153.5 (0.094) | 3159.9 (0.073) | 3072.9 (0.099) | 3153.5 (0.094) | 3153.5 (0.094) |
| 16 | 3188.5 (0.086) | 3230.9 (0.068) | 3193.7 (0.079) | 3196.0 (0.089) | 3188.5 (0.086) |
| 32 | 3240.8 (0.086) | 3261.1 (0.048) | 3263.0 (0.071) | 3253.7 (0.087) | 3265.5 (0.094) |
| 64 | 3126.3 (0.098) | 3301.9 (0.089) | 3273.2 (0.086) | 3233.9 (0.085) | 3191.7 (0.094) |
| 128 | 3144.5 (0.099) | 3325.9 (0.081) | 3328.2 (0.08) | 3317.0 (0.08) | 3275.5 (0.087) |
| 250 | 3073.6 (0.107) | 3243.5 (0.131) | 3257.2 (0.113) | 3234.6 (0.115) | 3218.9 (0.109) |

Other windows (pitched / spectral step in dB):

| Window | Rate | Sample coupled (pitched / dB) | Sample 1/4 (pitched / dB) | Sample 1/8 (pitched / dB) | Sample 1/16 (pitched / dB) | Sample 1/32 (pitched / dB) |
|---|---|---|---|---|---|---|
| 32x8 | 8 | 1.0 / 2.5 | 1.0 / 1.99 | 1.0 / 2.28 | 1.0 / 2.5 | 1.0 / 2.5 |
| 32x8 | 32 | 0.0 / 2.46 | 1.0 / 2.15 | 1.0 / 2.23 | 1.0 / 2.35 | 0.849 / 2.38 |
| 32x8 | 250 | 0.0 / 2.41 | 0.952 / 2.87 | 0.93 / 2.73 | 0.925 / 2.65 | 0.844 / 2.5 |
| 128x1 | 8 | 1.0 / 2.5 | 1.0 / 2.03 | 1.0 / 2.57 | 1.0 / 2.5 | 1.0 / 2.5 |
| 128x1 | 32 | 0.07 / 2.54 | 1.0 / 2.33 | 1.0 / 2.35 | 1.0 / 2.39 | 0.919 / 2.54 |
| 128x1 | 250 | 0.0 / 2.51 | 0.957 / 2.46 | 0.935 / 2.75 | 0.935 / 2.69 | 0.887 / 2.53 |

Other rules, 16 × 16 (pitched / Hamming):

| Rule | Rate | Sample coupled (pitched / Hamming) | Sample 1/4 (pitched / Hamming) | Sample 1/8 (pitched / Hamming) | Sample 1/16 (pitched / Hamming) | Sample 1/32 (pitched / Hamming) |
|---|---|---|---|---|---|---|
| NE7 | 8 | 0.823 / 0.451 | 0.989 / 0.366 | 0.935 / 0.412 | 0.823 / 0.451 | 0.823 / 0.451 |
| NE7 | 32 | 0.0 / 0.478 | 0.989 / 0.389 | 0.978 / 0.417 | 0.887 / 0.45 | 0.452 / 0.463 |
| NE7 | 250 | 0.0 / 0.496 | 0.925 / 0.507 | 0.866 / 0.503 | 0.731 / 0.494 | 0.28 / 0.501 |
| SE6 | 8 | 0.995 / 0.108 | 1.0 / 0.006 | 1.0 / 0.055 | 0.995 / 0.108 | 0.995 / 0.108 |
| SE6 | 32 | 0.473 / 0.109 | 1.0 / 0.0 | 1.0 / 0.015 | 1.0 / 0.007 | 0.995 / 0.055 |
| SE6 | 250 | 0.409 / 0.259 | 0.978 / 0.314 | 0.962 / 0.3 | 0.941 / 0.283 | 0.914 / 0.222 |
| NW8 | 8 | 0.812 / 0.459 | 0.989 / 0.363 | 0.914 / 0.444 | 0.812 / 0.459 | 0.812 / 0.459 |
| NW8 | 32 | 0.016 / 0.426 | 0.989 / 0.189 | 0.978 / 0.282 | 0.909 / 0.326 | 0.505 / 0.41 |
| NW8 | 250 | 0.0 / 0.426 | 0.946 / 0.474 | 0.887 / 0.485 | 0.753 / 0.458 | 0.489 / 0.405 |

**What the tables say** [measured: r4]:

- **The pitch follows the snapshot rate.** Every non-coupled render of NW6 16×16 with Sample 1/4, 1/8 or 1/16 is pitched
  0.92–1.00, whatever the Rate; Sample 1/32 (16 per s) gives 0.82–1.00. Coupled it collapses as soon as the Rate
  passes 16 gen/s. The reason is the detector's frame (85 ms): at 16 changes a second every frame contains a change, at 8 a
  second only 0.7 changes per frame. The f0 itself never moves: error −0.2…+0.1 cent, IQR ≤ 0.1 cent in every pitched render.
- **A faster automaton does not make bigger steps.** The spectral step stays within 2.06–2.71 dB from 1 to 125
  generations between snapshots. The Hamming distance climbs with the generations between snapshots (0.23–0.31 → 0.36–0.47)
  and then sits near the unrelated-pair level 0.43. Beyond about 30 generations nothing more can change; the Rate is then
  only a way to *pick* which snapshot the beat sees.
- **The step *rate* is what the ear gets from the Sample clock.** Flux: 0.8 / 1.0 / 1.3 / 2.0 for Sample 1/4 / 1/8 / 1/16 /
  1/32, almost independent of the Rate (1/16: 1.28–1.42 across 8–250 gen/s); coupled it is 1.3 / 2.0 / 3.2 / 3.9 / 4.0 /
  3.8 at 8 … 250 gen/s.
- **Brightness and level hold.** The centroid is 3073–3328 Hz at every setting (octave spread 0.05–0.13); the raw RMS is
  −1.4 … −1.7 dBFS (−2.2 and −2.7 for coupled 128 and 250 gen/s).
- **The 5 ms crossfade is needed and enough for the step** (§4a): without it the change is the biggest sample step in
  the file (percentile 86–99, 44–68 % above p95); with 5 ms it is an ordinary moment (44–54; 13–23 % above p95).
- **Other windows follow the same law.** 32×8 and 128×1: the same drop when coupled (0.0 and 0.07 at 32 gen/s) and
  0.93–1.00 with a Sample of 1/16 or slower. The strip is darker: its centroid is 1266–1555 Hz.
- **Rough rules are less forgiving.** NE7 and NW8 have bigger steps between snapshots (Hamming 0.37–0.50, 4–5 dB at 1–2
  generations), and their pitched fraction at Sample 1/16 is 0.73–0.92 (NE7) and 0.75–0.95 (NW8), at 1/32 as low as
  0.28–0.45 (NE7 from Rate 16 on). SE6 in the window at (72, 72) is nearly static for hundreds of generations (Hamming
  0.00–0.11 at Rate ≤ 64); its dB values are not comparable. The spectral step of NW8 and SE6 is inflated wherever the
  window is almost constant (the 40-band floor makes tiny tables look very different); use Hamming for those.

PNGs: `c1/c1_NW6_16x16_r8_scoupled.png`, `r250_scoupled`, `r250_s1-8`, `r250_s1-16`, `r64_s1-8`, `r32_s1-16`, and the
32×8 and 128×1 at `r250_s1-8`; the summary `fig_c1_clocks.png`.

---

## 3. Decorrelation: how many generations until a window looks new

Method [measured: r4]: for each rule 2013 generations on the framed field; 25 windows (16×16, a 5×5 grid of places) and
28 start times from generation 100 to 1450; the *same place* compared at lag G. Three views: **r** = Pearson correlation
of the whole interior's cells (±1) at t and t + G; **Hamming** = share of differing cells of the 16×16 windows; **dB** =
spectral step of the tuned windows (mean over 40 bands). *D_inf* = the step between unrelated windows (random place and
time), *D_far* = the mean step at lags ≥ 128 (same place, far in time). The *best return* is the lag in 2…600 at which
the window comes back closest (8 start times × 25 places).

| Rule | r(1) | r plateau (G >= 64) | D(1) dB | D_far dB (G >= 128) | D_inf dB (unrelated) | Hamming(1) | best return in 2..600 | its Hamming | first G with Hamming < 0.02 |
|---|---|---|---|---|---|---|---|---|---|
| NW6 | 0.366 | 0.439 | 2.71 | 2.26 | 3.7 | 0.297 | 16 | 0.197 |  |
| NE7 | 0.25 | 0.655 | 4.16 | 0.89 | 6.76 | 0.374 | 128 | 0.137 |  |
| SE6 | 0.35 | 0.397 | 2.87 | 2.18 | 3.69 | 0.301 | 16 | 0.203 |  |
| NW8 | 0.385 | 0.872 | 6.15 | 0.72 | 16.12 | 0.295 | 256 | 0.0 | 128 |

The curves (r / Hamming / dB) at selected lags, `fig_decorrelation.png`:

| lag G | NW6 (r / Hamming / dB) | NE7 (r / Hamming / dB) | SE6 (r / Hamming / dB) | NW8 (r / Hamming / dB) |
|---|---|---|---|---|
| 1 | 0.37 / 0.3 / 2.7 | 0.25 / 0.37 / 4.2 | 0.35 / 0.3 / 2.9 | 0.39 / 0.3 / 6.1 |
| 2 | 0.4 / 0.28 / 2.6 | 0.25 / 0.38 / 5.4 | 0.37 / 0.29 / 2.6 | 0.35 / 0.3 / 9.8 |
| 3 | 0.26 / 0.34 / 3.0 | 0.1 / 0.46 / 6.1 | 0.22 / 0.36 / 3.2 | 0.12 / 0.43 / 11.1 |
| 4 | 0.48 / 0.26 / 2.6 | 0.26 / 0.38 / 5.3 | 0.45 / 0.25 / 2.6 | 0.36 / 0.32 / 11.7 |
| 8 | 0.57 / 0.24 / 2.7 | 0.31 / 0.36 / 6.1 | 0.55 / 0.22 / 2.5 | 0.39 / 0.33 / 17.2 |
| 16 | 0.63 / 0.21 / 2.3 | 0.4 / 0.3 / 6.2 | 0.58 / 0.22 / 2.3 | 0.46 / 0.29 / 16.9 |
| 32 | 0.59 / 0.21 / 1.9 | 0.53 / 0.21 / 2.3 | 0.56 / 0.21 / 1.9 | 0.57 / 0.19 / 6.8 |
| 64 | 0.53 / 0.25 / 2.0 | 0.68 / 0.14 / 1.0 | 0.49 / 0.24 / 2.0 | 0.78 / 0.11 / 3.2 |
| 128 | 0.47 / 0.28 / 2.1 | 0.69 / 0.13 / 0.8 | 0.42 / 0.27 / 2.1 | 0.99 / 0.01 / 0.2 |
| 256 | 0.41 / 0.31 / 2.3 | 0.68 / 0.14 / 0.9 | 0.36 / 0.29 / 2.2 | 1.0 / 0.0 / 0.0 |
| 512 | 0.36 / 0.34 / 2.4 | 0.67 / 0.14 / 0.9 | 0.33 / 0.3 / 2.3 | 1.0 / 0.0 / 0.0 |

- **NW6 and SE6 (the artwork's rule at survival 6):** after **one generation** the window is already as different as it gets in
  the spectrum (D(1) = 2.7 dB against D_far 2.3 dB); r(1) = 0.37. There is no monotone decay and **no lag at which the same
  place looks unrelated** (r plateau 0.44, Hamming 0.34 at 512 against 0.43 unrelated): a static ghost texture stays (the
  held lattice and the frame) under the noise. Two structures show: a **parity ripple** (r 0.37 / 0.40 / 0.26 / 0.48 at lags
  1 / 2 / 3 / 4, so an even number of generations between snapshots gives more similar windows than an odd one), and
  **self-similar returns at power-of-two lags** (D falls to 2.3 / 1.9 / 2.0 dB at lags 16 / 32 / 64 and Hamming to 0.21 / 0.21 /
  0.25, against 0.30 / 0.28 / 0.26 at lags 12 / 24 / 48; the best return is 16, Hamming 0.197), as expected from the
  Sierpinski-like structure of survival 6 (round 3, T4b).
- **NE7:** about 5 generations to the unrelated spectral distance (6–7 dB, D_inf 6.76), then **near-returns every 64
  generations** (D 0.85–1.0 dB, Hamming 0.13–0.15 at 64, 128, 192, 256, 384, 512): a window whose snapshots lie a multiple
  of 64 generations apart changes hardly at all.
- **NW8:** the Hamming distance reaches the unrelated level (0.40) within 2–3 generations, the spectral step needs about 6
  (its dB values are inflated by the near-constant windows); then a **true period of 128 generations**: Hamming 0.006 at
  128 and 384, 0.000 at 256 and 512 (0.108 at 64). A snapshot clock whose spacing is a multiple of 128 generations hears
  **the same table again and again**.
- **Consequences for the two clocks.** (1) For NW6 and SE6 a spacing of 1–2 generations between snapshots already gives all
  the variety there is; the free Rate can be anything. (2) For the rules with a period (NE7: 64, NW8: 128 here; the audit of
  round 3 lists periods 16, 256 and 480 for others) the **ratio Rate / Sample is a creative control**: a ΔG at a multiple
  of the period freezes the sound, others scan it, like a stroboscope. It is [measured] at the lag level, not
  rendered. (3) Powers of two (4, 8, 16: all of Live's even note divisions) give *smaller* steps for NW6/SE6 than 1 or 2
  (C1 grid: Hamming 0.23–0.26 at ΔG = 4, 8, 16 against 0.28–0.31 at ΔG = 1 and 2); at the lag level an odd ΔG
  (3: 0.34) gives the biggest.

---

## 4. C2 — edge cases

### 4a Sample faster than Rate

NW6 16×16. "Aligned" = Rate 8 gen/s with Sample 16 per s (every second tick repeats).

| Case | snapshots | repeats | snapshot delay mean / max / std (ms) | max |diff| vs coupled | RMS diff vs coupled (dB) |
|---|---|---|---|---|---|
| aligned: Rate 8, Sample 16/s | 128 | 0.504 | 0.0 / 0.0 / 0.0 | 0.0 | -238.6 |
| Rate 12 (free), Sample 16/s | 128 | 0.252 | 21.05 / 41.67 / 16.96 | 2.0 | -5.7 |
| Rate 10 (free), Sample 16/s | 128 | 0.378 | 25.32 / 50.0 / 17.56 | 2.0 | -5.8 |
| Rate 8, Sample 32/s | 256 | 0.753 | 0.0 / 0.0 / 0.0 | 0.0 | -238.6 |
| Rate 30 (free), Sample 8/s (slower) | 64 | 0.0 |  | 2.0 | 0.4 |

- **Integer ratios are bit-identical to coupled:** max |diff| = 0.0 for Rate 8 with Sample 16 and 32 per s. A repeated
  snapshot is the same table, so the crossfade between the two is the table itself. Repeats are **inaudible by
  construction** [measured: r4]; the render equals the coupled render sample for sample.
- **Unaligned ratios** (Rate 12 or 10 free, Sample 16 per s): 25–38 % of the ticks repeat, and a new generation waits
  **21–25 ms on average and up to 42–50 ms** for the next tick (std 17 ms). The output then differs from the coupled render
  by −5.7 dB RMS (the changes are shifted in time), with the same pitched fraction (0.96) and click percentile (43.6). This
  is a timing quantisation, no artefact [measured]; whether the quantised timing is audible is [hypothesis].
- **A free Rate against a synced Sample drifts.** Rate 8 gen/s free with Sample 1/16 synced:

| Tempo (BPM) | Sample 1/16 (ticks/s) | dG between snapshots: value: count |
|---|---|---|
| 120.0 | 8.0 | {'1': 127} |
| 126.0 | 8.4 | {'0': 7, '1': 127} |
| 100.0 | 6.667 | {'1': 85, '2': 21} |
| 90.0 | 6.0 | {'1': 64, '2': 31} |

  At 120 BPM both are 8 per s and every snapshot is one generation on; at other tempi the generations between snapshots
  alternate between 1 and 2 (or 0 and 1 above 120 BPM). The sound's *rhythm* stays on the beat; only the content step
  varies. For NW6 that is a difference of 0.28 / 0.34 in Hamming (ΔG 2 / 3) and no more.
- **Crossfade length at the snapshot change:**

| Case | crossfade (ms) | pitched | click percentile (median) | > p95 | centroid Hz |
|---|---|---|---|---|---|
| Rate 250, Sample 1/8 | 0.0 | 0.866 | 99.3 | 0.677 | 3259.8 |
| Rate 250, Sample 1/8 | 1.0 | 0.882 | 44.4 | 0.29 | 3257.9 |
| Rate 250, Sample 1/8 | 5.0 | 0.919 | 43.8 | 0.226 | 3257.2 |
| Rate 250, Sample 1/8 | 20.0 | 1.0 | 45.9 | 0.194 | 3258.1 |
| Rate 64, Sample 1/16 | 0.0 | 0.984 | 90.5 | 0.46 | 3236.7 |
| Rate 64, Sample 1/16 | 1.0 | 0.984 | 49.4 | 0.175 | 3233.9 |
| Rate 64, Sample 1/16 | 5.0 | 0.989 | 45.5 | 0.127 | 3233.9 |
| Rate 64, Sample 1/16 | 20.0 | 1.0 | 44.8 | 0.063 | 3232.9 |
| Rate 8, coupled | 0.0 | 1.0 | 86.3 | 0.444 | 3163.0 |
| Rate 8, coupled | 1.0 | 1.0 | 60.9 | 0.317 | 3162.5 |
| Rate 8, coupled | 5.0 | 1.0 | 54.4 | 0.159 | 3153.5 |
| Rate 8, coupled | 20.0 | 1.0 | 54.4 | 0.143 | 3135.1 |

  Without crossfade the change is the loudest sample step (percentile 86–99); 1 ms already brings it to ordinary moments
  (44–61); 5 ms is enough for the clicks. For the pitched fraction at slow Sample and fast Rate a longer fade is better:
  20 ms gives 1.000 where 5 ms gives 0.919 (Rate 250, Sample 1/8), with the same centroid (3258 against 3257 Hz).

### 4b A Live loop

Eight beats, two passes (pass 2 at the tempo given); the question is whether pass 2 takes the same snapshots as pass 1.

| Case | snapshots identical to pass 1 | mean spectral distance (dB) |
|---|---|---|
| synced Rate 1/16 (4/beat), Sample coupled-like 4/beat, no reseed | 0.0 | 2.75 |
| same, reseed on loop | 1.0 | 0.0 |
| same, reseed, tempo 126 in pass 2 | 1.0 | 0.0 |
| free 250/s, Sample 1/8 (2/beat), no reseed | 0.0 | 2.72 |
| free 250/s, Sample 1/8, reseed + clock restart on loop | 1.0 | 0.0 |
| free 250/s, Sample 1/8, reseed + restart, tempo 126 in pass 2 | 0.062 | 2.41 |
| free 20/s, Sample 1/8, reseed + restart, tempo 126 in pass 2 | 0.062 | 2.36 |

Unrelated windows are 2.71 dB apart in this measure, so 2.4–2.75 dB means "as different as any two" [measured: r4].
- **Synced Rate and synced Sample repeat exactly if the automaton is reseeded from the stored seed at loop (or transport)
  start**, also when the tempo changes (they scale together). Without the reseed the automaton just goes on: 0 % identical.
- **A free Rate unrelated to the tempo repeats only if its clock and the automaton are restarted at the loop start and the
  tempo is constant** (126 BPM in pass 2: 6 % identical). **Without a reseed it cannot repeat at all.** So "Live loops" and
  "Rate free" do not belong together unless the user accepts a different pass each time; the device should say that its
  free Rate is *not* locked.

### 4c Hold with Sample running

Rate 250, Sample 8 per s; the automaton is stopped at 2 s, the Sample clock goes on.

- After the hold the snapshots are all **one table** (distinct tables after 2 s: 1). The sound is a static
  wavetable: pitched 1.00, f0 error 0.1 cent, IQR 0.0, centroid spread 0.01 octave (`c2/c2_hold_automaton_sample_running.wav`).
  The flux of 0.72 is the measure's floor for a periodic tone, not movement.
- **A Hold that stops the automaton also stops the sound's changes**, whatever the Sample setting; the Sample tick has
  nothing new to take. A separate "freeze the sound, let the picture run" is the same as Sample = off. That is one control
  less if "Hold" means *freeze the automaton* and Sample gets an "off" position [hypothesis].

### 4d Step with Sample coupled or divided

Nine manual steps at irregular times (0.9 … 7.0 s), Rate stopped.

| Case | steps | generations never sampled | delay mean (ms) | delay max (ms) |
|---|---|---|---|---|
| Sample coupled | 9 | 0 | 0.0 | 0.0 |
| Sample 1/8 (4/s) | 9 | 1 | 100.0 | 200.0 |
| Sample 1/16 (8/s) | 9 | 1 | 58.3 | 100.0 |
| Sample 1/4 (2/s) | 9 | 1 | 183.3 | 450.0 |

- Coupled: each Step is heard at once (delay 0). With a divided Sample a Step is heard at the **next tick**: 58 ms on
  average at 1/16, 100 ms at 1/8, 183 ms at 1/4 (up to 450 ms), and **steps that fall between two ticks merge** (one of
  nine did, in all three divided cases: the generation is never sampled).
- So a manual Step should **force a snapshot immediately** (an off-grid tick), whatever the Sample setting [hypothesis].

---

## 5. C3 — age and exposure: generations or snapshots

Setting: NW6, Rate 250 free, Sample 4 per s (1/8 at 120 BPM). *Age* = round 3's alive-age weighting (alive cells ramp up
over K, dead cells silent), 32×32 window at the centre. *Exposure* = ±1 cells ramping up over K while inside the window,
scripted gesture (drag, width, height, jumps; 20 s) as in round 3's T6b. *Counted in* "gen" = a counter that steps with
every generation of the automaton; "tick" = a counter that steps only at snapshots. The baselines at Rate 8, coupled, are
round 3's situation (generation = snapshot).

| Scenario | Weight | Counted in | K | Rate / Sample | raw RMS dBFS | flatness | centroid Hz | pitched | cells between 0 and 1 | segment RMS drag / width / height / jumps (dBFS) |
|---|---|---|---|---|---|---|---|---|---|---|
| static32 | plain | gen | 0 | 250 / 4.0 | -1.48 | 0.4252 | 10412.2 | 0.818 | 0.0 |  |
| static32 | age | gen | 8 | 250 / 4.0 | -5.95 | 0.2239 | 6817.8 | 0.981 | 0.371 |  |
| static32 | age | gen | 64 | 250 / 4.0 | -9.95 | 0.16 | 5844.8 | 0.987 | 0.535 |  |
| static32 | age | gen | 250 | 250 / 4.0 | -15.51 | 0.1643 | 6038.4 | 0.985 | 0.599 |  |
| static32 | age | tick | 2 | 250 / 4.0 | -4.15 | 0.4078 | 10063.1 | 0.998 | 0.225 |  |
| static32 | age | tick | 4 | 250 / 4.0 | -6.52 | 0.3932 | 9715.7 | 0.998 | 0.445 |  |
| static32 | age | tick | 8 | 250 / 4.0 | -10.28 | 0.39 | 9654.9 | 0.998 | 0.575 |  |
| static32 | plain | gen | 0 | 8 / coupled | -1.46 | 0.4171 | 10233.7 | 0.998 | 0.0 |  |
| static32 | age | gen | 8 | 8 / coupled | -5.91 | 0.209 | 7120.4 | 1.0 | 0.375 |  |
| gesture | plain | gen | 0 | 250 / 4.0 | -1.49 | 0.4013 | 8611.3 | 0.651 | 0.0 | -1.5 / -1.5 / -1.5 / -1.4 |
| gesture | expo | gen | 8 | 250 / 4.0 | -2.08 | 0.4023 | 8691.2 | 0.657 | 0.002 | -2.6 / -1.8 / -1.7 / -2.3 |
| gesture | expo | gen | 250 | 250 / 4.0 | -3.96 | 0.4023 | 8607.4 | 0.602 | 0.019 | -9.3 / -2.3 / -2.2 / -5.3 |
| gesture | expo | tick | 2 | 250 / 4.0 | -2.29 | 0.3986 | 8577.3 | 0.666 | 0.006 | -4.1 / -1.7 / -1.7 / -2.1 |
| gesture | expo | tick | 4 | 250 / 4.0 | -3.31 | 0.3998 | 8539.1 | 0.634 | 0.016 | -7.7 / -2.0 / -2.0 / -3.6 |
| gesture | expo | tick | 8 | 250 / 4.0 | -4.93 | 0.4026 | 8594.9 | 0.63 | 0.024 | -13.6 / -2.7 / -2.6 / -8.2 |
| gesture | plain | gen | 0 | 8 / coupled | -1.26 | 0.3626 | 7481.3 | 0.692 | 0.0 | -1.0 / -1.5 / -1.6 / -1.1 |
| gesture | expo | gen | 8 | 8 / coupled | -3.19 | 0.3589 | 7453.5 | 0.679 | 0.017 | -6.2 / -2.0 / -2.0 / -3.8 |

[measured: r4]
- **Age in generations behaves the same at any Rate.** K = 8 generations: flatness 0.22 at 250 gen/s against 0.21 at 8
  coupled (plain 0.43 / 0.42), centroid 6818 against 7120 Hz, level −5.95 against −5.91 dBFS, 37 % of the cell values
  between the extremes. It tames the hiss of the large window and keeps the pitch (0.98). K must stay small:
  at K = 250 generations (1 s of automaton time) the level falls to −15.5 dBFS.
- **Age in snapshots is a different, worse thing.** Cells alive in two successive snapshots are 62 generations apart; a
  cell "ages" by coincidence. K = 2, 4, 8 snapshots barely change the flatness (0.41 / 0.39 / 0.39 against 0.43) and
  the centroid (10.1 / 9.7 / 9.7 kHz against 10.4); it only lowers the level (−4.2 / −6.5 / −10.3 dBFS), i.e. it is a random
  attenuation, not the taming of age. **Age should count generations.**
- **Exposure in generations depends on the Rate.** K = 8 generations at 250 gen/s is 32 ms: the window develops at once and
  the drag segment loses only 1.1 dB (−2.6 against −1.5 dBFS); the same K at 8 gen/s is 1 s and the drag loses 5.2 dB
  (−6.2 against −1.0). To get the effect of round 3 at 250 gen/s, K would have to be 250 generations (drag segment −9.3 dBFS).
- **Exposure in snapshots is a property of the sound clock.** K = 2 / 4 / 8 snapshots at 4 per s are 0.5 / 1 / 2 s: drag
  −4.1 / −7.7 / −13.6 dBFS, jumps −2.1 / −3.6 / −8.2 dBFS, width and height −1.7 … −2.7, and the 95th-percentile click share
  falls from 0.095 (plain) to 0.021–0.042. K in snapshots (or in seconds of sound time) means the same at every Rate.
- **Verdict.** **Age counts generations** (the cell's own history; the control is in generations 1–32, independent of the
  Rate). **Exposure counts snapshots** (the time the *sound* has spent on a cell; the control reads in snapshots or
  seconds). Both are sensible at 250 gen/s; the generation-counted exposure is not (K = 8 does little there, and K = 250 is
  needed for round 3's effect). With Hold and Step no special case arises [hypothesis]: a stopped automaton gives equal
  snapshots, and the exposure counter goes on counting the sound's time.

---

## 6. C4 — the Width control

A second read head on the right channel, offset by a fraction of the table. NW6, tuned C2, 8 gen/s coupled, 8 s. rho =
median over 0.5 s frames of the L/R correlation (DC blocked); mono loss = RMS of (L + R)/2 against L.

| Window | offset (fraction) | offset (cells) | ms at C2 | rho (median) | mono loss dB | L f0 | mono f0 |
|---|---|---|---|---|---|---|---|
| 16x16 | 0.0 | 0.0 | 0.0 | 1.0 | 0.0 | 65.41 | 65.41 |
| 16x16 | 0.0039 | 1.0 | 0.06 | 0.339 | -1.74 | 65.41 | 65.41 |
| 16x16 | 0.0156 | 4.0 | 0.24 | -0.003 | -3.02 | 65.41 | 65.41 |
| 16x16 | 0.0312 | 8.0 | 0.48 | -0.014 | -3.07 | 65.41 | 65.41 |
| 16x16 | 0.0625 | 16.0 | 0.96 | 0.122 | -2.51 | 65.41 | 65.41 |
| 16x16 | 0.125 | 32.0 | 1.91 | 0.035 | -2.86 | 65.41 | 65.41 |
| 16x16 | 0.25 | 64.0 | 3.82 | -0.063 | -3.29 | 65.41 | 65.41 |
| 16x16 | 0.375 | 96.0 | 5.73 | -0.042 | -3.19 | 65.41 | 65.41 |
| 16x16 | 0.45 | 115.2 | 6.88 | 0.048 | -2.81 | 65.41 | 65.41 |
| 16x16 | 0.49 | 125.4 | 7.49 | 0.014 | -2.95 | 65.41 | 65.41 |
| 16x16 | 0.5 | 128.0 | 7.64 | 0.009 | -2.97 | 65.41 | 130.81 |
| 128x1 | 0.0 | 0.0 | 0.0 | 1.0 | 0.0 | 65.41 | 65.41 |
| 128x1 | 0.0039 | 0.5 | 0.06 | 0.813 | -0.43 | 65.41 | 65.41 |
| 128x1 | 0.0156 | 2.0 | 0.24 | 0.25 | -2.04 | 65.41 | 65.41 |
| 128x1 | 0.0312 | 4.0 | 0.48 | 0.106 | -2.57 | 65.41 | 65.41 |
| 128x1 | 0.0625 | 8.0 | 0.96 | 0.065 | -2.73 | 65.41 | 65.41 |
| 128x1 | 0.125 | 16.0 | 1.91 | -0.053 | -3.26 | 65.41 | 65.41 |
| 128x1 | 0.25 | 32.0 | 3.82 | 0.068 | -2.72 | 65.41 | 65.41 |
| 128x1 | 0.375 | 48.0 | 5.73 | -0.041 | -3.19 | 65.41 | 65.41 |
| 128x1 | 0.45 | 57.6 | 6.88 | -0.07 | -3.33 | 65.41 | 65.41 |
| 128x1 | 0.49 | 62.7 | 7.49 | -0.137 | -3.65 | 65.41 | 65.41 |
| 128x1 | 0.5 | 64.0 | 7.64 | -0.136 | -3.64 | 65.41 | 130.81 |

[measured: r4]
- **All the decorrelation happens in the first few cells.** One cell (0.06 ms at C2) takes rho from 1.00 to 0.34 (16×16),
  0.38 (32×8); for the strip (half a cell, interpolated) 0.81; four cells: −0.00 … 0.11. After that rho stays within
  ±0.15 for every offset up to the half table. The mono sum then sits at −2.5 … −3.7 dB against L (−3.0 dB is what two
  uncorrelated signals give). A *linear* Width of 0–0.5 of the table therefore does everything in the first 3 % of its
  travel and nothing in the other 97 %.
- **The same f0 in both channels at every offset** (65.41 Hz). The mono sum keeps it, **except at an offset of exactly
  0.5** where the mono f0 is **130.81 Hz** (one octave up): the odd harmonics cancel. At 0.49 it is still 65.41.
  For a periodic waveform the fundamental of the mono sum is |cos(π·φ)| of L's (analytic; measured on a held table: −3.0 dB
  at φ = 0.25, −114 dB at 0.5, at C2). A pure offset therefore turns into a notch comb in mono: harmonic k is lost at φ = 1/(2k).
- **Rows are the wrong unit.** One row of a 16×16 window is 16 cells (0.96 ms): already past the decorrelation; there is no
  gradual control between "identical" and "one row". A 128×1 strip has no rows at all (one row = the whole table = no
  offset), and a 32×8 window has rows of 32 cells. The fraction of the table is window independent in *length* but not in
  *effect* (6 % of 256 cells is 16 cells, 6 % of 1024 is 61).
- **The cell is the natural unit.** The automaton's cells correlate over 2–3 cells at this size (table autocorrelation
  0.17 / 0.12 / 0.08 / 0.05 at lags 1–4 for 16×16), so the offset that decorrelates is a fixed *number of cells* whatever
  the window's size. Candidate laws, rendered (16×16; the 128×1 values are in `tables.md`):

| Window | Law | W | offset (cells) | ms at C2 | rho | mono loss dB | mono h1 / h2 / h3 vs L (dB) |
|---|---|---|---|---|---|---|---|
| 16x16 | linear 0.5*W | 0.1 | 12.8 | 0.76 | -0.006 | -3.08 | -0.1 / -0.4 / -1.0 |
| 16x16 | linear 0.5*W | 0.2 | 25.6 | 1.53 | 0.01 | -2.93 | -0.4 / -1.8 / -4.6 |
| 16x16 | linear 0.5*W | 0.3 | 38.4 | 2.29 | -0.02 | -3.14 | -1.0 / -4.6 / -16.1 |
| 16x16 | linear 0.5*W | 0.4 | 51.2 | 3.06 | -0.044 | -3.14 | -1.8 / -10.2 / -10.2 |
| 16x16 | linear 0.5*W | 0.5 | 64.0 | 3.82 | -0.063 | -3.25 | -3.0 / -113.6 / -3.0 |
| 16x16 | linear 0.5*W | 0.7 | 89.6 | 5.35 | -0.011 | -3.08 | -6.9 / -4.6 / -0.1 |
| 16x16 | linear 0.5*W | 1.0 | 128.0 | 7.64 | 0.009 | -2.94 | -114.4 / 0.0 / -106.2 |
| 16x16 | cube 0.25*W^3 | 0.1 | 0.06 | 0.0 | 0.995 | -0.01 | -0.0 / -0.0 / -0.0 |
| 16x16 | cube 0.25*W^3 | 0.2 | 0.51 | 0.03 | 0.749 | -0.59 | -0.0 / -0.0 / -0.0 |
| 16x16 | cube 0.25*W^3 | 0.3 | 1.73 | 0.1 | 0.072 | -2.73 | -0.0 / -0.0 / -0.0 |
| 16x16 | cube 0.25*W^3 | 0.4 | 4.1 | 0.24 | -0.006 | -3.06 | -0.0 / -0.0 / -0.1 |
| 16x16 | cube 0.25*W^3 | 0.5 | 8.0 | 0.48 | -0.014 | -3.11 | -0.0 / -0.2 / -0.4 |
| 16x16 | cube 0.25*W^3 | 0.7 | 21.95 | 1.31 | -0.014 | -3.12 | -0.3 / -1.3 / -3.2 |
| 16x16 | cube 0.25*W^3 | 1.0 | 64.0 | 3.82 | -0.063 | -3.25 | -3.0 / -113.6 / -3.0 |
| 16x16 | cells 6*W^2 (window independent) | 0.1 | 0.06 | 0.0 | 0.996 | -0.01 | -0.0 / -0.0 / -0.0 |
| 16x16 | cells 6*W^2 (window independent) | 0.2 | 0.24 | 0.01 | 0.935 | -0.14 | -0.0 / -0.0 / -0.0 |
| 16x16 | cells 6*W^2 (window independent) | 0.3 | 0.54 | 0.03 | 0.725 | -0.65 | -0.0 / -0.0 / -0.0 |
| 16x16 | cells 6*W^2 (window independent) | 0.4 | 0.96 | 0.06 | 0.368 | -1.65 | -0.0 / -0.0 / -0.0 |
| 16x16 | cells 6*W^2 (window independent) | 0.5 | 1.5 | 0.09 | 0.114 | -2.55 | -0.0 / -0.0 / -0.0 |
| 16x16 | cells 6*W^2 (window independent) | 0.7 | 2.94 | 0.18 | 0.021 | -3.02 | -0.0 / -0.0 / -0.1 |
| 16x16 | cells 6*W^2 (window independent) | 1.0 | 6.0 | 0.36 | 0.024 | -2.93 | -0.0 / -0.1 / -0.2 |

  The cells law `6·W²` gives a smooth, monotone course: rho 1.00 / 0.94 / 0.73 / 0.37 / 0.11 / 0.02 at W = 0.1 / 0.2 / 0.3 /
  0.4 / 0.5 / 0.7, mono loss 0 … −3 dB, the mono fundamental, 2nd and 3rd harmonics within 0.2 dB, the offset at most 0.36
  ms at C2. The same law on the 128×1 strip gives rho 1.00 → 0.05 (0.997 / 0.950 / 0.787 / 0.515 / 0.319 / 0.148 / 0.049).
  The linear law makes the mono sum lose harmonics (h2 −113 dB at W = 0.5) and reaches the octave trap at W = 1; the cubic
  law `0.25·W³` is decorrelated by W = 0.3 for 16×16 but needs W = 0.5 for the strip, and has the same h2 hole at W = 1.
- **Verdict (law).** `offset_cells = 6·W²` (W = 0 … 1, default 0 = identical channels), the offset applied as
  `cells / table length` of the current window; or, if a bigger range is wanted, a second range above W = 1 that grows the
  offset to at most 0.25 of the table (never 0.5). Which side gets the offset (R only, or ±half on L and R) is a matter of
  the image (the leading channel pulls the image), not of the measure [hypothesis].

PNGs: `c4/c4_16x16_width_0062.png`, `c4_16x16_width_0500.png`, `fig_width.png`.

---

## 7. C5 — the output stage

Three raw renders and the gesture (NW6; 32×32 "hiss", 16×16 "pitched", 128×1 "strip" at 8 gen/s coupled; the gesture at Rate
64 with Sample 1/8). Chain per channel: DC block, trim −18 dB (round 3's raw trim), **Drive** (0 … +24 dB), then one of
the structures below, then `clip(−1, 1)` as the safety stage. The detector is linked over L and R.

| Structure | Contents |
|---|---|
| none | trim and drive, clip only |
| lim_hard | linked peak limiter, ceiling −1 dBFS, hard knee, attack 0.2 ms, release 100 ms (one-pole gain smoothing, no look-ahead) |
| lim_soft | the same with a 6 dB soft knee |
| lim_soft_la | soft knee, attack 0.5 ms, 1 ms look-ahead (the input delayed by 48 samples) |
| tanh | `tanh` saturator ("colour") only |
| tanh_lim | `tanh` then `lim_soft` |
| tanh4_lim | the same with the `tanh` at 4× oversampling |

Selected rows (all rows and the drives 0 and 6 are in `tables.md`; *spectral change* = mean absolute difference of the 40-band
spectrum against the linear-gain signal at the same RMS; *GR step* = mean gain-reduction change per ms within 5 ms of a
snapshot change, against elsewhere):

| Source | Structure | Drive dB | RMS dBFS | peak dBFS | crest dB | clipped samples | spectral change dB | GR mean dB | GR max dB | GR step at ticks (dB/ms) | elsewhere |
|---|---|---|---|---|---|---|---|---|---|---|---|
| pitched16x16 | none | 12 | -7.96 | -2.45 | 5.51 | 0.0 | 0.0 |  |  |  |  |
| pitched16x16 | none | 18 | -2.75 | 0.0 | 2.75 | 0.21009 | 0.49 |  |  |  |  |
| pitched16x16 | none | 24 | -0.66 | 0.0 | 0.66 | 0.78875 | 1.65 |  |  |  |  |
| pitched16x16 | lim_hard | 12 | -7.96 | -2.45 | 5.51 | 0.0 | 0.0 | 0.0 | -0.0 | 0.0 | 0.0 |
| pitched16x16 | lim_hard | 18 | -4.96 | -0.09 | 4.87 | 0.0 | 0.06 | 3.07 | 4.34 | 0.052 | 0.061 |
| pitched16x16 | lim_hard | 24 | -4.82 | 0.0 | 4.82 | 7e-05 | 0.07 | 8.92 | 10.25 | 0.143 | 0.149 |
| pitched16x16 | lim_soft | 12 | -7.99 | -2.61 | 5.38 | 0.0 | 0.0 | 0.03 | 0.17 | 0.0 | 0.001 |
| pitched16x16 | lim_soft | 18 | -4.98 | -0.12 | 4.86 | 0.0 | 0.06 | 3.09 | 4.34 | 0.05 | 0.058 |
| pitched16x16 | lim_soft | 24 | -4.82 | 0.0 | 4.82 | 7e-05 | 0.07 | 8.93 | 10.25 | 0.14 | 0.148 |
| pitched16x16 | lim_soft_la | 12 | -8.0 | -2.65 | 5.35 | 0.0 | 0.0 | 0.04 | 0.2 | 0.0 | 0.0 |
| pitched16x16 | lim_soft_la | 18 | -5.24 | -0.95 | 4.29 | 0.0 | 0.06 | 3.36 | 4.54 | 0.006 | 0.007 |
| pitched16x16 | lim_soft_la | 24 | -5.23 | 0.0 | 5.23 | 1e-05 | 0.06 | 9.35 | 10.54 | 0.007 | 0.008 |
| pitched16x16 | tanh | 12 | -8.66 | -3.91 | 4.75 | 0.0 | 0.26 |  |  |  |  |
| pitched16x16 | tanh | 18 | -4.2 | -0.86 | 3.34 | 0.0 | 0.62 |  |  |  |  |
| pitched16x16 | tanh | 24 | -1.52 | -0.04 | 1.48 | 0.0 | 1.36 |  |  |  |  |
| pitched16x16 | tanh_lim | 12 | -8.66 | -3.91 | 4.75 | 0.0 | 0.26 | 0.0 | 0.0 | 0.0 | 0.0 |
| pitched16x16 | tanh_lim | 18 | -4.76 | -1.59 | 3.17 | 0.0 | 0.62 | 0.58 | 0.79 | 0.008 | 0.01 |
| pitched16x16 | tanh_lim | 24 | -2.77 | -0.43 | 2.34 | 0.0 | 1.36 | 1.24 | 1.29 | 0.012 | 0.012 |
| hiss32x32 | none | 12 | -7.79 | -3.05 | 4.74 | 0.0 | 0.0 |  |  |  |  |
| hiss32x32 | none | 18 | -2.49 | 0.0 | 2.49 | 0.22326 | 0.12 |  |  |  |  |
| hiss32x32 | none | 24 | -0.66 | 0.0 | 0.66 | 0.78898 | 0.41 |  |  |  |  |
| hiss32x32 | lim_hard | 12 | -7.79 | -3.05 | 4.74 | 0.0 | 0.0 | 0.0 | -0.0 | 0.0 | 0.0 |
| hiss32x32 | lim_hard | 18 | -4.55 | -0.09 | 4.45 | 0.0 | 0.06 | 2.8 | 3.84 | 0.045 | 0.053 |
| hiss32x32 | lim_hard | 24 | -4.46 | 0.0 | 4.46 | 6e-05 | 0.07 | 8.71 | 9.78 | 0.128 | 0.13 |
| hiss32x32 | lim_soft | 12 | -7.8 | -3.12 | 4.68 | 0.0 | 0.0 | 0.01 | 0.07 | 0.0 | 0.0 |
| hiss32x32 | lim_soft | 18 | -4.57 | -0.12 | 4.45 | 0.0 | 0.05 | 2.82 | 3.84 | 0.043 | 0.05 |
| hiss32x32 | lim_soft | 24 | -4.46 | 0.0 | 4.46 | 6e-05 | 0.07 | 8.71 | 9.78 | 0.126 | 0.128 |
| hiss32x32 | lim_soft_la | 12 | -7.8 | -3.13 | 4.67 | 0.0 | 0.0 | 0.01 | 0.07 | 0.0 | 0.0 |
| hiss32x32 | lim_soft_la | 18 | -4.87 | -0.98 | 3.88 | 0.0 | 0.04 | 3.1 | 3.95 | 0.003 | 0.006 |
| hiss32x32 | lim_soft_la | 24 | -4.86 | 0.0 | 4.86 | 0.0 | 0.04 | 9.09 | 9.95 | 0.003 | 0.007 |
| hiss32x32 | tanh | 12 | -8.47 | -4.34 | 4.12 | 0.0 | 0.04 |  |  |  |  |
| hiss32x32 | tanh | 18 | -4.0 | -1.05 | 2.95 | 0.0 | 0.12 |  |  |  |  |
| hiss32x32 | tanh | 24 | -1.41 | -0.06 | 1.34 | 0.0 | 0.31 |  |  |  |  |
| hiss32x32 | tanh_lim | 12 | -8.47 | -4.34 | 4.12 | 0.0 | 0.04 | 0.0 | -0.0 | 0.0 | 0.0 |
| hiss32x32 | tanh_lim | 18 | -4.53 | -1.73 | 2.79 | 0.0 | 0.12 | 0.53 | 0.71 | 0.007 | 0.009 |
| hiss32x32 | tanh_lim | 24 | -2.65 | -0.43 | 2.22 | 0.0 | 0.3 | 1.24 | 1.28 | 0.011 | 0.011 |
| strip128x1 | none | 12 | -8.93 | -1.14 | 7.79 | 0.0 | 0.0 |  |  |  |  |
| strip128x1 | none | 18 | -4.76 | 0.0 | 4.76 | 0.16211 | 1.96 |  |  |  |  |
| strip128x1 | none | 24 | -1.29 | 0.0 | 1.29 | 0.33536 | 2.11 |  |  |  |  |
| strip128x1 | lim_hard | 12 | -8.93 | -1.14 | 7.79 | 0.0 | 0.0 | 0.0 | -0.0 | 0.0 | 0.0 |
| strip128x1 | lim_hard | 18 | -7.64 | 0.0 | 7.64 | 3e-05 | 0.03 | 4.69 | 5.47 | 0.082 | 0.108 |
| strip128x1 | lim_hard | 24 | -7.32 | 0.0 | 7.32 | 0.00459 | 0.08 | 10.3 | 11.33 | 0.252 | 0.306 |
| strip128x1 | lim_soft | 12 | -9.27 | -1.66 | 7.61 | 0.0 | 0.01 | 0.34 | 0.58 | 0.004 | 0.006 |
| strip128x1 | lim_soft | 18 | -7.64 | 0.0 | 7.64 | 2e-05 | 0.03 | 4.69 | 5.47 | 0.082 | 0.108 |
| strip128x1 | lim_soft | 24 | -7.34 | 0.0 | 7.34 | 0.00395 | 0.08 | 10.33 | 11.33 | 0.241 | 0.293 |
| strip128x1 | lim_soft_la | 12 | -9.32 | -1.81 | 7.51 | 0.0 | 0.01 | 0.39 | 0.67 | 0.003 | 0.004 |
| strip128x1 | lim_soft_la | 18 | -7.98 | -0.87 | 7.12 | 0.0 | 0.04 | 5.05 | 5.82 | 0.039 | 0.046 |
| strip128x1 | lim_soft_la | 24 | -7.92 | 0.0 | 7.92 | 1e-05 | 0.06 | 10.95 | 11.8 | 0.102 | 0.114 |
| strip128x1 | tanh | 12 | -9.9 | -3.04 | 6.86 | 0.0 | 0.65 |  |  |  |  |
| strip128x1 | tanh | 18 | -5.66 | -0.53 | 5.14 | 0.0 | 1.29 |  |  |  |  |
| strip128x1 | tanh | 24 | -2.58 | -0.02 | 2.56 | 0.0 | 1.96 |  |  |  |  |
| strip128x1 | tanh_lim | 12 | -9.92 | -3.09 | 6.82 | 0.0 | 0.65 | 0.02 | 0.06 | 0.0 | 0.0 |
| strip128x1 | tanh_lim | 18 | -6.51 | -1.39 | 5.12 | 0.0 | 1.3 | 0.85 | 0.96 | 0.012 | 0.015 |
| strip128x1 | tanh_lim | 24 | -3.86 | -0.43 | 3.43 | 0.0 | 1.96 | 1.28 | 1.31 | 0.019 | 0.021 |
| gesture | none | 12 | -8.07 | -1.04 | 7.03 | 0.0 | 0.0 |  |  |  |  |
| gesture | none | 24 | -0.72 | 0.0 | 0.72 | 0.72499 | 0.45 |  |  |  |  |
| gesture | lim_hard | 12 | -8.07 | -1.04 | 7.03 | 0.0 | 0.0 | 0.0 | -0.0 | 0.0 | 0.0 |
| gesture | lim_hard | 24 | -5.09 | 0.0 | 5.09 | 0.00027 | 0.12 | 9.13 | 11.59 | 0.164 | 0.17 |
| gesture | lim_soft | 12 | -8.13 | -1.59 | 6.54 | 0.0 | 0.01 | 0.07 | 0.66 | 0.001 | 0.001 |
| gesture | lim_soft | 24 | -5.1 | 0.0 | 5.1 | 0.00022 | 0.12 | 9.13 | 11.59 | 0.161 | 0.166 |
| gesture | lim_soft_la | 12 | -8.14 | -1.76 | 6.38 | 0.0 | 0.01 | 0.08 | 0.72 | 0.001 | 0.001 |
| gesture | lim_soft_la | 24 | -5.48 | 0.0 | 5.48 | 1e-05 | 0.12 | 9.55 | 11.93 | 0.009 | 0.008 |
| gesture | tanh | 12 | -8.79 | -2.98 | 5.82 | 0.0 | 0.04 |  |  |  |  |
| gesture | tanh | 24 | -1.64 | -0.01 | 1.63 | 0.0 | 0.32 |  |  |  |  |
| gesture | tanh_lim | 12 | -8.79 | -3.04 | 5.76 | 0.0 | 0.04 | 0.0 | 0.08 | 0.0 | 0.0 |
| gesture | tanh_lim | 24 | -2.89 | -0.43 | 2.46 | 0.0 | 0.32 | 1.25 | 1.31 | 0.013 | 0.013 |

[measured: r4]
- **Raw level.** Trim −18 dB puts the raw table at −19.8 … −20.9 dBFS RMS and −13.1 … −15.1 dBFS peak. The limiter first acts at
  a Drive of about +12 dB (peak −2.5 dBFS; mean reduction 0.01–0.34 dB with the soft knee), meaningfully at +18 dB (mean
  reduction 2.8–4.7 dB) and heavily at +24 dB (8.7–10.3 dB). Without a limiter the signal clips on 21–22 % of all samples
  at +18 dB and on 79 % at +24 dB (the 128×1 strip 16 % and 34 %).
- **The limiter is mainly a leveller here.** The crest factor of the raw tables is only 4.7 (hiss) … 7.8 dB (strip); at
  +24 dB the limited output is at −4.5 … −7.3 dBFS RMS with a crest of 4.5 … 7.3 dB, i.e. nearly unchanged. Output RMS rises
  by +15 dB over the Drive's 24 dB (pitched source).
- **Colour (tanh) changes the crest.** At +24 dB the tanh brings the crest to 2.3 (pitched), 2.2 (hiss) and 3.4 dB (strip) and
  the output to −2.7 … −3.9 dBFS RMS: louder at the same ceiling, and the spectral change is 0.3 – 2.0 dB (the strip changes
  most). The limiter behind it works little (mean reduction 1.2 – 1.3 dB at +24 dB).
- **Soft against hard knee: no difference by the numbers.** `lim_soft` and `lim_hard` differ by ≤ 0.02 dB in RMS, ≤ 0.01
  dB in spectral change and ≤ 0.02 dB in crest at +18 / +24 dB. The knee only matters at +12 dB (0.0 against 0.01–0.34 dB
  of reduction). The attack smoothing already is a soft knee in effect.
- **Behaviour at window changes.** The limiter does not pump at snapshot changes: the gain-reduction step within 5 ms of a
  tick is the same as elsewhere (0.043 against 0.050 dB/ms for the hiss at +18 dB; 0.14 against 0.15 for the pitched source
  at +24 dB; the gesture, whose window changes size, 0.16 against 0.17), because the level of a ±1 table hardly depends on its
  content. Short-term level (50 ms RMS) standard deviation: input 0.27 / 0.30 / 0.55 / 0.46 dB (hiss / pitched / strip /
  gesture); output at +24 dB 0.63 / 0.88 / 0.71 / 1.15 dB: the limiter *adds* a little level movement at the heavy settings,
  because the gain follows each peak.
- **Look-ahead** (1 ms) removes the gain chatter: the reduction step falls from 0.14 to 0.007 dB/ms (pitched, +24 dB), from
  0.16 to 0.009 (gesture), from 0.24 to 0.10 (strip). The residual clipping at +24 dB falls from 0.006 / 0.007 / **0.4 %** of the
  samples (hiss / pitched / strip, no look-ahead) to 0 / 0.001 / 0.001 %. The cost is 1 ms of latency and a 48-sample delay line.
  The sparse peaks of the strip are what a short attack misses.
- **Is oversampling needed for the saturator?** *No* [measured]. The sources are already full of folded harmonics: with
  the held table at 65.41 Hz, **29–44 % of the energy is not at a multiple of f0** (inharmonic share −5.4 / −4.0 / −3.6 dB
  relative to the total for hiss / pitched / strip), the aliasing of the raw readout itself.

| Source | Drive dB | linear | tanh 1x | tanh 2x | tanh 4x | tanh 8x | soft limiter | tanh 1x + limiter | tanh 4x + limiter |
|---|---|---|---|---|---|---|---|---|---|
| hiss32x32 | 6 | -5.4 | -5.4 | -5.5 | -5.5 | -5.5 | -5.4 | -5.4 | -5.5 |
| hiss32x32 | 12 | -5.4 | -5.4 | -5.4 | -5.4 | -5.4 | -5.4 | -5.4 | -5.4 |
| hiss32x32 | 18 | -5.4 | -5.2 | -5.3 | -5.3 | -5.3 | -5.4 | -5.2 | -5.3 |
| hiss32x32 | 24 | -5.4 | -4.9 | -5.0 | -5.1 | -5.1 | -5.4 | -4.9 | -5.1 |
| pitched16x16 | 6 | -4.0 | -4.0 | -4.0 | -4.0 | -4.0 | -4.0 | -4.0 | -4.0 |
| pitched16x16 | 12 | -4.0 | -4.0 | -4.0 | -4.0 | -4.0 | -4.0 | -4.0 | -4.0 |
| pitched16x16 | 18 | -4.0 | -4.1 | -4.1 | -4.1 | -4.1 | -4.0 | -4.1 | -4.1 |
| pitched16x16 | 24 | -4.0 | -4.3 | -4.4 | -4.4 | -4.4 | -4.0 | -4.3 | -4.4 |
| strip128x1 | 6 | -3.6 | -3.6 | -3.6 | -3.6 | -3.6 | -3.6 | -3.6 | -3.6 |
| strip128x1 | 12 | -3.6 | -3.6 | -3.6 | -3.6 | -3.6 | -3.6 | -3.6 | -3.6 |
| strip128x1 | 18 | -3.6 | -3.7 | -3.7 | -3.7 | -3.7 | -3.6 | -3.7 | -3.7 |
| strip128x1 | 24 | -3.6 | -3.9 | -3.9 | -3.9 | -3.9 | -3.6 | -3.9 | -3.9 |

  The tanh at 1× adds at most 0.5 dB to that share at +24 dB (−5.4 → −4.9 dB for the hiss; −4.0 → −4.3 pitched; −3.6 → −3.9
  strip), and oversampling by 2×, 4×, 8× changes the result by only 0.1–0.2 dB more. The oversampling filter has its own
  cost: on the hiss it raises the crest at Drive 0 from 4.7 to 6.1 dB (spectral change 0.16 dB) because it rings on the
  stepped waveform, which is more than the nonlinearity does at +12 dB (0.04 dB).

| Source | Structure | Drive | crest dB | spectral change dB |
|---|---|---|---|---|
| hiss32x32 | tanh_lim | 0 | 4.69 | 0.0 |
| hiss32x32 | tanh4_lim | 0 | 6.12 | 0.16 |
| pitched16x16 | tanh_lim | 0 | 5.45 | 0.01 |
| pitched16x16 | tanh4_lim | 0 | 5.52 | 0.01 |
| strip128x1 | tanh_lim | 0 | 7.72 | 0.03 |
| strip128x1 | tanh4_lim | 0 | 7.73 | 0.02 |
| gesture | tanh_lim | 0 | 6.94 | 0.0 |
| gesture | tanh4_lim | 0 | 7.31 | 0.1 |

- **Cost.** Per sample for both channels, as gen~ operations [code]: drive 2 multiplications; optional tanh 2 (each a few
  operations more as a polynomial; the gen~ `tanh` is one operation but not a cheap one); linked detector 3 (2 abs, 1 max);
  hard-knee target `thr / max(env, thr)` 2; one-pole gain with separate attack and release 5; apply 2; safety clip 2: about
  **16 operations plus the tanh**. Round 3's estimate for the automaton at 160² is 20 operations per cell and generation,
  about 85 operations per sample at 8 gen/s, so the limiter is a small part of the first sketch. A soft-knee gain
  computer in dB (a `log` and a `pow` per sample) is not worth its cost by the numbers above. The look-ahead adds a
  48-sample delay line per channel and a 49-sample running minimum (about 10 more operations with a `delay` and `min` chain
  or a ring buffer).

**Verdict (C5).** Structure for the first sketch: **Drive → [Colour: tanh] → linked hard-knee peak limiter (attack ≈ 0.3 ms,
release ≈ 100 ms, ceiling −1 dBFS) → safety clip**; 1× tanh, no oversampling; the 1 ms look-ahead is worth its latency if the
128×1 strip can be driven hard (0.4 % clipped samples without it). **A starting point to be judged by ear**: nothing here says how
the limiter or the tanh sounds [hypothesis]. Two points for the design: (1) the useful Drive range, with the −18 dB trim, is about
0 … +24 dB, the first 12 dB are only level; (2) the output level goes up with Drive, so the device needs a plain output gain
behind the limiter, or Drive must be coupled to a make-up (a fixed −X dB behind the limiter).

PNG: `fig_c5_output.png`.

---

## 8. Recommendations for the first sketch [hypothesis from the numbers; nobody has listened]

### 8.1 Clock design

| Item | Proposal | Evidence |
|---|---|---|
| **Rate, synced** | Divisions 1/1 … 1/64 incl. dotted and triplets as Live; default **1/16** (8 gen/s at 120 BPM) | C1: round 3's default sound is the Rate 8 coupled render (pitched 1.00) |
| **Rate, free** | 0.25 … **128 Hz**, logarithmic; default 8 | Faster adds no variety (the step is flat from 1–2 generations on); 250 gen/s costs about 1.3 % of a core in C and 3.7 % if gen~ is 3× slower [code, scaled from round 3's 64 gen/s row: 0.32 % / 0.95 %]. The picture can show only every Nth generation above the display rate, a strobe of the parity ripple [hypothesis] |
| **Sample** | **= Rate** (coupled), 1/1, 1/2, 1/4, 1/8, 1/16 of Live's transport; no 1/32 (16 per s is where the pitch starts to go: 0.82–0.94 NW6, 0.28–0.45 NE7) | C1 |
| **Coupled, defined as** | every generation, **capped at 8 snapshots/s**: above 8 gen/s the tick is every ⌈Rate / 8⌉-th generation (phase-locked to the Rate, so the step is constant) | C1: coupled collapses above 16 gen/s; 8 per s is pitched 0.92–1.00; avoids the drifting ΔG of two unrelated clocks (§4a) |
| **Default** | Rate 1/16 synced, Sample = Rate | identical to the sound of round 3 |
| **Crossfade at the snapshot** | 5 ms by default, 20 ms when the Rate is much faster than the Sample (it lifts the pitched fraction 0.92 → 1.00 at Rate 250, Sample 1/8); the control can be the *Smooth* of the evaluation | §4a |
| **Loop / transport start** | Both clocks synced: **reseed from the stored seed at loop or transport start** (then pass 2 equals pass 1 exactly, also at another tempo). Free Rate: the clock and automaton restart there too, but a tempo change breaks the repeat; tell the user | §4b |
| **Transport stopped** | The divider clocks need a fallback (free-run at the last tempo) or the sound stands still while the picture runs [open: what `plugsync~`/`transport` report in Live with the transport stopped] | — |
| **Hold** | Freezes the automaton (and the picture); the sound then holds one table whatever the Sample | §4c |
| **Step** | One generation and **an immediate snapshot** (off the grid) | §4d: on a grid, 58–183 ms late and one step in nine merged |
| **Age** | Counts **generations**, K 1 … 32 | §5 |
| **Exposure** | Counts **snapshots**, K in snapshots (or seconds) | §5 |
| **Ratio as a control** | With periodic rules the Rate / Sample ratio is audible (NW8: 128, NE7: 64 generations); keep both clocks on integer ratios and show the generations between snapshots | §3 |

### 8.2 Width law

`offset_cells = 6 · W²`, W = 0 … 1, default 0; second read head on the right channel; the offset as a fraction is `cells /
(w · h)` of the current window; never above 0.25 of the table, never 0.5. L/R correlation 1.00 → 0.02, mono loss
0 → −3 dB, the mono fundamental intact, ≤ 0.36 ms at C2. Not rows, not a fraction of the table, not linear. §6.

### 8.3 Limiter structure

Fixed trim −18 dB → **Drive** 0 … +24 dB → **Colour** switch (tanh, 1×) → linked hard-knee peak limiter (attack ≈ 0.3 ms,
release ≈ 100 ms, ceiling −1 dBFS; 1 ms look-ahead optional) → safety clip → an output gain. About 16 operations per sample
plus the tanh. §7.

---

## 9. The 8 renders to hear first

**Safety:** C1–C4 WAVs are normalised to a −6 dBFS peak (RMS −10 … −12 dBFS, energy up to 20 kHz); the 32×32 ones are a bright
hiss. The C5 WAVs keep their absolute level minus a fixed −9 dB audition offset (the loudest peak −9 dBFS; **no** peak
normalisation, so Drive stays audible). **Put a limiter after the player, turn the monitor down, start quiet.** All files are
in `build/automata/proto/round4/`.

1. `c1/c1_NW6_16x16_r8_scoupled.wav`: the reference, round 3's default (8 gen/s, every generation).
2. `c1/c1_NW6_16x16_r250_s1-8.wav`: **the hypothesis**: the automaton at 250 gen/s, the sound takes 4 snapshots a second.
3. `c1/c1_NW6_16x16_r250_scoupled.wav`: the same automaton with Sample coupled: the pitch is gone (pitched 0.00).
4. `c1/c1_NW6_16x16_r64_s1-16.wav`: Rate 64, 8 snapshots a second.
5. `c1/c1_NW6_128x1_r250_s1-8.wav`: a strip with the fast automaton (warm, pitched 0.94).
6. `c4/c4_16x16_lawcells_W060.wav`: Width 0.6 on the cells law (2.2 cells); compare `c4/c4_16x16_width_0500.wav` (offset one
   half of the table, the octave trap in mono) and `c4/c4_16x16_width_0000.wav` (identical channels).
7. `c5/c5_pitched16x16_tanh_lim_d12.wav` and `c5/c5_hiss32x32_tanh_lim_d24.wav`: the colour limiter at Drive +12 and +24; for
   the plain limiter `c5/c5_pitched16x16_lim_soft_d12.wav`, for the clip only `c5/c5_pitched16x16_none_d12.wav`.
8. `c3/c3_gesture_expo_tick_K4_r250_s1-8.wav` (exposure in snapshots) against `c3/c3_gesture_expo_gen_K8_r250_s1-8.wav` (exposure in
   generations: little effect at this Rate); and `c3/c3_static32_age_gen_K8_r250_s1-8.wav` (age in generations).

Then: `c2/c2_rate12_sample16.wav` against `c2/c2_rate12_coupled.wav` (timing quantisation), `c2/c2_hold_automaton_sample_running.wav`,
`c2/c2_step_4-s.wav` against `c2/c2_step_coupled.wav`, and the `c1/` renders at Sample 1/32.

## 10. Left out, limits

- **Nothing was heard.** Every verdict about sound is [hypothesis]; pitched fraction is a detector (round 3's NSDF, 85 ms
  frames, clarity ≥ 0.8), not a judgement of pitch.
- **One field and one place.** Windows at fixed places on one seed (`jit27`, seed 1) and one start time; the numbers for
  SE6, NE7 and NW8 are for the window at the centre only. SE6's centre is almost static for hundreds of generations.
- **Spectral step** uses a 40-band dB difference with a 60 dB floor; it is unreliable for nearly constant windows (NW8,
  SE6 there). Hamming is the safer number for those.
- **Rates in C1 are exact multiples** at 120 BPM; real tempo drift appears only in the table in §4a, not in renders.
- **Decorrelation lags** are a fixed list (1 … 512), plus the 2…600 scan for returns. Periods beyond 600 were not searched.
- **Width:** the measured L/R correlation and mono loss are for a delayed copy of the *same* table; a different table per
  channel was not tried. Perception of the offset (Haas, image pull) is not measured.
- **C5:** the limiter is a model in Python (a one-pole gain, 48 kHz), not gen~; "colour" is tanh only; no look-ahead
  variants other than 1 ms; no true-peak (inter-sample) measure; the audition renders carry a −9 dB offset. The oversampling
  test is for a held table at C2 only, not other pitches.
- **Not tried:** Sample as a free clock in Hz (the user asked for coupled or a divider), swing or triplet Sample divisions,
  a re-seed on Rate changes, the generations-to-pixels strobe of the picture at high Rate (hypothesis only), the stopped
  transport, Gemini (not consulted), GenExpr, Max, listening.
- **Cost figures** for 250 gen/s are scaled from round 3's C benchmark (not gen~; not measured here).
