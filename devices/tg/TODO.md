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
- **Next:** `docs/port-decisions.md` for v0.1 (Gemini consult first), then the build. No device code
  yet.

## Next

- [ ] **User:** move the working copy `reference/reaktor/TG-1S_v1.1.ens` (with the bank `m9dfukc`) to
      `reference/reaktor/learning/` and put the untouched original from the User Library back as
      `TG-1S_v1.1.ens` (checksum of the first state in `reference/reaktor/README.md`); then update the
      README table.
- [ ] **Provenance:** version and terms from the two User Library pages (automated reads refused, HTTP
      403; the user can paste them).
- [ ] **Port decisions for v0.1** (`docs/port-decisions.md`, `reaktor-port` step 3): rate, precision,
      layer per path inside the decided scope; consult Gemini (Mode 1) on the DSP direction before it
      is written down. Inputs from the user: the damping time (Peak Detect Rel) becomes a parameter of
      its own; the original is played at 48 kHz and sometimes with 2× oversampling. Then reference
      renders (`renders.md`, step 4) as far as v0.1 needs them, at both rates; they also settle
      whether the table read sees the same sample's writes (`docs/signal-flow.md` §4).
- [ ] **Snapshots:** decode the values per parameter ID and per-voice array (only needed for preset
      conversion; local output only).
- [ ] **Later (v0.2):** per-voice tempo sync, the XY → Mult performance pad, randomisers. Dropped:
      Boost and reverb (Live has them), the per-voice X/Y outputs (for now).

## Open checks in Max/Live

None yet. The numbers are shared with the other TODO files; the next free one is 13.

## Done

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
