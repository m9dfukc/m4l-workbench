# Corral

| | Light | Dark |
|---|---|---|
| **Corral** | ![Corral, light theme](docs/img/corral-light.png) | ![Corral, dark theme](docs/img/corral-dark.png) |

<sub>Preview pictures: the face's own drawing code outside Max (the prototype page, scene "minor", playing), at 2x. Screenshots
from Live replace them with version 1.0.</sub>

> **In development.** This version has not run in Live or Max yet.

**Corral** is a MIDI sequencer for Ableton Live (a Max for Live MIDI effect). You fence in a few notes on the Tonnetz, and Corral
plays the ring of chords around them. Each step moves exactly one of three voices, by one small step of Live's scale. Corral makes
no sound of its own: put a synth after it.

## What it does

- **The paper** at the top is the Tonnetz: every point is a note of Live's scale. Click notes to **fence them in**.
- **The loop** is the chain of chords around your fenced notes. Every chord on it keeps at least one of your notes. A step to the
  next chord moves one voice: Low, Mid or High.
- **Up to four loops.** Drag a fenced note to move its loop: it is transposed, its rhythm stays.
- **The lanes** below the paper show when each voice plays, one round of one loop. Drag a note there to move it in time; click it
  for a ratchet, drag it up for an accent.
- **Form** (the numbers at the top right): click one to look at that loop, Shift-click to mute it, Alt-click to remove it.
- **Play:** In turn plays the loops one after the other; Together plays them all at once, each in its own length.
- **The voice table** at the bottom right: each voice on or off, its note (drag for octaves), its Rate and its Length.
- **The sliders glyph** next to the key opens the settings: Notes (Live's scale or chromatic), Round, Keys, Out, Swing, Turn,
  Accent, Group, Clear all loops.
- **Live's scale and root note** are followed, also when they change while it plays.

**Quick start**

1. **Protect your ears:** put a limiter on the master track and turn your monitor down.
2. Load *Corral* on an **empty** MIDI track with a synth after it. Press play in Live.
3. Click a few notes on the paper; click a fenced note to let it go.
4. Change Rate and Length of a voice in the table, or switch a voice off.
5. Set Live's scale and root note: Corral follows them.

## Install and requirements

- There is no release yet. Clone the repository and drag `devices/corral/corral.amxd` from the folder into Live. Keep the files
  together: the device needs the `.js` files beside it.
- Made for Live 12 with Max for Live (Max 9.1.5 and later). Not tested in Live yet.

## The mouse

| Where | What | Result |
|---|---|---|
| Paper | click a free note | it is fenced in: it joins the loop it touches or starts a new one |
| | drag over free notes | all of them are fenced in |
| | click a fenced note | it is let go |
| | drag a fenced note | the whole loop moves there and is transposed |
| | click a chord of a loop, or drag its start line | the round starts on that chord |
| Form numbers | click · Shift-click · Alt-click | look at that loop · mute it · remove it |
| Hold | click | only the loop on show plays; click again: all play |
| Lanes | drag a note sideways (Shift: finer) | its time |
| | click a note · drag it up · Alt-click | ratchet 2, 3, 4 · accent · plain again |
| Voice table | click a name · drag the note · drag Rate or Length | voice on or off · octave · step time or note length |
| Sliders glyph | click | the settings; Close, or any click outside them, closes them |

## MIDI

Notes that go into Corral never pass through: later they will steer it (Keys: Fence, Move, Step). **In this version held keys do
nothing yet.** All other MIDI (controllers, pitch bend, aftertouch, program change) goes through.

## Parameters

The tables are made from the device file by `tools/readme_params.py` (run by `tools/check.sh corral`). Edit the sentences around
them, not the tables.

### Right column

<!-- params: Play, One Voice, Hold, Speed -->
| Parameter | Range | Default | What it does |
|---|---|---|---|
| Play | In turn · Together | In turn | In turn: the loops play one after the other, as the Form shows. Together: every loop plays at once, each round its own length, so they meet again only now and then. |
| One Voice | 0 … 1 | 0 | Off: a note rings for its Length, also under the next notes. On: one note at a time; each note ends when the next one starts. |
| Hold | Off · 1 · 2 · 3 · 4 | Off | Holds one loop: only it plays, the others wait. A click holds the loop on show, a second click lets it go; 1 to 4 hold that loop. |
| Speed | ×1/4 · ×1/2 · ×1 · ×1.5 · ×2 · ×4 | ×1 | Plays every Rate faster or slower: ×½ takes twice as long, ×2 half as long. ×1½ turns the steps into triplets (six per beat). |
<!-- /params -->

### Voice table, bottom right

<!-- params: High Voice, High Octave, High Rate, High Length, Mid Voice, Mid Octave, Mid Rate, Mid Length, Low Voice, Low Octave, Low Rate, Low Length -->
| Parameter | Range | Default | What it does |
|---|---|---|---|
| High Voice | 0 … 1 | 1 | Off: the high voice is silent. Its steps still take their time, so they become rests. |
| High Octave | −2 … +2 | 0 | Moves the high voice by whole octaves. The column shows the note it plays now. |
| High Rate | 1/32T, 1/32, … 1/2 (12 values) | 1/8 | How long one step of the high voice takes, before the next note. |
| High Length | 1/32T, 1/32, … Full (13 values) | Full | How long a note of the high voice rings. Full: until this voice plays again. |
| Mid Voice | 0 … 1 | 1 | Off: the middle voice is silent. Its steps still take their time, so they become rests. |
| Mid Octave | −2 … +2 | 0 | Moves the middle voice by whole octaves. The column shows the note it plays now. |
| Mid Rate | 1/32T, 1/32, … 1/2 (12 values) | 1/8 | How long one step of the middle voice takes, before the next note. |
| Mid Length | 1/32T, 1/32, … Full (13 values) | Full | How long a note of the middle voice rings. Full: until this voice plays again. |
| Low Voice | 0 … 1 | 1 | Off: the low voice is silent. Its steps still take their time, so they become rests. |
| Low Octave | −2 … +2 | 0 | Moves the low voice by whole octaves. The column shows the note it plays now. |
| Low Rate | 1/32T, 1/32, … 1/2 (12 values) | 1/4 | How long one step of the low voice takes, before the next note. D: dotted, T: triplet. Dragging a note in its lane changes one step. |
| Low Length | 1/32T, 1/32, … Full (13 values) | Full | How long a note of the low voice rings. Full: until this voice plays again. Drag a note's right end in its lane to set one note. |
<!-- /params -->

### In the settings, column Feel

<!-- params: Swing, Turn -->
| Parameter | Range | Default | What it does |
|---|---|---|---|
| Swing | 50 % · 54 % · 58 % · 63 % · 67 % · 71 % · 75 % | 50 % | Delays the notes on every second 1/16: 50 % is straight, 67 % a triplet feel. A 1/32 note between two 1/16s moves half as far; triplets stay where they are. |
| Turn | Left · Right | Left | Which way the loop goes round your notes: Left keeps them on its left (counter-clockwise), Right on its right. |
<!-- /params -->

### In the settings: stored with the Set, not automated

<!-- params-hidden -->
| Parameter | Values | Kind | What it does |
|---|---|---|---|
| Notes | Scale · Chromatic | stored with the Set | Scale: Live's root and scale, every note in it. Chromatic: all twelve notes, also outside Live's scale. In the settings. |
| Round | Bar · Beat · Free | stored with the Set | Where a round ends. Bar: its last step is followed by a rest up to the next bar line. Beat: up to the next beat. Free: no rest, so the loop drifts against Live's bars. In the settings. |
| Keys | Fence · Move · Step | stored with the Set | What held MIDI keys do; they never pass through. Fence: the held notes are fenced. Move: the lowest key moves the loops onto it. Step: each key plays the next chord. Not built yet: keys do nothing so far. In the settings. |
| Out | Ports · Track · Both | stored with the Set | Ports: each voice goes to the Port on a synth's track (Low = voice 1, Mid = 2, High = 3, of every loop); the Port is not built yet, so Ports is silent. Track: all notes go on through this track. Both: both. In the settings. |
| Group | A · B · C · D · E · F · G · H | stored with the Set | Corral and its ports find each other by this letter. Use another letter for a second sequencer in the same Set. In the settings. |
| Accent | 0 % … 100 % | stored with the Set | How much quieter the notes without an accent are: 0 % all equally loud, 50 % a clear accent, 100 % the other notes very soft. In the settings. |
| Pattern | data | stored with the Set | The loops: their fenced notes, start chords, moves, mutes and step functions, saved with the Set. |
<!-- /params-hidden -->

## Status

Version 0.1.0, in development (`CHANGELOG.md`). Built and checked offline: the device file, the scripts, the face and its
gestures, the stored pattern, Live's scale. Not built yet: Keys, the Port for several synths (Out = Ports is silent), presets.
**Never loaded in Max or Live.** The open checks are in `TODO.md`.

## Origin and credits

An original design by the author of this repository; the music rests on the Tonnetz, a lattice of notes known since the 18th
century. MIT licence, see the repository's `LICENSE`.

## For developers

- Built code-first: the face and the logic in TypeScript (`js/src/`, bundled to `corral_main.js`, `corral_face.js` and the
  painter `corral_paint_glass.js`), the shell generated by `scripts/bootstrap_shell.py`. The music's core and the face's drawing
  are copies of the prototype (`devices/hocket/proto/corral/`, `corral-face/`), kept equal by `js/test/sync.test.ts`.
- How it is built and why: [`docs/build-notes.md`](docs/build-notes.md). The face: [`docs/gui.md`](docs/gui.md). The idea:
  `devices/hocket/docs/concepts/corral.md`.
- Check everything offline: `tools/check.sh corral`.

| Path | Content |
|---|---|
| `corral.amxd` | the device (unfrozen) |
| `corral_main.js`, `corral_face.js`, `corral_paint_glass.js` | generated from `js/src/`, do not edit |
| `js/src/` | sources: `corral_*.ts` are entries, `*_model.ts` pure modules, `*_max.ts` the Max-facing parts |
| `js/test/` | Node tests, with `maxsim.ts`, a small model of Max that plays the real device file |
| `scripts/` | `bootstrap_shell.py` (the shell), `check_shell.py` (its structure), `params.ts` |
| `docs/` | build notes, face |
