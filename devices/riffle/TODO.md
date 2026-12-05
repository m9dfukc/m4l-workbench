# TODO: Riffle

Start here for work on this device. The workbench's own items are in the root [`TODO.md`](../../TODO.md). Status first, then the
next steps, the open checks in Live, ideas, and the done log. Evidence markers as in `AGENTS.md`.

The open checks carry the numbers 48 to 73. They count on across all TODO files.

## Status (2026-12-03)

- **Built, offline only:** `Riffle.amxd`, `Riffle Port.amxd`, scripts, faces, ten patterns, README. [code]
- **Nothing has run in Max or Live.** The tests play the device files in our own model of Max, which can be wrong.
- Decisions and reasons: [`docs/build-notes.md`](docs/build-notes.md) (R1 to R28).
- **Reviewed and fixed before the first load** (2026-12-03). The review is in `docs/handoffs/hocket-overnight/review-riffle.md` (local only).
- **Next:** the user's first test in Live, with a **limiter** on the master track. The steps are in section 10 of the build notes.

## Next

- [ ] **1. First test in Live** (checks 48 to 55 first; they decide whether the design holds).
- [ ] **2. Fix what it finds.** Listen to all ten patterns.
- [ ] **3. Live presets:** the user saves one preset from the device; then `tools/m4l_presets.py template` makes the other ones possible.
      The pattern itself is not in such a preset yet (R18).
- [ ] **4. Own pictures** in the README from Live, for version 1.0.

## Open checks in Max and Live

**First: does it work at all?**

- [ ] **48** Both devices load without an error line in the Max console, on Max 9.1.5 and on 9.2.1.
- [ ] **49** The notes lie on the grid. Nothing is early, late or double. Compare with a clip.
- [ ] **50** Start, stop, start in the middle, loop jump, tempo change while playing: right notes, nothing hangs.
- [ ] **51** Off, on, delete, duplicate, undo, freeze track: nothing hangs. Does `freebang` come in time when a device is deleted?
- [ ] **52** Ports play together with the main device. Port loaded first, port loaded later.
- [ ] **53** Keys, chord and By Hand: how late do they reach a port? A late key would sound one step later there.
- [ ] **54** Save and reopen the Set: the pattern is back, ports find their Riffle. Undo of a gesture.
- [ ] **55** Live's scale and root note are followed, also when they change while it plays. (How Live delivers them: root
  checks 74–78.) Known gap [code]: Riffle does not observe `scale_mode`, so with Scale Mode switched off it keeps the last
  scale (research note `live-scale-title-bar-2026-12-05.md` §0, §3).

**Then: details**

- [ ] **56** `live.thisdevice`: is the device's on/off state known at load (`getstate`)? Device off: does the clock stop?
- [ ] **57** Two Riffles with one letter: the copy's letter is struck out; the other one takes over after three seconds.
- [ ] **58** R and L: MIDI mapping works although the mouse passes through the see-through boxes.
- [ ] **59** The lists under the letters and the Scene list open and look right with our painter.
- [ ] **60** Sharpness at 1x and 2x, both themes, zoom. Is the still picture an image, or the slower direct drawing?
- [ ] **61** Processor load of the faces at 30 pictures a second, with the device visible and hidden.
- [ ] **62** Push banks (Riffle, Setup, Port). Info texts.
- [ ] **63** One Voice, Ring and Accents sound like the prototype.
- [ ] **64** Send CC: are CC 74 and CC 1 sent before the note?
- [ ] **65** Drums: before a Drum Rack, in a Chromatic Set.
- [ ] **66** Max's `expr` with `%`, `pow` and `int` gives whole numbers as in our model.

**Added after the review (2026-12-03)**

- [ ] **67** A fresh Riffle shows A A B A. A saved order is still there after the Set is opened, the track duplicated, a delete undone.
- [ ] **68** A scene changes about ten normal parameters. How many undo steps is that? One click on Undo should be enough; if not,
      say so in the README.
- [ ] **69** By Hand is stored once a bar while it plays. Does each store make an undo step? Does it disturb the sound?
- [ ] **70** Two Riffles on letter A: which one leads after the Set is opened again? (The one that loads first.)
- [ ] **71** Riffle off, or deleted, while a note sounds on its own track: does Live end the note? Test stop first, then delete.
      In the model, a device that may play nothing any more cannot end its note. Nothing in the device can change that.
- [ ] **72** Set saved with Riffle switched off: are the ports silent after opening? Max's manual names two different outlets for the
      answer to `getstate` (see R27).
- [ ] **73** Pitch bend from the track goes through with its fine steps.

## Ideas

- [ ] Let the Riffle on the leftmost track lead after opening a Set, instead of the one that loads first (check 70).

- [ ] A port could show the next notes of its voice.
- [ ] Patterns in files, so that a user can save them outside the Set.

## Done log

- **2026-12-03** Fixes after a review (findings 1 to 13, 15, 16), stricter model of Max, 9 new tests. `tools/check.sh riffle` passes.
- **2026-12-03** First build: scripts, device files, checks, faces, patterns, documents. `tools/check.sh riffle` passes.
