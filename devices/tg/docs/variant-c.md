# tg C "Chord" — the network under the fingers

**Status (2026-12-01, round 2 after the Live test):** round 1 built in full and loaded in Live (lead,
`live-test-2026-12-01.md` "Round 4"); round 2 fixes its findings: a lowest-free-node allocator replaces
`poly` (`tg_c_alloc.js`, 9 Node tests), simultaneous note-ons proven in the smoke test (15 / 15), Drone's
default stated plainly, Attack / Glide in whole ms, note names as Live's. Engine unchanged (host test
45 / 45 stands). **Nobody has heard it yet.** Nothing committed by this builder.

Idea and brief: `variants-ideas.md` §4 and §10.2. Evidence markers as in `AGENTS.md`.

## The idea in three sentences

tg's eight voices become eight FM operators that only sound while a key holds them: every MIDI note
switches one node on at its pitch, and a node without a note writes silence into the shared table, so
whoever reads it is unmodulated. One key is a plain tone, a second key becomes its modulator or its
carrier, and a full chord is an eight-operator FM patch whose ratios are the intervals you hold. The
order in which you press the keys decides who modulates whom.

## How to try it in the first minute

**Ears first: a limiter after the device, the monitor turned down.** A full chord at full velocity with
the mod wheel up drives the saturator (by design); FM at the extremes can be harsh.

1. Load `tg C.amxd` on a MIDI track (Live's names: MIDI 60 = C3).
2. Press **C2** (MIDI 48, 130.8 Hz; Live's names throughout, not scientific pitch) and hold it: a plain, slightly hollow tone (the Note row shows "C2" in the accent, column 1
   lights up).
3. Add **E2**: it lands on node 2, which reads node 1 for its frequency: E2 grows sidebands, the sound
   gets a metallic edge. Add **G2**, then **B2**: each new key is modulated by the one before it (the
   default chain), the scope draws a tangle.
4. Release **C2** while the others hold: node 2 loses its modulator and turns plain, the colour of the
   whole chord changes. Press the same four keys again **from the top down** (B2, G2, E2, C2): the same
   chord, a different patch.
5. Turn **FM** (Perform panel) from 50 % to 100 %, and the mod wheel: the sidebands spread. **AM** stays
   at 0 % until you draw the **Amp** page (the amp reads are parked on the empty slot).
6. On the **Ratio** page drag a bar up to ×2 or ×3: that node now sounds at that multiple of its
   key (bars snap to 16 steps ÷8 … ×16; double-click = ×1).
7. **Mode → Stack**: one key plays all eight nodes, each at its ratio, chained through the table: an
   eight-operator mono synth; **Glide** slides between legato keys. **Mode → Drone** is tg A's engine, but
   **not A's default sound**: in Drone the Ratio bars act as A's FM values and load at 0.28 (×1), where A's
   default is 0.5 on every bar (a slower network: 14 dB from A's default spectrum in the Live test). To hear
   A's default in Drone, set the eight Ratio bars to 0.5 (Edit Mode Morph, or type 0.5 in the Value row);
   switching the Mode never changes a parameter by itself.

What to listen for: whether one key really is clean; whether the second key's sidebands sound "musical"
for consonant intervals (fifth, octave) and clangorous for seconds; whether Attack / Release feel like a
keyboard instrument; whether a big chord is too hot into the saturator.

## The default state (what loads)

| | Value | Why |
|---|---|---|
| Mode | Poly | the idea itself |
| Freq Read | node 1 reads the empty slot, node k reads node k − 1 (values through the inverse of the read curve: 1, 0, 0.0038, 0.0605, 0.2945, 0.5869, 0.749, 0.8552) | the first key is clean, every further key adds one modulator |
| Amp Read | all 1 (the empty slot) | AM off until the user wires it |
| Ratio | all ×1 (bar 0.28125) | the keys' own pitches; the intervals are the timbre |
| Band | all 0.5 (on the key) | the band-pass follows the key |
| FM / AM | 50 % / 0 % | FM index about 0.75 for a fifth: sidebands audible, the key's pitch clear |
| Attack / Release | 5 ms / 400 ms (to −60 dB); Attack and Glide show whole milliseconds (custom unit "%0.0f ms") | a keyboard response |
| Velocity | 100 % (velocity 1 = −24 dB and 60 % of the FM depth) | soft notes are quieter and purer |
| Glide | 0 ms | |
| X / Y, Damping, reverb, Output | as tg A | |

Checked offline [measured: host, `run_c.sh` scenario "default", keys C2 E2 G2 B2 at velocity 0.8 one
second apart]: 1 key = 2 partials above −50 dB (both on C2's harmonics), 2 keys = 15 (all on the grid
|i·f1 + j·f2|), 3 keys = 31, 4 keys = 57; rms −20.1 / −17.1 / −15.5 / −14.3 dBFS dry, peak −4.6 dBFS with
the reverb; the same keys rolled downwards differ by 9.2 dB rms across the spectrum.

## What changed against tg A

### Engine (`gen/tg_c.genexpr` → `tg_c.gendsp`; a copy of A's at `ebb7870`)

- New Params: `nt1..8` (pitch), `gt1..8` (velocity 0 … 1, 0 = released), `mode` (0 Poly, 1 Stack,
  2 Drone), `bend` (semitones), `fmd`, `modw`, `amd`, `att`, `rel`, `glide`, `velsens`.
- Poly and Stack: `f0 = mtof(note + bend) · ratio`, the ratio from the FM channel in 16 steps (÷8 ÷4 ÷3 ÷2
  ×1 ×1.5 ×2 ×3 ×4 ×5 ×6 ×7 ×8 ×9 ×12 ×16; X/Y factor included); `F = f0 · (1 − fmd·f)` with f
  **unclipped**; `A = 1 − amd · clamp(a, 0, 1)`; band-pass at `pitch(f0) + (Band − 0.5) · 96` semitones.
- Envelope per node after the voice normaliser: linear attack, exponential release (−60 dB in Release),
  × the velocity's level; the enveloped output is what the node writes into the table (a node without a
  note is a silent slot).
- A new note resets the node's phase (A's pulse path, both oscillators, counted in the sync-reset counter)
  **only while the node is silent** (envelope < 0.001): a retaken or stolen node continues without a click.
- Stack: every node is gated by any held key and plays the most recent held key (note-on stamps);
  legato: the first key after silence jumps and resets the phases, later keys glide (one-pole, 95 % in
  Glide).
- Output stage: Poly and Stack replace A's stereo normaliser by a fixed gain 0.5 before the saturator and
  bypass the Boost; a 20 ms crossfade follows the mode. Drone is A's stage bit for bit.
- `tgstate` frames 48 – 55: the envelopes (the shell's buffer has 56 frames; a 48-frame buffer drops them).
- Kept at A's defaults, not on C's face: the sync row (`sync1..8` Off, `trg1..8`, `synclen`, `syncphase`),
  the curves (`power`, `alt`), `boost`, `xorder`, `xfclip`, `xsyncfm`. They act in Drone exactly as in A.

### Face (`tg C.amxd`, 918 × 169; generator `scripts/bootstrap_shell_c.py`)

```
 4            374 378        542 546          658 662        774 778                  914
 ┌──────────────┐ ┌────────────┐ ┌────────────┐ ┌──────────┐ ┌──────────────────────┐
 │ Ratio·Freq·  │ │ SCOPE·NET  │ │  X     Y   │ │  Reverb  │ │ Attack  Damping   ▮▮ │
 │ Amp·Band     │ │ footer:    │ │  FM    AM  │ │  as A    │ │ Release Output    ▮▮ │
 │ bars + ratio │ │ ×1.5 · C3  │ │            │ │          │ │ Velocity  Run        │
 │ Note C2 E2 … │ │            │ │ Mode  Glide│ │          │ │ [100 %]   DC         │
 └──────────────┘ └────────────┘ └────────────┘ └──────────┘ └──────────────────────┘
```

- Voices panel: the first page is **Ratio** (each bar shows its ratio, snaps to the 16 steps; in Drone it
  is A's FM page); the Band page marks "key"; a sounding node's column is tinted in the theme accent by
  its envelope. In place of the Sync menus the **Note row** (`tg_c_notes.js`, a v8ui 288 × 15, no
  parameters): the node's note, accent while held, fading in the release, "–" before its first note,
  "·" in Drone. Trig is gone.
- Perform: X, Y as A; **FM** and **AM** depth in place of FM Curve and Read Curve; **Mode** and **Glide**
  on the bottom line in place of Sync Length and Phase.
- Out panel two columns: **Attack**, **Release**, **Velocity** (new), Damping, Output, Run, DC; the meter
  at 894.
- Scope (`tg_c_scope.js`): A's, with the footer of a node in Poly / Stack as "2 · ×2 · E2 · 0.0 / 8.0 ·
  key · L 1.00" (ratio, note, reads, band offset, level).
- MIDI: `notein → pack i i → v8 tg_c_alloc.js → route 1 … 8 → t l l` per node: the pitch first
  (`prepend nt<k>`), then velocity / 127 (`prepend gt<k>`), into gen~, the Note row and the scope (the
  allocator: round 2 below); `bendin → − 64 → × 0.03125` (±2 semitones) → `bend`; `ctlin 1 → / 127.` →
  `modw`; a Mode change sends `flush` to the allocator (every node
  released).
- Push banks: Main, Play, Reverb, Ratio, Freq Read, Amp Read, Band, Level.
- Runtime files (all listed in the device project): `tg_c.gendsp`, `tg_c_alloc.js`, `tg_c_voices.js`, `tg_c_scope.js`,
  `tg_c_notes.js`, `tg_paint_dial.js`, `tg_paint_tab.js`, `tg_paint_number.js`, `tg_paint_toggle.js`.

### Displays (`js/src/`)

`tg_c_voices.ts`, `tg_c_scope.ts` are copies of A's entries **after A's display round 2** (20 fps, redraw
only on a change key or a dirty flag, batched paths): the envelopes and the mode are part of the voices
display's change key; the Note row uses its own key (notes, gates, envelopes, mode). The new laws are in
`chord_model.ts` (not `tg_c_*`: every `tg_*.ts` is a build entry), tested in `js/test/tg_c_model.test.ts`
(7 tests: ratio steps against the engine's table, the inverse read curve and the chain — the same number
as the host test's Python, note names, the note row in all modes, zone lines, footer).

## Tests

| What | Result | Reference |
|---|---|---|
| gencheck 9.1.5 + 9.2.0, `--strict`, with the library and inlined | 0 errors, 0 warnings | `tools/check.sh --no-write tg` OK (all of the device) |
| Export | Max 9.2.1 exported `tg_c.gendsp` to C++ (`test/host/export_c.sh`, own folder `build/tg/export-c/`) | [measured] |
| **Drone null test**: C with `mode 2` against A's export (frozen copy taken when C was copied), 11 scenarios: A's defaults (reverb, Boost), dry, tone, tone with `xfclip 0`, rhythm, sync at 120 BPM with the transport, Man triggers, extremes, X/Y moves, Run off / on, 44.1 kHz | **bit-identical**: outs, out3 tap and sync pulses, max \|diff\| 0 in every scenario; and in Drone C's own Params (notes, depth, envelope, glide, bend) change nothing | [measured: host] `build/tg/host-c/results_c.json` |
| Tuning, FM 0: A3 (MIDI 69) and C3 (60) at 48 and 44.1 kHz, ×1.5 on node 3, bend +1 st, Stack | all within 0.001 cent | [measured: host] |
| A fifth (C3 + G3) at FM 50 % on the chain | 12 / 12 partials above −50 dB on the grid \|i·f1 + j·f2\| (1 Hz); both keys' pitches within 0.001 cent | [measured: host] |
| Release 400 ms / 2 s | −90 dBFS 0.52 s / 2.60 s after the note-off (law: 0.52 / 2.58 s), and stays below | [measured: host] |
| A sounding node retaken, a stolen node | no click (largest sample step 0.013 against 0.009 steady) | [measured: host] |
| Eight notes at velocity 1, FM + mod wheel 100 %, Output 0 dB (and with ratios ÷8 … ×16, AM 100 %, shortest Damping); extremes (MIDI 120 – 127 ×16, MIDI 0 – 7 ÷8 with bend −24, X/Y corners) at 44.1 / 48 / 96 kHz; Stack; mode changes while held | all finite, peaks 0.990 … 0.9994 (inside the ceiling, never the safety clip); the 8-note chord at 0 dB sits in the saturator (rms −3.4 dBFS, its sum before the output stage peaks at 5.4) | [measured: host] |
| Stack: one key on all eight ratios; legato glide | every ratio within 2.2 cent; the second key within 0.2 cent | [measured: host] |
| Determinism; display buffers do not change the audio; silence without notes | equal; equal; peak 0 | [measured: host] |
| Cost | 60 s of the 8-note chord render in 1.91 s (A with the reverb: 1.42 s) | [measured: host, development machine] |
| Node tests | 7 / 7 (`tg_c_model.test.ts`) and 9 / 9 (`tg_c_alloc.test.ts`, round 2); the whole tg suite passes in `check.sh` | [measured] |
| Shell | `check_shell_c.py` OK: 249 boxes, 455 cords, 62 parameters (59 automatable), 8 banks, 8 runtime files | [code] |
| Smoke test in standalone Max 9.2.1, round 2 (`test/smoke_c/run_smoke_c.sh`: `tg C.amxd`'s patcher, NonRealTime, no sound; MIDI fed after `notein` into its `pack i i`) | **15 / 15** (round 1: 12 / 12): the allocator's note-ons (node, pitch) (1, 48) (2, 52) (3, 55), after the release (1, 60) (2, 64) (3, 67) (4, 71) from one scheduler tick (four envelopes open, four closed), E3 off and D3 on → node 2 again, 8 / 8 note-offs; recording peak −3.2 dBFS. Round 1: console clean from the load on (0 errors, 0 warnings); gen~ compiles and writes `tgstate` 56 × 1 (the envelopes) and `tgscope`; the three v8ui scripts load, `tg_c_voices.js` sends its X/Y text; C2, E2, G2 open the envelopes of nodes 1 – 3 (1.000) and only those, the release closes all; recording finite, peak −4.9 dBFS, rms −15.7 dBFS with three keys held, −132 dBFS after the release. First run: the recording started before the steps (NonRealTime runs about 15 s of audio per step) and missed the notes; fixed by recording from the first note on | [measured: smoke] `build/tg/smoke-c/summary.txt`, `run.log`, `Max.log` |

Host test: `devices/tg/test/host/run_c.sh` (needs `build/tg/export-c/cpp` and `ref-a`); log
`build/tg/log/host-c-run.log`.

## What nobody has heard yet

Everything. In particular: whether one key sounds "plain" enough (the parabolic oscillator through a
band-pass on the key: fundamental and the third harmonic); whether FM 50 % is the right default;
velocity feel (−24 dB range); Attack / Release ranges; the level (fixed gain 0.5: one note at velocity 1
peaks about −12.6 dBFS dry; four notes at 0.8 −4.6 dBFS with the reverb; a full chord at velocity 1
saturates); the reverb with a keyboard; Stack as a mono synth; whether the 7-bit pitch bend (3-cent steps)
is fine enough. Untested in Max/Live [open]: the Note row and the column tint drawing in Live, the
allocator's latency in Live (round 2), stealing in Live, `bendin` / mod wheel from Live's MIDI, Push banks, how the shell behaves when the user
edits Ratio twins by typing (they show 0.28 rather than ×1).

## Round 2 (after the Live test, 2026-12-01)

The Live test (lead, `live-test-2026-12-01.md` "Round 4", `build/tg/live/14-c/`) found the load, the console,
59 / 59 parameters, the face, silence without notes, tuning (+1 cent) and the C E G B chord fine, and:

1. **Node allocation depended on history.** `poly 8 1` hands out its voices in rotation: after two single
   notes the chord C2 E2 G2 B2 landed on nodes 3 – 6, so the same chord got a different FM chain each time,
   and the first key was not node 1. **Fix:** `notein → pack i i → v8 tg_c_alloc.js → route 1 … 8`. The
   allocator (`js/src/alloc_model.ts`, pure, 9 Node tests in `js/test/tg_c_alloc.test.ts`): a note-on takes
   the **lowest node whose gate is closed** (a node in its release counts as free, it is retaken without a
   phase reset); with all eight held it steals the node taken longest ago (the engine retriggers it); a
   note-off closes the node holding that pitch (duplicates: the newest), a note-off nobody holds is
   ignored; `flush` (sent on every Mode change) closes every held node. Stack needs nothing else (the engine
   plays the most recent held note on all nodes).
   - **Why JS and not a native object:** the refpages offer `poly` (rotation; its only methods are `int`,
     `in1`, `stop`), `mc.noteallocator~` and `mc.voiceallocator~` (multichannel, signal-domain busy states;
     their stealing takes the least recently allocated voice, and a lowest-free order is not documented).
     None gives lowest-free allocation in the message domain, so a small `v8` helper does it.
   - **Timing:** `v8` runs in Max's low-priority (main) thread. A note from `notein` (scheduler thread in
     Live) is therefore queued to the main thread before it reaches gen~: against `poly` it arrives later by
     up to one main-thread cycle, typically a few ms, more while the UI is busy (display redraws, editing)
     [hypothesis: not measured in Live]. The queue is FIFO, so order is kept and nothing is dropped; gen~
     takes the parameters at its next signal vector either way. A chord's notes may therefore land one or
     two vectors apart in Live, which the engine treats as separate note-ons (no audible difference at
     5 ms Attack expected) [open: Live].
2. **A chase lit one node, not four.** The device path cannot drop simultaneous note-ons: `notein` outputs
   velocity then pitch into `pack i i` (right to left), each pair passes the allocator in order, and every
   node's pitch reaches gen~ before its gate (`t l l`). The smoke test now feeds C3 E3 G3 B3 (MIDI 60 64 67
   71) as four note-ons in **one scheduler tick** (one message box) right after a released chord: nodes
   1 – 4 open (envelopes 1.000), 5 – 8 stay closed, and the allocator's log reads (1, 60) (2, 64) (3, 67)
   (4, 71) [measured: smoke]. Whether Live chases all held notes of a clip when playback starts inside
   them stays [open] for the next Live test; if the engine shows four gates and the Note row only one, the
   Note row is at fault (`tg_c_notes.ts`, owned by the display agent tonight).
3. **Drone is not A's default.** Stated in "How to try it" step 7 and in the Mode info text: Drone is A's
   engine with the Ratio bars as A's FM values (0.28 at C's default, 0.5 in A); set the bars to 0.5 for A's
   default. No parameter changes on a Mode switch (decision C2 stands).
4. **Units:** Attack and Glide use the custom unit style with "%0.0f ms" (refpage `m4l-ref/parameters.maxref.xml`
   "Custom Units": a sprintf-style string; A's Size / Decay do the same since shell round 3): "5 ms",
   "0 ms" instead of "5.00 ms", "0.00 ms". Release keeps the ms style ("400 ms", "10.00 s" at the top).
   `check_shell_c.py` checks both.
5. **Note names** are Live's throughout (MIDI 60 = C3, so the walkthrough's C2 is MIDI 48, 130.8 Hz); the
   Note row's info text says so.

Not touched in round 2 (the display agent owns them tonight): `tg_c_voices.ts`, `tg_c_scope.ts`,
`tg_c_notes.ts` and the shared modules. Nothing in this round needs a display change.

## Decisions taken (unattended; each can be undone in one place)

| # | Decision | Why | Undo |
|---|---|---|---|
| C1 | **Drone = A at the outputs too** (A's stereo normaliser and Boost in Drone; a 20 ms crossfade to the fixed gain on a mode change) | the brief asks for Drone = A; with the normaliser the null test holds on the outputs, not only on out3 | `wnm` in `tg_c.genexpr` |
| C2 | In Drone the FM / AM dials, the envelope and velocity do nothing (A's full coupling) | Drone must be A at C's defaults (FM 50 %) | `isdrone` terms in step A / C |
| C3 | Fixed gain `KFIX` 0.5 | one note ≈ −12.6 dBFS peak dry at velocity 1, four notes at 0.8 ≈ −4.6 dBFS: Live-instrument levels; big chords drive the saturator (part of tg's sound) | `KFIX` |
| C4 | Boost only in Drone | its +9 dB shelves at 500 Hz / 2 kHz would make the keyboard uneven without a normaliser | `boostc` |
| C5 | A new note resets the phase only while the node is silent (< 0.001) | a reset on a sounding node clicks; stolen and retaken nodes continue | `ENVQ` |
| C6 | Attack linear, Release exponential (time to −60 dB) | predictable keyboard response; "release to −90 dB" = 1.5 × Release | `ainc`, `krel` |
| C7 | Velocity: amplitude −24 dB · Velocity at velocity → 0, FM depth × (1 − 0.4 · Velocity · (1 − vel)); a **Velocity** parameter (not in the brief) | the brief's "velocity curve" and "0.6 + 0.4·velocity"; one dial to turn it off | `VELDB`, `velsens` |
| C8 | Mod wheel adds to FM depth, the sum clipped to 1 | keeps F in [0, 2·f0] | `fmdg` |
| C9 | Stack = legato: the most recent held key, glide only between held keys, the first key after silence retriggers | the "eight-operator mono synth" of the brief | step P |
| C10 | Notes to nodes by the allocator `tg_c_alloc.js` (round 2: the lowest free node, the oldest stolen; first built with `poly 8 1`, which rotates), the pitch sent before the gate (`t l l`); the engine treats "pitch changed while gated" as a new note too | a stolen node in one message burst is seen as a new note whatever the order | shell, step P |
| C11 | The X/Y factor scales the Ratio channel like A's FM channel (moving towards the FM corner raises ratios in steps) | keeps X/Y meaningful; at the centre nothing changes | `c3` |
| C12 | f0 clamped to sr/2 | ×16 on high keys would run far past Nyquist | `f0` |
| C13 | The model file is `chord_model.ts`, not `tg_c_model.ts` | every `tg_*.ts` is a build entry | rename |
| C14 | Ratio page without a ×1 line (A's FM page had the 20 Hz line) | the line crossed the ratio labels in the preview | `zonesC` |
| C15 | Trig's slot (340 147) stays empty | no trigger in a played instrument | — |
| C16 | The Ratio Value twins stay floats 0 … 1 (they show 0.28 for ×1) | Drone uses the same parameters as A's free FM; an enum would quantise the Drone | — |

## Files

`gen/tg_c.genexpr`, `tg_c.gendsp`; `js/src/chord_model.ts`, `tg_c_voices.ts`, `tg_c_scope.ts`,
`tg_c_notes.ts`, `alloc_model.ts`, `tg_c_alloc.ts` → `tg_c_*.js`; `js/test/tg_c_model.test.ts`, `tg_c_alloc.test.ts`; `scripts/bootstrap_shell_c.py`,
`check_shell_c.py`, `tg C.amxd`; `test/host/export_c.sh`, `run_c.sh`, `check_renders_c.py` (render.cpp
reused unchanged: the export is named `tg`); `test/preview/make_preview_c.mjs`, `render_preview_c.py` →
`build/tg/preview-c/`; `test/smoke_c/` (`run_smoke_c.sh`, `make_smoke_c.py`, `check_smoke_c.py`,
`tg_c_smoke_probe.js`) → `build/tg/smoke-c/`.

Preview (look at these first): `build/tg/preview-c/tg-c-dark@2x.png`, `tg-c-light@2x.png`; also
`-hover2-scope`, `-freq-net-sel3`, `-band-stack`, `-drone`.

## For the lead

- No shared file needs a change for C to build: `tools/check.sh tg` passes with C's files, and the README
  already skips `tg C.amxd`.
- `tools/gen-export.sh` deletes `build/<device>/export/cpp` before every export, whatever the stem; C uses
  its own `test/host/export_c.sh` (output `build/tg/export-c/`) so A's export stays intact. A shared
  `--out` option there would remove the copy.
- The lead's notes of the night were folded in: `tg C.amxd` regenerated after A's shell round 3 (custom
  unit "%0.0f" for Size / Decay, `border 0` on the v8ui boxes — C's three); A's display round 2 ported
  into `tg_c_voices.ts` / `tg_c_scope.ts` (and the Note row gated the same way); the preview copy uses
  Damping exponent 6 and the reverb values as the shell shows them.
