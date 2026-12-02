# automaton — analysis of the source project "cellular-automaton-generator"

Date: 2026-12-01. Scope: what the user's own web project is, what its audio proof of concept (PoC)
does, which ideas its research left open, and what of it can move into a Max for Live device. Written
so that concept, DSP and face work can proceed without reading the source again.

**Source.** Plain export of branch `poc-audio-synthesis` at commit `34806a0` in
`_tmp/cellular-automaton-generator-poc-audio/` (paths below are relative to it). Other branches were
read with `git log/show` in the user's checkout. The project is the user's own work; its README puts
code **and images** under **CC BY-NC-SA 4.0** (`README.md:143-148`), while this workbench is MIT
(see §7).

**Evidence markers** as in `AGENTS.md`. In addition: **[measured: ca_stats]** = output of
`devices/automata/scripts/ca_stats.mjs` (an independent re-implementation of the kernel, checked
bit-exact against a naive port of the original Processing sketch; `node … ca_stats.mjs`, about 2 min;
`--quick` for a short run). Line numbers are `file:line` in the source export.

---

## 0. Summary

- A **binary 2-D cellular automaton on a 600×600 grid**, a "slightly modified" Game of Life from a
  ~2016 Processing sketch, with a **directional reference neighbour** and a **survival threshold**,
  **mixed edges** (left/top clamp, right/bottom wrap) and a **three-colour rendering** (white / black /
  pure blue). Its look: a plaid of hard white rails and pure-blue fields, checkerboards, diagonal
  hairlines and Sierpinski-like triangles, eaten by speckled noise fronts.
- The **audio PoC** raster-scans a rectangular **Region** of the grid into a ±0.9 wavetable (one cell
  = one sample) and loops it; table length = W·H sets the pitch. The CA runs on the screen clock (BPM ×
  subdivision, default 8 generations/s) and the Region is copied into the table once per drawn frame.
  Pause holds a drone. No CA runs in the audio thread; every richer idea (read/write race, audio-clock
  CA, event layer) was designed and not built.

---

## 1. The artwork

### 1.1 Lineage

- Origin: `sketch_10_ca_experiment_optimized.pde` (Processing, ~2016, "one in a series of quick
  cellular-automaton experiments", main `README.md` "Backstory"), 600×600, `frameRate(30)`
  (`docs/legacy/…pde:18-19`), one generation per frame. [code]
- Web port: TypeScript + thi.ng/umbrella, typed-array kernel `src/ca.ts`, **bit-exact** to the sketch
  for the default rule (`test/verify.ts` diffs grid and pixels over 5 configurations). Invariant of
  the project: the default rule and the quirks must never change (`CLAUDE.md` "Invariants"). [code]
- Branches beyond `poc-audio-synthesis` [code, from `git log`]: `main` (visual app with Speed
  0.1–8 generations per frame, PNG export, Draw/Erase), `artwork-fabrication` (physical print of one
  frame: triptych, 720 ppi, cyanotype and circuit-board looks, "glitch-lab"), `poc-live-scanline-glitch`
  (line drop + temporal interlace, `5f8a36c`), `poc-varied-reseed-spacing` (per-patch random seed
  spacing, `5b34df1`).

### 1.2 Model

| Aspect | Value | Where |
|---|---|---|
| Grid | 600 × 600 cells (`COLS`, `ROWS`), 1 cell = 1 canvas pixel | `src/app.ts:20-21` |
| States | 2 (`Uint8Array`, 0 = dead, 1 = alive); double-buffered, O(1) swap | `src/ca.ts:61-62, 238-241` |
| Neighbourhood | Moore, 8 neighbours, plain sum | `src/ca.ts:213-221` |
| Edges | left/top **clamp** (edge cell uses itself), right/bottom **wrap** to index 0 | `src/ca.ts:100-109` |
| Update | synchronous, whole grid per generation | `src/ca.ts:185-242` |
| Rule parameters | `refDir` 0..7 (↖ ↑ ↗ ← → ↙ ↓ ↘), `survival` 1..8; default ↖ 6 = the original | `src/ca.ts:53-54, 90-91` |

The rule, verbatim (`src/ca.ts:224-227`):

```ts
const ref = g[rr + refCol[j]];                  // reference neighbour (top-left in the original)
b[idx] = cur === 1 && sum < surv ? ref : cur === ref ? 1 : cur;
```

The original reads `if (current==1 && sum<6) buffer=topLeft; else if (current==topLeft) buffer=1;
else buffer=current;` (`…pde:81-83`). [code]

**Equivalent form** [measured: ca_stats, exhaustive truth table over cur, ref, sum 0..8, survival 1..8]:

```
next = cur ? (sum >= survival || ref) : !ref
```

Consequences [code + hypothesis]:
- A **dead cell takes the inverse of its reference neighbour**, whatever the neighbour sum. This
  directional copy-and-invert dominates the dynamics: patterns travel away from the reference
  direction (for ↖, toward bottom-right) and fold into XOR-like, Sierpinski-type triangles. One row
  (600², ↖6, row 400, columns 400–447, generations 303–307; `#` = alive) [measured: ca_stats]:

  ```
  ####............################................
  ....#...........#...............#...............
  .#..##..........##..............##..............
  ..#.#.#.........#.#.............#.#.............
  .#######........####............####............
  ```
- A **live cell dies only if its reference neighbour is dead and fewer than `survival` neighbours
  live**. The Life-like sum matters only for that subset.
- With the clamp, the reference of a top-row cell under ↖ is its left neighbour (`rowT[0] = 0`), and of
  a left-column cell its top neighbour: the **top and left edges are 1-D automata** that inject
  structure. For ↘ the reference reads through the wrapped right/bottom edges, so propagation
  circulates (torus-like). [code: `src/ca.ts:107, 124-128`]
- **Symmetry** [measured: ca_stats, 200², 600 generations]: ↗ is the exact transpose of ↙ (transposing
  swaps left↔top and right↔bottom, both pairs keep their edge type, and the seed is symmetric); ↖ and
  ↘ are each self-transposed. In state, the 8 keeper rules are therefore 6 distinct dynamics. The
  rendering (left neighbour) and a row-major raster scan break the symmetry, so ↗ and ↙ still look and
  sound different. Survival 8 is close to survival 7 for the diagonals (↖7/↖8 and ↘7/↘8 split only
  after ~96 generations on 200², dist 33), because "alive, reference dead, 7 live neighbours" is rare.

### 1.3 Curated rule pool

`KEEPER_RULES` (`src/app.ts:31-41`): the four **diagonal** directions × survival **6 and 7**. The author
rendered all 32 rules (8 directions × survival 4–7) and measured them (`CONTEXT.md:154-164`) [code]:
- survival 4–5: "flood/seed rasters", edge density < 3 %, activity 0–2 %, almost fully blue → out;
- orthogonal directions at 6/7: bands and lines, edge anisotropy 0.6–0.98 → out;
- diagonals at 6/7: 2-D weave, edge density 12–16 %, anisotropy ~0, activity 18–22 % → the 8 keepers.

Randomize (`r`) picks a keeper ≠ the current rule and **keeps the grid** (no reseed,
`src/app.ts:190-197`). Survival and direction have **no direct control** in the UI; only Randomize
and Reset (↖ 6) reach them. Method note by the author: gzip compressibility fails as a complexity
measure here (periodic plaids compress like the flood); edge density + anisotropy + activity agree
with the eye (`CONTEXT.md:164`). Open in the author's own list: extend the pool to 16 with the bands
as their own style (`CONTEXT.md:193`).

### 1.4 Seeding, clearing, drawing, re-seeding

- **Seed** (`populate`, `src/ca.ts:132-148`): a lattice of **dead lines** on live ground. Cell dead if
  `j % dist == 0 || i % dist == 0`, else alive. With `stripes` ("Horizontal seeding", hidden in the
  PoC UI, `src/app.ts:803-821`): dead if `i % dist == 0 || j == 0`. `dist` ("Seed spacing",
  `distProbability` in the sketch) 2–300, default 100 → 98 % alive at generation 0. The sketch's
  comment: "9, 13, 34, 66, 90, numbers between 40 and 120 work well" (`…pde:11`). [code]
- **Clear** (`c`): all dead. **Seed** (`s`): re-lay the lattice, rule unchanged. **Reset** (`x`):
  rule ↖6 + seed defaults, then reseed (`src/app.ts:171-203`). Changing `dist` reseeds at once
  (`src/app.ts:314-325`). [code]
- **Drawing**: in the PoC only **erase**, square brush 1–48 cells, drag points interpolated
  (`src/app.ts:441-475`, `state.ts:93`). Main has Draw/Erase. [code]
- **Auto re-seed** (`src/entropy.ts`, `src/app.ts:245-264`): every 30 generations the grid is cut into
  75×75 patches (8×8 on 600²); each patch is scored by the Shannon entropy of its overlapping 2×2 block
  patterns, normalised to 0..1 (16 patterns, max 4 bits). Patches at or above the threshold
  (0.50–1.00, **1.00 = off**, default off) are re-seeded in place with the global seed formula
  (`populateRect`, `src/ca.ts:156-173`). Purpose: "some rules eventually chew their weave into
  featureless pixel noise" (`README.md:108-119`). Later branches: per-patch spacing drawn log-uniformly
  around the global one (`5b34df1`); spacing changes recorded for the next re-seed instead of
  restarting the image (`d1f36a3`). [code]

### 1.5 Clock

- Sketch: 30 generations/s. Main: Speed 0.1–8 generations per displayed frame. [code]
- PoC (ADR 0001): `genPerSec = bpm/60 × visualSubdivision` in a time-based accumulator in the rAF loop
  (`src/app.ts:272-288`). BPM 20–300 (default 120), subdivision 0.05–16 per beat in 0.05 steps
  (default 4) → **default 8 generations/s**, range 1 per 60 s … 80/s. Several generations per frame use
  the draw-free `process()`. [code]
- It is a rate, not a sync: the accumulator has no beat phase, no transport, no external clock. "The
  image advances on the beat" (`README.md:24-25`) holds only for the rate. [code]

### 1.6 Rendering and colour

- Three colours, written into an ABGR framebuffer and blitted 1:1 (`src/ca.ts:26-29, 230-235`):
  **white** `#FFFFFF` = dead; **black** `#000000` = alive with the left neighbour dead (or in row 0 /
  column 0); **blue** `#0000FF` (pure RGB 0,0,255) = alive with the left neighbour alive. Canonical
  names (`CONTEXT.md:79`): white = **dead**, blue = **stable**, black = **frontier** ("the growth
  edges where the rule is actively working"). The fabrication research insists black is structural:
  "any two-colour process discards a semantic state". [code]
- The colour is taken from the **pre-step** grid (the sketch draws, then processes); `step()` fuses
  update and colouring in one pass. Post-step colouring is an open option (`CONTEXT.md:194`). [code]
- Display: canvas scaled by CSS, `imageSmoothingEnabled = false` (`src/app.ts:92-93`). UI: dark HUD
  (`--bg #0a0a0d`), accent `#3b3bff` for the Region frame and wave strip (`src/style.css:2-11`). [code]
- The scanline branch notes that the automaton "generates a lot of exactly-one-cell-period structure
  (checkerboards, hairline outlines)", i.e. content at the raster's Nyquist frequency: nearest-neighbour
  downscaling folds those regions to solid or to coarse rulings (`5f8a36c` message). [code] This
  matters for any face that shows the grid at less than 1 px per cell.

### 1.7 Parameters of the artwork (PoC branch)

| Parameter | Range | Default | Reset restores? | Where |
|---|---|---|---|---|
| Run/Pause | bool | running | no | `state.ts:91` |
| Seed spacing `dist` | 2–300 | 100 | yes | `app.ts:722-729`, `state.ts:81` |
| Horizontal seeding `stripes` | bool (no UI in PoC) | false | yes | `state.ts:82` |
| Rule `refDir` / `survival` | 0..7 / 1..8 (UI: keeper pool only) | ↖ / 6 | yes | `state.ts:83-84` |
| Auto re-seed threshold | 0.50–1.00 | 1.00 (off) | yes | `app.ts:835-841` |
| Pencil (erase) | 1–48 cells | 1 | no | `app.ts:789-796` |
| Tempo BPM | 20–300 | 120 | no (ADR 0004) | `app.ts:744-751` |
| Visual subdivision | 0.05–16 /beat | 4 | no | `app.ts:765-774` |

### 1.8 Dynamics, measured

[measured: ca_stats unless noted; 600², dist 100]

| Generation | alive | blue | black | cells flipped per generation |
|---|---|---|---|---|
| 0 | 98.0 % | 97.0 % | 1.0 % | — |
| 10 | 92.4 % | 88.4 % | 3.9 % | 7.0 % |
| 100 | 87.6 % | 82.3 % | 5.3 % | 21.1 % |
| 400 | 75.2 % | 67.1 % | 8.1 % | 30.4 % |
| 1600 | 56.5 % | 42.6 % | 13.9 % | 39.0 % |
| 3000 | 62.9 % | 46.9 % | 16.0 % | 35.4 % |

- Default rule ↖6 on 600²: **no repeat of the whole grid within 3000 generations**; a centred 32×32
  Region showed 256 distinct states in the last 256 generations, 35 % of its cells flipping per
  generation. All keepers at generation 1500: 21–35 % of cells flip per generation; centred 32×32 tiles
  are almost all active (↖6 at gen 1500: 92 % of the 324 tiles flip ≥ 20 % of their cells per
  generation, none is static).
- The change is not a period-2 flicker nor a plain translation: at gen 1000–1300 the share of cells
  that differ from 1, 2, 4, 8 generations earlier stays 25–31 % (↖6: 29.2 / 27.5 / 25.0 / 22.6 %).
  Much of it sits in the fine hairline lattices that look steady to the eye (§1.2 trace).
- Rejected rules behave as the author found: ↖4 freezes by generation 3 (period 1), ↖5 locks into a
  period-2 blink by generation 95, ↑6 into period 64 from generation 50. Two rules return exactly to
  their generation-1 state after **1024 generations** on 600²/dist 100: ↖8 and ←7 (verified by direct
  grid comparison); ↖7 does not.
- **Small grids** (↖6): with the default spacing 100, a grid of ≤ 96 cells has a single seed line per
  axis and **locks into a short cycle** within ≤ 48 generations (16²: period 8; 32²: 16; 48² and 64²:
  32; 96²: 64). With spacing scaled to about n/6 … n/3, even **32² showed no repeat within 4000
  generations** (32² dist 5 or 11, 64² dist 11 or 21, 128² dist 21 or 43). The fabrication research
  says "below 200 the pattern dies — manually tested" (`artwork-fabrication-candidates.md`, branch
  `artwork-fabrication`); the numbers suggest that is at least partly a seed-spacing effect. Whether a
  32–128 cell grid still *looks* like the piece is [open].
- Kernel cost in JS (node, V8): ~3 ns per cell, 1.08 ms per 600² generation (the README's ~4.1 ms is
  the browser's fused update + pixel write).

### 1.9 What makes it visually characteristic [hypothesis, from the gallery in `docs/assets/`]

Pure, flat RGB blue over large areas; hard white rails from the seed lattice that persist as ghosts;
checkerboards and plaids at one-cell period; diagonal hairlines and staircase triangles; and
**fronts of speckled blue/white/black noise** that erode the order like a coastline (gen 719, 4080)
or bloom from the rails' crossings (gen 248, the app screenshot). The tension between lattice and
noise, and the direction of travel set by the reference neighbour, are the image. Black is rare
(1–16 %) and marks only frontiers.

---

## 2. The audio PoC

### 2.1 Signal flow [code]

```
Visual CA (main thread, rAF, BPM × subdivision)
  └─ once per drawn frame with ≥1 step: extractRegion()          app.ts:136-151, 285-286
       W×H cells, row-major, clamped inside the grid → Uint8Array (transferred, no SAB)
        └─ postMessage "seed" → AudioWorklet "wavetable-player"     engine.ts:87-90
             fill: cell 1 → +0.9, 0 → −0.9 (one cell = one sample)   processor.js:80-84
             (length change → realloc, read index reset to 0)        processor.js:92-97
             read phasor L: +1 sample per sample, wraps at W·H        processor.js:141-144
             read phasor R: same table, offset round(width·L/2)       processor.js:72-77
             → DC blocker, one-pole HPF ~20 Hz, per channel           processor.js:35, 146-152
             → 2 Schroeder allpasses per channel, g 0.6,
               delays L 179/421, R 233/487, dry/wet = diffusion       processor.js:45-50, 154-180
             → tanh soft clip → gain one-pole ~10 ms → out L/R        processor.js:182-193
  → DynamicsCompressor "limiter" (−6 dB, ratio 20, knee 0, 3 ms / 250 ms) → destination  engine.ts:59-65
  ← every ~15 Hz: 248-point decimated table + peak level → wave strip 248×44   processor.js:211-220
```

No interpolation, no rate control: the read pointer advances exactly one table entry per sample.

### 2.2 Numbers [code, arithmetic]

Loop frequency = sr / (W·H); the row length gives a "raster carrier" at sr / W (ADR 0002).

| Region | Table length | Loop @ 48 k / 44.1 k | Row carrier @ 48 k / 44.1 k |
|---|---|---|---|
| 16×16 | 256 | 187.5 / 172.3 Hz | 3000 / 2756 Hz |
| 32×32 (default) | 1024 | 46.9 / 43.1 Hz | 1500 / 1378 Hz |
| 64×64 | 4096 | 11.7 / 10.8 Hz | 750 / 689 Hz |
| 128×128 | 16384 | 2.9 / 2.7 Hz | 375 / 345 Hz |
| 600×600 | 360000 | 0.13 Hz (7.5 s loop) | 80 Hz |

Free W×H (1…600 each) gives integer lengths only; pitch is not tunable in cents and follows the host
sample rate. Default level −18 dB (×0.126) after a ±0.9 table through `tanh`.

### 2.3 Run, pause, step (ADR 0003/0005) [code]

- **Running = live mirror**: the table is rewritten once per frame in which the CA stepped, so the
  timbre morphs at the generation rate (default 8/s). The table sent is the grid **after** all steps of
  that frame, while the canvas shows the pre-step frame (`app.ts:278-286`): sound runs ≥ 1 generation
  ahead of the picture, despite "fully congruent" in ADR 0003.
- **Paused = frozen drone**: no updates; the last table loops. Pausing re-renders the true current grid
  and pushes it once (`app.ts:344-360`).
- **Step `n` (paused)**: one generation, then push (`app.ts:211-221`). Moving or resizing the Region
  pushes a new table in either state (`app.ts:410-424`).
- Rule (Randomize) and tempo act on the sound only through the frames the visual CA makes.

### 2.4 Audio parameters [code]

| Parameter | Range | Default | Note |
|---|---|---|---|
| Audio on/off (`a`) | bool | off | starts/closes the AudioContext |
| Volume | −48…0 dB | −18 | target of the 10 ms gain ramp |
| Stereo width | 0–1 | 0.5 | R reads the table offset by width·L/2 samples |
| Diffusion | 0–1 | 0.3 | dry/wet of the allpass pair |
| Region size | presets 16/32/64/128 (square), free W×H by corner drag or Shift-drag | 32×32 | sets pitch |
| Region centre | 0..1 × 0..1 (grip or Alt-drag) | 0.5, 0.5 | position picks the material |
| Tempo / subdivision | see §1.7 | 120 / 4 | morph rate while running |

The Region frame exists only while audio is on (`app.ts:427-437`).

### 2.5 The ADRs

| ADR | Decision | Why | Status |
|---|---|---|---|
| 0001 | One master tempo (BPM + per-CA subdivision) for the visual and the sounding CA; replaces Speed; worklet's samples-per-generation `N = sr·60/(BPM·sub)` derived | shared tempo makes two instances intentional; eye/ear coherence | visual half built; sounding half removed by 0005 |
| 0002 | Region → raster-scan wavetable, alive +g / dead −g; **Region size = pitch**, **N = timbre morph**; at N ≈ scan length the CA rewrites the table mid-scan → read/write race "intrinsically" | only the raster scan makes the pattern itself the waveform; rejected (a) one sample per generation (pattern inaudible) and (c) column-as-frame hybrid | wavetable + pitch stand; morph-by-N retired (0005) |
| 0003 | Capture bound to Run/Pause: running = live mirror, **paused = autonomous audio-rate CA**, Step = re-seed | 3 controls collapse into 2; "freeze the image, the sound lives on" | autonomous half superseded by 0005 |
| 0004 | Audio/tempo state in the one atom; tempo grid never resets | rate is performed, not simulated | built |
| 0005 | **Paused is a frozen drone; no CA in the worklet** | the sounding-subdivision knob was only audible after pausing ("read as broken"); keepers were believed to settle into a standing tone anyway; a drone is what the metaphor wanted | built. **Lost:** "the rule becomes the oscillator"; may return as the parked **L2 mode** |

Commit `4fa6215` ("Design change mid-build") shows the autonomous CA was cut during the first build;
there is no commit in which a CA ran in the worklet. [code, git log]

### 2.6 Weaknesses

Named by the author: static periods = "a standing harmonic tone instead of glitch", so an MVP with
only the wavetable "would be a pretty disappointment" (`audio-synthesis.md` §3); loudness accidents of
binary full-scale tables; DC of mostly-alive Regions; table updates on the visual clock carry rAF
jitter, "noise you cannot shape" (§1, §4). The README warns of loud transients (`README.md:5-6`).

Found in the code [code + hypothesis on audibility]:
- The table is overwritten in one go at an arbitrary read phase, once per generation → a step
  discontinuity at the generation rate (≈ 8 clicks/s by default), plus the rAF/message jitter.
- Resizing resets the read index → click; Audio off closes the context without a fade (`engine.ts:93-100`).
- `alloc()` allocates a `Float32Array` on the audio thread when the length changes.
- The DC of a mostly-alive table is removed only by a 20 Hz one-pole: a 128×128 table (2.9 Hz loop)
  is mostly sub-audio steps that the HPF turns into exponential decays — clicks, not a tone.
- The README (and main's) still says "two coupled instances share one master tempo" and "rule and
  tempo are always live", both from before ADR 0005 (`README.md:24-25, 105-106`).

On the "static" risk [measured, §1.8]: at the cell level the keepers do **not** settle within 1500–3000
generations on 600²; a 32×32 Region keeps changing about a third of its cells per generation. Whether
the raster-scanned *spectrum* is nevertheless steady (lattices that shift but keep their period) is
[open]; it was never listened to in a measured way.

---

## 3. Ideas already on the table

Built = in the PoC; Designed = written down, not built; Rejected = with the author's reason.

| # | Idea | Status | Pointer |
|---|---|---|---|
| I1 | Region raster-scan wavetable, alive +g / dead −g, size = pitch | built | `audio-synthesis.md` §2A, ADR 0002 |
| I2 | **Read/write race** ("aliasing mode"): write phasor W, read phasor R ≠ W on a ring buffer; **drift W/R** is the main performance control, very fine around 1.0 | designed, called MVP-essential, never built | §2B, §3 ("B belongs in the MVP"), §5 |
| I3 | **Audio-clock CA**: own CA instance stepped every N samples; N ≥ 2048 slow morphs, **N 64–256 "the CA is the oscillator, the rule becomes audible"** | designed, cut mid-build | §2C, ADR 0001-0003, 0005 |
| I4 | **Event layer** ("Ikeda layer"): births → 1-sample clicks, live density → gate/amplitude of a sub sine, edge density → noise share; the silence↔burst dynamics a wavetable lacks | designed (phase 3) | §2D, §6 |
| I5 | **L2 hybrid**: audio CA self-steps while the visual runs, re-synced periodically | parked | ADR 0003 last ¶, ADR 0005 "Lost" |
| I6 | Capture as the interaction model: "moments of congruence" between a visual and a sounding instance | designed | §4 "Clock domains" |
| I7 | Second Region = second voice, hard-panned; "headroom for polyphony (multiple regions)" | designed | §4 budget, §6 phase 3 |
| I8 | Own audio rule pool: "the visual filter is not an audio filter" — flood = noise bed, bands = strong periodicity | open question; CONTEXT resolves "no" for the PoC (rule, seed, hand-drawing and age shape the sound) | §7, `CONTEXT.md:87` |
| I9 | Playback Rate ±3 octaves around 1× | replaced by BPM + subdivision | §5, ADR 0001 |
| I10 | Resonant **saturating filter** (SVF with tanh/foldback in the feedback, self-oscillating; Faust `oberheim` as reference), foldback, bitcrush; aliasing cultivated, oversampling only where clean tones are wanted | recommended, not built | `audio-libraries.md` §2, §3, §5, Recommendation |
| I11 | Plate reverb (Dattorro) as the one off-the-shelf effect | recommended | `audio-libraries.md` §1 |
| I12 | WAV recording / A/V clip export | designed | §6 phase 3; `audio-connectivity-export.md` §3-4 |
| I13 | MIDI clock out/in, tap tempo (Link impossible in a browser) | recommended for web | `audio-connectivity-export.md` §1-2 |
| I14 | CV/gate outs from births, density, edge density; clock in to advance generations; CV in for rule/seed | "design space" for VCV | `native-port-feasibility-m4l-vcv.md` §C |
| I15 | Waveform strip of the sounding table: show the coupling, not just assert it (tonemata lesson) | built (248×44, 15 Hz) | §5, `processor.js:211-220` |
| I16 | Auto re-seed by patch entropy; varied spacing per patch; spacing as a live parameter | built / branches | §1.4 |
| I17 | Scanline treatments (line drop every P-th row/column, temporal interlace showing activity) | branch POC | `5f8a36c` |
| I18 | Extend keeper pool to 16 (bands as own style); post-step colouring | open | `CONTEXT.md:191-194` |
| R1 | FFT mappings (Region as spectrum + iFFT) | rejected: "washed out, contradicts the hard binary aesthetic" | §2 "Rejected" |
| R2 | MIDI/note mappings | rejected: "wrong genre" | §2 "Rejected" |
| R3 | Per-generation reduction to one sample; column-as-frame hybrid | rejected (pattern inaudible) — (a) kept as material for I4 | ADR 0002 |

References named by the author (`audio-synthesis.md` §1): **tonemata** (kentaro.tools; 1-D CA rules
write wavetables, granular engine "coupled at the sample level to the CA clock", display tracks the
table), YouTube `azmCM3vBBAQ` "cellular automata with audio clock precision" (only its description was
read), **Reaktor UL "Aliasing Synth"** (D. Pank; the basis of this workbench's `aliasing` device), and
the Ikeda / Raster-Noton vocabulary (sine at the edges of hearing, clicks, noise bursts, binary gating,
real silence, hard stereo). The author's central claim: all three references work entirely in the
audio-clock domain and none copies visual frames into audio — which the PoC then did anyway.

---

## 4. The existing M4L/VCV feasibility note

`docs/research/native-port-feasibility-m4l-vcv.md` (2026-07-23), its claims and their standing here:

| Claim (with its source) | Standing |
|---|---|
| Portable core = integer kernel (~80 lines) + per-sample DSP (~50 lines); rendering, UI, reactive state and worklet glue are shell (§A) | holds [code] |
| M4L via **RNBO** is "the lowest-effort Max/M4L route"; `codebox~` handles the CA with `data` buffers, `@state`, loops (RNBO codebox reference, Using Buffers) (§B) | **outdated for this workbench**: the workbench chose gen~ + v8 (`AGENTS.md` Architecture); its RNBO note: in M4L `rnbo~` compiles on load unless exported, saving needs an RNBO licence, its patcher JSON is the least LLM-friendly (`docs/research/notes/max-port-targets-gen-rnbo-2026-11-24.md`, summary) |
| gen~ "has the same array-handling story as RNBO codebox with less scripting ergonomics" (§B, no source) | [hypothesis, likely wrong] GenExpr has loops, functions that take `Data` as arguments, `peek`/`poke` (`.claude/rules/gen.md`); the RNBO limit "no buffer as function argument" (forum) does not apply to gen~ |
| Buffers cannot be resized at runtime → allocate the 600² maximum, walk a W×H sub-rectangle (codebox reference) | holds in kind for gen~ `Data` (fixed size); a `buffer~` can be resized from Max. Memory: `Data` is 64-bit → 2.9 MB per 600² grid, two for the double buffer |
| A full 600² step is "millisecond-scale" and cannot run in one audio vector; only small windows can be the audio-clock oscillator (from `audio-synthesis.md` §2C) | consistent: 1.08 ms per 600² generation in JS [measured: ca_stats]; gen~ cost [open] |
| "Every export round-trips through the Cloud Compiler" | true for RNBO exports; not needed for `rnbo~` inside Max/Live — irrelevant if gen~ is used |
| Single-file / `file://` constraint kills RNBO web export | true but irrelevant for M4L |
| VCV: C++ kernel trivial, NanoVG grid needs a cached framebuffer; CV/gate outputs are the platform-native angle (VCV manual, API docs) | plausible, unverified here; the CV/gate idea (I14) transfers to M4L as audio-rate trigger outputs or MIDI |
| De-risking prototype: step the CA in a fixed-size buffer over a variable W×H sub-rectangle, at audio rate | still the right first prototype — in gen~ instead of RNBO |

---

## 5. What is portable

### 5.1 Map

| Part | gen~ (GenExpr, audio thread) | v8 (TypeScript, low-priority thread) | Web-only, drop or redo |
|---|---|---|---|
| CA kernel (rule, 8-sum, clamp/wrap index maps) | yes: `Data` grid(s), integer index math; incremental update spread over samples | yes: a near-verbatim port of `ca.ts` minus `@thi.ng/pixel` | — |
| Seeding (`populate`, stripes), clear | yes (formula per cell) or written from JS | yes | — |
| Drawing/erasing, Region drag/resize | — | yes: `v8ui` with `onclick`/`ondrag` modifiers; writes cells into a `buffer~` shared with gen~ | pointer gestures, DOM handles |
| Raster scan → table, read phasor, DC blocker, tanh, gain ramp, width offset, allpass diffuser | yes, all elementary | — | DynamicsCompressor limiter (use a gen~ safety stage per `gen.md`; Live's limiter after the device) |
| Entropy scan / auto re-seed (every 30 generations, 2×2 histograms) | possible but awkward | yes (cheap: ~360 k reads per scan on 600²) | — |
| Rule pool, randomize, reset, presets | — | yes | atom/rstream/rdom UI, HMR snapshot |
| Tempo | from Live's transport (`plugsync~`/`transport`) instead of the rAF accumulator | — | rAF clock, keyboard shortcuts (keys go to Live) |
| Rendering 3 colours | — | `v8ui`/MGraphics or Jitter; cost of a full-grid image per frame is [open] | canvas `putImageData` |
| Export, MIDI clock, Link | — | — | all of `audio-connectivity-export.md` (Live records and syncs) |

### 5.2 CPU budget [code count + measured: ca_stats + hypothesis]

Per cell and generation the kernel does about 20 primitive operations (10 loads: 8 neighbours,
reference, self; 7 adds; 2 compares/selects; 1 store). [code count]

| Grid / Region | Cells | Ops per generation | at 8 gen/s (PoC default) | at 750 gen/s (N = 64 @ 48 k) | JS time per generation (node) |
|---|---|---|---|---|---|
| 16² | 256 | 5 k | 41 k/s | 3.8 M/s | < 1 µs |
| 32² | 1 024 | 20 k | 164 k/s | 15 M/s | 3 µs |
| 64² | 4 096 | 82 k | 655 k/s | 61 M/s | 13 µs |
| 128² | 16 384 | 328 k | 2.6 M/s | 246 M/s | 54 µs |
| 256² | 65 536 | 1.3 M | 10 M/s | 983 M/s | 0.25 ms |
| 600² | 360 000 | 7.2 M | 58 M/s | 5.4 G/s (out of reach) | 1.08 ms |

- One 64-sample vector at 48 kHz lasts 1.33 ms; a 600² generation in one go would take most of it
  even at JS speed. In gen~ the per-cell cost of `peek`/`poke` on `Data` is [open]; measure before
  choosing grid sizes.
- A useful invariant [hypothesis]: **one generation per table period** (N = W·H) means one cell
  update per output sample, whatever the Region size — ~48 k cell updates/s, about 1 M ops/s. An
  incremental, raster-order update can then share its pointer with the read phasor.
- v8 can carry a large visual CA at visual rates (600² at 8 gen/s ≈ 9 ms/s of one core in node),
  but v8 runs in the low-priority thread: generation timing from JS jitters, which is the very
  "uncontrolled noise" the author wanted out of the audio path.

### 5.3 Constraints the M4L shell adds [code + sourced in this repo]

- Live shows a device as a strip **169 px tall** (`reference/m4l.md:27`). A 600² grid at 1 px per cell
  does not fit in the device view; scaling it down folds the one-cell-period structures (§1.6). A
  ≤ ~160² cell grid at 1 px per cell, a pixel-doubled smaller grid, or a separate window are the
  options [hypothesis]; small grids need a scaled seed spacing (§1.8).
- No keyboard: `space`, `n`, `r`, `x`, `s`, `c`, `a` need buttons or parameters.
- `v8ui`/`jsui` paint in the low-priority thread; tg measured display cost in this repo
  (`devices/tg/docs/display-cost.md`). Ableton's own pixel-field device uses `jit.pwindow`
  (`docs/research/notes/m4l-array-editors-and-displays-2026-11-30.md` §15).

---

## 6. Character — what the device should keep [hypothesis: my judgement]

1. **Binary material, heard raw.** Cells become ±full-scale samples, not notes or spectra. The author
   rejected FFT and note mappings for that reason; "data as sound material", Ikeda/Raster-Noton.
2. **One rule, directional.** A copy-and-invert rule with a reference direction and a survival
   threshold; the eight diagonal keepers as the palette, the rejected floods and bands as candidate
   sonic material (I8). The direction of travel is visible and should be audible (raster-scan order
   versus travel direction).
3. **Lattice versus noise.** A seeded lattice of rails decays into noise fronts; re-seeding brings
   order back. Order ↔ entropy is the arc of the piece and a natural macro for sound (pitched combs
   from lattices, noise from fronts, near-silence from blue floods after DC blocking).
4. **The window chooses.** Where and how large the Region is decides pitch and material; moving it is
   playing. A square window on the CA with a visible frame is already the PoC's centre.
5. **Three colours, exact.** Pure blue, black frontier, white dead, hard pixels, no smoothing.
   Black is a state, not shading.
6. **Image and sound from one process, visibly coupled** (tonemata lesson, wave strip), with the
   author's own unresolved wish to move the sounding CA onto the audio clock (I3/I5) — the PoC's main
   unmet intention.
7. **Hand intervention**: erase strokes, re-seed, randomize-the-rule-but-keep-the-grid ("age" as a
   fourth axis of the material, `CONTEXT.md:87`).

---

## 7. Points for the user [open]

- **Licence**: the source and the artwork images are CC BY-NC-SA 4.0; this repo is MIT. As the author
  you can relicense, but copied code or images need that decision before they enter git.
- Is bit-exactness to the sketch (default ↖6, mixed edges, pre-step colouring) a requirement for the
  device, or only a reference? The web project treats it as an invariant.
- Is the 600² grid part of the identity, or is a smaller grid acceptable if it keeps the look (§1.8)?
- The PoC's rejection of note mappings (R2) against an M4L instrument that may want MIDI pitch: is the
  device an instrument, a noise source, or a trigger generator for other devices (the brief names all
  three)?
