# automaton — research report (overnight run 2026-12-01)

The one document to read first. It condenses eleven documents of the overnight run (map in §11) into
the state of knowledge, the options and the run's recommendation. **The user decides**; everything
called "recommended" here is the lead's (Claude's) weighing, not a decision.

**Evidence markers** as in `AGENTS.md`, carried over from the sources and never upgraded. The sources'
own markers: **[measured: ca_stats]** = the Node re-implementation of the artwork's kernel;
**[measured: proto]** / **[measured: r2]** = the offline Python model, rounds 1 and 2 (numbers about
the model, not about Max); **[measured: Python]** = the GenExpr sketch's transliteration;
**[bench, not Max]** = C/Node micro-benchmarks; **[observed: …]** = read from pixels of an image;
**[user report]** = a forum post. Every statement about how something *sounds* is **[hypothesis]**:
nobody has listened to anything.

**Terms.** *Generation*: one step of the cellular automaton (CA). *Tick*: the sample at which a new
generation is published. *Window* (ROI, region of interest, readout window): the rectangle of cells
the sound is read from; the user's hero gesture is dragging and resizing it. *Keeper*: a rule that
stays active without repeating (or with a period ≥ 64) on a given grid. *Strike*: a one-sample impulse
into a resonator, here caused by a cell birth (dead → alive) inside the window. *Slot*: one stored
setting in the 4 × 4 preset grid, recalled by click, note or automation.

## 1. Summary

- **Asked** (user, 2026-12-01): research for a new instrument built on the user's own web artwork,
  a 2-D cellular automaton; a square window shows it; sound is read from a window raw or as triggers
  for something else; a grid of jumpable presets as in Tonemata; runs without MIDI, notes may recall
  presets. Later remark: dragging and resizing the window is the most fun part and must survive.
- **Done**: source analysis of the artwork and its audio proof of concept (PoC); four research notes
  (Tonemata and preset grids, CA sound prior art, M4L architecture and display, resonators and raw
  bit audio); seven concepts by Claude, five by Gemini (blind), Gemini's critique; two rounds of
  offline Python prototypes (38 + 68 renders); eight face mock-ups; a GenExpr engine sketch.
- **Recommended first version: a lean "Weaver".** One window, two readings: *Pickup* (the window's
  cells as a wavetable) and *Struck* (births in the window strike a tuned resonator bank), a shared
  *Gate* that makes real rests, the user's own rule family only, a 32 × 32 grid, a 4 × 4 slot grid.
  Both concept sets arrived there independently; round 2 ranks Weaver + Gate first; the window
  gesture responds most strongly in Pickup (timbre or pitch) and Struck (transposition, chord span).
- **Build order**: a one-hour chassis probe in Live (display, window drag, kernel, recall) → Struck →
  raw path → Gate → slots.
- **Known** (model only): which engines are pitched, which make rests, how they answer the window,
  where they click, what level compensation they need; the rule pool per grid size; that the GenExpr
  sketch's CA kernel matches the Python model bit for bit [measured: Python].
- **Unknown**: everything in Max and Live. Nothing compiled, loaded or heard; every CPU figure is an
  operation count or a C/Node benchmark, not gen~; display cost, undo, MIDI timing and persistence
  are open checks (§4.4). The name collides with an existing product; the licence is open (§10).

## 2. Starting point

### 2.1 The artwork

- A binary 2-D CA on a 600 × 600 grid, from a ~2016 Processing sketch, ported bit-exactly to
  TypeScript [code]. The rule, in an equivalent form [measured: ca_stats, exhaustive truth table]:
  `next = cur ? (sum >= survival || ref) : !ref`, where `ref` is one of the 8 neighbours (the
  *reference direction*, default ↖) and `sum` the Moore neighbour count. A dead cell takes the
  inverse of its reference neighbour whatever the sum: a **directional copy-and-invert** that sends
  patterns away from the reference direction and folds them into XOR/Sierpinski triangles.
- Edges mixed (left/top clamp, right/bottom wrap; the top and left edges act as 1-D automata that
  inject structure); seed = a lattice of dead lines on live ground, spacing 100 [code].
- **Three colours, semantic**: white = dead, pure blue `#0000FF` = *stable* (alive, left neighbour
  alive), black = *frontier* (alive, left neighbour dead) [code]. The look: a plaid of white rails
  and blue fields, checkerboards and hairlines at one-cell period, eroded by speckled noise fronts.
- The author's pool on 600²: four diagonal directions × survival 6 and 7 (8 rules, 6 distinct
  dynamics; survival 4–5 freeze or blink, orthogonals give bands) [code; measured: ca_stats].
- **Small grids** with spacing 100 lock into short cycles (32²: period 16); with spacing about
  N/6–N/3, 32² ran 4000 generations without repeat [measured: ca_stats]. One-cell structures fold
  when the grid is shown at < 1 px per cell [code].

### 2.2 The audio PoC and what it left open

- The PoC raster-scans a rectangular region into a ±0.9 wavetable, one cell per sample: **size =
  pitch** (32 × 32 at 48 kHz = 46.9 Hz; 8 × 8 = 750 Hz) [code]. The CA runs on the screen clock
  (default 8 generations/s) and the table is swapped once per frame, which clicks at the generation
  rate [code + hypothesis]. Pause = frozen drone.
- Designed, never built: the **read/write race** (write and read phasors at slightly different speeds,
  "drift" as the main control; the author called it MVP-essential), the **audio-clock CA** ("the rule
  becomes the oscillator"), the **event layer** (births → clicks, density → a gated sine; real
  silence), a second region, a saturating filter [code]. Rejected: FFT and note mappings [code].
- Licence of the web project: **CC BY-NC-SA 4.0**; this repo is MIT (§10).

### 2.3 Tonemata and its grid

- **Tonemata** by kentaro (Suzuki Kentaro), v2.0, VST3/AU, $60: "a granular noise generator driven
  by one-dimensional cellular automata" — not an M4L device [sourced: kentaro.tools/tonemata]. Its
  cells gate grains and "strikes triggered by cell changes" (`pulse`); rule 0–255, 2–256 cells,
  32 generations of history (`memory`/`age`), MIDI pitch drives the grain clock when `f-clock` is off
  [observed: manual video storyboard, low resolution].
- **The grid the user remembers** is a **7 × 7 preset grid**, the component of the author's M4L
  device *mod-floe* built into Tonemata v2 [observed: video thumbnails; sourced: kentaro.tools/mod-floe].
  The note's first pass said "no grid"; its appended section corrects that.
- What it does: up to 48 presets of up to 24 registered parameters — **whole presets, not parameter
  locks**; click = recall *with a glide* (`slw`, length and curve, near-instant at length 0);
  Shift-click = store, Shift-Opt-click = delete; a **manual morph** between the previous and current
  preset; a **scaled index** that scans the stored slots 0–100 % (modulatable); a **random trigger**
  that rolls each parameter in its own min/max range [observed: mod-floe manual storyboard; sourced].
- Octatrack/Rytm scenes, Maschine Lock, Live's Macro Variations: few parameters, instant or morphed
  jumps, per-parameter exclusion [sourced].

## 3. What exists already

From the prior-art survey; "how common" counts what was found, not a census [sourced unless marked].

| Mapping | How common | Examples |
|---|---|---|
| Cell = note/trigger on a pitch grid | very common (15+) | Newscool, Game of Live, Seq is Life, zellen, glitchDS, CAMUS, WolframTones |
| 1-D row bits = number / gate pattern | common | less concepts, NLC Cellular Automata, Music Thing CA card, Cellular Mod |
| Agent / collision events | common in toys | Otomata, Langton's-ant sequencers |
| Global statistic → modulation | common | Cellular Degradation, Cellular Synthesizer, Cornell FPGA |
| Cells = partials of an additive spectrum | uncommon (5) | Comajuncosas 1998 ("annoying clicks"), casynth |
| Cells = filter-bank gains on input | rare (3) | Pluggo Harmonic Filter, DAFx 1999, Csound `cell` |
| Cell groups → grain parameters | uncommon | Chaosynth (Miranda), Wolframatic (Max example), Tonemata |
| 1-D lattice = the waveform itself | rare | LASy (Chareyron 1990), coupled map lattices (2018) |
| CA triggers effects on incoming audio | uncommon | Audio Damage *Automaton* (2008), Ultomaton, Audio Automata |
| CA as audio-rate carrier | rare | gd-CAringmod (mechanism undocumented), Semiramis Cellular Noise |
| State histogram → spectrogram; CA as patch matrix; probabilistic blend | rare, academic | HMS, Cognitive Automata Synthesizer, Alloy Sounds |
| **2-D grid read along a path at audio rate (window as pickup)** | **not found** | (scanned synthesis does it with a mass-spring net) |
| **CA births/deaths as exciters of tuned resonators** | **not found** | (only the converse: a linear CA *is* Karplus–Strong) |
| CA as delay-tap / feedback matrix | not found | — |
| Cyclic / excitable CA cells as oscillators | not found | (cyclic CA only as CV in VCV) |

- **Worn out**: Life step sequencers on a scale, elementary-CA gate patterns, CA as slow modulation,
  CA triggering effects on input audio.
- **Open ground**: the window as an audio-rate pickup on a 2-D grid (the literature names the
  problem — no natural 1-D cut of a 2-D lattice — which a user-chosen window answers), CA events as
  resonator exciters, a rate control from rhythm into pitch, click-free raw CA sound [sourced: gap;
  usefulness: hypothesis]. In M4L every CA device found is MIDI or modulation except one ring
  modulator and one buffer shuffler [sourced: not exhaustive; maxforlive.com refused the fetch tool].
- **Name collision**: Audio Damage **"Automaton"** (2008, a CA-driven buffer effect): exact name, same
  niche. Near: "Automata" (Ouroboros), "Audio Automata" (M4L), Ultomaton, Tonemata. No trademark search.

## 4. What M4L allows

### 4.1 Architecture (recommended in the architecture note; [code] for the design, sources per line there)

```
 Live transport ── plugphasor~ / plugsync~ ──┐            notein ── slot index / root ──┐
                                             ▼                                          ▼
 ┌──────────────────────────────── gen~ (audio thread, source of truth) ─────────────────────────┐
 │ clock: synced (1/16 …) | free Hz | stopped → internal phasor at the last tempo                 │
 │ CA kernel N×N (user rule) ──► buffer~ ---cagrid @samps 4096 4  (3 generations + header)        │
 │   ▲ edits applied at the tick           │                                                      │
 │   └── buffer~ ---caedit (UI inbox)      ├─► window readouts: Raw wavetable · births → strikes  │
 │ slot recall: buffer~ ---capresets ──►   │   → resonator bank · activity → Gate                  │
 │   values ramped, discrete ones at tick  └─► safety stage (fixnan, fixdenorm, clip) → plugout~  │
 └──────────────────────────────────────────────────────────────────────────────────────────────┘
        ▲ messages (winx…, params)            │ peek header + newest channel, ≤ 20 fps
 ┌──── v8 / v8ui (low-priority thread) ───────▼──────────────────────────────────────────────────┐
 │ 160-px square: grid as horizontal runs, window overlay, drag; writes ROI X/Y/W/H at mouse-up   │
 │ slot table + seeds → Stored Only dict Blob (written on user actions only)                       │
 └────────────────────────────────────────────────────────────────────────────────────────────────┘
```

- Why gen~: sample-accurate ticks (tg's gen~ pulses land +1 sample after the beat [measured: tg]);
  a CA in v8 or Jitter steps on a UI/low-priority thread, so Freeze and Export would not reproduce
  what was heard [sourced; hypothesis for the render]. Cost: a 32² generation 3.9–6.0 µs, 64²
  12–19 µs [bench, not Max; gen~ factor unknown, assumed × 1–3].
- The architecture note proposes spread-ahead stepping; the engine sketch chose **one-shot** (the
  whole generation in the tick sample: atomic, less state), spread-ahead if S4 shows dropouts [code].

### 4.2 Pixel budget

Live devices are 169 px high [sourced: local Max docs]. Integer cell sizes in a 160-px square:

| Cells per side | 16 | 24 | 32 | 48 | 64 | 128 |
|---|---|---|---|---|---|---|
| px per cell (px used) | 10 (160) | 6 (144) | **5 (160)** | 3 (144) | 2 (128) | 1 (128) |
| Use [hypothesis, check C1] | editable | editable | **editable default** | readable, hard to hit | texture only | texture only |

Width beside the square: a 4 × 4 slot panel ≈ 86 px, two-column dial panels 112 px each, an output
panel 78 px; the drawn faces run 284–688 px (§7). Shipped Live devices reach 520–802 px [sourced].

### 4.3 The hardest constraints

1. **169 px**: ≤ ~40 editable cells per side; the 600² world cannot be shown without folding.
2. **The running CA state is not saved** with the Set (neither `Data` nor `buffer~` [sourced]); save
   seeds and the slot table in a Blob, restart from the seed on load.
3. **MIDI recall is ≥ 1 vector late** on the message path: 152/168 samples ≈ 3.3 ms [measured: tg];
   sample accuracy needs a `sig~` path (if M4L runs SIAI: [user report], C5) or quantising in gen~.
4. **Display cost lives in Live's UI thread**, invisible on the CPU meter: tg's two `v8ui` displays
   cost about 18 points of a core in view [measured: tg]. Redraw ≤ 15–20 fps, on change, as runs.
5. **Undo**: `live.*` set from the patch flood undo unless Hidden [sourced: guidelines]; tg: a burst
   of 8 writes = one undo step in Live 12.4 [measured: tg]. Hence recall in gen~, twins at mouse-up.
6. An instrument **cannot send MIDI** to other tracks; CA → MIDI would need a separate MIDI effect.

### 4.4 What must be checked in Max and Live (local check numbers from the notes)

| Area | Checks | Decides |
|---|---|---|
| Compile and semantics | S1 loads on 9.1.5 and 9.2.x; S2 same-sample poke→peek order; S3 4-channel `buffer~` addressing and `@cagrid` binding; S9 counter params as triggers; S10 4096-iteration loops in one sample; S11 `selector` with 9 inputs | whether the sketch runs at all |
| Exactness | S5 CA bit-exact in gen~ (host test via `tools/gen-export.sh`); S6 audio vs the transliteration; C7 Freeze/Export = real time | determinism claims |
| CPU | S4 / C4 gen~ cost at N 16/32/64, 8 and 1000 gen/s, worst-case scan, 9.1.5 | one-shot vs spread, max N, strike cap |
| Display | C1 legibility at 4–5 px, 1×/2×, both themes; C2 paint cost runs vs offscreen diff (repeat on 9.1.5); C3 image scaling blur; C6 torn reads | grid size, drawing method |
| Live behaviour | C5/T6 note → gen~ timing (message vs `sig~`); C8 Set and preset save/reload with seeds; C9/T3 undo after drawing, storing, MIDI recall; T4 recall vs automation lanes; S8 synced clock, loops, transport stop; C10 Push 3 standalone | persistence, undo, timing, Push claim |
| Ears | S7 window drags in Key and Size mode, Struck density, the Raw/Struck balance | defaults and trims |

The numbers are local to the notes; they take global check numbers when the device gets its `TODO.md`.

## 5. Engines measured

Both prototype rounds, 48 kHz, the user's rule bit-exact (11 + 192 configurations, 0 differences)
[measured: proto, r2]. "Moving" / "resizing" = the scripted window gesture (drag, width 32 → 4,
height 32 → 4, jumps; round 1 on 64², round 2 on 32²). Cost = gen~ operations per sample [code
count], never timed. All numbers [measured: proto / r2]; all verdicts [hypothesis].

| Engine | Pitched? | Rests? | Moving the window | Resizing | Clicks | Cost | Verdict |
|---|---|---|---|---|---|---|---|
| E1 raw, PoC pitch (*Size*: one cell per sample) | 58–62 % frames, f0 = size | no | material; centroid spread 0.94 oct | **pitch**: f0 47 → 214 Hz, jumps 47–333 Hz | its own edges; ROI changes not above the material on 64² | 26–42 + CA | keep as Size mode |
| E1 raw, tuned (*Key*: note = pitch) | 71–89 % | no | material; 1.1 oct (64²), 3414 → 1892 Hz across segments (32²) | **timbre**: centroid 10.1 → 6.5 kHz, 2.8 oct | on 32² ROI changes are the biggest steps (99.7th pct) until a 5 ms crossfade (59.9th) | ~42–50 + CA | **keep (Pickup)** |
| E1 read/write race, drift 1.002 / 0.75 | **0 %** | no | — | — | — | 124–179 | dropped as pitched source; open as a noise option |
| E2 CA as oscillator (periodic rules, 16²) | exact law f0 = sr/(N·P) | no | reads whole grid: no gesture | — | — | 13–376 mono (650 at N 8) | static wave after 3–51 ms; dropped from the core |
| E3 births → modal bank, all births | polyphonic | no | **transposes**: 2.4 oct drag, 4.3 oct jumps | number of notes; +3.4 dB per doubling uncompensated | none | ~460 (16 modes, stereo) | wash: 41–48 strikes/gen |
| E3 with **cap 4 strikes, stride** | polyphonic, full pitch coverage | 0.6 % | as above | +0.6 dB/doubling with 1/√cap | none | ~460 | **keep (Struck)** |
| E3 frontier-only births (SE7, 8 × 8) | 38 % of the pitches | **66 % empty gens** | — | — | none | ~460 | option "Sparse" |
| E4a Karplus–Strong, row as excitation | 83 % | no | — | — | — | ~40 | CA only colours the attack; not pursued |
| E4b LASy ring (1-D rule rewrites the loop) | 100 % | no | 2-D re-injection: weak at amount ≤ 0.5; drastic at 1 but pitch collapses (7–35 %) | — | none beyond material | 8–31 | later texture option |
| E5 event layer (clicks, gated sine, bit bursts) | partly | 46–76 % (offline quantile); **40–75 % with the causal gate** | density/activity | click count; +2.3 dB/doubling | bit bursts click on 12 % of ROI changes | ~60 | a layer; its gate taken over |
| E6 CA-routed delay network | 0 % | no | structure lost in diffusion | — | crossfades act as damping | 120–150 | dropped |
| E7 cells as spectrum (additive) | 100 % | no | barely (0.82 oct); novelty 0.32 dB | width = brightness, height ≈ nothing | none | 200–300 | dropped (static) |
| X1 orbit pickup | 97–100 % | no | barely (centroids ±6 %) | — | every ROI change (74 % > p95) until a 20 ms slew | ~80 | a Path option of Pickup |
| X2 scanned mass-spring ring | 22 % | no | — | — | — | ~23 | dropped |
| **Weaver**, Pickup + Struck 50/50 | partly | 0 | centroid 2168 → 1181 Hz, 1.0–2.2 oct within segments | level within 0.3 dB | 2 % of changes > p95 | ~520 | base of v1 |
| **Weaver Hybrid + Gate** (LPG opened by strikes, both behind the Gate) | partly | **17 % (g 0.5), 39 % (g 0.25)** | kept | gated level −1…−6 dB in closed-heavy segments | 7–11 % > p95 | ~520 | **recommended v1 chain** |

### Findings that changed the design

- **The race is noise.** With the user's rule about a third of a window's cells change per
  generation, so a table rewritten once per pass never repeats: 0 % pitched at drift 1.002 and 0.75,
  6 % at 0.125 [measured: proto]. The PoC research called the race essential; it is kept as a
  question (a "careless" noise option, cf. the workbench's `aliasing` device), not as the core.
- **All births are a wash; a cap of 4 strikes per generation, chosen by stride through the
  raster-ordered births, is the best single rule**: onsets/s 5.9 → 13.9, onset ratio 0.4 → 3 dB, full
  pitch coverage. Hash thinning keeps the wash (0.7 dB). No selection rule makes rests on NW6 (0–4 %
  empty generations) [measured: r2, R3].
- **A causal gate works.** A quantile tracker on window activity (`quant_floor`: threshold steps
  0.2 × MAD per tick, hysteresis ± 0.2 × MAD, EMA α 1/16, floor 0.02) keeps the closed fraction within
  0–0.11 of the target 1 − g across 4 rules, 2 grids and the gesture, opens about once per second and
  does not stick at mid settings. Absolute and EMA thresholds stick or depend on the rule (closed
  0–81 % at the same g) [measured: r2, R4].
- **Survival is a staircase, not a fader.** The 4 × 4 Bayer dither (cell uses `floor(s) + (bayer/16 <
  frac(s))`) is deterministic and leaves a weak imprint, but below ≈ 4.2 the grid freezes, between
  ≈ 4.2 and 6 the class changes at almost every 1/16 step (P2 → P4 → … → no repeat, births ±20 per
  generation), above ≈ 6.3 births plateau [measured: r2, R2]. Recommended dial range ≈ 4–7.5.
- **Keepers depend on grid size, edges and seed spacing** (§6.2); 16² has none (a "loop grid"); dense
  keepers stream 10–17 births/gen in an 8 × 8 window, so rests do not come from the pool [measured: r2].
- **Levels.** A ±1 table is full scale at any window size (raw: 0.0 dB per doubling, no compensation);
  Struck grows +3.4 dB per doubling without compensation, +0.5 with 1/√cells, +0.6 with cap 4 and
  1/√cap [measured: proto, r2]. The raw pickup is **14.9 dB louder** than the cap-4 bank (trim raw
  ≈ −15 dB; the concepts' −18 dB default is close) [measured: r2, R7].
- **Slots click on hard cuts** (88th–95th percentile, up to 67 % of cuts above the 95th); a 20 ms
  readout glide removes it. *Restart from the slot's seed* repeats exactly (CA and raw path to
  3.6e−13) if the read phase restarts and the cut generation's births are computed against the seed
  [measured: r2, R8].
- **E2 fell from first to seventh**: at fixed N every periodic rule is a static wave after 3–51 ms,
  perturbations jump octaves, integer N tunes in steps up to 119 cents [measured: r2, R5].
- **MIDI timing**: the Tonemata note estimates a note-triggered recall at ≈ 1.5 ms (one 64-sample
  vector, [hypothesis]); tg measured 3.3 ms (1–2 vectors) — the measured figure stands.

## 6. Concepts

### 6.1 All twelve

| Concept (author) | One line | Fate |
|---|---|---|
| Pickup (Claude) | the window read at audio rate is the waveform; Key mode (note = pitch, window = timbre) or Size mode (window size = pitch) | **recommended** as Weaver's Raw half |
| Struck (Claude) | births in the window strike a tuned resonator bank; grid row = scale degree, column = strike position and pan | **recommended** as Weaver's Struck half, built first |
| Weaver (Claude) | Pickup + Struck on one window, births also open an LPG on the raw path | **recommended**, lean form (§6.3) |
| Frontier Modal (Gemini) | a 16-cell scan bar turns frontier births/deaths into strikes on a 16-mode bank; rests from floods | merged into Struck; frontier-only births = the "Sparse" option |
| Raster Race (Gemini) | the PoC's read/write race at audio rate, `Race` vernier around 1.000 | dropped as pitched engine (measured noise); open as a noise option |
| Binary Ikeda (Gemini) | three 8 × 8 cursors: frontier clicks, gated sine, bit bursts; `Thresh` makes silence | its silence control became the Gate; three cursors dropped (fiddly in 160 px; Gemini agrees) |
| Ghost (Claude) | two lockstep twins; a note flips a glyph in one; the *difference cone* strikes the bank; no note = silence | **later** (v2 mode); not modelled offline |
| Deck (Claude) | each slot a deterministic CA one-shot (seed + rule + window + sound); Capture stores the running grid as a seed | **later** for Capture and thumbnail pads; its Seed restart is in v1 as a toggle |
| Bit (Claude) | the PoC distilled: one cell per sample, size = pitch, 4 dials, no slots | folded into Pickup's Size mode; too thin as a product |
| Demon (Claude) | a cyclic CA stepped at audio rate, every cell an oscillator | dropped from this device (foreign family; E2 static); a later mode or a separate device is the user's call |
| Lattice FDN (Gemini) | an 8 × 8 window as the scattering matrix of a delay network | dropped (E6: unpitched, structure lost) |
| Scan-Grains (Gemini) | four angled grain playheads across the grid through a formant filter | dropped (Gemini itself; nearest to Tonemata; not modelled) |

Rankings changed: `concepts.md` ranked Weaver, Struck, Ghost, Deck, Pickup, Bit, Demon and would
build Struck first (raw path as A/B); Gemini first proposed Binary Ikeda, then a lean Weaver; round 2
ranks Weaver Hybrid + Gate, Struck, Pickup. Target Weaver, built Struck first, reconciles them.

### 6.2 Rule (recommended)

- Only the user's directional family in v1: Direction (8 positions, no in-between) and Survival
  continuous by dither, range ≈ 4–7.5, integer values as reference points. Edges Mixed (Torus keeps
  only the four diagonals at 6 and floods every survival 7–8 [measured: r2]).
- **Pool per grid size** [measured: r2, R1]: **32², Mixed, spacing 5 (N/6)**: keepers NW6, NE6, SW6,
  SE6, NE7, SW7, SE7 (SE7 the sparse one, 1.9 births/gen, 45 % empty); loops N/W/E/S6 (P4), NW7–8,
  N7–8, W7–8, NE8, SW8 (P32), survival 5 (P2/P4); never offered by the randomiser: survival 1–4,
  E7–8, S7–8, SE8. **16²**: periodic only (P16; SE6 P8). **64², spacing 11**: 14 keepers. NW7, a
  keeper on 600², is a P32 loop on 32².
- **Seed spacing conflict, resolved by the newest evidence**: `concepts.md` chose ≈ N/3 (11 on 32²; the
  r0 face pictures use 11), the source analysis found N/6–N/3 both non-repeating, round 1 and the
  engine sketch use N/6; R1 shows spacing 11 loses SE6 (P2 blink) and SE7 (flood) → **N/6 (5 on 32²)**.
- Periodic foreign rules (cyclic, Greenberg–Hastings, Brian's Brain; "Demon", CA as oscillator) are
  not the core; round 2 confirmed a static wave at a fixed rate.

### 6.3 The recommended first version, concretely

All of this is a design proposal [hypothesis] built from measured model behaviour; nothing has run.

**Signal path.**

```
 clock (synced 1/16 default | free | internal when stopped) ─► CA 32×32, user rule ─► triple buffer
                                         window X Y W H (any aspect)
           ┌───────────────────────────────────┴──────────────────────────────────┐
 Raw: read window row-major, Key | Size,            Struck: births in window (prev dead, now alive)
      Smooth (stepped ↔ linear), 5 ms crossfade         → cap 4 per generation (stride), velocity = nbrs/8
      on generation and window changes                  → strum across window columns (0.9)
      → DC blocker → LPG opened by every strike         → 16-mode rotor bank, grid rows = scale degrees,
             │                                            column = pan; level × 1/√cap
             └──── Gate: quantile tracker on window activity; open fraction g; gates strikes (so the LPG)
                                     ▼
                     Mix Raw ↔ Struck (raw trim ≈ −15 dB) → Output → fixnan → fixdenorm → clip
```

**Parameters as on the face** (Gemini's ten-control proposal, adjusted to the measurements):

| Panel | Controls | Notes |
|---|---|---|
| Square | 160 × 160, 32 × 32 cells at 5 px | the window is the hero control |
| Clock / rule | **Rate** (synced 1/1–1/64, T, D; free up to ~20 Hz), **Dir** (3 × 3 glyph), **Surv** (dial ≈ 4–7.5), Hold, Step, Reseed | R3: free rates near 20 Hz blur onsets; 1/16 at 120 BPM = 8 gen/s |
| Sound | **Mix** (Raw ↔ Struck), **Gate** (target open fraction; 1 = off), **Root**, **Scale** (penta min/maj, major, minor, harmonic, bar), **Decay**, **Tone** | whether Decay and Tone each drive both engines (Gemini) or stay per engine is a listening question |
| Raw details | Pitch mode Key / Size, Smooth | on a line or a tab, not dials |
| Window | ROI X, Y, W, H as four Automated number boxes on the bottom line | written once at mouse-up; MIDI-mappable |
| Slots | 4 × 4 pads, **Slot** 1–16 (Automated), **Q** (Off · Gen · 1/16 · 1/4 · Bar), **Glide**, **Seed** Keep / Restart | §6.4 |
| Out | **Output** (−18 dB default), Keys (Split / Pitch / Slots), split note, meter | |

Struck's internal choices stay fixed in v1: cap 4 (stride), strum 0.9, 1/√cap, 16 modes. The
concepts' 96-mode bank (32 rows × 3 partials) was not modelled. No face for this lean form was drawn;
the closest drawing is the tabbed Weaver at 572 px (§7).

**What the window gesture does.** Pickup in Key mode: moving changes the material (lattice, blue
flood, noise front), height sets the dominant harmonic of a raster read [hypothesis], width the edge
density, so resizing sweeps the timbre (2.8 oct [measured: proto]); in Size mode resizing is the pitch. Struck: Y
transposes (grid rows are a fixed keyboard, top = high), H spreads the chord range, W stretches the
strum and the density, X picks the material and so the rhythm. Gesture rules after Gemini's critique:
drag inside = move only; four corner handles (drawn 5 × 5 px; Gemini asked 6–7 px outward-biased);
drag outside = rubber-band a new window; no wrap while resizing; Shift = axis/aspect lock; Cmd-drag =
pencil. During a drag `v8ui` sends `winx … winh` straight to gen~ (≈ 1 vector late); the twins are
written at mouse-up (one undo step [hypothesis: tg's 8-write burst]).

**No MIDI.** It plays from its own clock: Pickup sounds continuously, Struck strikes on every tick,
the Gate makes the rests; slots by mouse, automation of `Slot`, Push pads.

### 6.4 Slots and MIDI (recommended)

- **4 × 4** (the Octatrack's 16 scenes per part; fits 169 px; maps to Push's drum layout). A slot
  stores rule, window, rate and the sound values, plus a seed (128 bytes at 32²) [code].
- **Recall inside gen~** from a `buffer~` that v8 mirrors: one index switches everything, discrete
  values at the next tick, continuous ones ramped. The `live.*` dials are not written per recall, so
  Live's undo stays clean but they "lie" after a MIDI recall: mark that on the face (Gemini) [design;
  undo open, T3/C9]. The **slot index is one Automated parameter** (Live records and maps the jumps).
- **Default glide ≈ 20 ms**: "hard cut" means ≈ 5–20 ms, never 0 (R8). `Seed` Keep / Restart: Keep =
  the pattern evolves across jumps; Restart = an exact repeat (with R8's phase and cut-birth
  conditions). Quantise default 1/16; transport stopped → immediate.
- **Notes** (Keys = Split at C3): C1–D#2 (MIDI 36–51) recall slots 1–16, from C3 up the note sets
  Root/pitch; the slot is written before the note-on gate in one right-to-left `trigger` [sourced
  idea]. `concepts.md` maps every note below C3 with `mod 16`, so E2–B2 would repeat slots 1–8 (open).
  Program changes never reach M4L devices [sourced].
- Shift-click = store, Shift-Alt-click = clear; the bank in one Stored Only dict Blob written on those
  actions only (16 slots ≈ 3 KB, far below the 32 767-character blob limit [user report]).

### 6.5 Second-version candidates

- **Ghost** mode: a note's difference cone travels toward ↘ at about one cell per generation
  [measured: probe in `concepts.md`]; glyphs on a quiet field freeze; not modelled in either round.
- **Deck Capture** (the running grid as a slot's seed; 32-px thumbnail pads, +64 px width); **Scan**
  (an index over the *occupied* slots only, Tonemata's scaled index, so an LFO sweeps the bank);
  **Dice** (roll rule, window and sound, Shift-click to keep: Tonemata's randomise → store loop).
- The **event layer** (E5) behind the same Gate; Pickup **Paths** (Snake, Column, Ring, Orbit with a
  20 ms slew); a **Loop** length (reseed every K generations); LASy texture; the four-way recall mask.

## 7. Faces

- **Drawn** (round 0, `build/automata/design/r0/index.html`, local; [code]: drawn, not built): eight
  faces at 1×, light and dark, with 2× crops — Weaver wide **688** and tabbed **572**, Struck **572**,
  Bit **284**, Ghost **572**, Deck on Struck **636**, Gemini's Binary Ikeda **510** on our chassis —
  plus sheets for the square and the slot grids. The pictures are real CA states (↖6, mixed, 32²,
  spacing 11, generation 300), real births as flashes, a real Ghost twin run.
- **Frame**: square `v8ui` 160 × 160 at (4, 4) (concepts said (4, 5)); panels y 4, h 160; `live.dial`
  52 × 48 on tg's 54-px pitch; single-line rows y 111 / 129 / 147.
- **Pixel truth changed**: Ableton Sans has **no arrow glyphs**, so Direction is a 3 × 3 neighbourhood
  painter (`NW 6` in value strings); stacked boxes on 112/128 touch → rows 111/129/147; words do not fit
  18-px pads → the recall mask became four icon toggles; Deck's 38-px pads → 32 px (seed whole) plus a
  control row; Gemini's 128² at 1 px with 8-px windows cannot be grabbed → 32² at 5 px; Bit has no room
  for a vertical meter; the tabbed Weaver keeps 9 of 13 dials; Weaver's Raw dial "Gate" and Struck's
  "Gate Free/Held" clash by name (the Gate of §6.3 makes a rename of the note mode necessary).
- **Square**: window = 1-px accent frame, outside faded 50 %, corner handles on hover, a size tag while
  dragging; strike = the cell filled in the accent for one frame; no strum or scan head (one cue per signal).
- **Colour**: (a) the artwork as is (a white square in a dark device); (b) Live's theme and Live's
  blue (the identity blue is gone); (c) **Live's theme with pure blue for "stable"** — recommended;
  heavy in the dark theme, where the blue could lift to the artwork's HUD `#3b3bff` (not drawn).
- **Open F1–F8**: colour c; outside faded; strike flash in the accent; first face (r0: Struck at 572;
  the lead now aims at the lean Weaver, built Struck first); slot variant A vs Deck pads; recall mask
  as icons (r0; superseded by the single `Seed` toggle); Survival as a dial; Direction as the glyph.

## 8. Where Claude's side and Gemini disagree

| Point | Claude's concepts | Gemini | What the measurements say | Lead's weighing |
|---|---|---|---|---|
| First build | Struck with the raw path as A/B; Weaver ranked first | first Binary Ikeda; after the data a lean Weaver | R7: Weaver Hybrid + Gate keeps the gesture, flat level, 17–39 % rests | lean Weaver, built Struck first |
| E2 and the orbit pickup (round-1 ranks 1 and 2) | — (prototypes round 1 ranked them) | "metrics mirage", no gesture renders | R5: static wave at fixed N; R7: orbit barely follows the window | Gemini right; E2 out of the core, orbit a Path |
| Foreign rule families | user's family; cyclic only for Demon | out for good; Demon as a separate device | E2 static at fixed rate | user's family in v1; later mode or device: the user's call |
| Real silence | none built in (LPG drone, note gate) | demanded (`Thresh`); doubted a live threshold | R4: causal quantile tracker works; absolute/EMA fail | Gate taken over |
| Struck density | `Dens` by hash thinning | cap or frontier-only | R3: cap 4 stride best; hash keeps the wash; frontier only on a sparse rule | cap 4 stride; frontier as "Sparse" |
| Survival | Bayer dither 1.0–8.0 | strong idea, measure it | R2: deterministic staircase, plateau above ≈ 6.3 | dial ≈ 4–7.5 |
| Slot controls | four-way recall mask, Glide 0, lock, X/Y map, living slots | one `Seed` toggle; cut the rest; mark lying dials | R8: hard cuts click; Seed restart repeats exactly | Seed toggle; 5–20 ms glide default |
| Tonemata features | scaled index, morph, random = a mod-floe clone; avoid | steal Scan and Dice | not testable offline | Scan and Dice as later additions |
| Gesture spec | 3-px edge bands, wrap, Alt-click reseed, Alt-Shift-click next keeper | interior move, corner handles, no wrap on resize; Alt-click "resets parameters in Live" | not modelled | first three taken over; the Alt-click claim is unverified [hypothesis] |
| Controls | per-engine dials (~14) | 10 controls, Decay and Tone coupled across engines | not modelled | coupling is a listening question |
| Display size | 32² at 5 px | 128² at 1 px (or 64² at 2×) | — (C1 open) | 32² |
| The three colours as sound | births only | use frontier / stable / activity semantically | R3: frontier-only helps only on a sparse rule | "Sparse" option only |
| CPU | operation counts, C bench | "< 2 %", "20–35 % of a core" | none timed in gen~ | Gemini's percentages [hypothesis] |
| LASy | not a concept | "overlooked", 8 ops | R6: pitched only with ≥ 8 passes per ring generation; window weak | later texture option |

## 9. Risks and the cheapest experiments

**Listen first** (round 2's list; under `build/automata/proto/`, local). **Safety: every WAV is
normalised to −6 dBFS peak; the raw ones sit at −11 to −14 dBFS RMS with energy up to 20 kHz.
Limiter after the player, monitor turned down, start quiet.**

1. `round2/r7_weaver_hybrid_gate50.wav` — the proposed v1 chain, Gate 0.5, under the gesture.
2. `round2/r7_weaver_mix50.wav` — Weaver without LPG or Gate.
3. `round2/r3_NW6_32_16x16_8gps_cap4_stride.wav` — Struck with the cap …
4. `round2/r3_NW6_32_16x16_8gps_all.wav` — … against all births (the wash).
5. `round2/r7_pickup_gesture_32_roixf5.wav` — the raw pickup on 32², window crossfade.
6. `round2/r3_SE7_32_8x8_8gps_frontier.wav` — sparse rule, small window, frontier-only: strikes with rests.
7. `round2/r4_events_gate50_NW6_32.wav` — the event layer behind the causal gate.
8. `round2/r8_slots_restart_glide20.wav` — six slots, Seed restart, 20 ms glide (then `…_hard.wav`).
9. `round2/r2_sweep_NW_up_struck.wav` — the Survival sweep 1 → 8: silence, staircase, plateau.
10. `e1_gesture_poc.wav` (round 1) — the web PoC's sound, size = pitch, for reference.

| Risk | Cheapest experiment |
|---|---|
| The 32² rule sounds monotonous: chord soup in Struck, static buzz in Pickup | the ten renders above (≈ 15 min) |
| The read/write race was the point for the user | `e1_race_d1002.wav` (round 1): is this noise wanted as an option? |
| Raw dominates Struck (14.9 dB) or the coupled macros fail | listening, then a fixed trim; S7 later in Live |
| The 160-px drag feels bad; display too costly; undo floods | the **one-hour chassis probe** in Live: 160-px `v8ui` with a 32² grid, corner-handle drag, mouse-up twin writes, the gen~ kernel, slot recall by note (C1, C2, C9, C4, T3) — a `live-test` handover |
| The sketch does not compile on 9.1.5 or behaves differently | S1–S3, S9–S11 in a test patch; S5/S6 host test via `tools/gen-export.sh` (Claude may run it unattended under the `AGENTS.md` conditions) |
| CPU at 64² or with a whole-grid window | S4 / host test; the strike cap bounds the worst tick |
| MIDI recall timing, persistence, Push | C5/T6, C8, C10 in the probe or the first device test |

Not modelled yet: Ghost, Gemini's UI corrections, Size mode muting on blue floods, the lean face. The
engine sketch lags round 2: it thins by `dens` hash (0.5) without the cap 4, normalises by 1/√(W·H),
and fades window and generation changes over 3 ms (round 2: 5 ms) [code].

## 10. Questions for the user

Each with the recommended answer [hypothesis] and where it is argued.

**Identity**
- Only your directional family in v1 (Direction 8, Survival dithered ≈ 4–7.5, Mixed)? — **Yes**;
  foreign families later as a mode or a separate device, your call (§6.2; `concepts.md` Q1).
- 32 × 32 (16² a "loop" size, 64² optional, spacing N/6); the 600² canvas not part of the identity?
  — **Yes** (§6.2; Q2). Bit-exactness to the sketch: reference or invariant? — **Reference** (Q3).
- Is the 7 × 7 mod-floe grid the "grid" you meant in Tonemata? — please confirm (§2.3; Tonemata T1).

**Engine**
- Lean Weaver (Pickup + Struck + Gate) as v1, built Struck first? — **Yes** (§6.3).
- The read/write race: drop, or keep as a noise/"careless" option? — **listen to `e1_race_d1002`** (§5).
- Decay and Tone coupled across both engines, or per engine? — listen first (§8).

**Face**
- Colour c, outside faded, strike flash in the accent, Survival dial, Direction glyph? — **Yes** (F1–F3,
  F7, F8). Which face: the lean Weaver (≈ 572, tabbed), a new drawing? — **Yes** (§7; F4).
- Drop Alt-click / Alt-Shift-click for explicit Seed and Dice buttons? — open; that Alt-click resets
  parameters in Live is unverified (§8).

**Slots**
- 4 × 4, recall in gen~, `Seed` Keep / Restart, ≈ 20 ms glide, Quantise 1/16? — **Yes** (§6.4; supersedes
  Q7's Glide 0). Dials during MIDI recalls: stay, with a "recalled" marker? — **Yes** (Q8).
- Keys: Split at C3, slots C1–D#2; E2–B2? — **Split; E2–B2 ignored** [hypothesis] (Q6). Scan and Dice?
  — **v2** (§6.5). ROI drags into automation: mouse-up writes only for v0.1? — **Yes** (Q9).

**Name and licence**
- Name: "Automaton" collides with Audio Damage's product; `concepts.md` favours **Weave** or
  **Plaid** (neither checked beyond the collision list).
- Licence: the web project is CC BY-NC-SA 4.0, this repo MIT; the device re-implements the rule and
  copies no code or images — MIT is the recommendation, you decide as the author (Q10).

## 11. Document map

| File | What |
|---|---|
| `devices/automata/docs/overnight-2026-12-01.md` | the brief, the user's answers and later remark, the run's decisions D1–D7 and log (being extended) |
| `devices/automata/docs/source-analysis.md` | the artwork's rule, look, dynamics; the audio PoC, its ADRs and weaknesses; ideas left open; portability |
| `docs/research/notes/tonemata-and-preset-grids-2026-12-01.md` | Tonemata, its 7 × 7 mod-floe grid (appended section), snapshot systems, `pattrstorage`, undo, MIDI recall in M4L |
| `docs/research/notes/cellular-automata-sound-prior-art-2026-12-01.md` | academic and product prior art, rule families, the 18-row mapping taxonomy, open ground, name collisions |
| `docs/research/notes/m4l-cellular-automaton-engine-and-display-2026-12-01.md` | where the CA runs, pixel budget, drawing options, readouts, recall, constraints, checks C1–C10, gencheck'd snippets A–D, benchmarks |
| `docs/research/notes/impulse-excited-resonators-and-raw-bit-audio-2026-12-01.md` | pinged filters, modal banks, strings, FDN, 2-D mesh, scanned synthesis, raw readout; 13 gencheck'd DSP sketches |
| `devices/automata/docs/concepts.md` | Claude's seven concepts, the chassis, the rule question, the slot grid variants, comparison, Q1–Q10, names |
| `devices/automata/docs/gemini-concepts-2026-12-01.md` | Gemini's five concepts, written blind |
| `devices/automata/docs/gemini-evaluation-2026-12-01.md` | Gemini's critique of both sets against round 1 |
| `devices/automata/docs/prototypes.md` | round 1: 38 renders, E1–E7, X1–X2, the gesture measurements |
| `devices/automata/docs/prototypes-round2.md` | round 2: R1–R8 testing Gemini's claims; 68 renders; recommended defaults |
| `devices/automata/docs/face-r0-2026-12-01.md` | face mock-ups round 0, colour treatments, F1–F8 |
| `devices/automata/docs/engine-sketch.md` | the first GenExpr engine (Raw + Struck), interface, verification, cost, checks S1–S11 |
| `devices/automata/docs/research-report.md` | this report |
| `devices/automata/gen/automata_sketch.genexpr`, `devices/automata/automata_sketch.gendsp` | the engine sketch and its generated `.gendsp` |
| `devices/automata/scripts/ca_stats.mjs` | the kernel re-implementation and statistics of the source analysis |
| `devices/automata/scripts/proto/` | the Python models: `render.py` (round 1), `round2.py`, `gen_sketch_ref.py` (transliteration), CA cores, engines, metrics |
| `build/automata/proto/`, `…/proto/round2/` (local) | renders, PNGs, `metrics.json`, `round2.json`, `tables.md` |
| `build/automata/design/r0/` (local) | face PNGs, `index.html`, generator |
| `build/automata/feasibility/`, `build/automata/dsp-sketches/` (local) | the architecture note's snippets and benchmarks; the resonator note's sketches |
| `_tmp/cellular-automaton-generator-poc-audio/` (user's scratch) | the plain export of the web project's audio branch (`34806a0`) the source analysis read |
