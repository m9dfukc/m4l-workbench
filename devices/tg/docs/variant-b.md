# tg B "Step" — the network on Live's grid

**Status (2026-12-01, overnight):** built and checked offline: engine `gen/tg_b.genexpr` → `tg_b.gendsp`
(gencheck green for 9.1.5 and 9.2.0), host test 91 of 91 checks pass (18 null tests bit-exact against A),
shell `tg B.amxd` (check_shell_b OK, regenerated after A's shell round 3), preview rendered and looked at,
smoke run in standalone Max OK (clean console). Not run in Live. **Nobody has heard it.**

Built unattended in the overnight run of 2026-12-01 from `variants-ideas.md` §2 and §10.1. Every decision
below is Claude's, none is the user's. Evidence markers as in `AGENTS.md`: [measured: host] = the C++
export of `tg_b.gendsp` (standalone Max 9.2.1) run by `test/host/run_b.sh`; [code] = written, not run.

> **Ears:** limiter after the device and the monitor turned down before the first test. Step makes the
> network hop between notes on the grid; steps from a low note to a high one are sudden, and Pluck at
> 20 ms clicks. Peaks stayed below −0.1 dBFS in every offline render, the output ceiling and the safety
> clip are A's.

## The idea in three sentences

Every voice on a note value (or on Man) looks at the shared table only on its own beat and holds what it
saw until the next one: a held frequency read is a held pitch, a held amplitude read a held level, so the
drone becomes an eight-part pattern on Live's grid. The held pitch snaps to a scale, by default the
overtone series of a low C, so the eight voices always form one harmonic chord and almost repeat, like a
Rungler built from tg's own table. Step blends between that pattern (100 %) and A's continuous network
(0 %), and Pluck turns every step into a pluck.

## How to try it in the first minute

1. Load `tg B.amxd` on a MIDI track, limiter after it, and **press play in Live** (with the transport
   stopped the pattern freezes into one chord: that is by design, decision B7).
2. Listen: a bass on 1/16 (C1 / C2 and rests), above it voices on 1/8, 1/8T, 1/4 and 1/2, all on notes of
   the C overtone series; the pattern keeps its home notes and wanders off them.
3. Turn **Step** (Perform panel, right column, top) slowly down to 0 %: the steps melt into a sliding,
   unquantised drone; back up and they lock to the grid again.
4. Turn **Pluck** (below Step) to about 300 ms: every step becomes a pluck, the rests become audible as
   gaps.
5. Change **Scale** to Pent and **Root** to A, or **Glide** to 120 ms for a slurred pattern.
6. Play **G** on the keyboard (any octave): voice 8 (on Man) takes a new bass note on every key press. Set
   any other voice's Sync to Man and its key (C … F♯) clocks it by hand.
7. The X/Y pad in the scope strums across the scale (it moves every read and FM value at once).

## What changed against A

**Engine** (`gen/tg_b.genexpr`, a copy of `tg.genexpr` at commit ebb7870; A's loop order — steps A, B, C —
untouched):

| Item | B | Neutral (= A) |
|---|---|---|
| Held reads | per voice `hf`, `ha` (new `vs` channels 18, 19), latched on the voice's sync pulse: `ha = a` in step A, `hf = f` in step C | — |
| Used reads | `a_used = a + st (ha − a)`; `st = stepamt` for voices on a note value or Man, 0 on Off | `stepamt` 0 |
| Pitch | `F = F_live + st (Fg − F_live)`, `Fg` = Glide one-pole of `quant(FMOut (1 − clamp(hf, 0, 1)))` | `stepamt` 0 |
| Scale `quant` | Off; Harmonic = `root · max(1, round(F / root))`, root in octave 1 (C1 = 32.7 Hz); Chromatic, Major, Minor, minor Pentatonic, Whole tone through a 12 × 7 `Data` "pitch class → semitones to the nearest allowed" (ties downwards), written at reset; bypassed below 20 Hz | — |
| Pluck (`stepdecay`) | per voice an envelope restarted by the pulse, 20 ms … 10 s to −60 dB in 15 exponential steps, 16th position Off; 2 ms smoothing (its attack); gain `1 − on · st · (1 − env)` on the **audible** output only: the table keeps the undamped value | Off, or `st` 0 |
| FM value of note-value voices | `stepfm` 0 = the voice's own free FM value (A: the tempo-derived one, below 1.2 Hz) | `stepfm` 1 |
| Pan, scope | pan and the scope ring take the used reads, so a held step keeps its place and the dots hop | follows from `st` 0 |
| Test frames | `tgstate` frames 48 – 63: F used and the audible gain per voice (host test only; the shell's 48-frame `buffer~` does not receive them) | no effect on audio [measured: host, the null tests] |

New Params: `stepamt` 0 … 1 (default 1), `stepscale` 0 … 6 (1), `steproot` 0 … 11 (0), `stepglide` 0 … 500 ms
(15), `stepdecay` 0 … 15 (15 = Off), `stepfm` 0 / 1 (0). Names carry the prefix `step` because `step` and
`scale` are GenExpr operators. A's `synclen` and `syncphase` stay in the engine at their defaults.
**Neutral setting: `stepamt` 0 and `stepfm` 1 is A sample for sample** [measured: host, 18 scenarios].

**Face** (`tg B.amxd`, 918 × 169, from `scripts/bootstrap_shell_b.py`, which imports A's generator and
never edits it): Voices and Scope panels as A; the Perform panel three columns wide (546 4 166 161):
X · Y · **Step** / FM · Read · **Pluck** on the dial rows, **Scale · Root · Glide** on the label and bottom
lines; Sync Length and Phase are gone from the face and from the parameters; Reverb and Out moved 54 px
right. The displays are A's (`tg_voices.js`, `tg_scope.js`, unchanged, no B scripts): the Sync menus'
outline flash shows every step, the scope's dots hop between held positions, the table band shows the
default ring. Push: Main has Step and Step Decay in place of Sync Length / Phase, and a new bank "Step".

| New control | Long / Short name | Values | Rect |
|---|---|---|---|
| Step | Step / Step | 0 … 100 %, default 100 % | 658 6 52 48 |
| Pluck | Step Decay / Pluck | enum 20 ms … 10 s, Off (16), default Off | 658 58 52 48 |
| Scale | Scale / Scale | Off · Harm · Chrom · Major · Minor · Pent · Whole, default Harm | 550 147 52 15 (live.menu, the Sync painter) |
| Root | Root / Root | C … B, default C | 604 147 52 15 |
| Glide | Glide / Glide | 0 … 500 ms, default 15 ms | 658 147 52 15 |

Each has an info text for users (in the generator; `check_shell_b.py` checks all four places).

## The default state

| | Voice 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
|---|---|---|---|---|---|---|---|---|
| Sync | 1/16 | 1/8 | 1/8T | 1/4 | 1/16 | 1/2 | 1/8 | Man (G) |
| FM (top of the range) | 0.62 (53 Hz) | 0.74 | 0.68 | 0.80 (≈ 600 Hz) | 0.71 | 0.66 | 0.77 | 0.70 (111 Hz) |
| Band | 0.66 | 0.71 | 0.69 | 0.74 | 0.70 | 0.68 | 0.72 | 0.75 |
| Freq read → voice | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 1 |
| Amp read → voice | 4 | 5 | 6 | 7 | 8 | 1 | 2 | 3 |

The reads form a ring (voice k hears voice k + 1 for pitch, k + 3 for level; the bar values are the inverse
of the default Read Curve, e.g. 0.0605, 0.2945). Step 100 %, Scale Harm, Root C, Glide 15 ms, Pluck Off,
everything else as A. The development switch `xsyncfm` loads as **1** (A: 2), see decision B3.

What it does [measured: host, 120 BPM, 12 s, glide 0]: held pitches per voice, as note names (`.` = below
20 Hz, a near-silent rhythm step):

```
v1 1/16  C2 C2 C2 C2 .  C2 C1 C2 C2 C2 C2 C2 .  C2 C1 C2 C2 C1 C2 .  C2 .  C2 C2 C2 C2 C1 C2 .
v2 1/8   .  E3 E3 E3 .  E3 E3 E3 E3 E3 E3 E3 E3 E3 E3 E3 E3 E3 E3 E3 E3 E3 E3 E3 C3 C3 E3 C3 E3
v3 1/8T  C1 G2 .  G2 .  G2 G2 C1 .  .  .  .  C1 G2 G2 G2 G2 .  G2 G2 C2 G2 G2 C1 .  G2 C1 G2 G2
v4 1/4   G4 C4 F#4 F#4 G4 G4 G4 A#3 G4 G4 G4 G4 G4 G4 C3 C2 G4 . G4 G4 G4 E4 G4
v7 1/8   C1 C4 G2 C4 E3 C4 G3 C4 C4 A#3 C4 E3 C4 G2 C4 C1 C4 .  C4 C2 C4 C3 C4 E3 C4 A#3 C4 C4 G3
```

(F♯4 is the 11th harmonic, 49 cents below F♯; A♯3 the 7th.) Distinct held pitches in 12 s per voice 1 … 7:
13, 8, 16, 8, 10, 4, 10. With the transport stopped it holds the chord 65.4 · 163.5 · 98.1 · 392.4 · 130.8 ·
65.4 · 261.6 · 98.1 Hz (C2 E3 G2 G4 C3 C2 C4 G2).

## Test results

Host test (`test/host/run_b.sh`, log `build/tg/host-b/run.log`, local) [measured: host]: **91 checks pass.**

- **Null test, neutral setting** (`stepamt` 0, `stepfm` 1): 18 scenarios (A's defaults with and without the
  reverb, rhythm, tone, both extremes, sync at 120 BPM, a jump, a 3-beat loop with late messages, stop and
  restart, Man triggers, B's default values, `xsyncfm` 0, value jumps, 44.1 kHz with vector 256, 96 kHz at
  90 BPM, and every other Step control away from its default): **max |A − B| = 0** on out1/out2 and on the
  tap, pulse logs identical.
- Held pitch: F constant between two pulses of a voice in 388 of 388 segments; every held F ≥ 20 Hz on
  its scale within **0.0001 cent** (Harmonic 342 values; all seven scales × roots C and G, ≈ 255 values each,
  only allowed pitch classes); scale Off: 5 of 241 held F on the chromatic grid (i.e. unquantised).
- Man: one step per trigger change exactly at the change (4 of 4), F constant between them; transport
  stopped: no pulse, every stepping voice holds one pitch; a voice on Off stays continuous.
- Glide 200 ms: 190 steps glide, all monotonic. Pluck 20 ms: the gain falls below 0.01 before the next step
  in 175 of 175 steps and opens on the step in 175; Pluck Off: gain exactly 1.
- The default: every voice audible (RMS of output × gain 0.40 … 0.58 per voice); spectral flux per 1/16
  0.521 against 0.007 for the same chord held (not one static chord); with every voice on 1/4 the flux at
  the steps is **5.3 ×** the flux between them (A with the same values 1.0 ×, B at Step 0 1.1 ×): the sound
  changes on the grid and stands in between.
- Health: every render finite, outputs below full scale (worst −0.1 dBFS at the extremes: every value at
  the top, all voices on 1/32T at 999 BPM, Pluck 20 ms, Glide 500 ms, at 44.1 / 48 / 96 kHz); determinism:
  the default rendered twice is bit-identical; m4l-analyze: default −2.3 dBFS peak, −15.5 dBFS RMS, DC 0.
- Cost: 60 s of the default at 48 kHz render in 1.76 s (A: 1.45 s): 2.9 % against 2.4 % of one core on the development machine.
- `tools/check.sh tg` (no-write run): gencheck 9.1.5 / 9.2.0 green for `tg_b.genexpr` alone and inlined;
  `tg_b.gendsp` equals what check.sh writes; `tg B.amxd` parses; `check_shell_b.py` OK (A's 600-line
  checker run with B's expectations: parameters, rects, info texts, overlaps, wiring, banks, project) plus
  B's own checks (the init chain bangs the Sync menus and the Step controls; Step → `* 0.01` → `stepamt`).

Smoke run in standalone Max 9.2.1 (`test/smoke_b/run_smoke_b.sh`, A's machinery on `tg B.amxd`; summary in
`build/tg/smoke-b/summary.txt`, local) [measured: smoke]: **check_smoke OK** — 0 error and 0 warning lines in
the console from the load on, so `gen~ @gen tg_b` compiled; both buffers bound and written by the engine;
all 26 timeline steps reached; the init chain's 60 banged controls output their values (70 of 71 live.*
objects also output a value at load without a bang); Edit Channel rows, Trig, MIDI C … G / A → the trigger
counters and one engine pulse per note as expected; 814 of 814 cords present; every painter and both
display scripts loaded. Default state with Run on (no transport outside Live, so the held chord): 5 s,
peak −5.9 dBFS, RMS −16.6 dBFS, finite, 0 samples at the clip. Not covered there: tempo and note-value
steps (no `plugsync~` outside Live; the host test covers them), Live's parameter host, real mouse input,
the look in Live.

Preview (`test/preview/render_preview_b.py`, face read from `tg B.amxd`, the displays fed a real engine state
from the host render): `build/tg/preview-b/tg-b-dark@2x.png`, `tg-b-light@2x.png` and three more scenes
each (hover, Freq page in the NET view, Pent / Pluck 118 ms / Step 60 %). Looked at: panels, grid lines and
labels sit on A's lines; the scope shows a few still dots (held reads), the table band the ring.

## Not heard yet (by ear only)

- Whether the patterns groove, and the default state (sync choices, FM ranges, the ring) — the most likely
  thing to be wrong.
- `xsyncfm` 1 against 2 in B (decision B3): 2 locks the patterns into 1 – 3-note loops within two bars.
- Glide 15 ms and the Pluck range; whether Pluck should be on by default (decision B4).
- The bass voice 1 at 1/16 between C1 and C2 at 53 Hz top: may be too low or too busy.
- Harmonic at low FM values: a voice whose FM value is below about 100 Hz only reaches C1, C2, G2 (few
  harmonics below its top); intended as bass, may sound static.
- The stopped transport (a sounding, frozen chord).
- Live: the whole device (it has run in standalone Max only, see the smoke run).

## Decisions taken (Claude, unattended)

| # | Decision | Reason |
|---|---|---|
| B1 | Param names `stepamt`, `stepscale`, `steproot`, `stepglide`, `stepdecay`, `stepfm` | `step` and `scale` are GenExpr operators; a common prefix keeps the messages readable |
| B2 | A's `xsyncfm` is kept untouched; the brief's "syncfm" (tempo-derived FM on note values) is the new `stepfm` | they are different things: `xsyncfm` = what a pulse resets, `stepfm` = which FM value a note-value voice uses |
| B3 | B's shell loads `xsyncfm 1` (A: 2) | measured: with 2 every grid pulse resets every oscillator's phase, the network restarts from almost the same state each step and the patterns lock into 1 – 3-note loops (distinct pitches per voice 1 – 4 in 12 s); with 1 the phases keep running and the patterns wander with home notes (4 – 16). The switch is in the patching view: 2 is one click away |
| B4 | Pluck default Off | brief; and with the transport stopped a plucked device would fall silent a second after loading. The legato steps alone show the idea; Pluck is the second move in "how to try it" |
| B5 | Pluck as a 16-step enum dial (20 ms … 10 s exponential, then Off), Long name "Step Decay", Short "Pluck" | an enum gives a readable "Off" on the dial (a float dial cannot show text with the shared painter); "Decay" is already the reverb's dial next to it |
| B6 | The envelope's depth is `Step × on`, and only the audible output fades | Step stays one "how much grid" macro; the network keeps running under the plucks (brief) |
| B7 | Stopped transport: no pulses, the chord is held (A's N9) | brief; Man voices still step from the keyboard |
| B8 | Pan and the scope use the used reads | a held step keeps its place in the stereo field; the scope's dots hop (brief) |
| B9 | Linear (Hz) glide | simplest, exact at 0; a log glide is a later refinement |
| B10 | Sync Length and Sync Phase off the face, not parameters; engine defaults | they only matter for the tempo-derived FM value (`stepfm` 1) and the reset phase; brief |
| B11 | Default reads as a ring (k → k + 1 for pitch, k → k + 3 for level) | the brief's "reads spread": A's mock-up values all read slots 3 … 5 through the default Read Curve; the ring gives more varied patterns (measured, distinct pitches per voice) and draws as a ring in NET |
| B12 | Voice 8 (Man) FM 0.70 (111 Hz top) instead of 0.85 | the Man voice holds its note until played; at 850 Hz that was a constant high tone; now a bass the keyboard plays |
| B13 | The init chain also bangs the Sync menus and the Step controls | their defaults differ from the engine's Param defaults; does not rely on live.* sending their values at load |
| B14 | No B display scripts | the brief needs no new display; A's scripts show the steps (flash, hopping dots) |
| B15 | Host harness: `run_b.sh` derives the B build from A's `render.cpp` at build time (sed: namespace, include, 64-frame tgstate) instead of a copy; the preview reads the face from the `.amxd` | no duplicate harness to drift; the preview shows the shell as generated |

## Files

`gen/tg_b.genexpr` → `tg_b.gendsp`; `tg B.amxd` ← `scripts/bootstrap_shell_b.py`, checked by
`scripts/check_shell_b.py`; `test/host/run_b.sh`, `check_renders_b.py`; `test/smoke_b/run_smoke_b.sh`;
`test/preview/make_preview_b.mjs`, `render_preview_b.py`. Runtime files of `tg B.amxd` (all listed in its
project): `tg_b.gendsp`, `tg_voices.js`, `tg_scope.js`, `tg_paint_dial.js`, `tg_paint_tab.js`,
`tg_paint_number.js`, `tg_paint_sync.js`, `tg_paint_toggle.js`.

Smallest convincing version (brief 10.11): not needed, the full version was built.
