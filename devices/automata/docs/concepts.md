# automaton — device concepts (overnight run 2026-12-01)

Date: 2026-12-01. Status: **concepts only.** Nothing was built, loaded in Max or Live, or heard. Every
"sounds like" is **[hypothesis]**. Written by Claude (concept subagent) from the brief in
`overnight-2026-12-01.md` and the research of the same night, without seeing Gemini's concepts (they
are compared afterwards).

**Evidence markers** as in `AGENTS.md`. Extra: **[measured: probe]** = a throwaway Node run in this
session on the user's rule (same kernel as `devices/automata/scripts/ca_stats.mjs`: mixed edges,
`next = cur ? (sum >= surv || ref) : !ref`), not kept in the repo; re-runnable with that script's kernel
in a few lines. Note pointers: **SA** = `source-analysis.md`, **TP** =
`docs/research/notes/tonemata-and-preset-grids-2026-12-01.md`, **PA** =
`…/cellular-automata-sound-prior-art-2026-12-01.md` (taxonomy rows "PA row N"), **EN** =
`…/m4l-cellular-automaton-engine-and-display-2026-12-01.md`, **RS** =
`…/impulse-excited-resonators-and-raw-bit-audio-2026-12-01.md`.

**User note added mid-run (2026-12-01):** in the web version the most fun is dragging the readout window,
moving and resizing it (non-square too), because that changes the sound drastically. Every concept below
therefore treats **the ROI drag as a first-class performance gesture**, says what it does to that engine,
and is judged by "how playable is it with one hand on the square" (§3 per concept, §5 column
"Performability").

---

## 1. Design frame: the chassis every concept shares

| Part | Choice | Why / evidence |
|---|---|---|
| **CA kernel** | in `gen~`, the source of truth; spread-ahead stepping (K cells per sample, catch-up at the tick) into a triple-buffered `buffer~ ---cagrid @samps 4096 4` (3 generations + header) | sample-accurate generation ticks on Live's grid, offline render = real time [sourced/measured: EN §1.1, tg pulses +1 sample]. A v8 or Jitter CA steps on the UI thread [sourced: EN §1.2–1.3] |
| **Rule** | the user's directional copy-and-invert rule as the identity (§2): Direction 8 positions, Survival 1.0–8.0 continuous by ordered dither, Edges Mixed (original) / Torus | §2 |
| **Grid size** | `N` ∈ {16, 32, 64}, default **32 × 32**; NMAX 64; changing N reseeds | 32² = 5-px cells in a 160-px square, editable; 64² = 2 px, texture only [hypothesis, check C1 in EN]. 600² is out: it does not fit 169 px and folds one-cell structures [sourced: SA §1.6, §5.3] |
| **Seed** | the original lattice of dead lines on live ground, spacing auto-scaled: 5 at 16², **11 at 32²**, 21 at 64² (≈ N/3) | with spacing 100 small grids lock into periods ≤ 64; with spacing n/6…n/3 32² ran 4000 generations without repeat [measured: ca_stats, SA §1.8] |
| **Cost** | ~20 ops per cell per generation; 32² at 100 gen/s ≈ 0.06 % of a core, at 1 kHz 0.4–0.6 % (C bench, gen~ ×1–3 unknown) | [bench, not Max: EN §1.1 table]; check C4 |
| **Display** | `v8ui` **160 × 160 px at face (4, 5)**, redraw only on a new generation, ≤ 20 fps, horizontal runs + one fill; three states: dead = display background, **stable** (alive, left neighbour alive) = the identity blue, **frontier** (alive, left dead) = text tone | the artwork's three colours are semantic [sourced: SA §1.6]; tg's display path and costs [measured: EN §1.4, §2.4] |
| **Clock** | `Rate`: synced 1/1 … 1/64 incl. T and D from `plugphasor~`, or `Free` 0.1 Hz … 1 kHz (log); transport stopped → an internal phasor at the last tempo (tg precedent); `Hold` (stop stepping, sound keeps reading), `Step` (one generation) | rhythm ↔ pitch crossing is open ground [hypothesis: PA §6.5]; transport-off fallback [code: EN §5] |
| **Generation change** | every readout crossfades previous → newest generation over `Glide` 0–50 ms (default 3 ms), in gen~ | snippet C [code: EN §3.1]; the PoC clicked once per generation [code: SA §2.6] |
| **Edits** | UI writes cells and seeds to an inbox `buffer~ ---caedit`, applied by gen~ at the next tick | [code: EN snippet B] |
| **Persistence** | seed (128 B at 32²) + slot table in a Stored Only `dict` Blob, written on user actions only; the running state is not saved, a load restarts from the seed | [sourced: EN §4.1, §5]; aliasing "Table" precedent |
| **MIDI** | instrument on a MIDI track; `Keys` = Split (default) / Pitch / Slots; **Split at C3**: notes below recall slots, `slot = (note − 36) mod 16` (C1 = slot 1, Push's 4×4 drum layout), notes from C3 up play pitch | program changes never reach M4L [sourced: TP §4.7]; a note range that is both slot and pitch collides [hypothesis: TP §4.7.6] |
| **No MIDI** | every concept runs from the clock alone; notes are optional producers (pitch, gate, slot) | user brief |
| **Safety** | DC blocker → `fixnan`/`fixdenorm` → `clip ±1` last; raw paths default −18 dB; strike sums normalised by 1/√(strikes) | `.claude/rules/gen.md`; RS §6 (N coherent strikes add N×) |
| **Face measures** | tg's house measures: panels y 4 h 161, 4-px gutters; `live.dial` 52 × 48 at a 54-px column pitch, dial rows y 6 and y 58; single-line controls 15 px on rows y 112 / 128 / **147**; Ableton Sans 9.5 pt | `devices/tg/docs/gui.md` §1 |

### 1.1 The ROI gesture (all concepts)

The ROI is a rectangle of any aspect ratio, 1 × 1 … N × N cells, reading wraps across the grid edges
(`% N`, as snippet C).

| In the 160-px square (32² = 5-px cells) | Does |
|---|---|
| drag **inside** the ROI | move it (cell steps; wraps) |
| drag on an **edge / corner** (3-px hit band; for W or H < 3 cells a 4-px tab outside the corner) | resize that edge / both, any aspect ratio |
| drag **outside** the ROI | rubber-band a new ROI from the press cell |
| Shift while moving / resizing | lock the axis / keep the aspect ratio |
| double-click | ROI ↔ whole grid (and back to the last ROI) |
| **Cmd-drag** | pencil: draw/erase cells (first cell decides), into `---caedit` |
| Alt-click | reseed (lattice); Alt-Shift-click: next keeper rule, grid kept (the web `r`) |

- **Data path:** during a drag the `v8ui` sends `roi x y w h` straight to gen~ (≈ 1 vector late, tg
  measured 152–168 samples for messages [measured: EN §4.3]); the four Automated `live.numbox` twins
  **ROI X, ROI Y, ROI W, ROI H** are written once at mouse-up (one undo step [hypothesis: tg's 8-write
  burst = 1 step, TP §4.3]).
- **Drastic, not subtle:** the ROI jumps at once (only the 3-ms readout crossfade), no slew by default;
  `ROI Slew` 0–500 ms is an option for glides (fractional origin, bilinear read in raw engines).
- **Mapping and automation:** the four twins sit on the face (a 110-px row of four 26-px LCD boxes on the
  bottom line y 147), so Live's MIDI Map mode can reach them; Push bank 1 = ROI X, ROI Y, ROI W, ROI H,
  Rate, Direction, Survival, Slot. Recording a *drag* into automation needs `live.*` writes during the
  drag: [open], new check (undo entries per write, C9 in EN).
- **Slots:** the ROI is part of every slot (§4); a recall moves it.

---

## 2. The rule question

The user's rule: `next = cur ? (sum >= survival || ref) : !ref` with ref = one of 8 neighbours. A dead
cell copies the inverse of its reference neighbour; patterns travel away from the reference direction
and fold into XOR/Sierpinski triangles [measured: ca_stats, SA §1.2]. The 8 keepers (diagonals × 6/7)
are **6 distinct dynamics** (↗ = transpose of ↙) [measured: SA §1.2].

### 2.1 Options

| Option | What it is | Sound [hypothesis] | Face | Cost / risk |
|---|---|---|---|---|
| **R1 The user's family, fully exposed** | Direction (8) × Survival (1–8) = 64 rules, not only the 8 keepers; Edges Mixed / Torus | Survival acts like a **class knob**: ↖4 freezes by gen 3, ↖5 blinks at period 2, ↑6 locks into period 64, diagonals 6/7 weave without repeat, ↖8 and ←7 return after exactly 1024 generations on 600² [measured: SA §1.8]. So the family already spans silence → buzz (period 2) → pitched bands → noise. Direction = the travel of the material against the readout | one look: three colours, plaid, rails, fronts — the artwork | none new. **But the keeper pool is grid-size dependent:** on 32² (spacing 11) ↖6/↖7 stay active (196 / 225 births per generation over the grid), ↑6 too (91), while **↘6 froze** (≈ 1 birth per generation, 96 % alive) [measured: probe, gens 100–600] |
| R2 Add families | Life-like B/S masks (free in the kernel: rule table, EN snippet A), Generations / Brian's Brain (3+ states, trails), cyclic / Greenberg–Hastings (n states), 1-D elementary as a scrolling row history | wider: decays and constant traffic (Brian's Brain), periodic-by-construction oscillators (cyclic), but Life "dies down" on small grids and is the worn-out default [sourced: PA §4, §5 row 1] | multi-state cells need extra colours; the artwork's identity blurs; a 1-D history is Tonemata's territory [sourced: TP §C] | every family changes what "birth" means for each engine; display and readout per family |
| R3 Continuous / morphable rule | (a) probabilistic mix of two rules per cell; (b) a λ sweep through one family (Beyls' "tuning knob" [sourced: PA §1.1]); (c) **ordered dither**: a 4 × 4 Bayer threshold per cell decides whether it uses rule A or B | (a) adds noise everywhere and is not reproducible unless hashed; (c) is deterministic (Freeze/Export match) and sweeps monotonically; bifurcations still jump (a knob cannot make freeze → weave smooth) | (c) can be shown: the dither pattern is static, cells under A vs B are the same colours | (c) ≈ 3 ops per cell; no other product exposes a continuous rule morph [sourced: PA §6.7] |

### 2.2 Recommendation

**R1 + R3(c) on Survival only, plus Edges.** `Direction` stays 8 discrete positions (a travel
direction has no "between"); `Survival` is a float 1.0–8.0, cell (x, y) uses `floor(s) +
(bayer4(x, y) / 16 < frac(s))`. `Edges` Mixed (default, the original's clamp-left/top + wrap-right/bottom,
whose top and left edges are 1-D automata that inject structure [code: SA §1.2]) or Torus. A curated
**keeper list per grid size** (offline with `ca_stats.mjs`, before any face is built) feeds Alt-Shift-click
and the randomiser. Families from R2 come in **only as an engine mode that needs them** (the cyclic
family for concept 3, *Demon*), never as a general "rule menu". No Life.

Why: the family already contains the temporal classes sound needs (freeze, period 2, long periods,
noise); its travel direction is the one thing no other CA instrument has, and it is the user's own work.
The dither turns the one musically ordered axis into a performable knob without breaking determinism.
[hypothesis for the musical claim; the dynamics are measured]

---

## 3. Seven concepts

Common to all: the chassis (§1), the ROI gesture (§1.1), the slot grid of §4 (variant A unless said).
Face sketches: 169 px high; numbers are px; `( )` = a 52 × 48 dial box, `[ ]` = a 15-px single-line
control; `▐` = meter.

### 3.1 Pickup — the ROI as a pickup, read at audio rate (raw)

**Idea.** The ROI's cells, read along a path at audio rate, *are* the waveform; the CA rewrites it every
generation (scanned synthesis whose slow object is the automaton).

**Sounds like [hypothesis].** Lattice regions: hollow, pitched combs (square-wave relatives); noise
fronts: bright hiss over the pitch; blue floods: near-silence after the DC blocker. At 1/16 the timbre
changes in steps on the beat; at 200 gen/s it becomes a rough, grainy tone.

**Cells → sound.** Path over the ROI: `Raster` (row-major, the PoC), `Snake` (boustrophedon, no jump at
row ends), `Column` (column-major), `Ring` (the ROI's border, 2(W+H)−4 cells). Alive = +1, dead = −1.
Phase φ at f Hz reads cell `floor(φ·L)`; `Smooth` 0 = stepped (aliasing kept as character, as the
workbench's aliasing device), 1 = linear between cells; polyBLEP while f·L < 0.5 fs (at L = 32: f < 750 Hz
at 48 kHz) [sourced: RS §5]. Generation change = 3-ms crossfade; a resize keeps φ normalised, so the
read position never resets (the PoC reset it and clicked [code: SA §2.6]).

**Engine and face parameters (8).** Path · Rate · Smooth · Glide · Tone (SVF LP/BP cutoff) · Reso ·
Drive (tanh) · Decay (LPG; at max = Drone). Plus Pitch mode `Key | Size`.

**The ROI gesture does (drastic).** In `Key` mode the pitch is the note and the ROI shape is the timbre:
for a raster read each row takes 1/H of the period, so **H sets the dominant harmonic** (32 × 2 → 2nd,
4 × 16 → 16th) and **W the edge density** (brightness). A 32 × 1 row and a 1 × 32 column have the same
length and different material: across vs along the travel direction [hypothesis on the H formant;
arithmetic for the rest]. In `Size` mode (the PoC's one cell per sample) the ROI size **is the pitch**:
32 × 32 → 46.9 Hz, 8 × 8 → 750 Hz, 4 × 4 → 3 kHz at 48 kHz [code: SA §2.2].

**Pitch and time.** Key: note from C3 up → f (mono, last note; glide = Glide); without notes `Root`.
Size: integer lengths only, follows the host rate (honest PoC behaviour). No MIDI: LPG at Drone, plays
forever.

**Slots.** Path, Rate, Survival, Direction, ROI, Tone set; seed optional (mask §4). A hard cut changes
material and, in Size mode, pitch.

**Originality.** PA row 10 (2-D grid read along a path at audio rate) was **not found** anywhere; GJ18
names the "no natural 1-D cut" problem, which the user-chosen path answers [sourced: PA §1.2, §6.1].
Nearest: scanned synthesis (mass-spring, not a CA) and the user's own PoC. Tonemata overlap: low (its
grains come from a 1-D row).

**Cost / risk.** Readout 20–40 ops per sample [code: RS §5]; CA negligible. Risk: the author's own fear
of "a standing harmonic tone" [sourced: SA §2.6]; at the cell level 32² regions keep flipping 25–35 % of
cells per generation [measured: SA §1.8], whether the *spectrum* moves is [open]. Binary full scale →
level accidents (−18 dB default, safety stage).

**One hand on the square: 5/5.** Every drag changes pitch or formant at once.

```
x 4            164 168              280 284              396 400       486 490      568 | 572
  +--------------+ +----------------+ +----------------+ +-----------+ +-----------+
  | CA 32 x 32   | |(Rate  )(Path  )| |(Tone  )(Reso  )| | # # # #   | |(Output)  ▐|
  | 5-px cells   | | 1/16    Snake  | | 2.1k    0.30   | | # # # #   | |          ▐|
  |   +-------+  | |(Smooth)(Glide )| |(Drive )(Decay )| | # # # #   | |(Root  )  ▐|
  |   |  ROI  |  | | 0.50    3 ms   | | 0.20    Drone  | | # # # #   | |  C2      ▐|
  |   +-------+  | |[Dir ↖][Surv6.0]| |[Pitch Key|Size]| |[Slot   5 ]| |[Keys Split]|
  |              | |[Edges Mixed   ]| |[Seed 11][Hold] | |[Q    1/16]| |[Split  C3]|
  | 160 x 160    | |[X 8][Y 8][W16][H 2]  [Step][N 32]| |[Glide 0ms]| |           |
  +--------------+ +----------------+ +----------------+ +-----------+ +-----------+
   at (4,5)          Engine 112          Tone 112          Slots 86     Out 78
```

---

### 3.2 Struck — births strike a tuned resonator field

**Idea.** Every cell born inside the ROI strikes a resonator; the cell's grid row is its pitch
(scale degree), its column the strike position (timbre and pan) — the automaton plays a struck surface.

**Sounds like [hypothesis].** Lattices: regular, mallet-like ostinati on a few pitches; noise fronts:
showers of bell and marimba hits; the directional travel: runs that drift down (or up) the scale.

**Cells → sound.** At each tick, births in the ROI (previous dead, newest alive) are collected.
`Strum` 0 = all at the tick (burst); 1 = column c fires at phase c/W of the generation period, so **the
ROI's width is the strum's time axis** [code: EN snippet C]. Velocity = live neighbours / 8. Thinning
`Dens` 0–100 % by a seeded hash of (cell, generation): reproducible renders [hypothesis: EN §5, C7].
Each strike = one-sample impulse into the mode of its row (one-sample impulses into a resonator are
click-free by nature; the resonator *is* the envelope).
Density, measured on 32², spacing 11, ↖6, generations 100–600: **≈ 15 births per generation in an
8 × 8 ROI (max 49), ≈ 7 in a 32 × 1 row, ≈ 196 in the whole grid** [measured: probe]. At 1/16 and 120 BPM
(8 gen/s) an 8 × 8 ROI gives ≈ 120 strikes/s: `Dens` is necessary, not cosmetic.

**Engine.** Up to 32 pitched rows × 3 partials = 96 complex-rotor modes (4 mul + 2 add each; cannot grow
under modulation) [measured: RS §1], coefficients only on change; ≈ 1300 ops per sample [code count: RS §2].
Partials by `Structure`: harmonic ↔ free bar (1 : 2.756 : 5.404) ↔ membrane (1 : 1.593 : 2.136)
[sourced: RS §2]. Column → position comb `sin((k+1)π p)` and pan.

**Face parameters (8).** Rate · Scale · Decay (T60 20 ms – 8 s) · Structure · Bright (high modes
shorter) · Dens · Strum · Root.

**The ROI gesture does (drastic).** **Y = transposition** through the scale (rows are absolute grid
rows, top = high); **H = the chord / range** (1 row = one pitch, rhythm only; 32 rows = 6 octaves of
pentatonic); **W = strum length and density**; X = which material (lattice → regular rhythm, front →
bursts). A 1 × 1 ROI plays one note with the cell's own rhythm; a 1 × 32 column is a harp across the
whole scale. [arithmetic + hypothesis]

**Pitch and time.** Notes from C3 up set `Root` (scale transposes, last note wins); `Scale`: Penta maj,
Penta min, Major, Minor, Whole tone, Harmonic (row k = partial k+1 of Root). Time: the generation clock
on Live's grid; `Gate` Free / Held (strikes pass only while a note is held). No MIDI: Free, Root param.

**Slots.** Rule, ROI, Rate, Scale, Decay, Structure, Dens, Strum; seed optional. A hard cut quantised
to 1/16 = a new pattern-and-chord on the beat.

**Originality.** PA row 16 (CA events as resonator exciters) **not found** in papers, plug-ins, Eurorack
or M4L [sourced: PA §6.2]; nearest in Max is Pluggo's Harmonic Filter (CA gates band-passes on input,
PA row 6). **Tonemata overlap (honest):** v2's `pulse` "blends continuous sound with strikes triggered by
cell changes" [observed: TP §C] — strikes from cell changes exist there, but as grains of a 1-D buffer,
not as tuned resonators addressed by 2-D position.

**Cost / risk.** Low DSP risk (linear, stable); 96 modes in gen~ [open, C4]. Display: births in the ROI
flash in the accent for one frame (the one cue for "struck").

**One hand on the square: 5/5.** Up/down transposes, height spreads the chord, width stretches the run.

```
x 4            164 168              280 284              396 400       486 490      568 | 572
  +--------------+ +----------------+ +----------------+ +-----------+ +-----------+
  | CA 32 x 32   | |(Rate  )(Strum )| |(Decay )(Struct)| | # # # #   | |(Output)  ▐|
  | births in ROI| | 1/16    0.70   | | 1.2 s   Bar    | | # # # #   | |          ▐|
  | flash accent | |(Dens  )(Bright)| |(Root  )        | | # # # #   | |          ▐|
  |    +--+      | | 40 %    0.5    | |  C2            | | # # # #   | |          ▐|
  |    |  | ROI  | |[Dir ↖][Surv6.0]| |[Scale Penta  ] | |[Slot   5 ]| |[Keys Split]|
  |    +--+      | |[Edges Mixed   ]| |[Gate Free    ] | |[Q    1/16]| |[Split  C3]|
  |              | |[X 8][Y 4][W 3][H 20] [Hold][Step] | |[Glide 0ms]| |           |
  +--------------+ +----------------+ +----------------+ +-----------+ +-----------+
                     Clock/rule 112      Resonator 112     Slots 86     Out 78
```

---

### 3.3 Demon — every cell an oscillator (cyclic automaton; found nowhere)

**Idea.** A cyclic CA (n states; a cell advances when ≥ θ neighbours hold its successor) settles into
spiral waves in which **every cell cycles with period n** [sourced: PA §4]; stepped at audio rate, the
field is a bank of phase-locked oscillators, and the ROI is a microphone summing their phases.

**Sounds like [hypothesis].** A note reseeds the field: noise (random states, "consuming blocks") that
condenses into a tone as demons form — a natural noisy attack settling to a steady pitch, like
Chaosynth's "noisy attack to steady tone" [sourced: PA §1.2]. Intermediate θ never settles: turbulence.

**Cells → sound.** Output = Σ over the ROI of `cos(2π·state/n)` (or a saw), normalised by √L. Generation
rate **R = f·n** (f = note): 110 Hz at n = 8 → 880 gen/s; ceiling ≈ 4 kHz gen/s → 500 Hz at n = 8,
1 kHz at n = 4. Generation steps are the samples of a staircase at R; a 1-pole smoother (`Smooth`) at R/2.
`Rate` in Free mode spans **1 Hz → 4 kHz**: below ~20 Hz each excited cell in the ROI fires a click
(rhythm), above it the field is a pitch — one knob from rhythm to pitch [hypothesis: PA §6.5].

**Engine and face parameters (7).** States n (3–16) · Threshold θ (1–4) · Rate/Pitch · Smooth · Tone ·
Drive · Level; neighbourhood Moore / von Neumann.

**The ROI gesture does (drastic).** A small ROI on one spiral arm = few cells in phase = loud, saw-like;
an ROI around a spiral core holds all phases → **cancellation, near-silence**; a thin line across arms =
a phase ramp = comb-like colour. Moving the ROI changes level and timbre by large amounts
[hypothesis: arithmetic on phase sums].

**Square and mouse.** Display is **stroboscopic**: only generations with `g mod n = 0` are shown, so the
spirals stand still while sounding (`Strobe` offset turns them) [code idea]. n states as n shades of the
accent. Cmd-drag draws "defects" (state-1 cells) = new spiral sources = audible beating until absorbed.

**Pitch and time.** The note (C3 up) sets R; mono; a note-on reseeds from a seed number (hash, so
renders repeat). No MIDI: Free rate, the field never reseeds unless Alt-click; at slow rates it is a
clicking rhythm field.

**Slots.** n, θ, seed number, ROI, Rate, sound; a hard cut reseeds (a new attack).

**Originality.** PA row 18 (excitable / cyclic cells as oscillators) **not found**; cyclic CAs appear only
as visual / CV sources (VCV CyclicCA) [sourced: PA §2.2, §6.4]. Tonemata overlap: none.

**Cost / risk.** High. 24² at 4 kHz ≈ 1 % of a core in C, ×3 for gen~ ≈ 3–4 %; 32² ≈ 7 % [bench, not
Max: EN §1.1]; mono. A **second rule family** (departs from the user's rule; R2). Settle time and whether
a settled field is a usable tone are [open]; display strobe at 20 fps is [open].

**One hand on the square: 3/5.** The ROI changes level and colour strongly, but pitch is the note's.

```
x 4            164 168              280 284              396 400       486 490      568 | 572
  +--------------+ +----------------+ +----------------+ +-----------+ +-----------+
  | 24 x 24      | |(States)(Thresh)| |(Smooth)(Tone  )| | # # # #   | |(Output)  ▐|
  | 6-px cells   | |  8       2     | | 0.5     3.0k   | | # # # #   | |          ▐|
  | spirals,     | |(Rate  )(Strobe)| |(Drive )        | | # # # #   | |          ▐|
  | shades of    | | Key     0      | | 0.1            | | # # # #   | |          ▐|
  | the accent   | |[Nbhd Moore    ]| |[Seed  4711   ] | |[Slot   5 ]| |[Keys Split]|
  |              | |[Reseed on note]| |[Hold][Step]    | |[Q    1/16]| |[Split  C3]|
  | 144 used     | |[X 3][Y 9][W 6][H 6]               | |[Glide 0ms]| |           |
  +--------------+ +----------------+ +----------------+ +-----------+ +-----------+
```

---

### 3.4 Ghost — the difference between two twins is the sound (found nowhere)

**Idea.** Two copies of the same CA run in lockstep. A note flips a small glyph in copy B only. The sound
is **where A and B differ**: the perturbation's light cone, which the directional rule carries away from
the reference direction. No note, no difference, **silence**.

**Measured basis [measured: probe].** In a running 32² field (spacing 11, ↖6, generation 200) a 2 × 2
flip at row 8, column 4 differed in 18 cells after 6 generations (rows 7–15, columns 4–11), 34 after 12,
72 after 20 (rows 7–27, columns 4–23): **the cone grows toward ↘ at about one cell per generation and
barely upward**. On the quiet blue ground (all alive) small dead glyphs (2 × 2, a 6-cell line, a plus)
simply **freeze** within 24 generations — so the field must be kept active, and the glyph is an XOR flip,
not "draw dead cells".

**Sounds like [hypothesis].** Each note becomes a cascade: a strike at its own pitch, then a widening
fan of strikes stepping down the scale and later in time, then a fizzing tail — a fractal echo whose
slope is the Direction.

**Cells → sound.** Newly differing cells (A≠B now, A=B before) inside the ROI strike the resonator
field of *Struck* (shared code; row = scale degree). `Heal` 1–64 generations: a cell that has differed
longer copies B → A, so the cone has a finite tail; Heal off = the difference fills the grid (a drone).
The field itself is not heard; `Field` (Off · Low) can add a little of Struck's own strikes.

**Face parameters (8).** Rate · Heal · Glyph (size 1–3, or velocity) · Decay · Structure · Scale ·
Root · Drops (auto-perturbation rate when no MIDI: Off, 1/1 … 1/16, seeded rows).

**The ROI gesture does (drastic).** The ROI is the listening window: **moving it right = later echo**
(delay = Δx / generation rate: 8 columns at 1/16 and 120 BPM = 1 s), **down = lower part of the cascade
only**, **above the note's row = silence** (the cone barely rises), tall and thin = arpeggio, wide =
long smear. Echo timing, pitch set and presence all depend on the window.

**Pitch and time.** A note's pitch picks the row it is written into (scale degree, Root = bottom row);
column = `Write X` (default 2, the left edge). Direction = echo slope: ↖ falls, ↙ rises, ← stays on its
row [hypothesis beyond ↖]. No MIDI: `Drops` writes glyphs on the clock; Alt-click drops one by hand.

**Slots.** Rule, Heal, ROI, Write X, Scale, sound; the twins are not part of a slot (a recall heals all).

**Originality.** No CA sound work in PA uses a difference field; the physics literature analyses CAs by
"damage spreading" [hypothesis: term from outside our notes, no audio use found]. Closest: PA §6.8
(closing the loop, input writes cells), which this does with notes. Tonemata overlap: none.

**Cost / risk.** Two kernels (2 × negligible) + the bank. Risk medium: notes into a frozen region make
no cone ("dead notes") → the field needs active rules and periodic reseed (I16 entropy reseed, SA §1.4);
behaviour for other directions and survivals is [open], testable offline before any gen~ code.

**One hand on the square: 4/5.** The window shapes every echo, but sound needs notes or Drops.

```
x 4            164 168              280 284              396 400       486 490      568 | 572
  +--------------+ +----------------+ +----------------+ +-----------+ +-----------+
  | field dim,   | |(Rate  )(Heal  )| |(Decay )(Struct)| | # # # #   | |(Output)  ▐|
  | differences  | | 1/16    16 g   | | 2.0 s   Bar    | | # # # #   | |          ▐|
  | in accent    | |(Glyph )(Drops )| |(Root  )(Field )| | # # # #   | |          ▐|
  |  .\    +--+  | | Vel     Off    | |  C2     Off    | | # # # #   | |          ▐|
  |   .\\  |  |  | |[Dir ↖][Surv6.0]| |[Scale Penta  ] | |[Slot   5 ]| |[Keys Split]|
  |    .\\\+--+  | |[Write X  2    ]| |[Hold][Step]    | |[Q    1/16]| |[Split  C3]|
  |  cone → ROI  | |[X20][Y 8][W 4][H16]               | |[Glide 0ms]| |           |
  +--------------+ +----------------+ +----------------+ +-----------+ +-----------+
```

---

### 3.5 Bit — the web PoC, distilled (deliberately minimal)

**Idea.** One cell per sample, 1-bit, no interpolation: the ROI raster is the waveform and its size is
its pitch — the web version's most fun gesture, and nothing else.

**Sounds like [hypothesis].** Buzzy, aliased, Raster-Noton-ish 1-bit tones that change on every
generation; small ROIs whistle, large ones growl into clicks.

**Cells → sound.** Raster of W × H, ±1, read one cell per sample (pitch = sr / (W·H): 16 × 16 → 187.5 Hz,
8 × 8 → 750 Hz at 48 kHz [code: SA §2.2]); fixed 2-ms generation crossfade; DC blocker; an LPG struck
by every generation tick and by notes (velocity). Aliasing kept.

**Face parameters (4).** Rate · Decay (LPG; max = drone) · Tone · Output. No slot grid. No Direction or
Survival on the face: Alt-Shift-click = next keeper rule (grid kept), Alt-click = reseed.

**The ROI gesture does (drastic).** Pitch and timbre at once: shrink = up, widen = down, aspect = which
lines of material (exactly the PoC).

**Pitch and time.** No keyed pitch (integer lengths, host-rate dependent; said plainly in the README).
Notes only strike the LPG; without MIDI the generation ticks do.

**Slots.** None. Live's device presets and Rack Macro Variations are the "grid" [sourced: TP §3.3]. This
concept tests whether the internal grid is needed at all.

**Originality.** Lowest of the seven (the user's own PoC), yet raw cell → sample synthesis exists in no
M4L device found [sourced: PA §6.3].

**Cost / risk.** Lowest: ~15 ops per sample; one week of work on the chassis. Risk: harshness, level, and
the PoC author's "pretty disappointment" for a wavetable-only device [sourced: SA §2.6].

**One hand on the square: 5/5** — it is the one-hand device.

```
x 4            164 168              280 | 284
  +--------------+ +----------------+
  | CA 32 x 32   | |(Rate  )(Decay )|
  |              | | 1/16    0.4 s  |
  |   +------+   | |(Tone  )(Output)|
  |   | ROI  |   | | 4.0k    -18 dB |
  |   +------+   | |[X 8 ][Y 8 ]   ▐|
  |              | |[W 16][H 4 ]   ▐|
  | 160 x 160    | |[Hold][Step]   ▐|
  +--------------+ +----------------+
```

---

### 3.6 Deck — the slot grid is the instrument (performance cut machine)

**Idea.** Each slot is a complete, deterministic **automaton one-shot**: seed cells + rule + ROI + rate +
sound. A pad or a note restarts the CA from that seed on the grid, so the same evolution — and the same
sound — unfolds every time: a drum rack whose samples are automata.

**Sounds like [hypothesis].** Sixteen repeatable gestures (a lattice that melts into hiss in 2 bars, a
struck run that falls down the scale), cut against each other on the beat.

**Cells → sound.** Engine = Struck and Pickup (both, per-slot `Engine` Raw · Struck · Both), so Deck
is a slot concept on top of 3.1/3.2. Note-on below the split → at the quantise point gen~ copies the
slot's seed into the generation being written (EN snippet D + seed copy, 1024 cells at 32²), resets the
generation counter, and recalls the slot's values; the readout crossfade covers the switch.
Note-off per slot: `Hold` (keeps evolving) · `Freeze` (stops stepping, the sound loops) · `Choke` (20-ms
fade). Velocity → level and Dens.

**The pads.** 4 × 4 pads of **38 px** with 2-px gaps = a **158-px second square**; each pad shows its
seed as a **32 × 32 thumbnail at 1 px per cell** (redrawn only on store); the playing pad is framed
(one cue). Click = play; **Shift-click = Capture**: store the *current* grid as the new seed (a moment of
the evolution becomes a start; "age as material" [sourced: SA §1.4, §6.7]) with ROI and sound;
Shift-Alt-click = clear; drag pad → pad = copy.

**The ROI gesture does (drastic).** While a slot runs, dragging the ROI is a live variation of that
one-shot (pitch / chord / formant as in 3.1/3.2); the next trigger returns to the stored ROI unless
`Latch ROI` is on; Capture keeps the dragged ROI. One hand on the square, one on pads or keys.

**Pitch and time.** Notes from C3 up transpose Root (Struck) or play the pitch (Raw); quantise Off ·
1/16 · 1/8 · 1/4 · Bar (default 1/16). No MIDI: pads by mouse, Push pads via the Automated `Slot`
parameter, or `Follow` (next slot every 1, 2, 4 bars; or the living grid, §4 variant C).

**Originality.** A drum rack of deterministic CA one-shots: not found. **Honest overlap:** Newscool's
presets load whole boards [sourced: TP §2]; Tonemata's trigger "presets reset the pattern using r-seed"
and its 7 × 7 grid of presets [observed: TP §C, §B]. Deck differs in storing *cells*, capturing a
running state, restarting on the note grid, and showing seeds as thumbnails — but the grid-as-hero is the
same family as Tonemata/mod-floe.

**Cost / risk.** Seed copy at the tick ≈ 2 × 1024 peek/poke [code]; slot table ≤ 16 × (128 B + ~24
values), far below the blob limit [sourced: TP §4.4]. UI risk medium (two `v8ui` surfaces, thumbnails);
undo per Capture = one dict write [hypothesis, check C9].

**One hand on the square: 4/5** (the square varies; the pads are the instrument).

```
x 4            164 168            326 330              442 446              558 562      640 | 644
  +--------------+ +----------------+ +----------------+ +----------------+ +-----------+
  | CA 32 x 32   | | [##][##][##][##] |(Rate  )(Engine)| |(Decay )(Tone  )| |(Output)  ▐|
  | (the slot    | | [##][##][##][##] | 1/16    Both   | | 1.2 s   2.1k   | |          ▐|
  |  playing)    | | [##][##][##][##] |(Dens  )(Strum )| |(Root  )(Drive )| |          ▐|
  |   +-----+    | | [##][##][##][##] | 40 %    0.7    | |  C2     0.2    | |          ▐|
  |   | ROI |    | | 4 x 4 pads 38 px |[NoteOff Hold  ]| |[Scale Penta  ] | |[Keys Split]|
  |   +-----+    | | seed thumbnails  |[Q 1/16][Follow]| |[Latch ROI    ] | |[Split  C3]|
  | 160 x 160    | | 158 x 158        |[X][Y][W][H]    | |[Slot 5][Hold]  | |           |
  +--------------+ +----------------+ +----------------+ +----------------+ +-----------+
                    Pads 158             Play 112            Sound 112        Out 78
```

---

### 3.7 Weaver — raw and struck from one window (hybrid)

**Idea.** One ROI feeds two engines: Pickup reads it as the waveform, Struck turns its births into
strikes — and the births also strike an LPG on the raw path and can excite the resonators with the raw
signal itself. The user's two readings (raw / impulse) in one instrument, balanced by one knob.

**Sounds like [hypothesis].** From a buzzing, evolving tone (Raw) through a plucked, gated version of it
(raw through the LPG, opened by births: the PoC's designed "event layer", I4 [code: SA §3]) to pitched
bells struck by the same pattern; `Feed` sends the raw buzz into the resonators (Rings-style exciter).

**Cells → sound.** 3.1 + 3.2 on the same ROI; `Mix` Raw ↔ Struck; `Gate` = births open the raw LPG;
`Feed` 0–1 = raw into the bank. One Root / Scale: Raw's pitch = Root (Key mode), Struck's rows on the
scale above it.

**Face parameters (≈ 14 + chassis).** Rate · Path · Smooth · Tone · Gate · Mix · Feed · Decay ·
Structure · Dens · Strum · Scale · Root · Output.

**The ROI gesture does (drastic).** Both at once: height = Raw's formant harmonic **and** Struck's chord
range; Y = Struck's transposition **and** new raw material; width = edge density **and** strum length.
The most drastic window of the seven.

**Pitch, time, slots.** As 3.1/3.2; slot grid variant A, Deck's Capture and seed semantics optional.

**Originality.** Combines PA rows 10 and 16 (both not found) with the event layer the PoC designed and
never built [code: SA §3 I4]. Tonemata overlap: the continuous ↔ strike blend is the idea of its `pulse`
[observed: TP §C]; the readings (2-D window, tuned modes) are not.

**Cost / risk.** CPU ≈ 1400 ops per sample (low); risk is **UI and tuning**: 16+ parameters, two pitch
logics in one face; widest device.

**One hand on the square: 5/5.**

```
x 4            164 168              280 284              396 400              512 516       602 606      684 | 688
  +--------------+ +----------------+ +----------------+ +----------------+ +-----------+ +-----------+
  | CA 32 x 32   | |(Rate  )(Dens  )| |(Path  )(Smooth)| |(Decay )(Struct)| | # # # #   | |(Output)  ▐|
  |              | | 1/16    40 %   | | Snake   0.5    | | 1.2 s   Bar    | | # # # #   | |          ▐|
  |   +-----+    | |(Strum )(Mix   )| |(Tone  )(Gate  )| |(Feed  )(Root  )| | # # # #   | |          ▐|
  |   | ROI |    | | 0.7     50 %   | | 2.1k    0.6    | | 0.2     C2     | | # # # #   | |          ▐|
  |   +-----+    | |[Dir ↖][Surv6.0]| |[Glide 3 ms   ] | |[Scale Penta  ] | |[Slot   5 ]| |[Keys Split]|
  |              | |[Edges Mixed   ]| |[Hold][Step]    | |[Bright 0.5   ] | |[Q    1/16]| |[Split  C3]|
  | 160 x 160    | |[X][Y][W][H]    | |                | |                | |[Glide 0ms]| |           |
  +--------------+ +----------------+ +----------------+ +----------------+ +-----------+ +-----------+
                    Clock/rule 112      Raw 112             Struck 112        Slots 86      Out 78
```
A 572-px variant folds Raw and Struck into one tabbed panel (tg's Edit Channel tab precedent).

---

## 4. The slot grid as its own design

Independent of the engine. Shared rules for all variants:

- **What a slot stores:** everything the engine plays: Direction, Survival, Edges, Rate, ROI X/Y/W/H,
  the engine's sound values, and the **seed** (cells, 128 B at 32²). Not stored (global): Output, Keys,
  Split, Quantise, Glide, the Recall mask, grid size N (a change of N reseeds).
- **Recall mask** (four toggles, global): `Sound · Rule · ROI · Seed`; default Sound, Rule, ROI **on**,
  Seed **off** (the pattern keeps evolving across jumps; with Seed on, a jump is a restart). This is the
  "exclude from recall" every system has [sourced: TP §3.6.4], at a granularity one can see.
- **Recall:** in gen~ from a slot `buffer~` that v8 mirrors (EN snippet D): all values switch in one
  sample, discrete ones (Direction, Survival's integer part, Edges, seed) at the next generation tick,
  continuous ones ramp over `Glide` 0–2000 ms (0 = hard cut). `Quantise` Off · Gen · 1/16 · 1/4 · Bar;
  transport stopped → immediate [code: EN §4.3].
- **Dials vs recall:** the dials are the manual layer. A recall sets gen~'s values; touching a dial
  afterwards takes over that one parameter until the next recall. A **mouse** recall also writes the
  `live.*` twins (one undo step [hypothesis T3]); a MIDI- or clock-driven recall does not (no undo flood,
  no automation override [sourced: TP §4.3, EN §4.2]). [open: whether players accept dials that do not
  follow MIDI recalls; alternative: the face greys the dials' value text while a recalled value rules.]
- **The slot index** is one Automated `live.numbox` `Slot` 1–16: Live records, automates and maps the
  jumps; Push pads and clip automation sequence them [sourced: TP §3.6.5].
- **MIDI-note recall:** Keys = Split, notes below C3 → `(note − 36) mod 16`; written before any note-on
  gate in one right-to-left `trigger` so both reach gen~ in the same vector [sourced: TP §4.7.3]; timing
  "tight" (≈ 1–2 vectors, 3.3 ms measured in tg) or exact with Quantise.
- **Storage:** the whole bank in one Stored Only `dict` Blob, written on Store / Clear / Capture only;
  16 slots × (128 B seed + ~24 values) ≈ 3 KB, ≈ 6 KB as hex; at 64² seeds ≈ 16 KB hex, still below the
  32 767-character blob figure [user report: TP §4.4]. Factory bank as the Initial Value.
- **Gestures:** click = recall, Shift-click = store (Deck: Capture), Shift-Alt-click = clear, Cmd-click =
  lock the slot [sourced pattern: mod-floe click / shift-click / shift-opt-click, TP §B; tg dice].

### 4.1 Variant A — 4 × 4 cut pads (recommended)

16 pads of 18 px with 2-px gaps = 78 × 78 in an 86-px panel; below: `Slot`, `Q`, `Glide` on y 109 / 128
/ 147. Stored = light, empty = dark, active = framed. Hard cut by default (Glide 0, Q 1/16). Same size
as an Octatrack part's 16 scenes [sourced: TP §3.1]. Deck enlarges it to 38-px pads with thumbnails.

### 4.2 Variant B — the map (X/Y morph between four slots)

The 16 slots sit on a 4 × 4 map; two Automated parameters `Map X`, `Map Y` (0–3) place a cursor; the
continuous values are a **bilinear blend of the four surrounding slots**, discrete ones come from the
nearest slot (switching at a tick). Dragging the cursor, an LFO or a clip envelope travels through the
bank. Deliberately **not** mod-floe's previous↔current morph + scaled index + random trigger
[observed: TP §B] — that would be a clone. Cost: four slot reads + 24 lerps per sample, nil. Risk: a
blend of two rules is a dither (R3c), audible [hypothesis] but deterministic.

### 4.3 Variant C — living slots

The 4 × 4 slot grid is itself a tiny automaton (the user's rule at 4 × 4, torus, stepped once per bar):
its alive cells are the slots that may play; `Follow` advances the play head in reading order to the
next alive slot every 1 / 2 / 4 bars. A sequenced, slowly mutating index with no extra UI beyond the
pads' alive marks. **Risk:** a 4 × 4 grid locks into short cycles fast (16² already did, SA §1.8); a
gimmick unless it sounds better than `Follow` in order or random [hypothesis]. Build last, if at all.

---

## 5. Comparison

Scores 1–5 (5 = best; for risk and CPU 5 = lowest), all [hypothesis] except where §3 cites a measurement.
"Visible link" = how clearly the face shows that this pattern makes this sound. "Performability" = one
hand on the square (§1.1), from the user's note.

| Concept | Originality | Musical use | Visible link | Performability | Build risk | CPU | Width px |
|---|---|---|---|---|---|---|---|
| 3.1 Pickup | 4 | 3 | 4 | **5** | 4 | 5 | 572 |
| 3.2 Struck | 4 | **5** | **5** | **5** | **5** | 4 | 572 |
| 3.3 Demon | **5** | 2 | 3 | 3 | 1 | 2 | 572 |
| 3.4 Ghost | **5** | 4 | **5** | 4 | 3 | 4 | 572 |
| 3.5 Bit | 2 | 2 | 4 | **5** | **5** | 5 | 284 |
| 3.6 Deck | 3 | 4 | 4 | 4 | 3 | 4 | 644 |
| 3.7 Weaver | 4 | **5** | 4 | **5** | 2 | 4 | 688 (572 tabbed) |

### 5.1 Ranking

1. **Weaver** — the user's brief in one device (raw *and* impulse from one window), the most drastic ROI
   gesture; its risk is the face, not the DSP.
2. **Struck** — the strongest single idea: open ground (PA row 16), linear and stable, tuned under
   MIDI, and the drag maps onto transposition / chord / strum.
3. **Ghost** — the most original and the most "instrument-like" with MIDI (each note grows its own
   cascade); needs offline proof that notes rarely die.
4. **Deck** — the best answer to "grid of jumps": determinism makes every slot a repeatable gesture.
5. **Pickup** — the user's lineage and open ground, but its musical risk (static or harsh spectra) is real.
6. **Bit** — the cheapest prototype and a good test, too thin as a product.
7. **Demon** — the boldest synthesis idea, the weakest fit: a foreign rule family, CPU at audio rate, mono,
   unknown settle behaviour.

### 5.2 Build first

**Struck on the full chassis, with variant A pads and Bit's raw path as an internal A/B switch.**
Reasons: it de-risks every shared part (gen~ kernel with the user's rule, triple buffer, `v8ui` square,
the ROI gesture with its four twins, slot recall in gen~, Keys split) behind the DSP with the lowest risk;
the raw path is ~15 ops and gives the user the web version's drag-to-pitch gesture on day one, so the
two readings can be heard side by side before Weaver's face is designed.

### 5.3 Strongest combination

**Weaver's two readings on one ROI + Deck's slot semantics (seed per slot, Capture, deterministic
restart on the note grid) + Ghost as a third mode later** (it reuses the kernel and the resonator bank;
the cost is a second CA copy). The ROI stays the hero gesture throughout; the pads are the second hand.

### 5.4 What I would not build

- **Demon as the first device or as a mode of this one**: a second rule family, audio-rate stepping,
  mono; keep it as an offline experiment (a Node probe of settle times) and maybe a later device.
- **A 2-D waveguide membrane on the grid**: lowest mode 727 Hz at 32² at the stability limit [measured:
  RS §4.1], 4 %+ of a core in C; the grid-as-membrane is literal but pitch-bound.
- **The CA as delay-tap / FDN matrix** (PA row 17): safe [measured: RS §3.2] but the CA's structure is
  barely audible through diffusion; an effect, not this instrument.
- **Life-like, Brian's Brain or a rule menu**: worn out or identity-blurring (§2).
- **A 1-D row history display**: Tonemata's territory.
- **FFT / additive / Walsh readings**: the user's PoC rejected FFT as "washed out" [sourced: SA §3 R1];
  additive rows read as organ drawbars, not as this artwork.
- **A 7 × 7 grid with previous↔current morph, scaled index and a random trigger**: that is mod-floe.
- **CA → MIDI out**: an instrument cannot send MIDI to other tracks [sourced: EN §5].
- **The 600² world**: it cannot be shown in 169 px without folding the one-cell structures.

---

## 6. Open questions for the user

| # | Question | Recommended answer |
|---|---|---|
| Q1 | Rule: only your directional family (all 64 rules, Survival continuous by dither, Edges Mixed/Torus), no other families? | **Yes**; cyclic only if Demon is ever built |
| Q2 | Grid 32 × 32 default (16 / 64 as options), seed spacing scaled to ≈ N/3; the 600² canvas is not part of the identity? | **Yes** |
| Q3 | Bit-exactness to the sketch (default ↖6, mixed edges, pre-step colouring): reference or invariant? | **Reference**: the kernel is bit-exact anyway (cheap); colouring may be post-step if it reads better |
| Q4 | Colours: the artwork's pure blue for "stable" in both Live themes, the rest from Live's theme? | **Yes**, checked in light and dark |
| Q5 | First build Struck (with the raw path as A/B), or Bit first as a one-week chassis test? | **Struck** |
| Q6 | Keys: Split at C3, slots on C1–D#2 (Push 4 × 4 drum layout), pitch from C3 up? | **Yes**, plus Keys = Pitch / Slots modes |
| Q7 | Slot recall default: hard cut on 1/16, Recall mask Sound + Rule + ROI on, Seed off? | **Yes** |
| Q8 | Dials during MIDI-driven recalls: stay where they are (manual layer), or follow (undo/automation cost)? | **Stay**, follow only on mouse recalls |
| Q9 | Recording ROI drags into automation: worth an undo probe now, or mouse-up writes only for v0.1? | **Mouse-up only for v0.1**, probe later |
| Q10 | Licence: the web project is CC BY-NC-SA; the device re-implements the rule (no code or images copied) under MIT — fine? | **Yes, MIT**; you decide, as the author |

---

## 7. Name ideas

The working name collides: **Audio Damage "Automaton"** (2008) is a CA-driven audio effect, same niche
[sourced: PA §7]. Near misses to avoid: Automata (Ouroboros), Audio Automata (M4L), Ultomaton, Tonemata,
Cellular Automata (NLC). None of the candidates below was checked beyond the prior-art note's collision
list: a product-name search is [open].

| Name | One line |
|---|---|
| **Weave** | the author's own word for the keeper rules' look ("2-D weave", SA §1.3); short, a verb too |
| **Plaid** | the artwork's plaid of white rails and blue fields (SA §1.9) |
| **Frontier** | the canonical name of the black state, where the rule works (SA §1.6) |
| **Coastline** | noise fronts eroding the lattice "like a coastline" (SA §1.9) |
| **Refdir** | the rule's own parameter; nerdy, unmistakable |
| **Copy Invert** | the rule in two words; descriptive |
| **Rails** | the hard white seed lines that persist as ghosts |
| **Blue Flood** | the rule's resting state; also a mood |
| **Pickup** | the ROI as a pickup on a moving surface (generic word; fits 3.1/3.7) |
| **Strike Field** | fits 3.2/3.7; descriptive |
| **Ghost Cone** | fits 3.4; the light cone of a note |
| **Sierpinski Harp** | literal and playful; long |

Favourites: **Weave** (if free) or **Plaid**: both name the artwork, not the technique, and neither
contains "automat".
