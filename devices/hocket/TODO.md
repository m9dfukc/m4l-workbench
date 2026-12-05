# TODO — hocket

Start here for work on this device. The workbench's own items are in the root
[`TODO.md`](../../TODO.md). Status first, then open items, then open checks in Max/Live, then the done
log. Evidence markers as in `AGENTS.md`.

## Status (2026-12-01)

- **A device of its own, built offline (2026-12-01, user: "tg B is the basis for Hocket, copy the files
  over and adapt them").** The latest tg B "Step" (now frozen in `devices/tg/_legacy/`) under Hocket's own
  names: `hocket.amxd` (generated, 918 px, 68 + 3 parameters, B's face and defaults), `gen/hocket.genexpr`
  → `hocket.gendsp` (tg B's engine, unchanged), the displays and painters `hocket_*.js` from Tangled
  Geometry's current sources (`js/src/hocket_*.ts`; tg A's newer features stay off, as in tg B), the
  generator `scripts/bootstrap_shell.py` on its own copy of tg A's v0.1 generator (`shell_v01.py`) and the
  check `scripts/check_shell.py` (on `shellcheck_v01.py`): nothing is imported from `devices/tg/`. Build
  scripts in the root `package.json`; README. **`tools/check.sh hocket` OK** (gencheck 9.1.5 / 9.2.0, 54
  Node tests, the shell's check). Not yet loaded in Max or Live as Hocket.
- **Name: Hocket** (user, 2026-12-01; chosen from Hocket, Latch, Octet, Weft, Tessera): the medieval
  technique in which a line is shared out between voices that interlock — eight voices, each on its
  own note value, making one pattern.
- **A new start, waiting for the user (2026-12-03):** in an unattended night run, seven new ideas for Hocket were worked out, all
  independent of tg. All seven can be played in a browser: `devices/hocket/proto/index.html`. Two are built for Max, in folders of
  their own: `devices/stringline/` (instrument) and `devices/riffle/` (MIDI sequencer). The decisions, all Claude's and none of them
  confirmed: [`docs/overnight-2026-12-03.md`](docs/overnight-2026-12-03.md). The old engine in this folder is unchanged. Whether the
  next steps below still count is the user's decision.
- **Next (old engine):** port the tests (smoke, host, preview: `test/` still holds tg B's copies with tg's names and
  paths), load `hocket.amxd` in standalone Max and Live, then items 2–7.

## Next

- [ ] **Later: face review against the style guide (user, 2026-12-05):** the items of
      `docs/style/style-guide.md` §13 "Hocket": as tg's review (monochrome kit, read heads light and dark,
      painted labels, captions' baseline) and Run's bottom edge onto the bottom line; after tg's review, and only if this face is
      not replaced by the concepts first (O4).

- [ ] **1. A device of its own:** ~~prefixes, self-contained generator, build scripts, README,
      `tools/check.sh hocket` green~~ (done 2026-12-01; tg B and its files moved to `devices/tg/_legacy/`
      the same day). Left: port `test/smoke/`, `test/smoke_b/`, `test/host/`, `test/preview/` to Hocket's
      names and paths (copies of tg B's, they still name `tg_*` files and `devices/tg/`), run the smoke
      test in standalone Max and load `hocket.amxd` in Live (harness). A Live Set that holds `tg B` can
      keep using `devices/tg/_legacy/tg B.amxd`.
- [ ] **2. The user's preset** (2026-12-01): the settings of `tg B` in the user's Live Set, saved as
      "tg B - preset" and read from the `.adv` with the functions of `tools/m4l_presets.py` (tg has no
      preset manifest yet) [measured: 68 of 68 stored parameters found, 57 differ from the defaults]:
      `presets/301-tg-b-preset.json` (the values that differ from tg B's defaults at `91f31ca`) and
      `presets/301-tg-b-preset.all.json` (every stored parameter in its real unit, so the sound
      survives changed defaults). Still to do when the device is built: map the Long Names that step 1
      or items 3–6 change (Step, the Sync choices), a preset manifest, the name, the level and the
      info text (`preset-import` skill §3). A copy of the `.adv` lies in `dist/backup/` (local).
- [ ] **Meter bars in one colour (user, 2026-12-02):** the two output meters show Live's coloured bars,
      as in tg, because the shell generator (`scripts/shell_v01.py`) sets no meter colours. Make them
      monochrome. Decide first whether the device needs its own meter at all (the same question as in
      `devices/tg/TODO.md`).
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

- 2026-12-04: **No meter, the modulation ring** (branch `mod-ring`): the face 894 × 169 (the Out panel 58 wide, 4-px
  margins; before, 918 with an 8-px empty strip on the right); `hocket_modbase.js` and the ring as in tg (root
  `TODO.md` Done, 2026-12-04). `tools/check.sh hocket` OK; not loaded in Live. The preview scripts
  (`test/preview/*_b.*`) draw Hocket's own files again.
- 2026-12-01: **Seed created** from `devices/tg/` at `91f31ca` after the user's first listening of the
  four overnight devices (tg A kept as the main line, tg B to become this device, tg C dropped, tg D at
  rest). What tg B measured before the copy [measured: `devices/tg/docs/overnight-2026-12-01.md`
  "Tests"]: Step 0 equals tg A sample for sample in 18 scenarios; the held pitch sits on its scale
  within 0.0001 cent; host test 91 / 91; a clean smoke run in standalone Max; in Live with the
  transport running the sound changes on the grid (spectral flux after the step times 2.7 × the flux
  between them; tg A about 1.0).
