# TODO — tg

Start here for work on this device. The workbench's own items (toolchain, setup, open checks every
device shares) are in the root [`TODO.md`](../../TODO.md). Status first, then open items, then open
checks in Max/Live, then the done log. Evidence markers as in `AGENTS.md`.

## Status (2026-11-30)

- **New device** (working name `tg`, the folder name): an **original design inspired by** the Reaktor
  ensemble **TG-1S v1.1** (user, 2026-11-30); the original and the user's own study copies lie in
  `reference/reaktor/` (local only, gitignored), sources in its README.
- **Analysis (`reaktor-port` steps 0–2) drafted from the parser alone:** `docs/inventory.md`,
  `docs/signal-flow.md`, `reference/reaktor/README.md`; cross-checked by Gemini against the parser's
  dumps (corrections taken over). No screenshot has confirmed it yet.
- **Next:** the captures C1–C8 (`docs/inventory.md` §11), through the Reaktor remote-control probe
  if it works (root `TODO.md`); grilling round 2 (scope of the first build, voices, MIDI/transport,
  cross-voice order); then `port-decisions.md`. No device code yet.

## Next

- [ ] **Grilling round 2:** scope of the first build (which layers: voice engine, tempo sync, the
      per-voice editor, XY → Mult, randomisers, Boost/reverb, X/Y outputs), voice count, MIDI and
      transport behaviour, how faithfully to match the cross-voice order. Round 1 done (see Done).
- [ ] **Captures C1–C8** (Reaktor): settings, panel views, module tooltips for the types marked *?*,
      the Function/View/Connect Properties pages of the elements named, the limiter/compressor in the
      feedback first (C6), module sorting around the table, structure screenshots
      (`docs/inventory.md` §11). Then cross-check the parser against them (Gemini Mode 5 can read
      screenshots).
- [ ] **Provenance:** version and terms from the two User Library pages (automated reads refused, HTTP
      403); restore an untouched copy of the original as the reference (its first checksum is recorded
      in `reference/reaktor/README.md`) — open with the user.
- [ ] **Cross-voice order** (`docs/signal-flow.md` §4): does a voice read this sample's or the last
      sample's table value, and in which order are the voices processed? Capture C7 first, then a
      module test in Reaktor if needed. Decides how the port runs the eight voices.
- [ ] **Snapshots:** decode the values per parameter ID and per-voice array (only needed for preset
      conversion; local output only).
- [ ] **Signal flow → port decisions** (`docs/port-decisions.md`): rate, precision, layer per path.

## Open checks in Max/Live

None yet. The numbers are shared with the other TODO files; the next free one is 13.

## Done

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
