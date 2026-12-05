# TODO: Corral

Start here for work on this device. The workbench's own items are in the root [`TODO.md`](../../TODO.md). Status first, then the
next steps, the open checks in Live, ideas, and the done log. Evidence markers as in `AGENTS.md`.

The open checks carry the numbers 91 to 104. They count on across all TODO files.

## Status (2026-12-05)

- **Version 0.1.0, stage 1 built, offline only:** `corral.amxd`, scripts, the face with all of the prototype's gestures, the stored
  pattern, Live's scale, README. `tools/check.sh corral` passes. [code]
- **Nothing has run in Max or Live.** The tests play the device file in our own model of Max, which can be wrong.
- Decisions and reasons: [`docs/build-notes.md`](docs/build-notes.md) (B1 to B12); the face: [`docs/gui.md`](docs/gui.md).
- **Next:** the user's first load in Live, with a **limiter** on the master track (checks 91 to 96 first).

## Next

- [ ] **1. First load in Live** (checks 91 to 96; they decide whether the design holds), then 97 to 104.
- [ ] **2. Fix what it finds.** Listen to the scenes of the prototype (set them by hand for now).
- [ ] **3. Keys (stage 2, Q8):** Fence and Move through the script (the held set rewrites the score); Step in the patch at high
      priority, the script writing the next chord ahead (concept §21.7). Step only while the transport runs in 0.1 (Q4).
- [ ] **4. The Port (phase 2, Q2):** decide its name and folder; Corral's core only, a neutral bus name, a type tag
      (`pat corral <rev> ...`); Riffle's core later (Riffle round 4 first).
- [ ] **5. Presets:** the user saves one preset from the device; scenes as presets or a list.
- [ ] **6. Own pictures** in the README from Live, for version 1.0.

## Open checks in Max and Live

**First: does it work at all?**

- [ ] **91** `corral.amxd` loads without an error line in the Max console, on Max 9.1.5 and on 9.2.1. The face draws.
- [ ] **92** The notes lie on the grid and match the lanes: the now line passes a bar when its note sounds. Compare a recorded clip
      with the lanes for scene "minor" and "together".
- [ ] **93** Start, stop, start in the middle, loop jump, tempo change while playing: right notes, nothing hangs.
- [ ] **94** Off, on, delete, duplicate, undo, freeze track: nothing hangs. With the device off, does Live end its notes (as Riffle's 82)?
- [ ] **95** Save and reopen the Set: the loops are back. One gesture = one step of Live's undo; Alt-click on a Form number (remove)
      comes back with Cmd-Z. Does a stored edit disturb the sound?
- [ ] **96** Live's scale, root note and Scale Mode are followed, also while it plays; Scale Mode off plays chromatic.

**Then: the face**

- [ ] **97** Sharpness at 1x and 2x, both themes, zoom. Ableton Sans has the glyphs ×¼, ×1½, ♭ and ♯ (else the face draws boxes).
- [ ] **98** The see-through boxes: a click on Play, One Voice, a voice name toggles; Octave, Rate, Length, Speed drag; what does a
      double-click do on them (the prototype set the default)? Hold's click reaches the face. Automation dots, MIDI mapping and
      the blue frame of a mapped box look right on the drawn cells.
- [ ] **99** The settings: the glyph opens the sheet; Swing and Turn work in it; a click on the column closes it and does nothing
      else; a click on the paper or the lanes closes it too.
- [ ] **100** Info View: every box shows its text. Over the paper, does Live's Info View follow the face's annotation while the
      mouse moves (Q7, an experiment), or only after the mouse leaves and comes back?
- [ ] **101** Processor load of the face at up to 25 pictures a second, device visible and hidden.

**Details**

- [ ] **102** The same pitch in two slots at one tick (scene "together", bar 5, beat 3): Corral sends note-on, note-off and note-on at one
      moment. Does a synth click or retrigger?
- [ ] **103** Push banks (Corral, Rates, Voices); the parameter names in Live's automation list; the stored-only settings travel with
      a preset and have no automation lane.
- [ ] **104** Max's `uzi` and `expr` (with `%` and `/`) behave as in our model; a pulse that comes late plays the missed sub-step
      (as Riffle's 77). Can a rebuild write the bank the player is reading (B3)?

## Ideas

- [ ] A scene list on the face or in the settings (the prototype's 18 scenes).
- [ ] The own track's clip scale as the scale (Q6, later).
- [ ] Step while Live is stopped (concept §21.7: recommended yes).

## Done log

- **2026-12-05** Stage 1: shell, clock and player, stored pattern, face (one v8ui, see-through boxes), settings, Live's scale,
  README, build notes, face record. Node tests (22) and `check_shell.py` (3396 checks) pass; `tools/check.sh corral` passes.
