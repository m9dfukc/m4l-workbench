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
  confirmed by the Reaktor remote-control probe. Scope of v0.1 decided (grilling round 2, see Done).
- **Next:** the remaining captures through the Reaktor remote control (separate session: the user opens
  the ensemble and switches audio off), then `docs/port-decisions.md` for v0.1 (Gemini consult first),
  then the build. No device code yet.

## Next

- [ ] **User:** move the working copy `reference/reaktor/TG-1S_v1.1.ens` (with the bank `m9dfukc`) to
      `reference/reaktor/learning/` and put the untouched original from the User Library back as
      `TG-1S_v1.1.ens` (checksum of the first state in `reference/reaktor/README.md`); then update the
      README table.
- [ ] **Captures through the Reaktor remote control** (Claude, separate session, `AGENTS.md`
      exception): C1, C2, C4, C5, C7 and the rest of C3/C6 (`docs/inventory.md` §11), each with its
      Function/Info/View/Connect pages; then a Gemini Mode 5 cross-check of the parser against the
      screenshots. Priority: AmpTable/FreqTable Properties and contents (C4), module sorting and the
      "Z" markers in `tg parlaball`/`crossvoice` (C7), the smoothers 452.
- [ ] **Provenance:** version and terms from the two User Library pages (automated reads refused, HTTP
      403; the user can paste them).
- [ ] **Port decisions for v0.1** (`docs/port-decisions.md`, `reaktor-port` step 3): rate, precision,
      layer per path inside the decided scope; consult Gemini (Mode 1) on the DSP direction before it
      is written down. Then reference renders (`renders.md`, step 4) as far as v0.1 needs them.
- [ ] **Snapshots:** decode the values per parameter ID and per-voice array (only needed for preset
      conversion; local output only).
- [ ] **Later (v0.2):** per-voice tempo sync, the XY → Mult performance pad, randomisers. Dropped:
      Boost and reverb (Live has them), the per-voice X/Y outputs (for now).

## Open checks in Max/Live

None yet. The numbers are shared with the other TODO files; the next free one is 13.

## Done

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
