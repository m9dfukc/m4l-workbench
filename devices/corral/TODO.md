# TODO: Corral

Start here for work on this device. The workbench's own items are in the root [`TODO.md`](../../TODO.md). Status first, then the
next steps, the open checks in Live, ideas, and the done log. Evidence markers as in `AGENTS.md`.

The open checks carry the numbers 91 to 104 and 106 (105 is in the root file). They count on across all TODO files.

## Status (2026-12-05)

- **Version 0.1.0, stage 1 built, offline only:** `corral.amxd`, scripts, the face with all of the prototype's gestures, the stored
  pattern, Live's scale, README. `tools/check.sh corral` passes. [code]
- **Nothing has run in Max or Live.** The tests play the device file in our own model of Max, which can be wrong.
- Decisions and reasons: [`docs/build-notes.md`](docs/build-notes.md) (B1 to B12); the face: [`docs/gui.md`](docs/gui.md).
- **Next:** the user's first load in Live, with a **limiter** on the master track (checks 91 to 96 first).
- **Decided, not built:** a rework of the face and of Keys, [`docs/rework-2026-12.md`](docs/rework-2026-12.md) (user,
  2026-12-05). It waits for the adaptation to FSM.

## Next

- [ ] **1. First load in Live** (checks 91 to 96; they decide whether the design holds), then 97 to 104.
- [ ] **2. Fix what it finds.** Listen to the scenes of the prototype (set them by hand for now).
- [ ] **2a. The face's cost while playing** (check 101): font and colour caching in `canvas_max.ts` and Live's theme asked once a
      second halved it: **t1, re-measured:** playing with Corral visible 52-58 %, hidden 37-41 %, stopped 40-41 % of one core (Live's
      process), so ~13 % of a core for the face while it plays (was ~25 %). Next: draw the static parts (lattice, lane grid, labels)
      once into an image and redraw only what moves; or fewer pictures a second. Re-measure in Live.
- [ ] **3. Keys (stage 2, Q8):** Fence and Move through the script (the held set rewrites the score); Step in the patch at high
      priority, the script writing the next chord ahead (concept §21.7). Step only while the transport runs in 0.1 (Q4).
      Behaviour as decided in `docs/rework-2026-12.md` §3 (K1 to K6); check 106 first.
- [ ] **4. The Port (phase 2, Q2):** decide its name and folder; Corral's core only, a neutral bus name, a type tag
      (`pat corral <rev> ...`); Riffle's core later (Riffle round 4 first).
- [ ] **5. Presets:** the user saves one preset from the device; scenes as presets or a list. The first two presets are given
      (user, 2026-12-05): "In D" and "Divisadero", `docs/rework-2026-12.md` §10. Open: the user draws loop 1's step edits of
      "In D" again at the device.
- [ ] **7. Rework of the face and the lanes' gestures** after FSM is in main: `docs/rework-2026-12.md` §4 to §9 (one ruler
      label, no overview, Form cells, Poly / Mono, accent as a tone, click = accent, a sideways drag moves one note; pattern
      format 2). Prototype first (`sync.test.ts`).
- [ ] **6. Own pictures** in the README from Live, for version 1.0.

## Open checks in Max and Live

**First: does it work at all?**

- [ ] **91** `corral.amxd` loads without an error line in the Max console, on Max 9.1.5 and on 9.2.1. The face draws.
      **9.1.5 done** (t1, 2026-12-05: clean, the face draws; testlog/corral/2026-12-05.md). 9.2.1 open.
- [x] **92** The notes lie on the grid and match the lanes. **t1:** the probe's log = the core's notes, 0.0 ticks off, velocities and
      note-offs exact (default pattern, C Major; also with changed Rate, Length, One Voice, Speed). Scenes "minor" and "together": open.
- [x] **93** Start, stop, start in the middle, loop jump, tempo change while playing: right notes, nothing hangs. **t1:** all of them.
- [ ] **94** Off, on, delete, duplicate, undo, freeze track: nothing hangs. With the device off, does Live end its notes (as Riffle's 82)?
      **t1:** off ends the sounding notes at once (the note-offs pass in Live 12.4.16), on plays on. Delete and undo of the device:
      it comes back with its loops. Duplicate, freeze, delete while playing: open.
- [ ] **95** Save and reopen the Set: the loops are back. One gesture = one step of Live's undo; Alt-click on a Form number (remove)
      comes back with Cmd-Z. Does a stored edit disturb the sound?
      **t1:** a click and a drag (the loop moved) are one undo step each; Alt-click on Form 2 removes the loop and Cmd-Z brings it
      back; undo and redo bring the right loops back; the saved Set holds them. **Found and fixed:** an undo back to before the
      first edit (the empty Pattern) left the loops on the face while the Set kept none; now the empty Pattern is the default
      pattern (B6). Open: a real close and reopen, the sound (no synth in t1).
- [ ] **96** Live's scale, root note and Scale Mode are followed, also while it plays; Scale Mode off plays chromatic.
      **t1:** Scale Mode off while playing: chromatic from the next notes; the face follows Live's C Major at load. Root and scale change:
      open (Live's root and scale menus close at once under remote control; needs the user, or a LiveAPI probe that sets them).

**Then: the face**

- [ ] **97** Sharpness at 1x and 2x, both themes, zoom. Ableton Sans has the glyphs ×¼, ×1½, ♭ and ♯ (else the face draws boxes).
- [ ] **98** The see-through boxes: a click on Play, One Voice, a voice name toggles; Octave, Rate, Length, Speed drag; what does a
      double-click do on them (the prototype set the default)? Hold's click reaches the face. Automation dots, MIDI mapping and
      the blue frame of a mapped box look right on the drawn cells.
      **t1:** a click on the Hold row sets Hold to 1 (Live's parameter follows; loop 2 dims). The rest: open.
- [ ] **99** The settings: the glyph opens the sheet; Swing and Turn work in it; a click on the column closes it and does nothing
      else; a click on the paper or the lanes closes it too.
      **t1:** the glyph opens the sheet (Notes, Round, Keys, Out, Feel, Group, Clear all loops); Swing drags (50 % -> 63 %), Turn
      toggles (Left -> Right); a click on the column closes it and "In turn" stays. Open: a click on the paper or the lanes.
- [ ] **100** Info View: every box shows its text. Over the paper, does Live's Info View follow the face's annotation while the
      mouse moves (Q7, an experiment), or only after the mouse leaves and comes back?
- [ ] **101** Processor load of the face at up to 25 pictures a second, device visible and hidden.
      **t1:** audio CPU 1 %; the first build took about 25 % of a core more while Corral played visibly (76 % vs 51 %); after the
      caching (Next 2a) about 13 % (playing: visible 52-58 %, hidden 37-41 %). Open: Next 2a, other themes, 2x, Max 9.2.1.

**Details**

- [ ] **102** The same pitch in two slots at one tick (scene "together", bar 5, beat 3): Corral sends note-on, note-off and note-on at one
      moment. Does a synth click or retrigger?
- [ ] **103** Push banks (Corral, Rates, Voices); the parameter names in Live's automation list; the stored-only settings travel with
      a preset and have no automation lane.
- [ ] **104** Max's `uzi` and `expr` (with `%` and `/`) behave as in our model; a pulse that comes late plays the missed sub-step
      (as Riffle's 77). Can a rebuild write the bank the player is reading (B3)?
- [ ] **106** Keys, before it is built: the time from a key going down to the first note of a rewritten score (script writes,
      player flips at the grid line). Does a key played just before a 1/16 still start on it (`docs/rework-2026-12.md` K1)?

## Ideas

- [ ] A scene list on the face or in the settings (the prototype's 18 scenes).
- [ ] The own track's clip scale as the scale (Q6, later).
- [ ] Step while Live is stopped (concept §21.7: recommended yes).
- [ ] **Corral as a target of FSM** (user, 2026-12-05: makes sense, later). A slot holds the whole pattern and the settings, so a
      click, a note or automation of Slot changes the song section at the grid line (the pattern is a Blob and cannot be automated
      otherwise; Hold already switches among the four loops). A reduced target: Store, Clear, jump and perhaps Dice; Glide has no
      meaning for notes, Morph and Index only for the continuous settings (Swing, Accent), so they stay grey. The jump: the script
      writes the slot's score into the free bank ahead, the player flips at the grid line (B3). Watch FSM's slot-note range against
      Keys (First Note). After Keys, the Port and presets, and once FSM is in main; then its own question round.

## Done log

- **2026-12-05** Check 95 in t1 (foreground, by remote control): the store probe `test/probe/store-probe.amxd` showed that Live
  stores and undoes a Stored Only Blob on every write path we use; Corral's only fault was the ignored empty Pattern (fixed,
  B6; Node test "Live's undo"). The face's font and colour caching halved its cost while playing (~13 % of a core, was ~25 %).
  The settings sheet works (Swing drags, Turn toggles, a click on the column only closes it).

- **2026-12-05** t1 by remote control (Live 12.4.16, Max 9.1.5): loads clean; notes = the core's on the tick; start, stop, loop,
  tempo, Scale Mode, device off/on, parameters all right; the face costs ~25 % of a core while playing. Test probe and compare
  script in `test/probe/`.
- **2026-12-05** Stage 1: shell, clock and player, stored pattern, face (one v8ui, see-through boxes), settings, Live's scale,
  README, build notes, face record. Node tests (22) and `check_shell.py` (3396 checks) pass; `tools/check.sh corral` passes.
