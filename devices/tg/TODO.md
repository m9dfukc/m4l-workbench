# TODO — tg

Start here for work on this device. The workbench's own items (toolchain, setup, open checks every
device shares) are in the root [`TODO.md`](../../TODO.md). Status first, then open items, then open
checks in Max/Live, then the done log. Evidence markers as in `AGENTS.md`.

## Status (2026-11-30)

- **New device** (working name `tg`, the folder name). Template and inspiration: the Reaktor ensemble
  **TG-1S v1.1** (user, 2026-11-30); the original and the user's own study copies lie in
  `reference/reaktor/` (local only, gitignored). Port or original design "inspired by": not decided.
- **Next:** a detailed analysis of the ensemble before the build round (`reaktor-port` steps 0–2:
  settings, inventory, signal flow), no device code yet. Handoff
  `docs/handoffs/2026-11-30-tg-reaktor-analysis.md` (local).

## Next

- [ ] **Provenance:** `reference/reaktor/README.md` (committed, as for aliasing): the files with
      SHA-256, the source (User Library page, version, terms), the user's study copies marked as such.
      How the original's author is named in the repository: the user decides.
- [ ] **Read the file:** the local parser does not read TG-1S yet (Reaktor 6 container format) nor the
      two older ensembles in `reference/reaktor/learning/` [measured: parser run 2026-11-30]. Waits on the
      workbench item "Reaktor parser, generalised" (root `TODO.md`).
- [ ] **Inventory** (`docs/inventory.md`): settings snapshot, structure tree, panel controls, snapshots,
      tables, Core cells if any; a capture list for the user (structure screenshots, Properties pages)
      for everything the parser cannot read.
- [ ] **Study copies** in `reference/reaktor/learning/` (user, 2023–2024): what each one changes, and
      what the two older ensembles and the two 64-sample WAVs there are for (user); diffs against the
      original.
- [ ] **Signal flow** (`docs/signal-flow.md`), then the open questions for the port decisions in a
      grilling round (port or "inspired by", voices, rates, tables, face).

## Open checks in Max/Live

None yet. The numbers are shared with the other TODO files; the next free one is 13.

## Done

- 2026-11-30: reference files placed by the user in `reference/reaktor/`; first probe: TG-1S is saved
  in Reaktor 6's container format, its record stream holds 1749 modules, 1915 inputs and 1607 outputs
  [measured: probe 2026-11-30].
