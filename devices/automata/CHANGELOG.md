# Automata 10 — changelog

SemVer per device; tags `automata-v<version>` (monorepo).

## Unreleased

- **Modulation ring** (G126): under Live's LFO in Modulate mode a dial's pointer, arc and value stay at the base value
  and the stretch of the ring between the base and the modulated value is drawn in Live's theme colour Modulation;
  Direction and the text rows show the base. The trigger inputs (Reseed In, Hold In, Step In) still show the
  modulated value. A new script `automata_modbase.js` carries the base values from Live.

## 0.1.0-alpha.1 — 2026-12-03

First release (GitHub pre-release, tag `automata-v0.1.0-alpha.1`). Frozen with Live's bundled Max 9.1.5. 14 presets: Init, `10010110` and twelve more.
The sections below are the development history up to this release.

First version of **Automata 10**, the classical face. Tested in Live 12.4.16 nine times on 2026-12-02, round by round;
the ninth test, with everything below except the first list, ended with "everything works" (user). Not tested: the processor load, Push.

Before the freeze (after the ninth test):

- The console line "no picture after 3 s" is gone; the picture still asks until it has one.
- Reseed In now starts Pump and Boom, as the Reseed button does.
- Images read through the second way (`importmovie`) are held to the size limit too.
- Info texts: the window, Gap and Brush count in pixels, not in cells; Restart on Play starts from the start picture; Exposure counts
  updates of the sound, not steps.

After the second test in Live:

- Draw into the automaton; the window up to the whole field; Shift = square, Cmd = one direction; sides can be dragged.
- The start picture: Gap, Pattern (grid or lines, equal or unequal gaps). A new Seed, Gap or Pattern restarts (setting).
- Rate Mode Notes: one step per MIDI note. The Sample clock is gone: the sound follows every step (a fast one is thinned out).
- Palettes Black (default), White, Blue; the blue-black-white one is gone.
- Reseed, Hold and Step are whole numbers 0 / 1, so that Live's LFO can be mapped to them (to be tested).
- The picture asks for its first image until it comes (white picture with the transport stopped, cause still open).

After the third test in Live:

- The engine also compiles in Live's own Max 9.1.5.
- Stereo in the settings: Shift, Mirror, Drift or Columns (the one of the third test) decide what Width does.
- Survival between whole numbers: every step takes one of the two by chance, the same each time for the same Seed.
- A line from the window to X, Y, W, H; Win / Draw as two words on the column's edges.
- Trigger inputs beside Reseed, Hold and Step for Live's LFO, with Schmitt triggers.

After the fourth test in Live (it runs on Live's own Max 9.1.5):

- The palette can be changed again.
- Draw: with Cmd held, moving the mouse changes the size of the brush, while drawing or without a mouse button.
- Rate starts at 1/2T.
- Stereo: Drift is the default; new model Place (the window's place in the picture); Columns is now called Cross.

After the fifth test in Live:

- New name: Automata 10 (device file in the repository: `automata.amxd`; the release: `Automata 10.amxd`).
- Pitch and MIDI notes transpose in Size (C1 = untransposed); Pitch and Smooth are no longer grey there.
- An image dropped on the picture becomes the start picture, also after Reseed, until Seed, Gap or Pattern changes. The Set
  remembers the file.
- Two new dials: Pump (the level follows the steps of the picture) and Boom (a tuned deep tone at every step). Out is now a
  number at the bottom right. With Pump and Boom at 0 the sound is the same as before.
- After the sixth test: Pump and Boom only act when a sound that is heard changes. Silence gets no Boom, and a tone that stands
  gets neither (Pump then returns to the full level).
- Rate starts at 1/16 again (it was 1/2T since the fifth test).
- Cell Size in the settings: 1, 2, 4 or 8 pixels per cell. The window, Gap and Brush stay in pixels, so the pitch does not change.
  A change restarts the picture. The border is two cells thick at 1, one cell from 2 on.
- Presets: Init and `10010110`.

First build:

- The engine: the automaton on 160 × 160 cells, the window as a waveform, Rate clock, Age, Exposure, Width, Drive with a
  limiter, Out.
- The device file: the automatable parameters, the settings, the kept picture (switched off), Push banks, info texts.
- The face, 588 px wide: picture, text column without boxes, three panels, settings view.
