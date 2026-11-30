# tg — ideas for the variants B / C / D

Written in the overnight run of 2026-12-01 by the ideas subagent, for the lead and the builder agents.
The user's brief: up to three alternative versions of the instrument ("tg B", "tg C", "tg D"; "tg A" is
the device as designed), each with a matching face, "from additional FX to general architectural
changes … anything that is musical and fits the basic idea. I want to be surprised and thrilled."

Evidence: everything here is a **proposal**. Statements about A's engine are **[code]** (read from
`gen/tg.genexpr`, `engine-interface.md`); every claim about how a variant sounds is a **[hypothesis]**
until the user has heard it; "offline" names what a builder can check tonight without ears. Nothing
here is decided by the user and nothing was cross-checked with Gemini (`counterparts.md` asks for that
before a DSP direction is written into a design doc; for one-night experiments the lead decides).

The names are working names. Letters follow the build order of §10.

## 0. Common ground for every variant

**The idea all of them keep:** eight free-running FM voices that modulate each other through one
shared table of their own outputs; band-pass, peak normaliser with the Damping time, pan. A variant
changes *who writes the table, who reads it, when, or who plays it*, not the voice.

**Files (one variant = letter `b`):**

| What | From | To | Note |
|---|---|---|---|
| Engine | `gen/tg.genexpr` | `gen/tg_b.genexpr` → `tg_b.gendsp` (`gen~ @gen tg_b`) | a copy, not a `require` (no nested `require` on 9.1.5; the file is one flat patcher) |
| Displays | `js/src/tg_voices.ts`, `tg_scope.ts` | `js/src/tg_b_voices.ts`, `tg_b_scope.ts` → `tg_b_*.js`, only where the display changes | `tools/js-build.mjs tg` builds entries named `tg_*.ts`; **`tgb_*.ts` (decision N1) would not be built** without a tool change, so `tg_b_*` is proposed for both layers. The pure models (`engine_model.ts`, `voices_model.ts`, `scope_model.ts`, `kit.ts`) are imported, not copied; new laws get a model file and a test |
| Painters | `tg_paint_*.js` | shared | the variants lie in the same folder and load the same files, as aliasing's two devices do |
| Shell | `scripts/bootstrap_shell.py` (being built) | a variant module that imports it and writes `tg B.amxd` | import, do not edit: several builders may run in parallel |
| Tests | `test/host/run.sh`, `check_renders.py`, `js/test/*.test.ts` | `test/host/run_b.sh`, `check_renders_b.py`, `js/test/tg_b_*.test.ts` | the C++ export (`tools/gen-export.sh tg tg_b`) starts standalone Max: one export at a time, by the agent that holds that permission tonight |
| Preview | `test/preview/make_preview.mjs` (face boxes hard-wired, 864 px) | a variant scene or a copy, output `build/tg/preview-b/` | the user looks at these first |
| Notes | — | `docs/variant-b.md` (what changed, how to try it, what is unheard) | the lead fills "Variants B / C / D" in `overnight-2026-12-01.md` |

Once `tg B.amxd` exists, step 6 of `tools/check.sh` reads it for the README parameter blocks: keep the
variants out of the reference with `<!-- params-skip: tg B.amxd -->` (aliasing does that for
`StepProbe.amxd`) until the user keeps one.

**The neutral setting.** Wherever possible a variant has a setting at which it *is* A, and the host
test proves it by a null test against A's renders on `out3` (the voice sum before the output stage)
or on the outputs. This is the strongest offline check there is for a chaotic engine: it shows that
the copy did not break the loop order (`signal-flow.md` §4), and the user can turn one control from
"A" to "new" and hear exactly what the idea adds.

**Bounds that must survive every change** (`port-decisions.md` §3.9):
- table values are written clipped to ±1; the voice normaliser gives |y| ≤ 1;
- F stays in `[0, 2·FMOut]`; nothing new may multiply F by a table value twice;
- anything fed back (a delay, an input, a held value) enters the table through the same ±1 clip and
  never adds gain inside the loop;
- the safety stage (`fixnan` → `fixdenorm` → `clip`) ends every output; the handover repeats "limiter
  after the device, monitors down" (`AGENTS.md`, safety rules);
- a variant that replaces the stereo normaliser by a fixed gain (the played and the effect variants
  need dynamics) keeps the saturator and proves its peak with an extreme render.

**House style of the faces** (`gui.md`, the user's face preferences): 169 px high, panels with 4-px
gutters, dials in 48-px boxes on the rows y 6 and y 58, labels on y 128, single-line controls on the
bottom line y 147, one title at most, short labels, each colour one meaning (blue = freq read, pink =
amp read, theme accent = what is being played), one cue per signal, hero controls on the grid. Widths
are free: A is 864 px, aliasing's Anti is 918.

## 1. Overview

| # | Working name | One-line pitch | Kind | Effort | Risk unattended |
|---|---|---|---|---|---|
| 1 | **Step** | Every voice samples its modulators on its own note value: the drone becomes an eight-part pattern in a scale, locked to Live, and C … G on the keyboard clock the voices by hand | time: the grid | S–M | low |
| 2 | **Guest** | An audio effect: the other half of the table belongs to the track's audio, and one dial, Listen, turns the voices from hearing each other to hearing the input | effect | M | medium (effect shell) |
| 3 | **Chord** | Notes switch the eight nodes on: one key is a plain tone, a chord is an FM patch, and the intervals you hold are the timbre | keyboard | M | medium (tuning, levels) |
| 4 | **Memory** | Each slot remembers some seconds; voices listen to each other's past, and Hold keeps the last bar of chaos as a loop | time: history | M | medium (new display) |
| 5 | **Orbit** | The table closes into a ring and the wiring rotates in time with Live; arrows in the network view are dragged to rewire | topology | S–M | low |
| 6 | **Constellation** | The read positions give way to places on a plane: voices that are near each other couple, and you drag them together and apart | architecture, spatial | M–L | medium |
| 7 | **Pulse** | A MIDI effect: the network's slow oscillators fire notes, quantised to the grid, into a Drum Rack; Hold keeps a pattern | rhythm out | L | high (device type, MIDI timing) |
| 8 | **Scenes** | The X/Y pad morphs between four stored networks instead of four multipliers; scenes step on the bar | states | L | high (storage) |

Recommended tonight: **1 Step, 3 Chord, 2 Guest**, in this order (§10).

## 2. Step — the network on Live's grid

**Pitch.** Load it, press play: instead of a drone you hear eight voices hopping between notes of a
scale, each on its own note value (1/16 against 1/8T against 1/2), with rests and accents that nobody
programmed and that almost repeat. Turn *Step* down and it melts back into A's drone; set a voice to
Man and play C … G: every key press makes that voice take a new note.

**Why it fits.** A's coupling is continuous: a voice's frequency is `FMOut · (1 − f)` with `f` another
voice's output at this very sample. Here a voice only *looks* at the table when its sync pulse comes
and keeps what it saw until the next one. `f` held = a pitch held; `a` held = a level held (a rest
when `a` is near 1). The values still come from the other voices' outputs at that instant, so this is
deterministic chaos sampled on a grid: the principle of the Rungler in Aliasing Rungler, built from
tg's own table. It also gives the Sync row the audible job the face promises: in A a sync pulse only
resets a phase (decision N8).

**Engine** (`gen/tg_b.genexpr`):
- Two new values per voice in `vs` (and in the reset loop): `hf`, `ha`. On the voice's pulse (`pls`,
  already there for note values and Man): `ha = a` in step A, `hf = f` in step C.
- `a_used = a + st · (ha − a)`, `f_used = f + st · (hf − f)`, `st = step` for voices on a note value or
  Man, 0 for voices on Off (they stay continuous, as in A).
- Scale: `Fh = quant(FMOut · (1 − clamp(hf, 0, 1)))`, `F = F_live + st · (Fh − F_live)`. `quant`: Off;
  **Harmonic** = `root · max(1, round(F / root))`, the overtone series of a low root (C1 … B1), so the
  eight voices always form a spectral chord, and FM between harmonics stays harmonic; 12-tone scales
  (chromatic, major, minor, minor pentatonic, whole tone) through a 12-entry table "pitch class →
  nearest allowed" in a `Data`, written at reset like `ppbt`. Below 20 Hz `quant` is bypassed (the
  rhythm range keeps its rates). It runs per sample, so sweeping FM or the X/Y pad strums the scale.
- `glide`: a one-pole on `Fh` (0 … 500 ms). `decay`: each pulse restarts an exponential envelope on
  the voice's **audible** output only (`sv`); what the voice writes into the table stays undamped, so
  the network keeps running under the plucks. Decay at maximum = no envelope (drone).
- Note-value voices keep their free FM value (in A they switch to the tempo-derived one, which lies
  below 1.2 Hz): a Param `syncfm`, default 0 here.
- The scope ring gets `f_used`, `a_used`: the dots hop on the grid.
- New Params: `step` 0 … 1 (default 1), `scale` 0 … 6 (default Harmonic), `root` 0 … 11, `glide`
  0 … 500 ms (default 15), `decay` 20 ms … 10 s and "off" at the top (default off), `syncfm` 0/1.
- Bounds: nothing is fed back that was not there before; a held value lies in ±1; `quant` moves F by
  at most half a root (Harmonic) or a few semitones. **Neutral: `step = 0`, `syncfm = 1` is A sample
  for sample.**
- While the transport is stopped there are no pulses (decision N9): the pattern freezes into a
  chord; Man voices still step from the keyboard and Trig. To judge by ear.

**Face** (918 px; Voices, Scope, Reverb and Out as A, Perform three columns wide):

```
 4          374 378        542 546                    712 716       828 832    910
 ┌────────────┐ ┌────────────┐ ┌──────────────────────┐ ┌──────────┐ ┌────────┐
 │ Voices     │ │ SCOPE·NET  │ │   X      Y     Step  │ │  Reverb  │ │Damping │
 │ as A       │ │ dots hop   │ │   FM    Read   Decay │ │  as A    │ │Output  │
 │            │ │ on the     │ │                      │ │          │ │Run     │
 │ Sync 1/16… │ │ grid       │ │ Scale   Root   Glide │ │          │ │DC      │
 └────────────┘ └────────────┘ └──────────────────────┘ └──────────┘ └────────┘
```

| New element | Object | Values | Rect |
|---|---|---|---|
| Perform panel | panel | | 546 4 166 161 |
| Step | `live.dial` 48 | 0 … 100 %, default 100 | 658 6 52 48 |
| Decay | `live.dial` 48 | 20 ms … 10 s, top = Off, default Off | 658 58 52 48 |
| "Scale", "Root", "Glide" | `live.comment` | | 550 / 604 / 658, 128, 52 13 |
| Scale | `live.menu` (painter of the Sync menus) | Off · Harm · Chrom · Major · Minor · Pent · Whole | 550 147 52 15 |
| Root | `live.numbox` LCD, enum | C … B | 604 147 52 15 |
| Glide | `live.numbox` LCD | 0 … 500 ms | 658 147 52 15 |

Sync Length and Phase leave the face (they belong to `syncfm`; fixed at their defaults). Reverb and
Out move 54 px to the right. No new display: the Sync menus' outline flash already shows every step,
and the scope shows the held reads. The default state must show the idea at load: Sync choices
1/16 · 1/8 · 1/8T · 1/4 · 1/16 · 1/2 · 1/8 · Man, FM values 0.62 … 0.85 (about 50 … 850 Hz at the default FM curve), Band
values to match, read positions spread.

**Surprises.** A pattern that locks into a loop of a few bars and then breaks when one voice's step
lands on a different sample; the X/Y pad as a strum across the scale; clocking voices with the keys
like a Benjolin played by hand; Decay turning a drone machine into a sequencer of plucks.

**Effort and risk.** S–M: about 60 lines of GenExpr, six parameters, no new script. Most likely to
fail: the default state (dull or too busy), the scale table (one wrong pitch class), Decay's top
position as "off". Offline: gencheck; null test at `step = 0`; with the host harness playing Live at
120 BPM: `F` constant between two pulses of a voice, every held `F` on the scale within 1 cent (from
a state dump), pulses on the note grid (already tested in A), Man steps once per `trg` change, no
NaN, peak. By ear only: whether the patterns groove, Glide and Decay defaults, the stopped transport.

## 3. Guest — tg as an audio effect

**Pitch.** Put it on a drum loop or a voice. At *Listen* 0 it is A, droning beside the track; turn
Listen up and the eight voices stop hearing each other and start hearing eight bands of the input:
the kick bends their pitches, the hi-hat gates them, a sung vowel makes them speak. *Blend* then swaps
the oscillators for the input itself, cut into eight bands that the network gates and pans.

**Why it fits.** The table has 64 entries and the voices use eight; A's displays even name the rest
"∅". Guest gives the next eight slots to the outside world: slot 8 + k holds the input, band-passed at
voice k + 1's own Band pitch and normalised by the same kind of peak normaliser. Reading stays what
it is; Listen simply adds 0 … 8 slots to every read position, so each voice glides from "the voice I
was reading" through the neighbours to "the input band under it". Some voices can sit in the input
half and others read *them*: the input's influence travels through the network.

**Engine** (`gen/tg_d.genexpr`):
- `in5`, `in6` = the track's audio (in1 … in4 stay tempo and transport). `x = (in5 + in6)/2 · ingain`.
- Per voice a second TPT band-pass on `x` with the voice's own coefficients (`a1 … a3` are already
  computed; two more states): `gb`. Guest value `gn = gb / max(pk_g, sens)`, `pk_g` a peak detector
  with the Damping release. **The floor `sens` is not A's 1e-30** but −80 … −20 dB (default −50 dB):
  silence in must not be lifted to full-scale noise.
- Step B also writes `clamp(gn, −1, 1)` at slot 8 + v. Reads: `tread(tbl, frx + listen)`,
  `tread(tbl, arx + listen)`; `listen` 0 … 8, a 100 ms ramp. Entries from 16 on stay 0 (decoupled).
- Carve: `cv = gb · A · Level` per voice (the *un-normalised* band × the voice's amplitude read
  `A = 1 − a`), panned like the voice. `net = Σ voices`, `carve = Σ cv`.
- Output: the stereo normaliser is replaced by a fixed gain (it would lift an idle effect to full
  scale): `wet = sat(k · ((1 − blend) · net · fol + blend · carve))`, `out = dry + mix · (wet − dry)`.
  `fol` = 1, or with **Follow** on an envelope follower of the input (5 ms / 300 ms, × 4, clipped to
  0 … 1): the oscillators then fall silent when the input does.
- New Params: `listen` 0 … 8 (default 0), `sens` −80 … −20 dB, `ingain` −24 … +24 dB, `blend` 0 … 1,
  `mix` 0 … 1 (default 0.5), `follow` 0/1 (default 1).
- Bounds: the input enters only through the ±1 clip into the table and through eight unity-peak
  band-passes into `carve` (|carve| ≤ about 16 · |x| before `k`, then the saturator). No latency.
  **Neutral: `listen = 0`, `blend = 0`, `follow = 0`, `mix = 1`: `out3` equals A for any input.**
- `tgstate` grows to 64 frames: 48 – 55 the guest slots; frames 16 – 31 carry the read positions
  with Listen added, so heads and arrows move by themselves.

**Face** (864 px, device type **Audio Effect**; the Reverb panel leaves: an effect chain has its own):

```
 4      62 66            436 440        604 608          720 724              860
 ┌───────┐ ┌──────────────┐ ┌────────────┐ ┌────────────┐ ┌────────────────────┐
 │Listen │ │ Voices as A  │ │ SCOPE·NET  │ │  X     Y   │ │ Damping  Mix     ▮▮ │
 │ Sens  │ │ + band "In"  │ │ f/a now    │ │  FM   Read │ │ Output   Blend   ▮▮ │
 │       │ │ under Table  │ │ incl. the  │ │            │ │ Run                 │
 │Follow │ │ Sync …       │ │ input      │ │ SyncL Phase│ │ DC                  │
 └───────┘ └──────────────┘ └────────────┘ └────────────┘ └────────────────────┘
```

| New element | Object | Values | Rect |
|---|---|---|---|
| Input panel | panel | | 4 4 58 161 |
| **Listen** | `live.dial` 48 | 0 … 8 slots, shown 0 … 100 %, default 0 | 8 6 52 48 |
| Sens | `live.dial` 48 | −80 … −20 dB | 8 58 52 48 |
| Follow | `live.text` toggle | Off · On | 8 147 52 15 |
| "In" band | drawn by `tg_d_voices.js` under the two table bands (4 px, bars 62 px instead of 68) | brightness = guest slot k under voice column k; a read head past slot 8 moves into this band, in its colour | in 110 7 288 94 |
| Mix, Blend | `live.dial` 48 | 0 … 100 % | 782 6 52 48, 782 58 52 48 |

Everything of A's Voices, Scope and Perform panels shifts 62 px to the right; Out is two columns
wide with the meter at its right edge. Listen sits where the signal enters: the face reads from left
to right as the signal flows. A zone line "In" on the Freq and Amp pages (in place of ∅) shows above
which bar height a voice reads the input at the current Listen.

**Surprises.** At Listen around 30 % a loop *entrains* the chaos: the network locks to the groove
for a bar and drifts off again. The scope draws the input against the network. With Blend at 100 %
and slow FM values it is an eight-band gate and auto-pan whose pattern is the network's.

**Effort and risk.** M. Engine about 80 lines. Most likely to fail unattended: the **effect shell**
(the generator must start from Live's `Max Audio Effect.amxd` and wire `plugin~`; a generated
container can load as the wrong device type, `max-patch.md`), then levels (the fixed gain `k`, the
dry/wet balance). Offline: gencheck; null test at the neutral setting with noise as input; silence
in + Follow on = silence out (below −90 dB); full-scale white noise and a 0 dBFS square at Listen 8,
Blend 1, `ingain` +24 dB stay finite and inside the clip; a synthetic loop (clicks, noise bursts) in:
the guest slots follow it (state dump). By ear only: everything that matters.

## 4. Chord — the network under the fingers

**Pitch.** One key: a plain, slightly hollow tone. A second key: it gets a modulator, the tone grows
sidebands. A full chord is an eight-operator FM patch whose ratios are the intervals you hold: a
fifth rings, a minor second clangs, and the scope draws a closed knot for consonant chords and a
tangle for dissonant ones. The order in which you press the keys decides who modulates whom.

**Why it fits.** A's voices are FM operators without a keyboard: their frequency is set by a bar and
their "algorithm" by the read positions. Chord hands the frequency to MIDI and keeps the algorithm.
A node without a note is silent, so its slot is 0 and whoever reads it is unmodulated: **the chord
is the patch**. Each note's envelope is also the envelope of its modulation onto the others (it is
written into the table with the envelope), which is how an FM synth shapes its index.

**Engine** (`gen/tg_c.genexpr`):
- Params `nt1..8` (MIDI pitch, float), `gt1..8` (velocity 0 … 1, 0 = released), `bend` (± 2 st).
  The shell allocates notes to nodes with `poly 8 1` (lowest free node first, stealing) → per node
  `prepend nt<k>` / `prepend gt<k>`; check `poly`'s outlets in its refpage before wiring.
- `f0 = mtof(nt + bend) · ratio`, `ratio` from the FM channel quantised to 16 steps
  (÷8 ÷4 ÷3 ÷2 ×1 ×1.5 ×2 ×3 ×4 ×5 ×6 ×7 ×8 ×9 ×12 ×16; the page is called **Ratio**, default ×1).
- `F = f0 · (1 − fmd · f)` with `f` **unclipped** (−1 … 1), so the deviation is symmetric and the
  pitch stays where the key is; `fmd = FM depth · (0.6 + 0.4 · velocity)`. At depth 1 this is A's law
  with `xfclip = 0`. `A = 1 − amd · clamp(a, 0, 1)`.
- Band-pass key-tracked: pitch of `f0` + (Band − 0.5) · 96 st (the bars are an offset, ±4 octaves).
- Envelope per node: attack/release one-poles towards the gate, × velocity curve; `s = y · Level ·
  env` **after** the normaliser, and that `s` is written into the table. A rising gate resets the
  node's phase (A's pulse path).
- Output: no stereo normaliser (it would undo every envelope): `sum · 0.3` → saturator → DC blocker
  → Output → safety. Bounded: |s| ≤ 1 per node, pan gain ≤ 2.
- **Mode**: Poly (above) · Stack (every node gated by any held note, all on the last note's pitch
  with Glide, the ratios spread them: one key = the whole patch) · Drone (gates open, the FM bars
  free as in A: the neutral setting, null test against A with `xfclip = 0` on `out3`).
- New Params besides the notes: `fmd`, `amd` 0 … 1, `att` 1 ms … 2 s, `rel` 10 ms … 10 s, `mode`,
  `glide`. The mod wheel adds to `fmd`.

**Face** (918 px):

```
 4            374 378        542 546          658 662        774 778                914
 ┌──────────────┐ ┌────────────┐ ┌────────────┐ ┌──────────┐ ┌──────────────────────┐
 │ Ratio·Freq·  │ │ SCOPE·NET  │ │  X     Y   │ │  Reverb  │ │ Attack  Damping   ▮▮ │
 │ Amp·Band     │ │ knots for  │ │  FM    AM  │ │  as A    │ │ Release Output    ▮▮ │
 │ bars as A    │ │ intervals  │ │            │ │          │ │ Run                  │
 │ Note C3 E3 … │ │            │ │ Mode  Glide│ │          │ │ DC                   │
 └──────────────┘ └────────────┘ └────────────┘ └──────────┘ └──────────────────────┘
```

| Changed element | Object | Values | Rect |
|---|---|---|---|
| Channel tab | `live.tab` | Ratio · Freq · Amp · Band | as A |
| Ratio bars | `tg_c_voices.js` | 16 steps, the value text in the scope footer ("×1.5") | as A |
| "Note" row (in place of Sync) | drawn by the display in a 15-px strip of its own, no parameters | the held note of each node ("C3"), theme accent while the gate is open, dim in the release | 48+36k 147 34 15 |
| FM, AM (in place of FM Curve, Read Curve) | `live.dial` 48 | 0 … 100 %, defaults 50 / 0 | 550 58 52 48, 604 58 52 48 |
| Mode, Glide (in place of Sync Length, Phase) | `live.numbox` LCD | Poly · Stack · Drone; 0 … 1 s | 550 147, 604 147 |
| Attack, Release | `live.dial` 48 | above | 782 6, 782 58 |
| Damping, Output | `live.dial` 48 | as A | 836 6, 836 58 |

Trig leaves the face. The default state is a chain: node k reads node k − 1 for its frequency
(the Freq bars set through the inverse of the read curve), the amp reads parked on ∅, so the first
key is clean and every further key adds one modulator.

**Surprises.** Harmony as timbre; the same chord rolled upwards and downwards sounds different
(the order assigns the nodes); a held pad whose colour changes when one finger lifts; Stack mode as
an eight-operator mono synth; self-reads as operator feedback.

**Effort and risk.** M. Engine about 100 lines changed, shell: `notein` → `poly` → 16 messages,
`bendin`, `ctlin 1`. Most likely to fail unattended: levels without the normaliser (too quiet or
into the saturator), a default that is harsh, the note row's drawing, stuck notes when Mode changes
(send all gates 0 on a mode change). Offline: gencheck; Drone null test; one note at FM 0: spectral
peak within 1 cent of the key at 48 and 44.1 kHz; two notes a fifth apart at FM 0.5: all partials on
the common grid (`m4l-analyze`), mean pitch unchanged; release reaches −90 dB; eight notes at full
depth and velocity stay inside the clip; Node tests for the ratio steps and the inverse read curve.
By ear only: whether it is a playable instrument (velocity feel, envelope ranges).

## 5. Memory — a table that remembers

**Pitch.** Turn *Past* up: every voice now hears the others not as they are but as they were a
moment ago, each at its own distance in time. Rhythms start to answer themselves like canons. When a
bar is good, press **Hold**: the table stops recording and replays that bar; the oscillators keep
running against a past that no longer changes, and the chaos has become a loop.

**Why it fits.** A's table holds one sample per voice: the loop through it is one or two samples
long, which is why the network is chaotic at once. Give every slot a history and a read gets a second
coordinate: *which voice* (the read position, as before) and *how long ago* (the age). Delay-coupled
oscillators are known for patterns whose period follows the delay, so ages on note values pull the
network towards Live's tempo without resetting anything. Hold is the sibling of Aliasing's Write
State *Freeze*.

**Engine** (a copy of its own, as in §0):
- `Data hist(262144, 8)`: 5.4 s per voice at 48 kHz (2.7 s at 96 kHz; 17 MB). Step B also writes each
  voice's clipped output at the write index.
- `hread(slot position, age)` replaces `tread`: linear between the two neighbouring slots (slots
  ≥ 8 = 0, as in A) and linear in time; `age_v = Past · Age_v` in samples through a 500 ms ramp (a
  moving age bends the modulator's pitch, like a tape head). Both reads of a voice use its age.
- New fifth channel **Age** (`ag1..8`, 0 … 1, default 0.5) and the global `past` (0 = off … 4 s,
  exponential; with `grid` on, snapped to note values at Live's tempo, 1/32 … 1/1).
- `hold`: on its rising edge (with the transport running: at the next beat) writing stops; a play
  index then cycles over the last `loop` (1/4 · 1/2 · 1 bar · 2 bars) of the history, and every read
  takes `play index − age` wrapped into that window. At each wrap all voices get a sync pulse (A's
  pulse path, both oscillators), so the loop repeats exactly once the filters have settled.
  Releasing Hold resumes writing at the play index.
- `tgstate` grows: the write index, the loop window, the play index, the eight ages in samples. A
  third display buffer `---tghist` (8 channels × 1024 frames): per voice the peak of |s| over each
  256 samples, a decimated picture of the history.
- Bounds: the history holds the same clipped values as the table; a delay adds no gain. During Hold
  there is no feedback at all (every voice is driven by a fixed signal). **Neutral: `past = 0`, Hold
  off is A sample for sample.**

**Face** (926 px): a 58-px panel between Scope and Perform (the panels after it move by 62 px), and a
third view in the display.

```
 4          374 378        542 546   604 608        720 724       836 840    918
 ┌────────────┐ ┌────────────┐ ┌─────┐ ┌────────────┐ ┌──────────┐ ┌────────┐
 │ FM·Freq·   │ │SCOPE·NET·  │ │Past │ │ Perform    │ │  Reverb  │ │  Out   │
 │ Amp·Band·  │ │PAST        │ │Hold │ │ as A       │ │  as A    │ │  as A  │
 │ Age        │ │ 8 lanes ◄t │ │     │ │            │ │          │ │        │
 │ Sync …     │ │ heads,loop │ │Loop │ │            │ │          │ │        │
 └────────────┘ └────────────┘ └─────┘ └────────────┘ └──────────┘ └────────┘
```

| New element | Object | Values | Rect |
|---|---|---|---|
| Channel tab, 5 rows | `live.tab` | FM · Freq · Amp · Band · Age | 8 33 38 65 |
| PAST view | `tg_b_scope.js`, third header entry | eight lanes of 16 px, "now" at the right edge, the span of Past to the left; each lane the slot's history in grey; per voice one blue and one pink 1-px head on the lane it reads, at its age; during Hold the loop window as an accent bracket and the play index as an accent line | in 380 6 160 157 |
| Past | `live.dial` 48 | Off, 1 ms … 4 s | 550 6 52 48 |
| **Hold** | `live.text` toggle as a 52 × 48 pad on the second dial row | Off · On | 550 58 52 48 |
| "Loop", Loop | `live.comment`, `live.numbox` LCD enum | 1/4 · 1/2 · 1 Bar · 2 Bars | 550 128 52 13, 550 147 52 15 |
| Grid | `live.text` toggle above Trig | ages on note values | 340 128 30 15 |

Dragging a head sideways in the PAST view sets that voice's Age (as the bars do).

**Surprises.** Sweeping Past is a pitch bend of every modulator at once; a loop caught with Hold can
be played with the X/Y pad and the bars like a sample that reacts; with ages on different note
values the network plays polyrhythms it was never given.

**Effort and risk.** M: the engine is small, the PAST view is the work (a new model, hit-testing, a
buffer). Most likely to fail unattended: the Hold window's index arithmetic at the buffer's wrap,
clicks at the loop seam (a short crossfade may be needed), CPU of 32 interpolated history reads per
sample (to measure in the host test). Offline: gencheck; null test at Past 0; an impulse written by
one voice arrives at a reader exactly `age` samples later; Hold: two consecutive loop cycles equal
within 1e-6 after the third cycle; the transport cases of A's harness. By ear only: whether delays
make it musical or merely blurred, and the best range of Past.

## 6. Orbit — the wiring turns

**Pitch.** The network view is the main display now, and it spins: with *Spin* on 1/16, every
sixteenth each voice listens to the next slot round the ring. The sound changes character on the
grid, eight wirings per half bar, a sequencer whose steps are topologies. Drag an arrow's tail from
one node to another to rewire a voice.

**Why it fits.** In A the read positions are 16 numbers behind bars; the NET view shows what they
mean but cannot be played, and rewiring by dragging is already noted for v0.2 (`gui.md` G14). Because
a read interpolates between neighbouring slots, a common offset on all positions is a continuous
morph from one wiring to the next: one dial that moves the whole network through its neighbours.

**Engine:**
- The read wraps: positions are taken modulo 8, slot 7 interpolates to slot 0 (A clips, and slot 8
  is empty). The ∅ slot goes; decoupling becomes a dial: `depth` 0 … 1 in `F = FMOut · (1 − depth ·
  f)` and `A = 1 − depth · a` (A has no coupling amount at all).
- `rot` 0 … 8 added to every freq read position **after** A's 500 ms smoothers, with its own short
  ramp; the amp reads get `−rot` when `counter` is on (the two rings turn against each other).
- `spin`: Off or a note value per slot (1/32 … 1/1): `rot += floor(song position · pulses per beat)
  mod 8` from A's sample-accurate song position, so the wiring is a function of where the song is
  (it re-locks after a jump, and a loop of two beats at 1/16 repeats its eight wirings). `glide`
  0 … 100 % of the step length (0 = jumps).
- Bounds: unchanged (reads only). Neutral: `rot = 0`, Spin off, `depth = 1` equals A as long as no
  read position lies in 7 … 8.

**Face** (918 px): Perform three columns wide (X · Y · Rotate / FM · Read · Depth; bottom line Sync
Length · Phase · Spin), the display opens in NET. In NET: drag from a node onto a voice's node sets
that voice's freq read to it (Alt-drag: its amp read), through the inverse of the read curve and the
current X/Y factor; the arrows turn with Rotate and Spin because the state buffer carries the final
positions. Rotate is the hero: a dial whose arc is a full circle (painter), on the grid at 658 6.

**Surprises.** Rhythm that comes from rewiring, not from resetting phases; a slow Rotate by hand as
the best "macro" the instrument has; counter-rotation; direct patching in the ring.

**Effort and risk.** S–M: about 40 lines of GenExpr, drag-rewiring in the scope script (pure maths:
inverse curve by bisection, unit-testable). Low risk. Offline: gencheck; null test; the positions in
the state buffer step on the note grid; Node tests for the inverse curve and the hit-testing. By
ear: the right Glide, whether 1/16 steps sound like a pattern or like zipper.

## 7. Constellation — coupling by distance

**Pitch.** The display is a dark square with eight dots: the voices. Drag two dots together and
they start to fight; pull one into a corner and it sings alone; left is left and right is right in
the speakers. *Spread* shrinks the whole constellation to a point (everything modulates everything)
or blows it apart (eight separate tones); *Drift* lets the dots circle slowly, so the piece composes
its own sections.

**Why it fits.** The read positions are an indirection: "voice 3 reads at 5.4" means "it is modulated
by voices 6 and 7". On a plane the same thing is visible and tactile: every voice hears the others
weighted by how near they are. It is a topology other than "one or two slots each": a voice in a
cluster sums several neighbours (and saturates into the ±1 clip: denser chaos), an isolated one is
free.

**Engine:**
- `px1..8`, `py1..8` (0 … 1) replace the 16 read values. Per sample and voice:
  `f_v = clamp(Σ_j w(d_vj, Reach) · s_j, −1, 1)`, `a_v` the same with the radius *Duck*,
  `w = max(0, 1 − d²/R²)²` (no square root, exactly 0 beyond R: truly decoupled); the own slot counts
  × `self`. 64 weights per sample, twice: to measure, else update the weights every 16 samples.
- Positions ramp 100 ms; `spread` 0 … 2 scales them about their centroid; `drift`: each voice moves
  on a circle of that radius around its place, rates in golden-ratio steps of a base rate (bars).
- Pan = the x position (static, readable; A's pan follows `f + a`).
- `tgstate` carries the eight final positions; the scope ring is not needed.
- Bounds: the sum is clipped like a table value. No neutral setting (the read law differs); the
  anchor is the other end: at Spread 2 with a small Reach every voice is a pure oscillator at its FM
  value.

**Face** (864 px): the Voices panel keeps two pages (FM · Band); the Scope panel becomes the field
(`tg_c_field.js`, 157 × 157): dots with their numbers, dot brightness = the voice's output, a blue
line between two voices whose FM weight is above 0 (alpha = weight), the Duck radius as a dashed pink
circle around the hovered dot only. Plain drag moves a dot (values to gen~ during the drag, the
parameters once at mouse-up, as the bars do); drag on empty ground moves Spread. Perform: Spread ·
Reach / Drift · Duck; bottom line Rate · Self. The X/Y macro leaves (its pad is the field).

**Surprises.** You see why it sounds as it does; a dot dragged across the field picks a fight with
every neighbour it passes while it crosses the stereo image; Drift alone turns a static patch into
minutes of form.

**Effort and risk.** M–L: a new display with dragging, 16 parameters exchanged, the shell's routing
changes more than in any other instrument variant. Most likely to fail: the sound of a cluster (a
sum of many normalised voices may turn every modulation into noise: Reach's default and the kernel
decide), CPU. Offline: gencheck; the weight law identical in GenExpr and in the TypeScript model
(shared test vectors); isolated voices give spectral peaks at their FM values; a full cluster stays
bounded. By ear: almost everything.

## 8. Pulse and Scenes — larger, not for tonight

**Pulse (MIDI effect).** The author of the original measured which FM values give which "predicted
BPM": the slow range is a rhythm generator that only ever drives its own band-passes. Pulse sends
those rhythms out: each voice fires a note (C1 … G1 by default, a Drum Rack's first pads) when its
oscillator wraps, velocity from its amplitude read; *Quantise* holds a hit until the next grid point
(the engine knows the song position to the sample), *Density* is a threshold on the amplitude read,
and **Hold** replays the last 16 or 32 steps as a pattern while *Mutate* lets single hits through.
Face: a Note row in place of Sync, an 8 × 16 pattern grid in place of the scope. It would make the
network usable with any sound. Not tonight: it is a third device type, gen~ → MIDI needs eight
signal outlets with `edge~` and a velocity path, timing depends on Live's scheduler, and nothing of
that can be checked offline beyond the trigger signals. L, high risk.

**Scenes.** The original's X/Y scales four channels from four corners. The natural next step: four
corners that are four *networks*. Store the 32 bar values (and the levels) at a corner, morph between
the four with the pad (bilinear, per value, inside gen~ from a `buffer~`), and let a clock step
through them on the bar with a morph time. Needs storage with the Set (the dict Blob parameter of
aliasing's table) and a clear answer to "what do the bars edit while the pad is elsewhere": a design
question for a grilling round, not for an unattended night. L, high risk. Orbit and Step give part
of its effect (states changing on the grid) for a fraction of the work.

## 9. Small ingredients (for any variant, or for A)

- **Depth**: one dial for the coupling amount (`F = FMOut · (1 − depth · f)`, `A = 1 − depth · a`).
  A can only decouple a voice by parking its read on ∅.
- **Fold**: a wavefolder between oscillator and band-pass whose amount is a *third* read of the
  table (a page "Fold" beside Freq and Amp): the other voices then modulate a voice's timbre as well
  as its pitch and level. It changes the tone more than the playing; bounded by the fold itself.
- **Track**: the band-pass follows the voice's momentary F (the Band bars become an offset), so a
  voice keeps its timbre while its pitch moves. Makes Step and Chord clearer.
- **Wrapped reads** (Orbit's ring) as a switch.

## 10. Recommendation: three that differ strongly

| Letter | Variant | What it turns tg into | Why this one |
|---|---|---|---|
| **B** | **Step** (§2) | a self-playing pattern machine on Live's grid, in a scale | the largest musical change for the smallest build, the face stays familiar, a null test proves the copy; it will be there in the morning whatever else happens |
| **C** | **Chord** (§4) | a keyboard instrument: eight-operator FM where the chord is the patch | answers "can I play it?" with something no other FM synth does; instrument shell as A, so the shell risk is small |
| **D** | **Guest** (§3) | an audio effect that makes any track drive the network | the most different use (other tracks' audio); built last because the effect shell is the likeliest thing to fail |

Build order B → C → D if one builder works alone; in parallel if three do (the files are disjoint as
long as nobody edits `bootstrap_shell.py`, `tg.genexpr` or the shared models; the C++ exports go one
after the other). If the shell generator is not finished when a builder starts, the builder delivers
engine, tests, display scripts and the preview, and the shell follows.

If one of the three falls out: **Orbit** (§6) replaces it at the lowest risk; **Memory** (§5) is the
more ambitious replacement and the one to build next with the user awake.

### 10.1 Builder brief — tg B "Step"

1. Read `AGENTS.md`, `.claude/rules/gen.md`, §0 and §2 here, `gen/tg.genexpr`, `engine-interface.md`.
2. Copy `gen/tg.genexpr` → `gen/tg_b.genexpr` (header: variant, source, this document).
3. Engine: per voice `hf`, `ha` (new `vs` channels, cleared in the reset loop), latched on `pls`;
   `step` mixes held and live reads for voices not on Off; `quant` (Off, Harmonic, five 12-tone
   scales from a `Data` table written at reset) on the held F, bypassed below 20 Hz; `glide`; `decay`
   on the audible output only; `syncfm` (default 0); the scope ring takes the used reads.
4. Keep the loop order of A untouched (steps A, B, C); branch-free near `poke` values (the note in
   `lramp`).
5. `tools/check.sh tg` (gencheck 9.1.5 and 9.2.0, `tg_b.gendsp`).
6. Host test `test/host/run_b.sh` (export only with the Max permission of this night): null test
   `step = 0`, `syncfm = 1` against A's scenarios; at 120 BPM held F constant between pulses and on
   the scale within 1 cent; Man steps once per `trg` change; extremes finite and inside the clip.
7. Shell `tg B.amxd`, 918 px: Perform three columns (X · Y · Step / FM · Read · Decay; Scale · Root ·
   Glide on the bottom line), Sync Length and Phase off the face, Reverb and Out moved by 54 px.
8. Default state as in §2 (sync choices, FM and Band values in the audible range, reads spread);
   check with `m4l-analyze` that every voice is audible and the output is not one static chord.
9. Preview render (light and dark) to `build/tg/preview-b/`; look at it; check the grid lines.
10. `docs/variant-b.md`: what changed, how to try it in the first minute, what nobody has heard.
11. **Smallest convincing version:** `step`, the Harmonic scale and Root, no Glide, no Decay, no
    12-tone scales; the three controls can even sit on A's face in place of FM Curve, Sync Length
    and Phase if the shell work runs out.

### 10.2 Builder brief — tg C "Chord"

1. Read as for B, plus §4 here and `gui.md` §7 (A's MIDI path).
2. Copy the engine to `gen/tg_c.genexpr`. Add `nt1..8`, `gt1..8`, `bend`, `fmd`, `amd`, `att`,
   `rel`, `mode`, `glide`.
3. Engine: `f0 = mtof(note) · ratio` (16 ratio steps from the FM channel); `F = f0 · (1 − fmd · f)`,
   f unclipped; key-tracked band-pass with the Band bars as an offset of ±4 octaves; envelope after
   the normaliser, written into the table with the envelope; phase reset on a rising gate; the stereo
   normaliser replaced by a fixed gain before the saturator.
4. Mode Drone = A's behaviour (all gates open, the FM bars free): the null test against A with
   `xfclip = 0`. Mode Stack only after Poly works.
5. `tools/check.sh tg`; host test `run_c.sh`: tuning within 1 cent at 48 and 44.1 kHz, a fifth at FM
   0.5 keeps its partials on the common grid, release to −90 dB, eight notes at full velocity and
   depth inside the clip, the Drone null test.
6. Display `js/src/tg_c_voices.ts`: the Ratio page in 16 steps and the Note row (held note per node,
   accent while the gate is open); the model code and tests for the ratio steps and for the inverse
   read curve (default chain wiring).
7. Shell `tg C.amxd`, 918 px: `notein` → `poly 8 1` → per node `nt<k>`, `gt<k>` (refpage first);
   `bendin`, `ctlin 1` → FM depth; all gates 0 when Mode changes; rects of §4.
8. Default state: the chain (node k reads node k − 1, amp reads on ∅), ratios ×1, FM 50 %, AM 0,
   Attack 5 ms, Release 400 ms.
9. Preview, `docs/variant-c.md` as for B.
10. **Smallest convincing version:** Poly only, no Glide, no AM dial, the Note row left empty (the
    column highlight of A shows the active nodes); it must stay in tune and not clip.

### 10.3 Builder brief — tg D "Guest"

1. Read as for B, plus §3 here and `.claude/rules/max-patch.md` (device type, `plugin~`).
2. Copy the engine to `gen/tg_d.genexpr`. Add `in5`, `in6` and `listen`, `sens`, `ingain`, `blend`,
   `mix`, `follow`.
3. Engine: per voice a second band-pass on the input with the voice's coefficients; the guest value
   normalised with the Damping release and the floor `sens`; written clipped at slot 8 + v in step B;
   `listen` added to both read positions (100 ms ramp); `carve` from the un-normalised bands × the
   amplitude reads; the stereo normaliser replaced by a fixed gain; Follow; dry/wet.
4. `tgstate` to 64 frames (guest slots at 48 – 55, the positions with Listen); the shell's
   `buffer~ ---tgstate @samps 64 1`.
5. `tools/check.sh tg`; host test `run_d.sh` with generated stimuli (noise, a click-and-burst loop,
   silence, a 0 dBFS square): the null test at the neutral setting; silence in with Follow = silence
   out; Listen 8 and Blend 1 at +24 dB input stay finite and inside the clip; the guest slots follow
   the stimulus.
6. Display `js/src/tg_d_voices.ts`: the "In" band and heads that move into it; the "In" zone line.
7. Shell `tg D.amxd`, 864 px, **from Live's `Max Audio Effect.amxd`**: `plugin~` → gen~ inlets 5, 6;
   Input panel (Listen, Sens, Follow) at the left, no Reverb panel, Out with Mix and Blend; check the
   device type the way `check_shell.py` does for the instrument.
8. Default state: Listen 35 %, Blend 0, Mix 50 %, Follow on, A's rhythm-range voices (so a loop
   visibly and audibly drives them).
9. Preview, `docs/variant-d.md` as for B; say plainly if the effect container could not be verified.
10. **Smallest convincing version:** Listen, Sens and Mix only (no carve, no Follow, no "In" band in
    the display); if the effect shell cannot be generated safely, deliver the engine, the host test
    and the preview, and leave the shell to a session with the user.
