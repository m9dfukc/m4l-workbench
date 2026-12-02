# automaton — display probe (2026-12-02)

What does it cost to show the 160 × 160 automaton at 1 px per cell, redrawn up to 30 times a second? This
probe measures that in standalone Max, without sound, for four ways of drawing the picture. It also checks
the gen~ engine against the Python model, and a painted value row for the radical face. It runs only after
the lead has asked the user (AGENTS.md, "Exception, standalone Max for unattended tests"; G26).

Evidence markers as in `AGENTS.md`. **[measured: rN]** = from `build/automata/display-probe/rN/`.

## 0. Status after four builds and three runs

| Run | What worked | What failed | Fixed in |
|---|---|---|---|
| r1 | the API check | nothing else: gen~ never reached its end trigger, Max posted nothing for 3.5 min | r2: display no longer waits for gen~ |
| r2 | painted rows; gen~ computed 64 generations | `buffer~ read` of the frame file never finished; gen~'s frames wrong (the seed was missing) | r3 |
| r3 | **all 28 display cells measured**, frames exact; painted rows again | gen~ check: the generation counter stayed at 0 | r4 (engine check only) |
| r4 (engine only, 22 s) | export check settled: 255 → 254 happens in `exportimage`; seed lines read back right | the seed block never took effect in any of four copies | r5 |
| r5 (engine only, 22 s) | all six fact boxes behaved as expected (§7) | in all four engine copies neither the seed block nor the step block took effect | r6 |
| r6 (engine only) + C++ export | the bisection and the exported C++ found the cause: a GenExpr rule (§7, "The rule") | renaming `seed` changed nothing | r7 |

**Verdict on the display path [measured: r3; §5]: draw the picture as an image, not as rectangles.** Use
candidate **(b2)**: a `v8ui` that turns the classes into pixel bytes and builds an `Image` from a Jitter
matrix. Cap it at **15 fps**. The `jit.pwindow` candidate (c) costs the same and is the fallback. Both
still need checking in Live (§6, §13).

**Engine: cause found in r6, fix to be confirmed in r7** (§7, "The rule"). The engine's `if` conditions were
bare variables that had first been set to a constant (`seed = 0;` … `if (seed)`). gen~ compiles such an
`if` with that constant, so it silently dropped the seed, step and publish blocks. The engine now writes
every condition as a comparison and gives these variables no constant first. Run r7 with `--engine-only`
(about 30 s).

## 1. Files (`devices/automata/test/display/`)

| File | What it is |
|---|---|
| `probe_engine.genexpr` | The automaton for the engine check: the user's rule, 160 × 160, a ring of 2 held alive cells (round 3b `fixA2`), one-shot stepping, three seed triggers, a sample counter and seed readbacks (§7) |
| `probe_engine_v0.gendsp` … `_v3.gendsp` | Generated from it, one per engine copy (the seed triggers set as Param defaults; gencheck `--write-gendsp`, Max 9.2.0) |
| `probe_fact_<name>.genexpr` / `.gendsp` | Six tiny gen~ boxes, one gen~ behaviour each (§7) |
| `ad_probe.js` | The controller (`v8`): runs the phases, the cells, the engine check and the dumps; computes the display frames with its own copy of the kernel |
| `ad_disp_runs.js` | Candidate (a), `v8ui`: one rectangle per horizontal run |
| `ad_disp_image.js` | Candidates (b1) and (b2), `v8ui`: an offscreen `Image` drawn 1:1 |
| `ad_disp_matrix.js` | Candidate (c), `v8`: a Jitter matrix for a `jit.pwindow` |
| `ad_paint_row.js` | The row painter (ES5) for the painted `live.numbox` / `live.text` (§9) |
| `make_display_probe.py` | Writes `display_probe.maxpat` and the four `.gendsp`. Without arguments it rewrites the reference copy here; `--engine-only` for short runs |
| `display_probe.maxpat` | The reference copy of the test patch (parsed by `tools/check.sh`); the runner opens a fresh copy under `build/` |
| `run_display_probe.sh` | The runner (tg's `run_paintprof.sh`, adapted) |
| `cpu_sampler.py` | Samples Max's total CPU time every 0.25 s with `ps` |
| `summarize.py` | Max.log + cpu.tsv → `results.json`, `summary.md` |
| `check_frames.py` | Frame dumps and PNGs against the Python model, with a diagnosis for every frame that differs |
| `probe_model.py` | The Python model: seed lines, expected classes, line-by-line copies of both step modes, the engine's per-sample control flow, the "lost seed" start that reproduces r2 |
| `test_js_kernel.mjs` | Runs the controller's kernel copy in Node (used by `probe_model.py --self-test`) |

The JavaScript is hand-written test code, like tg's `paintprof` probe. It is not built from TypeScript and
never ships.

## 2. The automaton and the published frames

- **Rule:** `next = cur ? (sum >= surv || ref) : !ref`, as in the proto models; NW6 here. The two outer
  rings are alive from the start and never change, so every inner cell has its 8 neighbours inside the
  field.
- **Seed:** round 3's jittered lattice `jit27` (numpy seed 1): 6 dead row lines and 6 dead column lines.
  The patch passes the line positions to the controller, which writes them into `buffer~ ad_seed`.
- **Published frames:** one float per cell holding a colour class: 0 white (dead), 1 black (alive with its
  left neighbour dead, or a ring cell), 2 blue (alive with its left neighbour alive). Slot k is frames
  `k·25600 …`; cell (x, y) is `k·25600 + y·160 + x`. With 3 slots this is the device's triple buffer.
- **Display frames:** generations 1000–1239. The run count grows with age: about 2300 runs at
  generation 0, 5000–6000 at 50–300, 6600–7400 from about 700 on (`probe_model.runs`). Round 3 T2 gives
  7300–9700, so this is a fair, busy case.
  - Since r3 the controller computes these frames with its own copy of the kernel (`caRun`).
  - That copy matches the model in Node (§11) and in Max (r3: both slot sums and two dumped frames
    exact).
  - It takes 0.3 s in Max [measured: r3].
- **The sample rate** was 44 100 Hz in every run (this machine's setting). Nothing assumes 48 kHz: the
  engine's clock uses `samplerate`. A 64-sample vector lasts 1451 µs at 44.1 kHz (1333 µs at 48 kHz).

## 3. The display candidates

Each candidate redraws only when a new generation has been published, at most at its frame-rate cap: it
polls the header on a `Task`. Each also draws the window overlay: a 1-px frame in orange `#ff5a00`, its
sides growing in from the corners with the exposure (G15). The window moves one cell per generation and the
exposure cycles every 2 s, so the overlay changes every frame and its cost is included.

| # | Box | Per new generation | API it rests on |
|---|---|---|---|
| (a) runs | `v8ui` 160 × 160 | white fill; one path + fill for the blue runs, one for the black runs; overlay as rectangles | `mgraphics` rectangles (tg, aliasing) |
| (b1) setpixel | `v8ui` 160 × 160 | `Image.setpixel` for the cells whose class changed; `paint` draws the image 1:1 + overlay | Max 9.2.1's example `Examples/javascript/v8-fft/v8-maxfft-spectrogram.js`; present in v8ui [measured: r1] |
| (b2) matrix | `v8ui` 160 × 160 | classes → ARGB bytes through a colour table; `JitterMatrix.copyarraytomatrix`; `Image.fromnamedmatrix`; draw 1:1 + overlay | `C74/help/max/v8.maxhelp` (TypedArray fast paths; also in Live's 9.1.5 help); present in v8ui [measured: r1] |
| (c) pwindow | `v8` → `jit.pwindow` 160 × 160 `@interp 0` | ARGB bytes + the overlay as pixels; `copyarraytomatrix`; `jit_matrix <name>` to the pwindow | `refpages/jit-ref/jit.pwindow.maxref.xml` |

All of them run on Max's main thread. In Live that is Live's interface thread
(`userguide/content/m4l/_m4l_overview.json`). Dropped: a pure Jitter chain (`jit.buffer~` …), `lcd`
(deprecated), OpenGL views (Push 3 risk), `matrixctrl` (about 10 000 messages per generation).

## 4. What a run does

| Phase | What | Fails when |
|---|---|---|
| boot | seed lines, buffer names (at load) | — |
| painter | the painted `live.numbox` (12.5 → 42.5) and `live.text` (Free → Sync); the painter posts what it drew | no `ad_paint` line |
| exportcheck (r4) | a 4 × 4 test picture through both export paths; the bytes read back right before `exportimage` | an exception |
| pubfill | the controller computes generations 1000–1239, writes them into `ad_pub`, checks two slot sums, dumps two frames | sums differ |
| cells | 27 cells with no DSP: per rate of 8, 32 and 64 gen/s one replay-only cell and each candidate at 15 and 30 fps; then (since r4) the idle cell. Each: 0.3 s settle, 3.5 s measured, 0.4 s gap | — |
| exports | slots 0 and 239 from each candidate as PNG, without overlay | `ad_export` failed |
| engine | four gen~ copies under the NonRealTime driver (`dsp setdriver`, 500 ms, `dsp start`); the controller polls their headers every 250 ms; stops when all reached generation 64 or after 20 s; dumps generations 0, 1, 2, 64 of each | a copy that does not reach 64 or whose ring cell reads dead |
| done | a phase summary; Max quits itself | — |

`--engine-only` runs only exportcheck and engine (about 30 s). **Measured per cell:**
- **Inside the scripts** (`ad_prof`): paints per second, skipped generations, read / build / paint time
  (mean, p95, max), and script ms per second (10 ms/s = 1 % of one core).
- **From outside** (`cpu_sampler.py`): Max's whole-process CPU. "Display CPU" = the cell minus the
  replay-only cell at the same rate; it includes work outside the scripts, such as the pwindow's drawing.

The clock in `v8`/`v8ui` is `Date.now()` (1 ms): `performance.now` is missing [measured: r1]. So
sub-millisecond times are means over many paints, and their p95 and max are coarse.

## 5. Results [measured: r3]

`build/automata/display-probe/r3/summary.md`. Standalone Max 9.2.1, DSP off, 44.1 kHz set. Replay-only
cells: 4.1 / 4.4 / 4.7 % at 8 / 32 / 64 gen/s.

| Candidate | gen/s | fps cap | paints/s | read ms | build ms | paint ms (mean / p95) | script ms/s | display CPU % |
|---|---|---|---|---|---|---|---|---|
| (a) runs | 8 | 15 | 7.7 | 0.67 | – | 12.6 / 16 | 102 | 12.0 |
| (a) runs | 32 | 15 | 14.8 | 0.90 | – | 13.8 / 15 | 217 | 25.1 |
| (a) runs | 64 | 30 | 30.0 | 0.66 | – | 9.5 / 11 | 304 | 32.9 |
| (b1) setpixel | 8 | 15 | 7.7 | 0.74 | 10.3 | 0.1 / 1 | 86 | 10.4 |
| (b1) setpixel | 64 | 15 | 14.9 | 0.96 | 10.6 | 0.2 / 1 | 175 | 21.1 |
| (b1) setpixel | 64 | 30 | 30.0 | 0.83 | 9.5 | 0.1 / 1 | 314 | 35.0 |
| **(b2) matrix** | 8 | 15 | 7.7 | 1.00 | 1.56 | 0.2 / 1 | 21 | **4.0** |
| **(b2) matrix** | 32 | 15 | 14.9 | 0.89 | 1.35 | 0.2 / 1 | 35 | **7.5** |
| **(b2) matrix** | 64 | 15 | 14.9 | 0.81 | 1.23 | 0.1 / 1 | 32 | **7.2** |
| (b2) matrix | 64 | 30 | 30.0 | 0.87 | 1.33 | 0.2 / 1 | 71 | 13.3 |
| **(c) pwindow** | 8 | 15 | 7.7 | 0.82 | 1.15 | 0.1 / 1 | 16 | **3.5** |
| **(c) pwindow** | 32 | 15 | 14.9 | 0.79 | 1.04 | 0.2 / 1 | 29 | **6.3** |
| **(c) pwindow** | 64 | 15 | 14.9 | 0.83 | 0.85 | 0.5 / 1 | 32 | **7.0** |
| (c) pwindow | 64 | 30 | 30.2 | 0.94 | 0.99 | 0.4 / 1 | 72 | 13.3 |

(All 24 candidate cells are in the summary; the table shows the telling ones. For (c), "paint" is the
hand-over to the pwindow.)

What the numbers say:
- **Rectangles are too slow, as expected.** (a) needs 9–14 ms per frame for about 7000 runs: 100–300
  ms/s, 12–33 % of a core.
- **`setpixel` is no better.** (b1) spends about 10 ms per frame in about 10 000 `setpixel` calls, since
  34–50 % of the cells change every generation.
- **Image from a matrix, or a pwindow, costs a fifth to a tenth as much.** (b2) and (c) need about
  2–2.5 ms per frame in the script: about 0.8 ms to read the slot (`Buffer.peek` of 25 600 frames) and
  1–1.5 ms to build. At 15 fps that is 30–35 ms/s and 6–7.5 % of a core for the whole process.
- **Frame rate is the lever:** 30 fps doubles (b2)/(c) to 13 % of a core.
- **Every candidate kept up:** paints per second equal min(gen/s, cap). Skipped generations are only those
  the cap leaves out on purpose.
- **Pictures:** all eight exported frames have every cell right and no blended pixel (§8).
- **The idle cell** (22.5 %) measured Max's own start-up, not the probe. It ran 2.8–4.8 s after the patch
  loaded, while Max was still finishing its start-up work ("maxdb update complete" falls inside the cell).
  Since r4 it runs last.

**Verdict.**
- **Use (b2) at a 15 fps cap.** It costs about 7 % of a core in standalone Max at 32–64 gen/s and about
  4 % at 8 gen/s.
- **Why (b2) over (c), at equal cost:** one `v8ui` can also draw the window overlay as vector graphics
  and take the window's mouse gestures. It needs no Jitter in Live's interface thread and no
  Push-standalone question.
- **(c) is the fallback** if `v8ui` turns out to blur at Live's zoom levels and the pwindow doesn't.
- **Next cut, if Live needs one:** about a third of (b2)'s time is reading the slot as 25 600 floats.
  Publishing packed cells (several per float) would cut that [hypothesis].
- **Against the proposed bar** (≤ 2 ms per frame and ≤ 30 ms/s at 64 gen/s): (b2) at 15 fps is just
  over (2.1 ms, 32 ms/s); 30 fps is clearly over (71 ms/s).

## 6. Standalone versus Live, in numbers

tg's precedent [measured: `devices/tg/docs/display-cost.md`, tg live-test Round 2]: tg's two displays spent
55 ms/s in their scripts in standalone Max (about 5.5 % of a core). In Live, with the displays in view, they
cost about **18 points** of a core: **about 3.3× the script time**.

Applied to (b2) at 15 fps and 64 gen/s [hypothesis]:
- 32 ms/s in the script → **about 10–11 points** in Live by tg's factor;
- or up to about 24 points if Live multiplies the whole display CPU (7.2 %) instead;
- either way about tg's two displays together;
- at 30 fps, twice that.

Only a run in Live decides (§13).

## 7. The engine check: what went wrong and what r4 tests

**r2 [measured: r2]: gen~ stepped an empty field.**
- gen~ computed 64 generations, but its frames differed from the model in 11 535–16 100 of 25 600 cells.
- A model started from **all zeros** (ring included, while the ring is still drawn black) reproduces all
  five dumps with **0 differing cells**. No other start comes close: the real seed, all alive, rows or
  columns only, dead with a live ring, transposed or flipped copies.
- So the step is right, bit for bit: same-sample `poke`/`peek`, the one-shot loop, indexing, channels and
  colour classes all hold. But the seed's values were not in the `Data` when the first generation was
  computed.

**r3 [measured: r3]: the seed's writes are never visible.**
- r3 added a sentinel: reseed whenever ring cell 0 reads dead.
- In both tries the generation counter stayed at 0 while Max ran at **100 % CPU** for 10 s. That is a full
  seed (25 600 cells) on every sample: the cell read dead **on every sample, even right after a seed**.
- So the loss is not a one-time event; a DSP restart, as guessed after r2, would have been repaired by one
  reseed.
- DSP still switched on, off and on at the start even with the driver change sent separately, so that
  switching is not the cause either.

**Remaining explanations [hypothesis]:**
- **H1:** the seed's `poke(g, v, i, 0, 0)` / `poke(g, v, i, 1, 0)`, with **literal** channel numbers, do
  not write where `peek(g, i, cur)` reads. The step's pokes use a variable channel (`w`) and work.
- **H2:** the seed loop does not run at all (compiled away).
- **H3:** something about writing 25 600 cells in one sample on the first sample.

**r4 [measured: r4]: the seed block never ran.**
- In all four copies (four ways of writing the seed): 0 seeds, 0 seed-loop iterations, readbacks never
  written. Ring cell 0 read dead on every sample. Copies 0–2 ran to generation 64 from an empty field
  (the lost-seed model matches generations 1, 2 and 64 exactly). Copy 3 (spread stepping) never finished
  a generation.
- The seed lines reached `ad_seed` correctly (`ad_seedcheck` ok). No Max console errors.
- **Exactly one sample** was not counted by the sentinel: the first one, where `started` read 0. So on
  that sample `seed` was true, yet nothing inside `if (seed) { … }` took effect, not even the counter
  `nseed = nseed + 1`.
- That rules out the "literal channel" and "loop too big" ideas (H1, H3): the block never got that far.
- **What the failing blocks share:** the seed block is true on **the first sample only**. The blocks that
  work (the step at each tick, the publish loop) are true on many samples. r4's spread block (true on
  every sample) failed too, but it has an `if` nested inside it. Which gen~ behaviour is behind this
  cannot be settled on paper.

**r5: four seed triggers and six fact boxes.** The engine copies differ only in how the seed is
triggered:

| Copy | Seed trigger |
|---|---|
| 0 | the `History` flag `started` reads 0 (the first sample; r2–r4's trigger) |
| 1 | a sample counter computed at run time equals 1 |
| 2 | a request counter `seedreq` changes; sent by message 0.5 s after DSP is on |
| 3 | all three |

- The seed block now has exactly the shape of the step block that works: plain assignments, then a
  for-for loop with pokes into channels taken from variables. No nested `if`.
- Spread stepping is **dropped**: it never finished a generation in r4, it is not needed in a NonRealTime
  run, and its purpose (the real-time peak) can only be judged in Live.
- The sentinel only counts. A working copy counts exactly 1 (sample 1, checked before the seed is
  written).

The fact boxes (`probe_fact_<name>.genexpr`, each with its own buffer `ad_f<k>`; frame 0 = a sample
counter as positive control):

| Fact | Question |
|---|---|
| 1 history | what a `History` written only with the constant 1 reads on samples 1–4; the same for one written with a run-time value |
| 2 firstblock | does a block true on sample 1 only take effect, with a History condition and with a run-time counter condition; does its for loop write a `Data`; a block true on samples 1–64 for comparison |
| 3 param | a `Param` set by message before `dsp start` (7) and after (9): its value on samples 1, 2, 64 and at the end |
| 4 elapsed | `elapsed` on samples 1–4 |
| 5 request | a counter `Param` as a trigger: fires on `req 1`, not on a repeated `req 1`, again on `req 2` (expected 2) |
| 6 nested | an `if` nested inside a block that is true on every sample (r4's spread block shape), and an if / else-if / else inside it |

**r5 [measured: r5]: gen~ is fine; the engine text is not.**
- All six fact boxes behaved as expected:
  - a `History` reads 0, 1, 1, 1 on its first samples;
  - a block true on sample 1 only runs once, and its loop writes a `Data`;
  - a `Param` sent by message after `dsp start` reads 9 from sample 1;
  - `elapsed` reads 0, 1, 2, 3;
  - a counter `Param` fired twice for `req 1, 1, 2`, as a trigger should;
  - an `if` nested inside an always-true block runs.
- But in all four engine copies **neither** the seed block **nor** the step block took effect: generation 0,
  0 seeds, 0 seed-loop iterations, readbacks never written, the ring dead on every sample (93 831 168
  samples), no Max console error. In r4 the step still ran to generation 64.

**One name explains r4 and r5 together [hypothesis].** Both blocks depend on a variable named `seed`:
- `if (seed) { … }`, and `tick = ctick && (seed < 0.5) && …`.
- In r4 the step ran (`seed < 0.5` true on every sample) although sample 1 must have given `seed` = 1:
  the sentinel shows `started` read 0 there.
- In r5 the step is dead (`seed < 0.5` false) and yet `if (seed)` never runs.
- No ordinary 0 / 1 value can behave like that. The fact boxes rule out the gen~ behaviours around it.
- gencheck's list of operator names (taken from the Max installation) does not flag `seed`, so if the name
  is the cause, it is something hidden in gen~ or in the C++ it generates.

**r6: settle it in one run.**
- **Engine copies:** copy 0 is r5's engine unchanged; copies 1–3 are the same text with `seed` renamed to
  `doseed`:

| Copy | Text | Seed trigger |
|---|---|---|
| 0 | r5 as it is | all three |
| 1 | `seed` → `doseed` | all three |
| 2 | `seed` → `doseed` | sample counter only |
| 3 | `seed` → `doseed` | request message only |

- **Bisection boxes** (`probe_bis_<name>.genexpr`, each with its own buffer `ad_b<k>`). Each adds one thing
  to the one before; the first that fails is the cause:

| Box | Adds |
|---|---|
| b1 | fact 2's working box: a block on sample 1 only, a 64-cell loop into a `Data` |
| b2 | the engine's field: `Data (25600, 2)`, a 160 × 160 loop, literal channels |
| b3 | channels taken from variables (`cur` from a `History`) |
| b4 | the seed lines read from `buffer~ ad_seed` inside the loop, the ring, the cell value |
| b5 | the r5 trigger in a variable named `seed` |
| b5n | b5 with the variable named `doseed` |
| s1 | the engine's clock and a 156 × 156 step loop in `if (tick)` |
| s2 | `tick = ctick && (seed < 0.5)`, with `seed` the r5 expression |
| s2n | s2 with the variable named `doseed` |

- **Reading it:** if b5 and s2 fail while b5n and s2n work, and copies 1–3 pass while copy 0 fails, the
  name is the cause. If an earlier box fails, that box names the cause instead.
- **The C++ export** (`tools/gen-export.sh`, which starts standalone Max, so the lead runs it). It exports
  copy 0 with its three Buffers turned into `Data`, since the exporter refuses Buffers. The code reads
  directly whether gen~ compiled the seed block, what it made of `seed`, and whether a loop bound was
  folded to 0:

```
GENDSP_FILE=devices/automata/test/display/probe_engine_export.gendsp tools/gen-export.sh automata probe_engine_export
```

  Output: `build/automata/export/cpp/probe_engine_export.cpp` (and `.h`). `gen-export.sh` got one optional
  setting, `GENDSP_FILE`, so it can export a test patcher; nothing else changed.

**r6 [measured: r6]: not the name.**
- Renaming `seed` to `doseed` changed nothing: all four copies again stayed at generation 0, with 0 seeds.
- The bisection boxes:
  - b1–b4 each ran once, wrote 25 600 cells and read back 1. So the whole seed block body works: the field
    size, the variable channels, the seed lines from `buffer~ ad_seed`, the ring and the cell value.
  - b5 and b5n: **the block never ran**. They add `seed = 0;` at the top, later `seed = <expression>;`, then
    `if (seed)` (or the same with `doseed`).
  - s1, s2, s2n: **the block never ran**. They use `tick = 0;` at the top, later `tick = …;`, then
    `if (tick)`.

**The exported C++ [measured: `build/automata/export/cpp/probe_engine_export.cpp`, engine copy 0].**
gen~ computes the condition values on every sample, but each of the three blocks tests a constant 0:

```
int tmp_seed_33 = ((((m_tstart_11 > ((t_sample)0.5)) && (started < ((t_sample)0.5))) || ...  // line 244
int tmp_ctick_37 = (tmp_gnew_36 >= ((int)1));                                                 // line 246
if (((int)0)) {          // line 249: the seed block, `if (seed)` in the GenExpr
if (((int)0)) {          // line 336: the step block, `if (tick)`
if (((int)0)) {          // line 438: the publish block, `if (pubnow)`
...
m_fresh1_h_29 = tmp_seed_33;   // line 569: the same `seed`, used as a value, is the real one
```

`tmp_seed_33` is computed but never tested. Each `if` uses the constant from the variable's first line
(`seed = 0;`, `tick = 0;`, `pubnow = 0;`). Max printed no message.

**This also explains r2–r5:**

| `if` condition in the engine text | Runs | Block ran? |
|---|---|---|
| `if (seed)`, after `seed = 0;` | r2, r4, r5, r6 | never |
| `if (tick)`, after `tick = 0;` | r5, r6; nested in r4's spread block | never |
| `if (pubnow)`, after `pubnow = 0;` | r5 | never (compiled to `if (((int)0))`) |
| `if ((spread < 0.5) && tick)` | r2, r4 | yes: the step ran |
| `if (pubnow && (...))` | r2, r4 | yes: the publish ran |
| `if (on)`, where `on` was never set to a constant (fact 6) | r5 | yes |
| `if (n < 1.5)` (fact 2, b1–b4) | r5, r6 | yes |

### The rule [measured: r6 + the exported C++]

> **A variable that is first set to a constant at the top (`seed = 0;`) and later set at the top level to a
> run-time value must not stand alone as an `if` condition.** gen~ compiles `if (seed)` with the first
> constant (here `if (((int)0))`) and drops the block silently: no console message, and gencheck passes.
> The same variable inside an expression (`(spread < 0.5) && tick`, `pubnow && (...)`) uses its current
> value.
>
> Do this instead:
> - give a variable that is only ever set at the top level no constant first;
> - write every condition as a comparison: `if (seed > 0.5)`.
>
> The gen-pitfalls advice "give every variable a value before the first block that assigns it" is meant for
> variables assigned *inside* blocks. Applied to variables that are only set at the top level, it is exactly
> what triggers this. r7 tests whether either fix alone is enough.

Measured on standalone Max 9.2.1 (both the exporter and the runs). On Live's 9.1.5 it is [open]. It goes
into `.claude/rules/gen.md` once r7 confirms it.

**The device's engine sketch has the same pattern** (`devices/automata/gen/automata_sketch.genexpr`; not
changed here):
- `if (seed)` at line 348, with `seed = 0;` at line 174;
- `if (tick)` at line 373 (`tick = 0;` at 168);
- `if (born)` at line 454 (219);
- `if (recalc)` at line 504 (241).

As written, its seed, its step, its strikes and its bank coefficients would be dropped the same way.

**r7: confirm the fix, and find out which half is needed.**

| Copy | Engine | Seed trigger |
|---|---|---|
| 0 | fixed: no constant first for `seed`, `tick`, `ctick`, `gnew`, `inc`, `pubnow`; every `if` a comparison | all three |
| 1 | fixed | sample counter only |
| 2 | fixed | request message only |
| 3 | fixed, but the constants first put back (comparisons kept) | all three |

| Box | Tests |
|---|---|
| b4 | control: the seed block body under `if (n < 1.5)` (worked in r6) |
| b5 | negative control: `seed = 0;`, then `seed = <expression>;`, then `if (seed)` (never ran in r6) |
| b6 | b5 without `seed = 0;` first, still a bare `if (seed)` |
| b7 | b5 with `seed = 0;` first, but `if (seed > 0.5)` |
| s1 | negative control: `tick = 0;`, then `tick = ctick;`, then `if (tick)` |
| s3 | s1 without `tick = 0;` first |
| s4 | s1 with `tick = 0;` first, but `if (tick > 0.5)` |

- The generator now refuses to write an engine copy that has a bare `if (v)` on a variable first set to a
  constant (`bare_ifs_on_constants`). Run on r5's engine text, it finds exactly the three dropped `if`s.
- The six fact boxes stay in the run.
- To check the fix in the code as well: export the fixed copy 0 with the same command and look for the three
  `if (((int)0))` lines. They should be gone.

**Pass criterion (r5–r7):** at least one copy gives generations 0, 1, 2, 60 and 64 bit-exact against
the model, and the boxes explain why the others did not. `summary.md` shows one row per copy, one line per
fact and the bisection table.

### Who should write a whole field: gen~ or v8 (for the device)

Seeding, Reseed and restoring a saved state (G19) all write a whole field from outside the step,
whatever the bug turns out to be. Two ways:

| | **gen~ copies from a staging buffer on request** | **v8 writes the grid buffer while the automaton is held** |
|---|---|---|
| How | v8 writes the new field into `buffer~ ---castage` (25 600 values, one `Buffer.poke`), then bumps a counter `Param` (`loadreq`). At its next tick gen~ copies staging into its field, in one sample | v8 sets Hold, waits until gen~ says it has stopped, writes the field buffer gen~ steps, releases Hold |
| Needs | a staging buffer; the counter trigger (fact 5: it fires once per change [measured: r5]); a copy loop like the seed loop | the field in a `buffer~`, not a `Data`; a two-way handshake between the interface thread and the audio thread; gen~ must also rebuild its own state (current channel, published classes) after the write |
| Timing | sample-exact, on the generation grid, the same in Freeze/Export | whenever the interface thread gets to it; a read during the write tears a generation |
| Risk | one copy of 25 600 cells in one sample (less than one step) | a race in two threads; Hold visible in the sound |

**Recommendation [hypothesis]: gen~ owns the field, v8 owns the staging content.** v8 builds the field
(a seed number → lattice, with the kernel copy that already matches the model: `caSeed`; or a saved state
read from the Set's Blob), writes it into staging, then sends the request. gen~ swaps it in atomically.
The same path serves Reseed, preset recall and restoring the Set. The engine's own first-sample seed then
becomes just "copy staging on the first sample", which this probe has yet to prove (r6).

`check_frames.py` names r2's failure automatically ("lost-seed start: 0 cells differ → THE SEED WAS LOST").
For any differing dump it also reports the best-matching model generation, shifts, orientations, where the
wrong cells are, and an 8 × 8 corner.

## 8. Exported colours: 255 comes out as 254 [measured: r3]

- **What the PNGs hold:** every exported frame contains exactly three colours: (254, 254, 254), (0, 0, 0)
  and (0, 0, 254). No pixel is blended, and every cell has the right class.
- **The painter's grey too:** its #363636 (54) came out as 53. The rule fits `(x · 255) >> 8`: what an
  alpha premultiply by 255 with a shift by 8 gives. It leaves 0 unchanged.
- **Where it happens:** in `exportimage` (proven in r4, see below). All four paths show it, including (c), whose
  matrix bytes the script set to exactly 255 from a `Uint8Array`. The colour tables are not the cause:
  (c) and (b2) use bytes 255; (a) and (b1) use 1.0.
- **Settled in r4 [measured: r4]:** the matrix bytes read back right before `exportimage` are exactly
  255 and 54; the PNGs hold 254 and 53. So `exportimage` makes the change.
- **On screen:** not measurable here. The pwindow is handed 255 bytes, and the screen never goes through
  `exportimage`.
- **`check_frames.py` since r4** sorts pixels into "exact palette", "within 1" and "blended"; it passes
  when nothing is blended and every cell is right. r3's frames: 0 blended, 0 wrong cells, about 79 %
  "within 1" (the white and blue cells).

## 9. The painted value row [measured: r2, r3]

**Question** (design-system-radical.md §8.2): does `live.numbox` take a `jspainterfile` that draws the whole
row, label left and value right-aligned?

**Sources:**
- `jspainterfile` is not in the refpages of `live.numbox`, `live.text`, `live.dial` or `live.slider` (9.2.1
  and Live's 9.1.5).
- It is a common box attribute: `refpages/max-ref/jbox.maxref.xml`, both versions. The user guide
  `custom_ui_objects.json` adds `paint()`, `box.getvalueof()`, `box.getattr` and `mgraphics.parentpaint()`.
- **This workbench already ships painted `live.numbox` boxes in Live:** `tg.amxd` has 37
  (`tg_paint_number.js`; tg 0.1.0-beta.1).

**For the lead to carry over:** design-system-radical.md §8.2 ("never `live.numbox`") is out of date.

**Measured in r2 and r3, both runs identical:**
- **Painter called:** on both boxes, on the legacy engine ("spidermonkey").
- **Box size:** `mgraphics.size` is 112 × **15** for `live.numbox` and 112 × 16 for `live.text`, both
  saved as 112 × 16. So `live.numbox` keeps Live's 15-px height, which fits the grid's "15 + 1".
- **What it reads:** the value (12.5 → 42.5; 0 → 1) and the short name ("Rate", "Clock"). It repaints
  when the value changes.
- **Text widths at 9.5 pt:** "42.5" 19.7 px, "Free" 18.7 px, "Sync" 20.3 px.
- **Exports:** `paint_live_numbox.png` and `paint_live_text.png`. By eye: the label on the left, the value
  ending on the value edge (x 80), the word at x 88. This is an offscreen 1× drawing, with the export's −1
  shift (§8).

**What remains for Live** (the user, by hand):
- dragging, Shift-drag, Delete / double-click to default;
- typing: does Live draw its own entry over the painter;
- the focus look and map-mode highlighting;
- the Info View text;
- crisp text and the same baseline as Live's own text at 100–200 % zoom;
- hover.

## 10. How to run it

The lead asks the user first: is a Max with unsaved work open? The runner refuses to start while Max is
running. Run from the repo root, **outside the sandbox**, with `uv` on the PATH.

```
devices/automata/test/display/run_display_probe.sh r7 --engine-only    # about 30 s: export check, engine copies, facts, bisection
devices/automata/test/display/run_display_probe.sh r7                  # everything, about 2.5 min
```

**What it does to the user's Max** (as tg's runners):
- takes the repo's Max lock;
- moves Max's Crash-Recovery workspace files aside and puts them back afterwards;
- copies `audioprefs.txt` before the run and restores it if the run changed it;
- inside the patch: the driver is NonRealTime only during the engine check, then set back; the quit
  messages also stop DSP and set the driver back;
- Max quits itself (`max clean; max quit`) at 230 s at the latest; the runner gives up at 280 s;
- nothing is played; nothing of the user's is opened, written or saved.

**Output** in `build/automata/display-probe/<tag>/` (gitignored):
- `summary.md` (start here: phases, failures, the engine-copy table, the export check, Max's error lines,
  painted rows, the cell table);
- `results.json`, `frames.json`;
- `frame_*.png`, `paint_*.png`, `exportcheck_*.png`;
- raw `Max.log`, `cpu.tsv`, `run.log`.

## 11. Checked offline (no Max)

| Check | Result |
|---|---|
| gencheck `--strict`, 9.1.5 and 9.2.0: `probe_engine.genexpr`, the four r7 copies, the export variant, the six fact boxes and the seven bisection boxes | 0 errors, 0 warnings, 0 info (static, not compiled). gencheck does not catch the r6 rule; `bare_ifs_on_constants` in the generator does |
| `probe_model.py --self-test`: one-shot and spread step copies vs round3b `fixA2` | identical (generations 0–5, rules NW6, NE7, S8; spread with the end-of-generation catch-up: 0–3) |
| The engine's per-sample control flow (r5: a seed on sample 1, and with a second requested seed) at 44.1 kHz | generations 0–3 published as the model; the sentinel counts only sample 1 and cannot stall the stepping |
| The controller's kernel copy (Node, `test_js_kernel.mjs`) | identical to the model at generations 0, 1, 2, 64, 1000, 1239 (NW6, NE7) |
| `check_frames.py` on r2's log | names the lost seed for all five dumps |
| `check_frames.py` on r3's PNGs | 0 wrong cells, 0 blended, the 254 values counted as "within 1" |
| `node --check` (all `.js`, `.mjs`); the painter is ES5 | pass |
| `tools/check.sh automata` | OK; `display_probe.maxpat` parses (101 object lines) |
| Objects and box JSON | every object in the refpages of 9.2.1 and Live's 9.1.5; boxes from `m4l-boxref`, tg's measured paintprof boxes and `tg.amxd`'s painted `live.numbox` / `live.text` |

## 12. Assumptions

| # | Assumption | Status |
|---|---|---|
| P1 | With DSP off, standalone Max repaints `v8ui` boxes driven by a `Task` | **confirmed in r3** |
| P2 | Under NonRealTime, gen~ computes | **confirmed in r2 and r3** (r3: 100 % CPU in gen~); r1's silence stays unexplained |
| P3 | gen~ finishes a loop of about 25 000 cells in one sample | **confirmed in r2** (the step) |
| P4 | `@seedl/@pub/@head` bind the Buffers; JS channel 1 = gen~ channel 0 | `@pub`/`@head` confirmed in r2; the seed path is r4's question (§7) |
| P5 | `buffer~ read` loads a 24.6 MB float WAV | **failed in r2** (cause open); dropped |
| P5b | `Buffer.poke` of 25 600 values writes them unchanged; a 25 600-frame `Buffer.peek` costs under 1 ms | **confirmed in r3** (sums and dumps exact; read 0.66–1.0 ms) |
| P6, P7 | `Image(w, h)`, `setpixel`, `JitterMatrix`, `copyarraytomatrix`, `fromnamedmatrix`, `tonamedmatrix` in v8ui | **confirmed in r1 and r3** (used, frames exact) |
| P8 | 1:1 image drawing and integer rectangles produce no blended pixels | **confirmed in r3** (the image each path built; not the screen) |
| P9 | `exportimage` writes the PNG unchanged | **refuted in r3**, located in r4: `exportimage` turns 255 into 254 (§8) |
| P10 | `jit.pwindow @interp 0` shows the matrix 1:1 on the main thread | its cost is measured in r3; the screen not |
| P11 | `ps -o time=` gives Max's total CPU time | **confirmed** (r1–r3) |
| P12 | `performance.now()` is missing in `v8`/`v8ui` | **confirmed in r1** |
| P15–P17 | Painter called, sees value and short name; `route` passes the float | **confirmed in r2 and r3** |
| P14 | A `Param` set by message is seen from sample 1 | **confirmed in r5** (fact 3: a value sent after `dsp start` read from sample 1) |
| P18 | A block whose condition is true on the first sample only takes effect | **confirmed in general in r5** (fact 2); the engine's seed block still failed: r6 bisects |
| P19 | A counter `Param` works as a one-shot trigger (the engine sketch's S9) | **confirmed in r5** (fact 5: twice for `req 1, 1, 2`) |
| P20 | The variable name `seed` is ordinary in gen~ | **confirmed in r6** (the rename changed nothing) |
| P21 | A bare `if (v)` uses v's current value | **refuted in r6** when v was first set to a constant at the top: it is compiled as `if (<that constant>)` (the rule above); r7 confirms the fix |

## 13. The follow-up probe inside Live

- **A device** `display-probe.amxd` from Live's Max Instrument template, never shipped:
  - the engine with 3 slots on a real-time clock at 8/32/64 gen/s, once r4 has found a working seed;
  - candidate (b2) at 15 fps (and (c) for comparison), with the counter guard against torn reads;
  - the same `ad_prof` posts;
  - the painted rows.
- **With the Live harness on**, Claude can:
  - load it on the harness's empty Set and read the posts from `MaxPlugLib.log`;
  - sample Live's process with `ps` with the device in view and out of view (tg's live-test Round 2
    method);
  - count dropped and torn frames (C6).
  It cannot judge the picture.
- **The user checks:**
  - crispness at Live zoom 100/125/150/200 % on the Retina screen;
  - Live's bundled Max 9.1.5;
  - the audio-thread peak of the step on Live's CPU meter;
  - the painted rows by hand (§9).
