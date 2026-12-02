# M4L cellular automaton: where the CA runs, the square display, ROI readouts, recall (2026-12-01)

Date: 2026-12-01 · Scope: Live 12.4.16, Max 9.2.1 (development) / 9.1.5 (Live's bundled Max) ·
Device context: a planned instrument `automaton` (working name). The hero element is a square window
with a 2D cellular automaton (CA). Sound comes from a region of interest (ROI) or the whole grid, either
**raw** (cells read as audio) or as **triggers** exciting resonators. The second pillar is a grid of
presets that MIDI notes can recall. User facts (2026-12-01, via the lead): it is an **instrument on a
MIDI track that also runs without MIDI**; **MIDI notes should trigger the preset slots**; the device
**may be wide but need not be**.

**Evidence markers** as in `AGENTS.md`, plus **[user report]** (forum post, not confirmed by the
vendor). "[sourced: local …]" = Max 9.2.1 docs under `/Applications/Max.app/Contents/Resources/C74/docs/`;
the same refpages exist in Live's bundled 9.1.5 (`…/Ableton Live 12 Suite.app/Contents/App-Resources/Max/Max.app/…`,
checked for `gen`, `jit.conway`, `jit.buffer~`, `v8ui`, `buffer~ @samps`). "[gencheck]" = the vendored
gencheck passed the snippet for 9.1.5 and 9.2.0 with `--strict` (a static check, **not a compile**).
"[bench, not Max]" = a C or Node micro-benchmark on this machine (Apple M5, Apple clang 21, Node 26),
for orders of magnitude only. Nothing was run in Max or Live for this note.

Not repeated here (cited instead):
- `m4l-array-editors-and-displays-2026-11-30.md` (below: **arrays note**): gen~ → `---buffer~` →
  `v8ui` `Buffer.peek` in a `Task` (§3), undo per write path (§2.2), `live.grid`/`live.step`/multislider
  are Blob/Stored Only (§1.2), `scope~` and Jitter displays (§7), `lcd`/`jit.lcd` deprecated (§7.2).
- `m4l-custom-ui-and-sync-2026-11-24.md`: one `v8ui` face + twin `live.*` parameters (A3), `v8ui`
  mouse handlers `onclick`/`ondrag` (button 0 = gesture end).
- `m4l-gui-patterns-2026-11-25.md`: device widths (§11), Inspired by Nature's 169 × 169 square with a
  143 × 143 `jit.pwindow` (§1.5), crisp painter rules (§13).
- `m4l-presets-names-steps-2026-11-29.md` §1.5, §1.7: Blob storage in presets (hex JSON), `pattrstorage`
  in Parameter Mode.
- `max-port-targets-gen-rnbo-2026-11-24.md` Q1/Q2: gen~ vs RNBO; `rnbo~` in M4L compiles at load.
- `push-compatibility-2026-11-25.md`: nothing GUI-only reaches Push; gen~ works on Push 3 standalone;
  Jitter GL disabled there.
- `devices/tg/docs/display-cost.md`, `devices/tg/docs/live-test-2026-12-01.md`: the repo's only
  measured display and MIDI-timing numbers (used below).
- Preset-grid mechanics (slots, gestures, Live presets vs internal slots):
  `tonemata-and-preset-grids-2026-12-01.md` (written in parallel). §4 here adds only what the engine
  needs.

---

## Summary: the recommended architecture

1. **The CA lives in `gen~`, as the source of truth.** One gen~ steps the grid on a sample-accurate
   clock (a phasor from `plugphasor~`/`plugsync~` or free Hz), reads the ROI as audio and triggers, and
   recalls preset slots. Reasons, in order:
   - **Timing and determinism.** Generation changes land on exact samples and on Live's grid. tg's
     gen~ grid pulses land +1 sample after the beat in 15 of 15 periods [measured: tg live-test §2.4].
     A CA in `v8` or Jitter steps on wall-clock timers in Max's low-priority thread or Live's UI thread
     [sourced: §1.2, §1.3]. Then Live's offline render, Freeze and Export would not reproduce what was
     heard [hypothesis; the guidelines' Playback check, §5].
   - **Cost is small.** One Life generation (B3/S23, torus) on 64 × 64 cells costs 12–19 µs. That is
     0.5–0.7 % of a 128-sample block at 48 kHz, even when the whole generation is computed in one
     sample [bench, not Max: Appendix B]. Audio-rate stepping is affordable for small grids: 16 × 16
     every sample is about 8–12 % of a core.
   - **Language.** GenExpr has `for`, `while`, `break`, `continue` and `peek`/`poke` on `Data`/`Buffer`
     [sourced: local `userguide/content/gen/gen_genexpr.json` "Branching and Looping"]. Unlike RNBO
     codebox, a function may take a `Data` as an argument [sourced: gen-pitfalls R313]. Every kernel
     construct used here passes gencheck [gencheck: Appendix A].
2. **Grid size: engine maximum 64 × 64, default 32 × 32.** Generations go in a `buffer~ ---cagrid
   @samps 4096 4`: three generation channels (triple buffer) plus a header channel (newest channel,
   previous channel, generation counter, N). gen~ binds it as tg binds its buffers (`gen~ @gen tg
   @tgstate ---tgstate …` [code: `devices/tg/tg.amxd`]).
3. **The display reads the same `buffer~`.** A `v8ui` in a `Task` at 15–20 fps reads the header, then
   the newest channel with one block `peek`. It repaints only when the generation counter changed.
   This is tg's and aliasing's proven path [measured: tg `display-cost.md`; aliasing in use since v0.1].
   - Cells are drawn as integer-aligned rectangles merged into horizontal runs, one path and one fill.
   - Fallback if that costs too much: an offscreen `MGraphics` updated by the changed cells only, drawn
     with `image_surface_draw`. It works in 9.2.1's `v8ui` (0.08–0.17 ms per draw) [measured: tg
     `display-cost.md`]; on 9.1.5 it is **[open]**.
4. **The square: 160 × 160 px** (4–5 px margins in the 169-px face). That gives 32 cells at 5 px, 16 at
   10 px, 40 at 4 px and 80 at 2 px. 64 cells get 2 px (128 px used) or a 2.5-px blur. **Cell editing
   by mouse needs ≥ 4–5 px cells** [hypothesis]. So 32 × 32 is the editable default, and 64 × 64 is a
   "texture" size. §2 has the table.
5. **UI edits go to gen~ through an inbox `buffer~ ---caedit`.** gen~ applies and clears it at the next
   tick (snippet B). The UI never writes the grid that gen~ is computing.
6. **ROI readouts are all in gen~** (snippet C):
   - **raw:** a raster-scanned wavetable, linear between cells, crossfaded between generations over
     a few ms;
   - **triggers:** a strum across the ROI once per generation, one sample-accurate impulse per birth,
     thinned by a density control;
   - **control:** population, activity and centroid per generation, used inside gen~ as modulation.
7. **Preset recall happens in gen~ too** (snippet D). The slots' sound values sit in a third `buffer~`
   that `v8` writes whenever a slot is stored. A MIDI note sends one slot index, and gen~ switches every
   parameter in one sample, ramped, either at once or quantised to the next 1/4 or 1/16 of
   `plugphasor~`. The `live.*` parameters are **not** set per recall: that keeps Live's undo history
   clean (arrays note §2.2).
   - A message-rate note lands 1–2 vectors late: tg measured 152 and 168 samples, about 3.3 ms
     [measured: tg live-test §2.4].
   - `notein` → `sig~` → gen~ could be sample-accurate if Max for Live runs Scheduler in Audio
     Interrupt (SIAI). The docs say `sig~` is sample-accurate under SIAI [sourced]. That M4L always runs
     SIAI is [user report] **[open]**.
8. **Persistence.** Neither gen~ `Data` nor `buffer~` contents are saved with the Set [sourced].
   - Store the **seed** (the drawn or loaded start grid, 64 × 64 bits = 512 bytes) and the slot table
     in a Stored Only Blob (`dict` or `pattr`, the aliasing "Table" pattern).
   - Write it only on user actions, never per generation (undo flood).
   - On load, the CA restarts from the seed. The evolving state is not restorable without writing a
     Blob continuously; the device should not do that [hypothesis: design consequence].

**The 5 hardest constraints:**

1. **169 px.** A 160-px square holds ≤ 40 legible, editable cells per side. Everything else (preset
   grid, controls) goes beside it: total width about 400–600 px (§2.5).
2. **No reliable way to save the running CA state** without undo entries. Save seeds, not states (§4).
3. **MIDI-triggered recall timing** is ≥ 1 vector late on the message path [measured: tg]. Sample
   accuracy needs either the `sig~` path [open] or grid quantisation inside gen~.
4. **Display cost lives in Live's UI thread.** tg's two `v8ui` displays cost about 18 points of a core
   in view, invisible on Live's CPU meter [measured: tg live-test Round 2]. A CA view that repaints
   every generation must stay ≤ 15–20 fps and draw runs, not cells.
5. **An instrument cannot send MIDI to other tracks.** A track taps another track's MIDI "after any
   MIDI Effects, and just before the instrument" [sourced: Live 12 manual, Routing and I/O]. CA →
   MIDI would need a separate Max MIDI Effect device (§5).

---

## 1. Where can the CA live, and at what cost?

### 1.1 Inside `gen~` (recommended)

Facts:
- **Loops:** GenExpr supports `if/else`, `for`, `while`, `break`, `continue`. "All of the gen objects
  have protections against infinite loops, so while an infinite loop might slow things down, it won't
  cause Max to get stuck and freeze." Loop counters are floating point; the guide warns about
  fractional steps [sourced: local `gen/gen_genexpr.json`, Branching and Looping]. No iteration limit is
  documented [sourced: absence].
  - Repo precedent: aliasing fills 5 × 1024 table cells in one sample at init
    [code: `devices/aliasing/gen/aliasing.genexpr` L317–323], and tg runs per-sample loops over voices.
- **Storage:**
  - `Data` is local to the gen~ and 64-bit.
  - `Buffer` is "a shared reference to an external MSP buffer~"; it stores 32-bit floats and "may be
    less efficient".
  - Writing is `poke` (replace) or `splat` (interpolating overdub).
  - `peek` defaults: `@index samples @interp none @boundmode ignore`.
  - [sourced: local `gen/_gen_overview.json`, Data and Buffer; arrays note §3.1]
  - 0/1 cell states are exact in float32 either way.
- **Version traps (gencheck catches them):**
  - `e` is a predefined constant: 9.2.0 refuses an assignment to it. gencheck flagged a variable `e` in
    an early draft of snippet B (G112).
  - A variable first assigned inside a loop and read after it fails to compile: declare every loop
    variable at the top level (gen-pitfalls §5).
  - Names like `gen` and `sub` shadow operators (G303 info).
- **Double/triple buffering:**
  - A 2-channel `Data`/`Buffer` (read channel, write channel) suffices for stepping.
  - **Three channels** (newest, previous, being written) let the readout crossfade *previous → newest*
    while the next generation is computed. The display never reads the channel being written.
    [code: snippets A, B]
- **Sample-accurate generation clock:** a tick is a phase wrap of a signal inlet: `plugphasor~` beat
  ramp, `plugsync~`-derived bar ramp, or a free `phasor~` / gen~ phasor. tg's gen~ grid pulses from
  `plugphasor~` land +1 sample after the beat [measured: tg live-test §2.4].

Two ways to spend the work:

| Mode | How | Peak per sample | Notes |
|---|---|---|---|
| **One-shot** (snippet A) | at the tick, the whole N × N step in that sample | 1 generation: 64 × 64 ≈ 12–19 µs, 128 × 128 ≈ 46–74 µs [bench, not Max] | simplest. The peak lands in one audio block: 64 × 64 ≈ 0.5–0.7 % of a 128-sample block at 48 kHz, 128 × 128 ≈ 1.7–2.8 % |
| **Spread ahead** (snippet B) | K cells per sample compute the *next* generation; the tick publishes it; at the tick any unfinished rest is done in that sample | K × 3–6 ns (K = 16: < 0.1 µs) | flat CPU. The result does not depend on K (catch-up at the tick), so it stays deterministic |

Generation rate × cost per generation gives the mean load [bench, not Max; gen~'s own overhead
unknown, assume ×1–3]:

| N | µs per generation (C, int % … fmod) | 10 gen/s | 100 gen/s | 1 kHz (audio-rate "CA oscillator") | every sample (48 kHz) |
|---|---|---|---|---|---|
| 16 | 1.7–2.5 | ~0 | 0.02 % | 0.2 % | 8–12 % |
| 32 | 3.9–6.0 | ~0 | 0.06 % | 0.4–0.6 % | 19–29 % |
| 64 | 12–19 | 0.02 % | 0.2 % | 1.2–1.9 % | 58–90 % (no) |
| 128 | 46–74 | 0.07 % | 0.7 % | 4.6–7.4 % | no |

- The audio-clock CA idea in the user's earlier note ("audio-rate stepping only stays real-time for
  small windows") holds: 16–32 cells per side can step at kHz rates, 64 at ≤ 1 kHz [bench, not Max].
- Display rate, not the CA, is the binding cost (§2.4).

### 1.2 In `v8` (JS)

- "The JavaScript engine in Max always executes code in the low priority thread"; `Task` is the timer
  [sourced: local `userguide/content/javascript.json`, via arrays note §3.1]. Stock Live's 9.1.5 has no
  9.2-only v8 timers; use `Task` [sourced: `.claude/rules/v8-js.md`].
- CPU is not the issue: a 64 × 64 step costs about 15 µs on V8 in Node, and adding a Float32 copy for
  `Buffer.poke` costs about 17 µs [bench, not Max: Node is the same engine family as Max's `v8`, but
  not the same build or thread].
- **Timing is the issue.**
  - A `Task` tick fires in the low-priority thread, behind UI work. tg's displays share that thread
    and cost 18 points of a core in view [measured: tg live-test Round 2].
  - Generation changes would land at arbitrary samples, unsynchronised with Live's grid.
  - In an offline render they would follow wall-clock time, not audio time [hypothesis].
- **Writing the grid for gen~:** `Buffer.poke(channel, frame, array)` is "more efficient … once with an
  array" (https://docs.cycling74.com/apiref/js/buffer/).
  - Nothing documents locking or thread safety. gen~ reads in the audio thread while JS writes in the
    low-priority thread. A generation can be read half-written (torn) for one block [hypothesis].
  - A torn or late frame is audible as a click unless the readout crossfades (§3.1).
- **Verdict:** v8 is right for UI glue (edits into `---caedit`, seeds, slot table, Blob storage), not
  for the clock.

### 1.3 Jitter (`jit.matrix`, `jit.conway`, `jit.gen`/`jit.pix`, bridges to audio)

- `jit.conway` "Performs Conway's Game of Life" on 1- or 4-plane char matrices.
  - `lifemask`/`deathmask` take 9 entries each, so any outer-totalistic "Life-like" rule works.
  - `neighborhood` masks the 8 neighbours.
  - [sourced: local `jit-ref/jit.conway.maxref.xml`; also in 9.1.5]
- Max's own example `Examples/jitter-examples/gen/pix.game.of.life.maxpat` is a `jit.gl.pix` codebox,
  so it runs on the GPU with `jit.gl.render` and `jit.window` [measured: read the patch].
  - Jitter GL is disabled on Push 3 standalone (push note §1.3).
  - The Jitter Tools package also has `jit.fx.conway` (GL shader) [measured: file list].
- Bridges:
  - `jit.peek~` reads one plane of a cell at signal-rate coordinates (`interp`, `normalize`).
  - `jit.poke~` writes a signal into a cell.
  - `jit.buffer~` represents a `buffer~` as a float32 matrix with time across dim 0.
  - [sourced: local `jit-ref/jit.peek~|jit.poke~|jit.buffer~.maxref.xml`]
- **Thread in Live:** "Jitter operates in Ableton Live's interface update thread. … Jitter frame updates
  will be interrupted by the Live application's interface redraws. The maximum frame rate is dependent
  on the Ableton application's audio buffer size." [sourced: local
  `userguide/content/m4l/_m4l_overview.json`, Jitter and Max for Live]
  - `jit.world` in a device needs an implicit or `---` named context [same source].
- Shipped precedent: Inspired by Nature draws a 143 × 143 `jit.pwindow` in presentation (CPU
  `jit.gen` plus GL objects) [measured: gui-patterns §1.5, arrays §7.2]. So Jitter displays do run in
  devices on the bundled Max [inference from the shipped packs].
- **Verdict:** a Jitter CA steps in the UI thread at a rate tied to Live's buffer size. Its audio
  bridge (`jit.peek~` reading a matrix that the UI thread rewrites) has the same tear and timing
  problems as v8, plus Push-standalone risk. Use Jitter, if at all, only as a display (§2.3).

### 1.4 Hybrid: gen~ as source of truth, display reads the same `buffer~`

- **Layout (snippet B):**
  - `buffer~ ---cagrid @samps 4096 4`: channels 0–2 hold the generations, channel 3 the header.
  - `buffer~ ---caedit @samps 4096 1`: the edit inbox.
  - `buffer~ ---capresets @samps <slots> <params>`: the slot table, written by v8.
  - `buffer~` has `samps` in both versions [sourced: local `msp-ref/buffer~.maxref.xml`, 9.2.1 and
    9.1.5].
- **Display read per frame:**
  - `peek(3, 0, 4)` for the header, then `peek(cur, 0, N * NMAX)`: 4096 floats at 64 × 64.
  - tg's block peeks of up to 640 frames cost ≤ 0.05 ms per tick [measured: `display-cost.md`]. 4096
    frames are estimated at ≤ 0.3 ms [hypothesis: linear scaling].
  - Torn-read guard: read the generation counter before and after; redraw only if it did not advance
    by ≥ 2 meanwhile. With a triple buffer, one advance cannot overwrite `cur` [code idea].
- **Other readers:**
  - `jit.buffer~ ---cagrid` → `jit.scanwrap` (1D → 2D) → `jit.pwindow @interp 0` would be the Jitter
    display path [sourced: local `jit.buffer~`, `jit.scanwrap`, `jit.pwindow` refpages; the chain is
    [hypothesis]].
  - `waveform~` and `plot~` show signals, not grids: not candidates.
- **What tg did for its scope:**
  - gen~ writes a ring `---tgscope` (2048 × 4) every D samples. The `v8ui` reads it at 15 fps with one
    block peek per channel and span, and draws only if the dots moved [code: `devices/tg/js/src/tg_scope.ts`
    header].
  - Costs [measured: `display-cost.md`]:
    - before the cuts: 2.5–3.3 ms per paint;
    - after them: 37–39 ms/s in the script for the scope and 55 ms/s for both displays, about 5.5 % of
      a core in standalone Max;
    - in Live, both displays together: about 18 points of a core.
  - The CA display has the same shape: read once, draw only on change.

### 1.5 Other places (considered, not recommended)

- **Event-rate `gen`:**
  - The same operators as gen~, outside the audio graph, triggered by bang or an internal metro
    (`@active`, `@interval`) [sourced: local `msp-ref/gen.maxref.xml`; `gen/_gen_overview.json`
    "Event-rate Gen"; present in 9.1.5].
  - It runs in the scheduler. In M4L the scheduler is reported to run inside the audio thread with
    a 64-sample vector [user report: C74 forum, see Sources].
  - Not tied to Live's grid at sample level, so it brings nothing over gen~.
- **RNBO `codebox~`:**
  - The user's earlier note made it the M4L route.
  - `rnbo~` works in Live but compiles its patcher at device load. Saving it needs an RNBO licence
    (port-targets note Q1).
  - The workbench's toolchain (gencheck, `.genexpr` text, C++ export host tests) is built for gen~.
  - The same kernel moves to RNBO later if a VST/web target is wanted.
- **A C external:** no (Push standalone needs a Linux build; push note §1).

---

## 2. The square display in 169 px

### 2.1 Pixel budget

- "The height of all Live devices is fixed at 169 pixels" [sourced: local `m4l/live_userinterfaces.json`].
  The title bar is outside that height.
- Shipped references:
  - Inspired by Nature: a 169 × 169 region holding a 143 × 143 `jit.pwindow` plus 18-px slider edges
    (gui note §1.5).
  - tg's displays: `v8ui` 160 × 157 at y 6 [code: `tg_scope.ts` header].
- Integer cell sizes are needed for crisp cells (painter rule: integer widths; gui note §13). The table
  gives cells per side → cell px (pixels used):

| Square | 16 | 24 | 32 | 48 | 64 | 128 |
|---|---|---|---|---|---|---|
| 169 (edge to edge, no margin) | 10 (160) | 7 (168) | 5 (160) | 3 (144) | 2 (128) | 1 (128) |
| **160** (4–5 px margins) | **10 (160)** | 6 (144) | **5 (160)** | 3 (144) | 2 (128) | 1 (128) |
| 157 (tg's display height) | 9 (144) | 6 (144) | 4 (128) | 3 (144) | 2 (128) | 1 (128) |
| 144 | 9 (144) | 6 (144) | 4 (128) | 3 (144) | 2 (128) | 1 (128) |

- A 160-px square divides evenly by 16, 20, 32, 40, 80 and 160; 168 by 24, 42, 56, 84.
- A 1-px gap between cells costs a pixel per cell: 32 cells at a 5-px pitch = 4-px cells + 1-px gaps.
- **Legibility and editability [hypothesis, check C1]:**
  - ≥ 5 px: single cells readable and clickable.
  - 3–4 px: readable, hard to hit.
  - ≤ 2 px: texture only.
  - On HiDPI screens Live draws at 2× [hypothesis], so 2 px become 4 device pixels: sharper but not larger.
- **Choice:** a 160 × 160 square at 32 × 32 (5 px). 16 (10 px) and 40 (4 px) also work. 64 shows at
  2 px (128 px used, a 16-px frame), or through a **zoom/viewport** of 32 × 32 out of 64 × 64. The ROI
  rectangle doubles as the zoom window [design option].

### 2.2 Drawing options and their cost

| Object | How a 32 × 32 / 64 × 64 grid is drawn | Cost / risk | Mouse |
|---|---|---|---|
| **`v8ui` + `mgraphics`, rectangles** | live cells as integer rects, merged into horizontal runs, one path + one fill | measured primitive: 640 anti-aliased 1.2-px squares in one path = 2.9–3.1 ms; 80 squares 0.35–0.47 ms [measured: `display-cost.md`]. Integer-aligned rects should be cheaper (no AA) [hypothesis]. Runs cut the count: a 50 % random 32 × 32 grid has about 260 runs [bench estimate: run count ≈ cells × p(1−p)] | `onclick`, `ondrag` (button 0 = end), `ondblclick`, idle [sourced: custom-ui note A3] |
| **`v8ui`, offscreen `MGraphics` + `Image`** | keep the grid image offscreen; per generation fill only the changed cells (activity, typically ≪ 50 %), then `image_surface_draw` | draw 0.08–0.17 ms in 9.2.1 [measured: `display-cost.md`]; untested in 9.1.5 **[open]** | as above |
| `v8ui`, one 1-px-per-cell `Image` scaled up | `new Image(w, h)` + `setpixel` per cell, then draw scaled | `Image.setpixel`, `copypixels`, `fromnamedmatrix` exist (https://docs.cycling74.com/apiref/js/image/). `image_surface_draw` takes only a source rect; scaling is by transform. **No documented filter / nearest-neighbour control** in MGraphics or Pattern (https://docs.cycling74.com/apiref/js/mgraphics/, https://docs.cycling74.com/apiref/js/pattern/), so the upscale may blur **[open, C3]** | as above |
| `jit.pwindow` fed by a matrix | `jit.buffer~` → `jit.scanwrap` → `jit.pwindow @interp 0` (attribute "Matrix interpolation enable"); or a CA in `jit.conway` | Jitter runs in Live's UI thread, frame rate tied to Live's buffer size [sourced §1.3]; shipped in devices (Inspired by Nature 143 px); Push standalone **[open]** for CPU Jitter | mouse events out of the dump outlet (`idlemouse` for hover) [sourced: local `jit.pwindow.maxref.xml`] |
| `matrixctrl` | `rows`/`columns`, cell images; set by triplet lists | one triplet per changed cell per generation as messages; bitmap cells, no theme [hypothesis] | native click/drag-paint [sourced: refpage] |
| `live.grid` | `rows`/`columns` (default 16), matrix mode | Blob, Stored Only in every shipped instance: patch updates flood undo (arrays note §1.2); built for `chucker~` steps [sourced: refpage]. Not for a live CA | native |
| `multislider`, `lcd`, `jit.cellblock` | — | multislider is bars, not cells; `lcd` and `jit.lcd` are **deprecated** (arrays §7.2); `jit.cellblock` is a spreadsheet editor [sourced: refpage] | — |

**Choice:** a `v8ui`, as in tg and aliasing: theme colours via `max.getcolor`, one painter for the
grid, the ROI rectangle, the step flash and the edit cursor.
- Start with runs + one fill.
- Move to the offscreen diff only if C2 shows > 2 ms per paint.

### 2.3 Mouse interaction

- **Plain drag draws cells.** The first cell's state decides draw or erase, as `matrixctrl` does.
  Every touched cell goes to `---caedit` at once; gen~ applies it at the next tick.
- **Modifier-drag moves or resizes the ROI**, and double-click resets. The ROI's four `live.*` twins
  (X, Y, W, H; Automated) are written **once at mouse-up**: tg's write policy for drags (arrays note
  summary 6; `tg_scope.ts` rewiring).
- Edits are not parameters. Drawn cells only reach the Set through the seed Blob, written at mouse-up
  (§4.2).

### 2.4 Redraw rate in Live

- tg: scope at 15 fps and voices at 10 fps. Redraws happen only on change. Measured cost in Live:
  about 18 points of a core for both displays in view, ≈ 0 with Run off [measured: tg live-test
  Round 2, `display-cost.md`].
- Live's CPU meter does not show it (UI thread).
- For the CA: redraw at most once per published generation, capped at 15–20 fps.
  - If the CA steps faster (audio-rate mode), the display shows every k-th generation.
  - Optionally it shows activity (cells that changed in the last frames) instead of the state.
- 30–60 fps is not needed and doubles the UI cost [hypothesis from tg's numbers].

### 2.5 Width

- Shipped widths: Poli 802, PitchLoop89 787, Granulator III 729, Bass 675, Emit 623, Tree Tone 520.
  tg is 852 (gui note §11, tg `gui.md` G22).
- The guidelines: compare with similar devices; reduce with fold-out, tabs or overlays
  (`reference/m4l-production-guidelines.md` §Device Width).
- A possible budget [design option]:
  - the square: 169;
  - a preset grid, e.g. 4 × 4 pads at about 18–20 px: about 90;
  - 2–3 columns of dials: about 150–200.
  - Total ≈ 420–500 px; the Vector devices' scheme (square + side panel switched by icons) is the
    precedent.

---

## 3. ROI readout paths (all in gen~; snippet C)

### 3.1 Raw: the ROI as an audio-rate wavetable

- A raster scan of a W × H rectangle gives a table of L = W·H cells: alive = +1, dead = −1.
  - A phasor at f Hz reads it at position φ·L.
  - "Smooth" crossfades linear interpolation between cell j and j+1 against stepped reading.
  - A row (H = 1) gives a single-cycle wave of W samples' worth of steps.
  - Pitch is f, independent of L. Optionally f = sr / L for the "one cell per sample" sound of the
    user's web version [design option].
- **Between generations:** read cell j from both the previous and the newest generation, then
  `mix(prev, cur, xf)`, where xf ramps 0 → 1 over `xfms` after every generation change.
  - xfms = 0 gives hard switching (clicks as material); 2–10 ms gives clickless switching.
  - Ramp in gen~, never in JS [code: snippet C].
- Post-processing as in the web version (DC blocker, soft clip), plus the safety stage of
  `.claude/rules/gen.md`.
- Moving the ROI: a parameter change of X/Y/W/H jumps the table and clicks.
  - Smooth X/Y in cells (fractional ROI origin → 2D bilinear read) [design option].
  - Or apply ROI changes only at generation ticks, under the same crossfade [design option].

### 3.2 Triggers: births as impulses

- At each generation, "birth" = previous dead, newest alive.
- **Strum (snippet C):** a phase (the generation clock's own phasor, or a faster divider) scans the
  ROI once per period. When the scan reaches a born cell, one sample = 1.
  - The impulses spread in time, like a step sequencer whose pattern the CA rewrites.
  - The impulses are sample-accurate relative to the clock.
- **Burst:** all births at the tick, summed and scaled as one impulse (amplitude = birth count / L).
  Or route each ROI column to its own resonator: a column's births are the trigger for that column's
  pitch (multi-voice "pinged filter bank") [design option].
- **Density:**
  - probability per birth (`noise() < dens`; for reproducible renders a seeded generator in `Data`,
    not `noise()`);
  - or a cap of M impulses per generation;
  - or deaths and survivals as further event types.
- Resonators, pinged filters and Karplus-Strong exist as gen~ examples to start from:
  `Examples/gen/gen_resonator.gendsp`, `gen~.resonator_bank.maxpat`, `gen~.karplus_strong.maxpat`
  [measured: file list].

### 3.3 Control signals

Computed once per generation over the ROI (an L-cell loop at the tick, negligible):
- population (alive / L);
- activity ((births + deaths) / L);
- centroid x/y.
These modulate gen~-internal targets (filter, pitch, density) as signals. **Do not send them to
`live.*` parameters** (undo flood, §5).

---

## 4. Preset grid: engine-specific points

The grid's slots, gestures and Live-preset relation: `tonemata-and-preset-grids-2026-12-01.md`.

### 4.1 Is the CA grid part of a snapshot?

- **Sound parameters:** yes, as numbers in the slot table.
- **Grid state:** recommended as an optional **seed per slot**: 32 × 32 = 128 bytes, 64 × 64 = 512
  bytes. With 16 slots that is ≤ 8 KB, about 16 KB as hex.
  - Recalling a slot "with seed" replaces the grid at the next tick.
  - Recalling "without seed" changes only the rule and the sound, so the pattern keeps evolving.
- Storage:
  - **`dict` in a Stored Only Blob parameter:** the aliasing "Table" precedent. A dict travels in an
    `.adv` (`"Table": [ {} ]`) [measured: aliasing v0.4 templates]. A Set reload with data in the dict
    is still **[open]** (aliasing t5).
  - Alternative: `pattr` in Parameter Mode, Stored Only, holding a list of ints. Rows as 32-bit chunks
    give 2 ints per 64-cell row. JSON numbers stay exact to 2^53 [hypothesis].
  - Size is no problem next to aliasing's 5 × 1024-float table (about 100 kB hex; presets note §1.5).
  - A hex string in a `live.text`: no, `live.text` is a button/toggle, not a string store [sourced:
    arrays note §1.2 table; refpage].
- Write the Blob only on user actions (store slot, draw seed). Stored Only writes from the patch add
  undo entries (guidelines §Undo History; arrays note §5.3).

### 4.2 Recall without clicks

- **In gen~ (snippet D):** `v8` mirrors the slot table into `---capresets` whenever a slot changes.
  A recall request is one index.
  - gen~ copies the slot into its target `Data` and one-pole-ramps every value over `rampms`. Pitch
    should ramp in log space [design note].
  - Grid seeds are copied from a seed `buffer~` (slots × 4096) into the generation being written at
    the next tick, under the readout crossfade.
- **Why not via `live.*` parameters:** recalling 30–50 parameters from the patch per note gives undo
  entries per value. It also overrides automation and costs ~1 vector per message hop (arrays note
  §2.2, §2.3).
  - Do it the other way round: the face's `live.*` twins show the active slot's values. v8 updates
    them **only when the user recalls by mouse**, or never (the twins show "slot N" instead)
    [design option; P1/P2 of the arrays note decide the undo cost].

### 4.3 Sample-accurate and quantised recall (MIDI notes → slots)

| Path | Timing | Evidence |
|---|---|---|
| `notein` → `prepend`/message → gen~ Param | first sample of the next vector after the message; in tg about 1–2 vectors late, 152 and 168 samples (≈ 3.3 ms at 48 kHz) | [measured: tg live-test §2.4; mechanism: `engine-interface.md` `trg1..8`] |
| `notein` → `sig~` (slot index) → gen~ signal inlet | "With SIAI enabled, signal-rate objects can handle high-priority events at the appropriate time within each audio processing block"; MIDI objects produce high-priority events. **If** M4L runs SIAI and Live passes sub-block note times, the slot switch lands on the note's sample | [sourced: local `userguide/content/sample_accurate_messages.json`]; M4L = Overdrive + SIAI, vector 64 fixed: [user report] → **[open, C5]** |
| `notein` → gen~, recall quantised to the next 1/16 or 1/4 of `plugphasor~` (snippet D `quant`) | on the grid sample (+1), whatever the note's jitter; latency up to one grid step | [measured: tg grid pulses +1 sample]; [code: snippet D] |
| `live.miditool` / Live API clip reading | — | not needed for live input |

- Recommendation:
  - Offer `Quantise: Off / 1/16 / 1/4`, with the `sig~` path for "Off" if C5 confirms it, and the
    message path otherwise.
  - A note-off or −1 between two equal notes re-arms the same slot (snippet D compares with the last
    request).
  - With the transport stopped `plugphasor~` is 0, so quantised recall must fall back to immediate
    [code: snippet D waits forever].

---

## 5. Constraints checklist

| Constraint | Fact | Evidence | Consequence |
|---|---|---|---|
| Device type | Instrument (user). A MIDI track with an instrument outputs audio; another track taps its MIDI "after any MIDI Effects, and just before the instrument" | [sourced: https://www.ableton.com/en/live-manual/12/routing-and-i-o/] | The CA cannot send MIDI to other tracks from this device. CA → MIDI needs a companion **Max MIDI Effect** (before an instrument, or alone on a MIDI track that others take MIDI from); forum answers agree [user report: C74 / Ableton forum threads, see Sources] |
| Runs without MIDI | an instrument's audio runs whether notes arrive or not; the CA clock comes from the transport ramp or free Hz | [code: tg runs free voices without notes, measured in live-test §2.4 "voices 5–8 run free"] | With the transport stopped, `plugphasor~` = 0: free-running mode needs its own phasor (tg precedent) |
| Audio I/O | `plugout~`, 2 channels; no `send~`/`receive~` between devices | [sourced: local `m4l/live_audiodevices.json`] | stereo out only |
| MIDI in | MIDI only as Live passes it, via `midiin`/`notein` | [sourced: local `m4l/live_limitations.json`, `live_midieffects.json`] | — |
| Latency | the CA adds none (no lookahead) | `max-patch.md`: set Defined Latency only for lookahead/FFT | Defined Latency 0 |
| CPU on 9.1.5 | gen~ compiles on both; 9.2 changed dead-code elimination ("may still sound different") | `.claude/rules/gen.md` | A/B the CA on 9.1.5: the integer kernel is exact, the readout floats may differ |
| Determinism / Freeze / Export | the guidelines ask that frozen and unfrozen playback sound the same (record vs freeze test) | [sourced: guidelines §Playback] | CA in gen~ on an audio-time clock; randomness from seeded generators in `Data`, not `noise()`, if renders must match **[open, C7]** |
| Push | the CA view is never on Push. Parameters go through `live.banks`; gen~ runs on standalone; `v8ui` on standalone **[open]**; Jitter GL disabled there | push note §1, §3 | keep the device usable without the view: Rule, Rate, ROI X/Y/W/H, Slot as parameters |
| Undo flooding | patch-set Automated or Stored Only `live.*` parameters flood undo; Hidden ones and `live.remote~` do not | arrays note §2.2; guidelines §Undo History | CA → modulation stays inside gen~. CA → other devices only through `live.remote~` (no undo, takes the parameter from the user) |
| State with the Set | only parameter-mode objects are stored; `pattr` only with Parameter Mode on | [sourced: local `m4l/live_limitations.json`; `max-patch.md`] | seeds + slot table in a Stored Only Blob; the evolving state is not stored (§4.1) |
| `Data` vs `buffer~` persistence | `Data` is local to the gen~; `buffer~` contents survive a gen~ recompile. Neither is saved with the Set | [sourced: `_gen_overview` Data and Buffer]; [code: aliasing restores its table into a `buffer~` from the dict and flags it for gen~'s init, `aliasing.genexpr` L315–323] | after load or recompile, v8 writes the seed into `---caedit` (or a seed buffer) and gen~ starts from it at the first tick |
| Sample rate | can change | `gen.md` | the CA clock in Hz or beats, never in samples per generation |

---

## 6. Claims of the earlier feasibility note, checked

From `_tmp/cellular-automaton-generator-poc-audio/docs/research/native-port-feasibility-m4l-vcv.md`:

| Claim | Status here |
|---|---|
| "RNBO is the lowest-effort Max/M4L route"; gen~ has "the same array-handling story … with less scripting ergonomics" | **Partly refuted.** GenExpr has loops, `break`/`continue`, `Data`/`Buffer` `peek`/`poke` [sourced], and a function may take a `Data` argument (gen-pitfalls R313). The RNBO limit "cannot pass a buffer to a function" does not apply to gen~. In this workbench gen~ is the lower-effort route (toolchain, gencheck, host tests) |
| a 600 × 600 grid with a draggable sounding window | Not for M4L: the face shows ≤ 160 px. 64 × 64 is the engine maximum here; a larger "world" with a viewport is possible in gen~ memory but not visible [this note §2.1] |
| audio-rate stepping only for small windows | **Confirmed in order of magnitude:** 16–32 per side at kHz rates [bench, not Max] |
| "allocate once" (no runtime-resizable buffers in RNBO) | Same design in gen~: fixed `NMAX` stride, N as a Param (snippets A–C) [gencheck] |
| CA births → triggers, density → CV (VCV idea) | Carried over as the trigger and control readouts (§3.2–3.3) |

---

## Open points (checks in Max/Live)

| # | Check | Decides |
|---|---|---|
| C1 | A 160-px `v8ui` grid at 16/32/40/64 cells, Live at 1× and 2×, light and dark: legibility; can single cells be hit at 4 and 5 px? | grid size, editing |
| C2 | Paint cost of 32 × 32 and 64 × 64 random grids (50 %, 10 % alive) as runs + one fill vs offscreen diff (`display-cost.md` method, `paintprof` probe); repeat the offscreen path on **9.1.5** | drawing method |
| C3 | `image_surface_draw` of a 32 × 32 `Image` scaled ×5: blurred or nearest-neighbour? | 1-px-per-cell image path |
| C4 | gen~ CPU of snippets A and B in Live 9.1.5 (one-shot 64 × 64 at 100 gen/s; audio-rate 16 × 16 / 32 × 32 at 1–48 kHz) via gen~ `cpu`/Live's meter; compiles on 9.1.5 (gencheck green ≠ compiled) | modes, maxima |
| C5 | In a device: `adstatus`/`dspstate~` report vector size, Overdrive and SIAI; `notein` → `sig~` → gen~ vs `notein` → message → gen~ against Live notes (onset offset per note, as tg check 14) | sample-accurate MIDI recall |
| C6 | Torn display reads: CA at 1 kHz with the display at 20 fps; any wrong frames with the counter guard? | display robustness |
| C7 | Freeze/Export test (guidelines §Playback) with the CA on the transport clock: identical to the real-time take? | determinism claim |
| C8 | Set save/reopen and preset save/load with seeds in a dict Blob (aliasing t5 is the same question) | persistence |
| C9 | Undo history after drawing, storing a slot and recalling slots by MIDI (only mouse actions may add entries) | write policy |
| C10 | Push 3 standalone: does the device load (gen~ yes; `v8ui` unknown)? | Push support claim |

---

## Sources

Local (read-only):
- User guide `…/C74/docs/userguide/content/`:
  - `gen/gen_genexpr.json` (Branching and Looping, infinite-loop protection, float loop counters);
  - `gen/_gen_overview.json` (Data and Buffer, peek/poke/splat defaults, Event-rate Gen);
  - `sample_accurate_messages.json` (SIAI, `sig~`/`click~` sample-accurate);
  - `m4l/_m4l_overview.json` (Jitter in Live's interface update thread, `jit.world` contexts);
  - `m4l/live_userinterfaces.json` (169 px);
  - `m4l/live_limitations.json` (pattr/Parameter Mode, MIDI/audio limits);
  - `m4l/live_audiodevices.json`, `m4l/live_midieffects.json`.
- Refpages `…/C74/docs/refpages/`:
  - `msp-ref/gen`, `msp-ref/buffer~`;
  - `jit-ref/jit.conway`, `jit.buffer~`, `jit.peek~`, `jit.poke~`, `jit.pwindow`, `jit.scanwrap`;
  - `max-ref/matrixctrl`, `jit.cellblock`, `lcd`, `v8ui`;
  - `m4l-ref/live.grid`.
  - The same pages exist under Live's bundled Max 9.1.5.
- Examples:
  - `/Applications/Max.app/Contents/Resources/Examples/jitter-examples/gen/pix.game.of.life.maxpat`
    (`jit.gl.pix` codebox Life);
  - `…/C74/packages/Jitter Tools/code/fx/jxs/jit.fx.conway.jxs`;
  - `…/Examples/gen/gen_resonator.gendsp`, `gen~.resonator_bank.maxpat`, `gen~.karplus_strong.maxpat`.
  - No gen~ (audio) Game of Life example ships [measured: file search].
- gen-pitfalls skill (max-gen-helper plugin) `references/rules.md` §5–6 (block variables; R313: a Data
  passed as a function argument).
- Repo:
  - `devices/tg/docs/display-cost.md`, `devices/tg/docs/live-test-2026-12-01.md` (§2.4 MIDI and grid
    timing, §2.6 and Round 2 CPU);
  - `devices/tg/js/src/tg_scope.ts`, `devices/tg/docs/engine-interface.md`, `devices/tg/tg.amxd`
    (buffer and gen~ boxes);
  - `devices/aliasing/gen/aliasing.genexpr`, `devices/aliasing/js/src/aliasing_display.ts` (dict Table),
    `devices/aliasing/docs/v0.4-design.md` (Blob in `.adv`);
  - `reference/m4l-production-guidelines.md`.

Web:
- JS Buffer: https://docs.cycling74.com/apiref/js/buffer/
- JS Image (`setpixel`, `copypixels`, `fromnamedmatrix`): https://docs.cycling74.com/apiref/js/image/
- JS MGraphics (`new MGraphics(w, h)`, `image_surface_draw`, no filter control): https://docs.cycling74.com/apiref/js/mgraphics/
- JS Pattern (no filter method; `set_extend` not implemented): https://docs.cycling74.com/apiref/js/pattern/
- Sample Accurate Messages (online copy of the local page): https://docs.cycling74.com/userguide/sample_accurate_messages/
- Live 12 manual, Routing and I/O: https://www.ableton.com/en/live-manual/12/routing-and-i-o/
- [user report] C74 forum "Scheduler in Max For Live questions" (Overdrive + SIAI, vector 64, not
  changeable): https://cycling74.com/forums/scheduler-in-max-for-live-questions-overdrive-audio-interrupt-task-objects-etc
- [user report] C74 forum "Accurate MIDI to Audio Timing (Max Instrument in Ableton Live)" (≈ 0.5 ms
  offsets via messages): https://cycling74.com/forums/accurate-midi-to-audio-timing-max-instrument-in-ableton-live
- [user report] MIDI out of M4L devices to other tracks: https://cycling74.com/forums/midi-routing-to-other-tracks-in-ableton,
  https://cycling74.com/forums/send-midi-from-max-effect-to-another-andor-multiple-midi-tracks-in-the-set
- The user's inspiration https://kentaro.tools/tonemata is a VST3/AU instrument; its page states no
  display or grid sizes (fetched for §2 only).

---

## Appendix A: GenExpr snippets checked with gencheck

Files: `build/automata/feasibility/ca_{oneshot,spread,readout,recall}.genexpr` (gitignored scratch).
Each passed `python3 tools/vendor/gencheck/gencheck.py --max-version {9.1.5,9.2.0} --strict --info`
with 0 errors, 0 warnings, 0 info. This is **static only, not compiled** (C4).

Two drafts failed and were fixed:
- G112: a variable `e` (a predefined constant; 9.2.0 refuses it).
- G303 info: names `gen` and `sub` shadow operators.
- G501 info: a `?:` with `pow` on both sides, replaced by a rule table.

**A — one-shot kernel (excerpt; declarations as in B with `Data grid(4096, 3)`, `Data rl(18, 1)`):**

```
if (edge) {
	w = (cur + 1) % 3;              // the channel nobody reads
	cnt = 0;
	born = 0;
	for (k = 0; k < 9; k += 1) {
		poke(rl, floor(birthmask / pow(2, k)) % 2, k, 0, 0);
		poke(rl, floor(survmask / pow(2, k)) % 2, 9 + k, 0, 0);
	}
	for (y = 0; y < N; y += 1) {
		for (x = 0; x < N; x += 1) {
			s = 0;
			s += peek(grid, ((y + N - 1) % N) * NMAX + (x + N - 1) % N, cur, interp = "none", boundmode = "ignore");
			// … the other 7 neighbours as in B …
			c = peek(grid, y * NMAX + x, cur, interp = "none", boundmode = "ignore");
			alive = peek(rl, (c > 0.5) * 9 + s, 0, interp = "none", boundmode = "ignore");
			poke(grid, alive, y * NMAX + x, w, 0);
			cnt += alive;
			born += (c < 0.5) && (alive > 0.5);
		}
	}
	prv = cur;
	cur = w;
}
```

The rule masks (`birthmask`, `survmask`, bit k = k neighbours) give every Life-like rule (B/S notation),
as `jit.conway`'s masks do.

**B — spread-ahead stepping, publishing at a sample-accurate tick (the recommended engine core):**

```
Param n(32, min = 4, max = 64);
Param k(16, min = 1, max = 4096);         // cells computed per sample while work is pending
Buffer cagrid("automaton_cagrid_unbound");
Buffer caedit("automaton_caedit_unbound");
History ph(0);
History cur(0);
History prv(2);
History pos(0);                           // next cell to compute (0 .. N*N); N*N = done
History gcount(0);
History pop(0);
History acc(0);

NMAX = 64;
N = clamp(floor(n), 4, NMAX);
NN = N * N;
w = (cur + 1) % 3;
i = 0;
x = 0;
y = 0;
s = 0;
c = 0;
ed = 0;
alive = 0;
todo = 0;
tick = in1 < ph;                          // phase wrapped: one tick
ph = in1;

// ---- 1. background work: K cells of the next generation (or all that remain, at a tick) ----
todo = tick ? NN - pos : min(floor(k), NN - pos);
for (i = 0; i < todo; i += 1) {
	y = floor(pos / N);
	x = pos - y * N;
	s = 0;
	s += peek(cagrid, ((y + N - 1) % N) * NMAX + (x + N - 1) % N, cur, interp = "none", boundmode = "ignore");
	s += peek(cagrid, ((y + N - 1) % N) * NMAX + x, cur, interp = "none", boundmode = "ignore");
	s += peek(cagrid, ((y + N - 1) % N) * NMAX + (x + 1) % N, cur, interp = "none", boundmode = "ignore");
	s += peek(cagrid, y * NMAX + (x + N - 1) % N, cur, interp = "none", boundmode = "ignore");
	s += peek(cagrid, y * NMAX + (x + 1) % N, cur, interp = "none", boundmode = "ignore");
	s += peek(cagrid, ((y + 1) % N) * NMAX + (x + N - 1) % N, cur, interp = "none", boundmode = "ignore");
	s += peek(cagrid, ((y + 1) % N) * NMAX + x, cur, interp = "none", boundmode = "ignore");
	s += peek(cagrid, ((y + 1) % N) * NMAX + (x + 1) % N, cur, interp = "none", boundmode = "ignore");
	c = peek(cagrid, y * NMAX + x, cur, interp = "none", boundmode = "ignore");
	alive = (s == 3) || (c > 0.5 && s == 2);          // B3/S23 for brevity
	poke(cagrid, alive, y * NMAX + x, w, 0);
	acc += alive;
	pos += 1;
}

// ---- 2. tick: apply UI edits to the new generation, publish it, start the next one ----
if (tick) {
	for (i = 0; i < NN; i += 1) {
		y = floor(i / N);
		x = i - y * N;
		ed = peek(caedit, y * NMAX + x, 0, interp = "none", boundmode = "ignore");
		if (ed != 0) {
			poke(cagrid, ed > 0, y * NMAX + x, w, 0);
			poke(caedit, 0, y * NMAX + x, 0, 0);
		}
	}
	prv = cur;
	cur = w;
	pop = acc / NN;
	acc = 0;
	pos = 0;
	gcount += 1;
	poke(cagrid, cur, 0, 3, 0);
	poke(cagrid, prv, 1, 3, 0);
	poke(cagrid, gcount, 2, 3, 0);
	poke(cagrid, N, 3, 3, 0);
}

out1 = pop;
out2 = tick;
```

Known simplifications:
- `pop` ignores cells edited at the tick.
- A change of N mid-generation is resolved at the next tick (`todo` ≤ 0 until then).
- A full seed load through `---caedit` should be gated by a "commit" flag written last by the JS, so a
  half-written seed is never applied [code idea].

**C — ROI readouts (raw with generation crossfade, strummed birth triggers, control values):**

```
Param x0(0, min = 0, max = 63);
Param y0(0, min = 0, max = 63);
Param rw(16, min = 1, max = 64);
Param rh(1, min = 1, max = 64);
Param smooth(1, min = 0, max = 1);        // 0 stepped cells, 1 linear between cells
Param xfms(5, min = 0, max = 1000);       // crossfade between generations, ms
Param dens(1, min = 0, max = 1);          // share of births that fire
Buffer cagrid("automaton_cagrid_unbound");
History ph(0);
History lastgen(-1);
History xf(1);
History lastsp(-1);
History rpop(0);
History ract(0);
History rcx(0);

NMAX = 64;
N = peek(cagrid, 3, 3, interp = "none", boundmode = "ignore");
N = max(N, 1);
cur = peek(cagrid, 0, 3, interp = "none", boundmode = "ignore");
prv = peek(cagrid, 1, 3, interp = "none", boundmode = "ignore");
g = peek(cagrid, 2, 3, interp = "none", boundmode = "ignore");
W = clamp(floor(rw), 1, N);
H = clamp(floor(rh), 1, N);
L = W * H;
i = 0;
j = 0;
x = 0;
y = 0;
a = 0;
b = 0;
cnt = 0;
act = 0;
sx = 0;
idx = 0;
fr = 0;
va = 0;
vb = 0;
imp = 0;
sp = 0;

// ---- generation change: restart the crossfade, recompute the ROI's control values ----
if (g != lastgen) {
	lastgen = g;
	xf = 0;
	for (i = 0; i < L; i += 1) {
		y = floor(i / W);
		x = i - y * W;
		idx = ((floor(y0) + y) % N) * NMAX + (floor(x0) + x) % N;
		a = peek(cagrid, idx, prv, interp = "none", boundmode = "ignore");
		b = peek(cagrid, idx, cur, interp = "none", boundmode = "ignore");
		cnt += b;
		act += abs(b - a);
		sx += b * (x + 0.5) / W;
	}
	rpop = cnt / L;
	ract = act / L;
	rcx = cnt > 0 ? sx / cnt : 0.5;
}
xf = min(xf + (xfms > 0 ? 1000 / (xfms * samplerate) : 1), 1);

// ---- raw: ROI as a wavetable of L cells ----
ph = wrap(ph + in1 / samplerate, 0, 1);
fr = ph * L;
j = floor(fr);
fr = (fr - j) * smooth;
y = floor(j / W);
x = j - y * W;
idx = ((floor(y0) + y) % N) * NMAX + (floor(x0) + x) % N;
va = mix(peek(cagrid, idx, prv, interp = "none", boundmode = "ignore"), peek(cagrid, idx, cur, interp = "none", boundmode = "ignore"), xf);
j = (j + 1) % L;
y = floor(j / W);
x = j - y * W;
idx = ((floor(y0) + y) % N) * NMAX + (floor(x0) + x) % N;
vb = mix(peek(cagrid, idx, prv, interp = "none", boundmode = "ignore"), peek(cagrid, idx, cur, interp = "none", boundmode = "ignore"), xf);
raw = mix(va, vb, fr) * 2 - 1;

// ---- triggers: strum the ROI once per generation period ----
sp = floor(clamp(in2, 0, 0.999999) * L);
if (sp != lastsp) {
	lastsp = sp;
	y = floor(sp / W);
	x = sp - y * W;
	idx = ((floor(y0) + y) % N) * NMAX + (floor(x0) + x) % N;
	a = peek(cagrid, idx, prv, interp = "none", boundmode = "ignore");
	b = peek(cagrid, idx, cur, interp = "none", boundmode = "ignore");
	imp = (b > 0.5 && a < 0.5 && noise() * 0.5 + 0.5 < dens);
}

out1 = fixdenorm(fixnan(raw));
out2 = imp;
out3 = rpop;
out4 = ract;
out5 = rcx;
```

**D — preset recall inside gen~ (one index → all values, quantised, ramped):**

```
Param quant(0, min = 0, max = 2);         // 0 immediate, 1 next quarter note, 2 next 16th
Param rampms(20, min = 0, max = 2000);
Buffer capresets("automaton_capresets_unbound");
Data cur(16, 1);                          // current (ramped) values of up to 16 parameters
Data tgt(16, 1);                          // targets
History pend(-1);                         // pending slot
History lastreq(-1);
History lastbeat(0);
History active(-1);

NPAR = 16;
p = 0;
v = 0;
t = 0;
go = 0;
qdiv = 0;
req = floor(in1);
if (req != lastreq && req >= 0) {
	pend = req;
}
lastreq = req;
qdiv = quant > 1.5 ? 4 : 1;
go = quant < 0.5 ? 1 : (wrap(in2 * qdiv, 0, 1) < wrap(lastbeat * qdiv, 0, 1));
lastbeat = in2;
if (pend >= 0 && go) {
	for (p = 0; p < NPAR; p += 1) {
		poke(tgt, peek(capresets, pend, p, interp = "none", boundmode = "clamp"), p, 0, 0);
	}
	active = pend;
	pend = -1;
}
k = rampms > 0 ? 1 - exp(-1000 / (rampms * samplerate)) : 1;
for (p = 0; p < NPAR; p += 1) {
	v = peek(cur, p, 0, interp = "none", boundmode = "ignore");
	t = peek(tgt, p, 0, interp = "none", boundmode = "ignore");
	poke(cur, v + (t - v) * k, p, 0, 0);
}

out1 = peek(cur, 0, 0, interp = "none", boundmode = "ignore");
out2 = peek(cur, 1, 0, interp = "none", boundmode = "ignore");
out3 = peek(cur, 2, 0, interp = "none", boundmode = "ignore");
out4 = active;
```

(in1 = requested slot as a signal, e.g. `sig~` from `notein`; in2 = `plugphasor~` beat ramp.)

## Appendix B: micro-benchmarks (NOT Max)

`build/automata/feasibility/bench_step.c` (`clang -O2`, doubles, a bounds check per read, the rule
table; `-DSAFEMOD` wraps indices with `fmod` as a pessimistic stand-in for gen~'s `%`) and
`bench_step.mjs` (Node 26, `Uint8Array`, with and without a `Float32Array` copy as for `Buffer.poke`).
Apple M5, one run each:

| N | C int % (ns/gen) | C fmod (ns/gen) | Node Uint8 (µs/gen) | Node + Float32 copy (µs/gen) |
|---|---|---|---|---|
| 16 | 1 668 | 2 512 | 0.99 | 1.43 |
| 24 | 2 815 | 4 861 | 1.80 | 2.72 |
| 32 | 3 870 | 6 044 | 3.76 | 4.78 |
| 48 | 7 519 | 12 568 | 8.44 | 9.61 |
| 64 | 12 040 | 18 793 | 15.26 | 16.75 |
| 128 | 45 909 | 74 227 | 58.81 | 62.24 |

How much slower gen~'s generated code, its `peek` with bound modes and its 32-bit `Buffer` conversion
are is unknown (check C4). Live's bundled Max may run on slower machines; Push 3 standalone has an Intel
i3-1115G4 (push note §1.2).
