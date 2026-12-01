# TODO — tg

Start here for work on this device. The workbench's own items (toolchain, setup, open checks every
device shares) are in the root [`TODO.md`](../../TODO.md). Status first, then open items, then open
checks in Max/Live, then the done log. Evidence markers as in `AGENTS.md`.

## Status (2026-12-01)

- **Device:** working name `tg`, an **original design inspired by** the Reaktor ensemble **TG-1S v1.1**
  (user, 2026-11-30); analysis, port decisions and face in `docs/` (see Done).
- **v0.1 in development on the branch `tg-overnight`** (not merged, not pushed), built in the unattended
  overnight run of 2026-12-01 (`docs/overnight-2026-12-01.md`): the engine with per-voice sync, Macro
  X/Y, the display buffers and the reverb (`gen/tg.genexpr` + `gen/lib/tg_reverb.genexpr` → `tg.gendsp`);
  the shell `tg A.amxd`, generated (`scripts/bootstrap_shell.py`, `docs/shell.md`). Tested by the host
  test, a standalone smoke test and the Live harness on Live's bundled Max 9.1.5
  (`docs/live-test-2026-12-01.md`).
- **First listening (user, 2026-12-01, a first impression):** **tg A is the main line** (the most
  interesting, closest to the original). **tg B "Step"** is liked with Step at 100 % and becomes a
  device of its own, **Hocket** (`devices/hocket/TODO.md`, a seed; `tg B.amxd` stays here until that device loads).
  **tg C "Chord" is dropped** (its files are removed; the idea stays in `docs/variants-ideas.md` §4).
  **tg D "Guest"** rests: a good idea that did not sound good yet. A backup of all four as built lies
  in `dist/backup/tg-2026-12-01-overnight-91f31ca.zip` (local) and on the local branch
  `backup/tg-overnight-2026-12-01`.
- **Next:** face revision 2 of tg A from the user's notes (item below): mock-up first, then engine,
  displays and shell in one round.

## Next

- [ ] **Face revision 2 of tg A** (user, 2026-12-01, after the first listening; mock-ups local in
      `build/tg/design/r2/`): (1) the Sync choices also as dotted values, not only triplets; (2) the two
      table bands show the same values: one band with both read heads in it, also where they overlap;
      (3) the edit-mode selector no wider than its icons; (4) Trig may go; in its place a dice that
      randomises the Syncs, and a way to randomise the other rows without drawing; (5) the "Reverb"
      label looks lost: a reverb on/off switch instead; (6) an idea wanted: bringing the drone into a
      key as tg B does (Root, Scale), and how the face would show it. Decisions by the user after the
      drawing; then `gui.md` is updated and engine, displays and shell follow.
- [ ] **tg D "Guest", when it is taken up again** (user, 2026-12-01): instead of the per-voice Syncs,
      band-specific envelope followers (each voice driven by the envelope of its band of the input).
- [ ] **User, listening test of tg A, continued** (limiter after the device, monitor down): the questions Q1–Q5
      and the display and shell choices S1–S9 in `docs/overnight-2026-12-01.md` "Open questions for the
      user"; the reverb by ear (`docs/reverb.md` §12, "Open" 1–7); the Damping dial's spread
      (`docs/shell.md` item 11). Everything decided unattended (N1–N15, `port-decisions.md` §9, `reverb.md`
      RV1–RV18, the variants' decision tables) stands until the user changes it.
- [ ] **Reverb A/B against Reaktor** (`docs/reverb.md` §12): one render each for the shelf shape, the
      Diffuser Delay's sign and minimum, the Smoother's restart rule and the Crossfade law; then the
      whole reverb against the original. The render plan `docs/renders.md` still describes the render copy
      with the R60L Reverb removed: it needs the reverb back in R1–R3 and a module render of its own.
      Also open (`reverb.md` §12): a sample-by-sample comparison of the compiled reverb with the reference
      (needs test outlets).
- [ ] **Display cost** (check 16): tg's two displays added about 23 points of one core to Live's process
      while in view, about 18 after display round 2 (redraw only on change, 20 fps); tg's DSP is about 5 %
      on Live's meter [measured: Live harness 2026-12-01, `docs/live-test-2026-12-01.md` §2.6, "Round 2"].
      Display round 3 (paint profile in standalone Max, `docs/display-cost.md`: voices at 10 fps, scope at
      15 fps with every other ring frame) brought it to about 9 points [measured: Live harness
      2026-12-01, `docs/live-test-2026-12-01.md` "Round 5"]; about 5.5 of those are the scripts' own
      drawing. Open: the device adds about 30 points of a core to Live's process even out of view (55
      against 25 without it) while Live's meter shows 5 %: measure an empty Max Instrument as the
      baseline; then decide the frame rates by eye (the `fps` message).
- [ ] **Checks still open in Live:** 13 (undo of a bar edit; needs a real drag), 16 partly (CPU of the
      displays measured; points per frame and Push not), 17 partly (light theme shown; dark theme, NET view
      and the bars' height open), 18–21 below.
- [ ] **Variants at rest:** D: on an audio track with a clip (round 3 had no Library source). Frozen
      copies of A and the variants in one Set: check 21. B moves out once `devices/hocket/` builds.
- [ ] **Branch `tg-overnight`:** merge into `main` and push are the user's decisions (after the listening
      session).
- [ ] **User:** move the working copy `reference/reaktor/TG-1S_v1.1.ens` (with the bank `m9dfukc`) to
      `reference/reaktor/learning/` and put the untouched original from the User Library back as
      `TG-1S_v1.1.ens` (checksum of the first state in `reference/reaktor/README.md`); then update the
      README table.
- [ ] **Provenance:** version and terms from the two User Library pages (automated reads refused, HTTP
      403; the user can paste them).
- [ ] **User, in Reaktor:** the readouts N1–N4 and module renders M1–M5 of `docs/renders.md`, M1
      (table timing) first; then the render copy without Boost and reverb and the instrument renders
      R1–R3 at 48 kHz and with 2× oversampling. The test inputs `burst.wav` and `ramp.wav` lie in
      `reference/renders/inputs/` (generated 2026-11-30, local only).
- [ ] **Snapshots:** decode the R6 snapshot values per parameter ID and per-voice array (local output
      only): needed for the A/B of R1–R3 in the same states and for preset conversion.
- [ ] **After the probes:** fix `xorder` and `xfclip`, fit the band-pass, the saturator and the
      normaliser law to M2–M5, and start `docs/deviations.md`.
- [ ] **X/Y law in Reaktor:** the corner-distance law is built from the original's structure; the IC
      scaling onto the Mult faders is [hypothesis] and a quantisation to their step size 0.01 [open]
      (`signal-flow.md` §5, `port-decisions.md` §9.3): a readout of the Mult faders at an X/Y corner in
      Reaktor settles both.
- [ ] **Later (v0.2):** randomisers. Dropped: the per-voice X/Y outputs (for now). Boost came back as the
      development Param `boost` (N7, Q2).

## Open checks in Max/Live

Numbers shared with the other TODO files. Face checks every device relies on (13–16) are in the root
`TODO.md`; tg's results for them are recorded there.

| # | Check | Why |
|---|---|---|
| 17 | tg's face at 1× in Live, light and dark: Tiny Level dials, 34-px Sync menus with "1/32T", 4-px table bands, 68-px bars (enough?), label glyph rows — **partly answered, light theme:** at true 1× the Tiny Level dials are readable, "1/32T", "1/16T", "1/1T" fit the 34-px menus with margin and the ♯ glyph renders, the 4-px table bands and read heads show, the bars follow values set through the LOM, the label glyph rows are legible with no overlap of "Osc" and "Table"; after shell round 3 Size / Decay read "12" / "36" and the voices display has no frame [measured: Live harness 2026-12-01 on bundled Max 9.1.5, `docs/live-test-2026-12-01.md` §2.5 and "Round 2", captures `build/tg/live/08-face/`, `11-recheck/`]. Open: the dark theme, the NET view (both need clicks), whether the 68-px bars are enough (by hand) | `docs/gui.md` §10, §11 |
| 18 | Transport edges in Live: what `plugsync~` / `plugphasor~` deliver while stopped and before the first play, during a count-in (negative positions), at loop wraps and position jumps, and whether synced voices stay on the grid there — time signatures **answered:** in 6/8 and 3/2 both count quarter notes, a 1/4 voice resets +1 sample after every quarter as in 4/4 [measured: Live harness 2026-12-01, `docs/live-test-2026-12-01.md` §2.4] | `port-decisions.md` §9.1 "Jumps", §9.5; `check-instrument` does not cover them |
| 19 | Push banks: tg A's 8 banks in Live's Parameter Banks window and on Push (names, the Main buttons Run, DC Block, Trig); the variants' banks the same way | `docs/gui.md` §8, `docs/shell.md` item 9; the LOM does not show banks |
| 20 | Mouse paths in Live: a bar drag (sound follows during the drag, twins update at mouse-up; undo: check 13), a scope X/Y drag moves the X / Y dials, Display View (SCOPE · NET) survives a Set reload, Trig by a real click, the sync flash of a voice on Man (not caught in the captures) | `docs/shell.md` items 5, 6, 8; the harness's clicks need an Allow dialog first (`live-test-2026-12-01.md` §2.7) |
| 21 | Frozen copies of tg A and its variants in one Set: do the runtime files they share by name (`tg_paint_*.js`, and `tg_voices.js` / `tg_scope.js` in A and B) collide? Unfrozen, A + B and A + D in one Set give no console line [measured: Live harness 2026-12-01, `docs/live-test-2026-12-01.md` "Round 3"] | the variants share one folder; release question |

## Done

- 2026-12-01: **Overnight run, unattended** (branch `tg-overnight`; the user away, no questions asked;
  log, decisions and open questions in `docs/overnight-2026-12-01.md`). **Built:** the engine additions
  (per-voice sync on Live's grid from `plugphasor~` + `plugsync~`, Man trigger counters for Trig and the
  MIDI pitch classes, Macro X/Y with the corner-distance law read from the original's structure, the
  buffers `---tgstate` / `---tgscope`; `docs/engine-interface.md`, `port-decisions.md` §9); the reverb,
  re-derived from the R60L macro the original embeds, with Boost (`gen/lib/tg_reverb.genexpr`, one
  cross-coupled loop, RV1–RV18 in `reverb.md` §10; a numpy reference equals the GenExpr text in 5
  scenarios); an output ceiling (`port-decisions.md` §3.9); displays and painters in TypeScript (47 Node
  tests after display round 2, Pillow preview); the shell generator and `tg A.amxd` (864 px, 68
  parameters, 65 automatable, 8 Push banks; `docs/shell.md`); the smoke test `test/smoke/`; README,
  CHANGELOG, README images. **Measured:** host test of the C++ export 105 / 105 (sync within ±1 sample at
  120 / 90 BPM and 48 / 44.1 kHz, X/Y factors within 1e-7 of the law, reverb tail falls, decay 2.95 s at
  the defaults, Mix 0 + `boost` 0 equals v0.1 sample for sample, 60 s render in 1.42 s) [log
  `build/tg/log/host-run.log`]; smoke run clean twice, default peak 0.949 with the ceiling (33 clipped
  samples before it) [`build/tg/smoke/summary.txt`]; Live harness rounds 1–2 on Live's **bundled Max
  9.1.5** (`docs/live-test-2026-12-01.md`): console clean, 65 / 65 visible parameters match, healthy
  takes, a 1/4 voice resets +1 sample after the beat in 15 of 15 periods, 6/8 and 3/2 as 4/4, a MIDI note
  restarts a Man voice about 3 ms later, check 14 shown, the custom unit "%0.0f" shows Size / Decay as
  "12" / "36", DSP about 5 % on Live's meter, the displays about 23 → 18 points of a core. **Gemini
  consults:** reverb (session `b1f820aa`, Mode 5 + Mode 1): six of seven claims confirmed, the disputed
  L/R shelf corners settled by the crossed loop (both readings half right, N12), four DSP points taken,
  its GenExpr claims checked against gen-pitfalls (nested `require` true, `History` in functions false;
  `reverb.md` §10.1); sync (session `c41b9c16`, Mode 1): the reading of the original confirmed, the
  three-way reset switch taken, its default 1 and a softened reset not taken (to be judged by ear),
  Sync Phase as the reset phase confirmed (`port-decisions.md` §9.6). **Decisions (Claude's, open to the
  user):** N1 `tg A.amxd` and the variant names; N2 the engine's Param contract fixed up front; N3
  parallel subagents, the lead commits; N4 the run's tick schedule; N5 reverb structure-matched with
  safety changes; N6 Gemini's reverb points weighed; N7 Boost as the Param `boost`, default on; N8
  `xsyncfm` default 2 (every pulse resets both oscillators); N9 no pulses while stopped, 1/32T and 1/32
  follow their labels, X/Y factor exactly 1 at the centre, scope ring D = 16 at 48 kHz; N10 variants B
  Step, C Chord, D Guest; N11 variant files in the main tree; N12 one cross-coupled reverb loop and the
  `gen/lib/` inlining; N13 reverb defaults (Size 12, Decay 36, Mod 0.5, Mix 30 %, Hi Cut 6); N14 the
  output ceiling; N15 the reverb's feedback limiter at 2^20. **Variants** B, C, D built (engine copy,
  shell, displays, host test and a null test against A, smoke run each) and loaded in Live (rounds 3–4:
  consoles clean, parameters match; B changes on the grid, spectral flux 2.71 × after the steps; D loads
  as an Audio Effect and follows Listen; C in tune within about 1 cent, two behaviour problems routed).
- 2026-11-30: **Face decided** (`docs/gui.md`): research note
  `docs/research/notes/m4l-array-editors-and-displays-2026-11-30.md` (array editors over automatable
  twins after SQ Sequencer, undo, gen~ display buffers, Push banks, XY pads, the Lissajous scope, per-voice
  controls); two blind pitch rounds Claude vs Gemini with cross-critiques and mock-ups (local,
  `build/tg/design/`); the user's feedback (tall bars per channel page, oscillator strip and table bands
  with read heads, level dials and sync drop-downs per voice, the scanning scope with a network view,
  X/Y and the curves prominent, the three editor modes, the reverb, a sync flash); **grilling Q1–Q14**
  (user: Q1, Q2, Q4, Q6–Q13 yes; Q3 → no Mult controls, X/Y act in gen~; Q5 → drop-down; then Q3a, Q6a,
  Q14 "alle ja"; names "FM" / "Read"); Gemini's final check of the drawing (5 details, 4 taken over);
  Damping: after a big knob in two places the user chose a regular dial with an accent arc above
  Output (variant A of three; the face is 864 px wide). Scope changes: per-voice sync and X/Y are v0.1, the R60L reverb comes back
  (`port-decisions.md` D3).

- 2026-11-30: **Grilling round 4** (after the first host test): (Q1) a DC blocker after the saturator
  as an on/off switch, default on (`port-decisions.md` §3.9); (Q2) the face is essential: it gets a
  session of its own with thorough research to the best Max for Live UI standards, like the GUI round
  of `aliasing`, before the shell; (Q3) commit the engine.
- 2026-11-30: **v0.1 engine built and host-tested** (`gen/tg.genexpr`, `test/host/`): gencheck 9.1.5
  and 9.2.0 clean; C++ export through `tools/gen-export.sh tg`; all host checks pass [measured: run
  2026-11-30]: two renders of a state are bit-identical; after Off and On the first second repeats
  exactly; the voices reach full scale in the rhythmic range (sum before the output normaliser −4.5 dB
  re one full-scale voice, so the 1e-30 floor holds); `xorder` 1/2 and `xfclip` 0 change the sound
  audibly (max difference 0.6–0.7), which is why M1 and N1 matter; extremes and parameter jumps stay
  finite at 44.1, 48 and 96 kHz; the DC blocker removes the DC plateau of the all-zero state (0.875 →
  0.0000). 60 s render in 0.89 s (export, one core; CPU in Live not measured).
- 2026-11-30: **Grilling round 3, port decisions for v0.1** (user: "alle ja"; `docs/port-decisions.md`,
  `docs/renders.md`): (Q1) round 2 Q6 refined: Reaktor's module sorting with both "Z" delays, the
  table step switchable (default: reads see the previous sample) until probe M1 decides; (Q2)
  crossfade X clipped to 0..1 until readout N1; (Q3) table entries 8–63 stay 0; (Q4) Damping = the
  normaliser's release, global, 2.3 ms … 23 s to −20 dB, default 2.3 s; (Q5) On resets the engine and
  fades over 20 ms; (Q6) output = stereo normaliser, saturator, Level −48 … 0 dB, safety clip; (Q7)
  no internal 2× in v0.1, the 2× A/B runs Live at 96 kHz; (Q8) Gemini's Mode 1 points weighed: the
  1e-30 normaliser floor stays, no phase offsets, `wrap` phase taken over, the MHz FM region kept;
  (Q9) the render plan; (Q10) `tools/check.sh` skips the README-parameter step while a device has no
  `.amxd`.
- 2026-11-30: **Gemini Mode 1 consult** on the v0.1 DSP direction (session
  `0df089e9-00b6-4c64-8ac9-b77e20b6c736`): agreed with the direction, the order with both "Z" delays,
  the zero table and the crossfade clip as default; expects Reaktor to step the table per voice
  (write, then read); its divergences and how they were weighed in `docs/port-decisions.md` §8.
- 2026-11-30: **Gemini Mode 5 cross-check against the captures:** all eight claims confirmed (shared
  table, table Properties, module sorting and "Z" markers with the loop reasoning, `OldNewParaSwitch`
  and `BPMSync` wiring, Sync Pulse pairs read from the file, smoother times, the new types, no wire
  contradicting the parser); one extra note rejected ("Always Active" on the Out smoother;
  `docs/inventory.md`, "Cross-check"). The screenshots were also copied to
  `reference/reaktor/screenshots/` (by the user, 114 files, gitignored).
- 2026-11-30: **User answers after the capture session:** the "damping time" is the Peak Detect's
  Rel (60) and becomes a parameter of its own in the port; View B is only the enlarged XY scope
  (captured 18:05 with the user's OK to click the A/B view button, set back to A); the original runs
  at 48 kHz, sometimes with Reaktor's 2× oversampling; Gemini Mode 5 cross-check: yes; commit: yes.
- 2026-11-30: **Capture session through the Reaktor remote control** (17:42–17:54, user's session,
  audio off, navigation and selection only, nothing saved, no panel control touched; 105 screenshots
  in `tools/local/out/tg/captures/`). C1–C8 done apart from the control-rate setting
  (`docs/inventory.md` §11). Findings: the **AmpTable shares the FreqTable's data** (same table file,
  Clients 2, identical displays), so the amplitude path is live; table 64 × 1, Backup With Structure,
  linear X interpolation, clip, index units; smoothers 452 = audio smoothers, 500 ms on frx/arx/fm,
  20 ms on the output level; Par Sync / Par FM and the 2-Pole Filter have no mode Properties;
  crossfades and pan linear; **module sorting** read: AmpTable read (6) before the voice chain, table
  write/read (14) after it, "Z" at Par FM's F and at the switch's Par Sync input, so the amplitude loop
  is one sample and the frequency loop one or two (`docs/signal-flow.md` §4); `OldNewParaSwitch`
  runs Par FM above 1 Hz, Par Sync at or below; types 27, 36, 112, 113, 118, 120, 121, 124, 125, 127,
  154, 240 (Sync Pulse; parser pairs = Rate/Duration in ticks at 24 per quarter), 316/318
  (Hi/Lo Shelf EQ), 452, 455 (Tempo Info), 464 (Snap Value), 526 confirmed; sync choices 0 and 6 have
  a pulse rate that does not fit their FM multiplier.
- 2026-11-30: **Grilling round 2** (user: "alles ja, wie vorgeschlagen"): (Q1) the Reaktor remote
  control becomes a read-only exception in `AGENTS.md`; (Q2) Claude takes the remaining captures that
  way in a separate session; (Q3) **v0.1** = the 8-voice engine (Par oscillators driven by linear FM,
  the cross-voice table, crossfades, 2-pole band-pass, peak normaliser with Rel, stereo pan), the four
  per-voice channels as 4 × 8 editable values, the Mult knobs, the shape knobs POWER/ALT, per-voice
  level and a safe output stage; tempo sync, XY → Mult pad and randomisers in v0.2; Boost, reverb and the
  X/Y outputs dropped for now; (Q4) 8 voices, fixed; (Q5) an instrument device that runs free with an
  on/off switch, no MIDI notes in v0.1, tempo/transport only with the v0.2 sync; (Q6) one gen~ runs all
  eight voices per sample in a fixed order and every voice reads the table state of the previous
  sample (explicit one-sample delay), compared with renders statistically; (Q7) the user restores the
  untouched original as the reference and moves the working copy to `learning/`; (Q8) commit.
- 2026-11-30: **Reaktor remote-control probe** (`orca computer`, user's session, audio off, nothing
  saved): works through background coordinate clicks and window screenshots. Confirmed module types:
  Par Sync / Par FM (the voice oscillators), Crossfade, 2-Pole Filter, Peak Detect (the limiter in the
  feedback, Rel = 60 → about 2.3 s to −20 dB), Stereo Pan, To Voice, Sine Sync (leftover at ensemble
  level); Reaktor's feedback marker "Z" sits at Par FM's F input; parser fields "steps" = Mouse
  Resolution, parameter ID = Automation ID. Captures C3, C6 partly done (`docs/inventory.md` §11).
- 2026-11-30: **Grilling round 1** (user): original design "inspired by" TG-1S; authors named loosely,
  no copied source, library macros may be studied and re-derived; sources = User Library items 14839
  (TG-1S) and 7181 (TG-8H) plus a video (`reference/reaktor/README.md`); the study copies were the
  user's way of taking the ensemble apart and stay reference only; hint: the limiter/compressor in the
  feedback and its damping time shape the sound most (`docs/signal-flow.md` §2); Reaktor remote-control
  probe: yes; commit of the analysis: yes.
- 2026-11-30: **Analysis from the parser** (`reaktor-port` steps 0–2): the local parser reads Reaktor 6
  files now (checked against the aliasing ensemble's R5 file and R6 re-save, module for module) and
  TG-1S completely (1749 modules, wiring through macro ports, parameter headers, internal connections,
  4 Core cells, 6 snapshot banks, voice count). Results in `docs/inventory.md` and `docs/signal-flow.md`:
  8 free-running voices, each an FM oscillator at P = −300 whose FM is scaled by a sample read from a
  table that every voice writes its output into (cross-voice feedback), band-pass, normaliser,
  per-voice level and pan; per-voice tempo sync; four per-voice control channels; randomisers and an
  X/Y pair that drives the four Mult knobs through the randomators (which do not randomise: their
  smoothers are dead); Boost, reverb, normaliser, out; per-voice X/Y on ensemble outputs 3–16.
  Gemini (Mode 5) confirmed the wiring claims from the dumps and found the dead randomator path,
  type 553 = comments and other dead wiring; taken over into both documents.
- 2026-11-30: the user re-saved `reference/reaktor/TG-1S_v1.1.ens` from Reaktor (16:39, 16:44; adds a
  bank `m9dfukc` with 4 own snapshots); the structure is unchanged (netlist equals the 2023 study copy)
  [measured: 2026-11-30]. The first checksum of the file is kept in `reference/reaktor/README.md`.
- 2026-11-30: reference files placed by the user in `reference/reaktor/`; first probe: TG-1S is saved
  in Reaktor 6's container format, its record stream holds 1749 modules, 1915 inputs and 1607 outputs
  [measured: probe 2026-11-30].
