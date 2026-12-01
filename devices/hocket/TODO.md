# TODO — hocket

Start here for work on this device. The workbench's own items are in the root
[`TODO.md`](../../TODO.md). Status first, then open items, then open checks in Max/Live, then the done
log. Evidence markers as in `AGENTS.md`.

## Status (2026-12-01)

- **A seed, at rest.** The user wants the variant **tg B "Step"** of `tg` to become a device of its own
  (user, 2026-12-01, after the first listening: "super, but only with Step at 100 %; it should be a
  completely independent instrument"). This folder holds a **copy of the sources** tg B is built from,
  taken from the branch `tg-overnight` at `91f31ca`: the engine `gen/tg_b.genexpr` (with the reverb
  library in `gen/lib/`), the shell generator `scripts/bootstrap_shell_b.py` and the tg generator it
  imports, tg's display and painter sources (`js/`), the host, smoke and preview tests, and the
  variant's document `docs/variant-b.md` (idea, what changed against tg A, decisions, test numbers).
- **Nothing here is built or wired yet:** no `.amxd`, no `.gendsp`, no flat `.js`, no build script in
  the root `package.json`, no README. All file names and prefixes are still tg's (`tg_b`, `tg_*`), so
  a build in this folder would collide with tg's runtime files (same-named dependency files of two
  devices collide, `docs/research/notes/m4l-presets-names-steps-2026-11-29.md` §2).
- **The playable device is still `devices/tg/tg B.amxd`** (tested offline, in standalone Max and in
  Live on 2026-12-01: `devices/tg/docs/overnight-2026-12-01.md`, `devices/tg/docs/live-test-2026-12-01.md`
  "Round 3" and "Round 5"). It stays there until this device loads on its own.
- **Name: Hocket** (user, 2026-12-01; chosen from Hocket, Latch, Octet, Weft, Tessera): the medieval
  technique in which a line is shared out between voices that interlock — eight voices, each on its
  own note value, making one pattern. Folder `devices/hocket/`, device file `Hocket.amxd`, runtime
  prefix `hocket_` (to be applied in step 1).
- **Next:** step 1 of "Next", when the user takes the device up (tg A comes first).

## Next

- [ ] **1. A device of its own:** rename the prefixes (`tg_b` → `hocket`; the copied
      `tg_*.ts` scripts and painters → `hocket_*`), make the shell generator self-contained (no import
      of tg's), add the build scripts to the root `package.json`, write the README
      (`.claude/rules/device-readme.md`), get `tools/check.sh hocket` green, load `Hocket.amxd` in
      Live. Then remove `tg B.amxd`, `tg_b.gendsp` and the `*_b*` files from `devices/tg/` and the
      variant's mentions in tg's documents. Until then nothing in `devices/tg/` moves: the user's Live
      Set holds `tg B`.
- [ ] **2. The user's preset** (2026-12-01): the settings of `tg B` in the user's Live Set, saved as
      "tg B - preset" and read from the `.adv` with the functions of `tools/m4l_presets.py` (tg has no
      preset manifest yet) [measured: 68 of 68 stored parameters found, 57 differ from the defaults]:
      `presets/301-tg-b-preset.json` (the values that differ from tg B's defaults at `91f31ca`) and
      `presets/301-tg-b-preset.all.json` (every stored parameter in its real unit, so the sound
      survives changed defaults). Still to do when the device is built: map the Long Names that step 1
      or items 3–6 change (Step, the Sync choices), a preset manifest, the name, the level and the
      info text (`preset-import` skill §3). A copy of the `.adv` lies in `dist/backup/` (local).
- [ ] **3. Step is the instrument** (user): no Step amount, always fully stepped; drop the blend with
      the free-running drone and everything that only serves it. Decide what happens to the neutral
      setting's null test against tg A (it goes with the blend).
- [ ] **4. Display** (user): the oscillator strip and the table band go. What the freed space shows is
      open (the pattern itself: per voice its note value, its held pitch, the step it is on?).
- [ ] **5. Sync patterns first** (user): faster switching of the per-voice note values than eight
      drop-downs, perhaps sliders or a strip that is drawn across; the note values are what one plays.
- [ ] **6. Pattern presets and progressions** (user): a manager for stored patterns (at least the eight
      note values; whether also scale, root, the four channels is open) and a way to sequence them
      into progressions on Live's bars. Storage in the Set and in presets, automation and undo of a
      pattern change are open ([hypothesis] a stored-only `pattr`-style store plus one automatable
      "Pattern" parameter; research before building).
- [ ] **7. FM macro range** (user, first impression, not tested thoroughly): the FM macro sounds good
      only in its upper range and inharmonic below. Find out which of FM Curve, Macro X/Y and the
      quantiser's bypass below 20 Hz causes it, then rescale or restrict the range.
- [ ] **8. A pure sequencer?** (user, idea): the same network as a MIDI effect that sends the voices'
      steps and held pitches as notes to other instruments (the ideas document sketches this as
      "Pulse": `devices/tg/docs/variants-ideas.md` §8). Decide after 3–7.
- [ ] **Carried over from the build** (`docs/variant-b.md`): `xsyncfm` loads as 1 here, not 2 (with 2
      the patterns collapse into loops of one to three notes); Pluck is Off by default (silence with
      the transport stopped otherwise); the decay control is called "Pluck" on the face.

## Open checks in Max/Live

None of its own yet. The checks tg B shares with tg (13, 16–21) are in the root `TODO.md` and
`devices/tg/TODO.md`.

## Done

- 2026-12-01: **Seed created** from `devices/tg/` at `91f31ca` after the user's first listening of the
  four overnight devices (tg A kept as the main line, tg B to become this device, tg C dropped, tg D at
  rest). What tg B measured before the copy [measured: `devices/tg/docs/overnight-2026-12-01.md`
  "Tests"]: Step 0 equals tg A sample for sample in 18 scenarios; the held pitch sits on its scale
  within 0.0001 cent; host test 91 / 91; a clean smoke run in standalone Max; in Live with the
  transport running the sound changes on the grid (spectral flux after the step times 2.7 × the flux
  between them; tg A about 1.0).
