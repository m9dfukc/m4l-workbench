# TODO — tg

Start here for work on this device. The workbench's own items (toolchain, setup, open checks every
device shares) are in the root [`TODO.md`](../../TODO.md). Status first, then open items, then open
checks in Max/Live, then the done log. Evidence markers as in `AGENTS.md`.

## Status (2026-11-30)

- **New device** (working name `tg`, the folder name): an **original design inspired by** the Reaktor
  ensemble **TG-1S v1.1** (user, 2026-11-30); the original and the user's own study copies lie in
  `reference/reaktor/` (local only, gitignored), sources in its README.
- **Analysis (`reaktor-port` steps 0–2):** `docs/inventory.md`, `docs/signal-flow.md`,
  `reference/reaktor/README.md`; parser dumps cross-checked by Gemini, the voice's module types
  confirmed by the Reaktor remote-control probe and the capture session (table Properties, smoother
  times, module sorting, remaining types). Scope of v0.1 decided (grilling round 2, see Done).
- **Port decisions for v0.1** (`docs/port-decisions.md`, grilling rounds 3 and 4) and the render
  plan (`docs/renders.md`) written. **The v0.1 engine is built** (`gen/tg.genexpr` → `tg.gendsp`) and
  passes its host test (`test/host/run.sh`, C++ export); no shell (`.amxd`) yet.
- **Face decided** (`docs/gui.md`, 2026-11-30): research, two Claude-vs-Gemini pitch rounds, the user's
  feedback, grilling Q1–Q14 (see Done). It widens v0.1: per-voice sync, the X/Y macro and the reverb.
- **Next:** the engine additions the face needs (item below), then the shell (`tg.amxd`) and the first
  load in Live; the reverb in a round of its own. In parallel the user's probes and renders in Reaktor
  (`docs/renders.md`, M1 first).

## Next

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
- [ ] **Shell** (`tg.amxd`): per `docs/gui.md` (864 × 169, 65 automatable parameters, 8 Push banks,
      the painters and the two `v8ui` displays as tg's own `tg_*.js`), gen~ `out3` unconnected; then
      `live-test` (first load, console, listening with a limiter; check 17).
- [ ] **Snapshots:** decode the R6 snapshot values per parameter ID and per-voice array (local output
      only): needed for the A/B of R1–R3 in the same states and for preset conversion.
- [ ] **After the probes:** fix `xorder` and `xfclip`, fit the band-pass, the saturator and the
      normaliser law to M2–M5, and start `docs/deviations.md`.
- [ ] **Engine for v0.1, still to build** (user, 2026-11-30, face round 2; `docs/gui.md` §4, §6, §7):
      per-voice tempo sync (16 choices: 14 note values, Off, Manual; Sync Length, Sync Phase, Trig) with
      MIDI pitch classes C–G → voices 1–8 on Manual, A → all; the X/Y macro replacing the four `mult`
      Params (corner-distance law [open], `signal-flow.md` §5: measure in Reaktor first); the state
      buffers `---tgstate` (raw oscillator, table slots, read positions, X/Y factors, sync-reset
      counters) and `---tgscope` (the (f, a) ring for the scope).
- [ ] **Reverb back in** (user, 2026-11-30, face round): the original's **R60L Reverb** is part of the
      sound (it acts as a resonance body), so tg takes it over; it is on the face draft now (Size, Decay,
      Mod (the original's Daub), Lo Cut, Hi Cut, Mix). **Next round:** study the module in depth (structure:
      diffuser chains and four delay-modulated taps, `docs/inventory.md` §3; Properties through the
      Reaktor remote control; module renders) and port it; it is a library macro by another author
      (`inventory.md` §10: re-derive its behaviour, credit it). The render plan (`docs/renders.md`) then
      needs the reverb in R1–R3 again and a module render of its own. Open: Boost (+9 dB shelves before the
      reverb) stays dropped?
- [ ] **Later (v0.2):** randomisers. Dropped: Boost and the per-voice X/Y outputs (for now).

## Open checks in Max/Live

Numbers shared with the other TODO files. Face checks every device relies on (13–16) are in the root
`TODO.md`; tg waits on them for the shell.

| # | Check | Why |
|---|---|---|
| 17 | tg's face at 1× in Live, light and dark: Tiny Level dials, 34-px Sync menus with "1/32T", 4-px table bands, 68-px bars (enough?), label glyph rows | `docs/gui.md` §10, §11 |

## Done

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
