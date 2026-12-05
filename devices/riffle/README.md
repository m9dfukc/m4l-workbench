# Riffle

| | Light | Dark |
|---|---|---|
| **Riffle** | ![Riffle, light theme](docs/img/riffle-light.png) | ![Riffle, dark theme](docs/img/riffle-dark.png) |
| **Riffle Port** | ![Riffle Port, light theme](docs/img/port-light.png) | ![Riffle Port, dark theme](docs/img/port-dark.png) |

<sub>Preview pictures: the device's own drawing code outside Max. Screenshots from Live replace them with version 1.0.</sub>

> **In development.** This version has not run in Live or Max yet.

**Riffle** is a sequencer for Ableton Live (two Max for Live MIDI effects). Two to eight synths share one tune. You draw which hand
plays the next note. Riffle makes no sound of its own.

## What it does

- **The tune** is on the left: 3 to 12 notes, one column each.
- **The line** is in the big field: up = the right hand plays, down = the left hand plays, flat = silence.
- **The right hand reads the tune forwards, the left hand reads it backwards.** Every note goes to the next synth in turn.
- **The rule:** in every bar, each synth has one turn before one has two. The same is true for the notes of the tune. A silent note
  of the tune is a turn too. The start pattern has one, so now and then a synth is left out.
- **A bar is always four quarter notes.** In a Set in 3/4 or 7/8, Riffle's bars move against Live's bars.
- **Every bar starts again.** If you change one note, nothing after that bar changes.
- **Who starts the bar?** With *Players* on Move 1 it is another synth in every bar. With Stay it is always the same one.
- **The order:** four lines, A to D, play in the order of the big letters, for example A A B A.
- **The figures** above and below the field are the synths. Inverted = plays now.
- **By hand:** hold R or L, and that hand plays on every step. Orange = played by hand.

**Quick start**

1. **Protect your ears:** put a limiter on the master track and turn your monitor down.
2. Load *Riffle* on an **empty** MIDI track with a synth behind it. Press play in Live. Riffle plays all voices on this track.
   Keep clips off this track: their notes are commands for Riffle (see *MIDI*), and you do not hear them.
3. Choose another pattern from **Scene**.
4. Drag over the field to draw a new line. Draw on the tune on the left.
5. Hold **R** or **L** with the mouse.
6. For more synths: make a MIDI track for each, load *Riffle Port* before the synth, and choose the voice 1, 2, 3 …
   Set **Out** in Riffle to *Ports*. The ports start about two seconds after Riffle is loaded.
7. Set the tempo and the scale in Live. Riffle follows both.

## Install and requirements

- There is no release yet. Clone the repository and drag `devices/riffle/riffle.amxd` and `devices/riffle/riffle-port.amxd`
  from the folder into Live. Keep the files together: the devices need the `.js` files beside them.
- Made for Live 12 with Max for Live (Max 9.1.5 and later). Not tested in Live yet.

## Faces

| File | Where | What |
|---|---|---|
| `riffle.amxd` | one MIDI track | the sequencer. With Out on Track or Both it also plays all voices on its own track. |
| `riffle-port.amxd` | the MIDI track of each synth | plays one voice. The big figure is the voice, inverted while it sounds, grey while no Riffle is found. |

Riffle and its ports find each other by the letter **Group**. **Give a second Riffle in the same Set another letter.** If two have
the same letter, the one that was there first leads: the ports play its pattern. The letter of the other one is struck out. It still
plays on its own track. When you open the Set again, the one that loads first leads. That can be the other one.

## The mouse

| Where | What | Result |
|---|---|---|
| Field | drag | the line follows your mouse |
| | Shift-drag | the hands take turns |
| | click on a corner of the line | two neighbouring notes swap |
| Top row, bottom row | click | add or remove one note of the right or left hand |
| | drag | draw or erase notes |
| Tune | click, drag | draw the tune; click a note to make it silent |
| Flag above the tune | drag sideways | this bar starts on another note |
| **R**, **L** | press | this hand plays while you press |
| Letter | click | look at this line |
| Short line below the letter | click | a list: another line, or None to remove this place |
| Tune, Steps, Transpose | drag up or down | change; double-click sets it back; hold Shift for fine steps |

## MIDI

Note names are Live's (C3 = 60). Notes that go into Riffle are commands: you do not hear them. Other MIDI goes through. A port lets
everything through, so you can still play its synth.

| Note | Number | What it does |
|---|---|---|
| C-1 | 12 | left hand, while held |
| D-1 | 14 | right hand, while held |
| E-1, F-1, G-1, A-1 | 16, 17, 19, 21 | hold line A, B, C, D |
| C0 and up | 24 and up | a chord: the notes of the pattern move to its nearest notes |
| all others below C0 | 0-11, 13, 15, 18, 20, 22, 23 | nothing |

## Parameters

The tables are made from the device files by `tools/readme_params.py` (run by `tools/check.sh riffle`). Edit the sentences around
them, not the tables. <!-- params-differ: Group, Octave -->

### Riffle: right column

<!-- params: Synths, Players, Grid, Ring Right Hand, Ring Left Hand, One Voice, By Hand, Out, Group -->
| Parameter | Range | Default | What it does |
|---|---|---|---|
| Synths (only Riffle) | 2 … 8 | 5 | How many synths share the tune. In every bar, each has one turn before one has two. A silent note of the tune is a turn too, so a synth can be left out. |
| Players (only Riffle) | Stay · Move 1 · Move 2 · Move 3 · Move 4 · Move 5 · Move 6 · Move 7 | Move 1 | Which synth opens each bar. Stay: always the same one. Move 1: the next one in every bar, so the players change while the tune stays. A bar is always four quarter notes, also in 3/4. |
| Grid (only Riffle) | 1/8 · 1/8T · 1/16 · 1/16T · 1/32 | 1/16 | Length of one step. |
| Ring Right Hand (only Riffle) | 1/4, 1/2, … Long (10 values) | Other | How long right-hand notes ring, in steps. Other: until the left hand plays. Long: until the same synth plays again. |
| Ring Left Hand (only Riffle) | 1/4, 1/2, … Long (10 values) | 1 | How long left-hand notes ring, in steps. Other: until the right hand plays. Long: until the same synth plays again. |
| One Voice (only Riffle) | 0 … 1 | 1 | On: each note ends when the next one starts, so one synth sounds at a time. Off: notes may ring over each other. |
| By Hand (only Riffle) | 0 … 1 | 0 | On: the line is silent, you play it with two keys, one for each hand. Tap = one note, hold = one note per step, both = the hands take turns. What you play becomes the line. |
| Out (only Riffle) | Ports · Track · Both | Both | Ports: notes go to the Riffle Port devices. Track: all notes go on through this track, for example to a Drum Rack. Both: both. |
| Group (Riffle) | A · B · C · D · E · F · G · H | A | Riffle and its ports find each other by this letter. Use another letter for a second Riffle in the same Set. |
| Group (Port) | A · B · C · D · E · F · G · H | A | The letter of the Riffle that this port listens to. |
<!-- /params -->

### Riffle: the keys R and L, at the left edge

<!-- params: Right Key, Left Key -->
| Parameter | Range | Default | What it does |
|---|---|---|---|
| Right Key (only Riffle) | 0 … 1 | 0 | The right hand plays while this is on. Map it to a key or a pad; the MIDI note D-1 does the same. |
| Left Key (only Riffle) | 0 … 1 | 0 | The left hand plays while this is on. Map it to a key or a pad; the MIDI note C-1 does the same. |
<!-- /params -->

### Riffle: not on the face

For automation, Push and MIDI mapping. Octave exists in the port too, where it has its own row.

<!-- params: Line, Accents, Send CC, Octave -->
| Parameter | Range | Default | What it does |
|---|---|---|---|
| Line (only Riffle) | Form · A · B · C · D | Form | Form plays the lines in order. A to D: only this line. A clip can hold one line too, with the notes E-1, F-1, G-1 and A-1. |
| Accents (only Riffle) | 0 % … 100 % | 80 % | Loud where the hand changes, softer inside a run, louder again for a synth that has waited long. |
| Send CC (only Riffle) | 0 … 1 | 0 | On: before each note, CC 74 tells how many notes of this round came from the right hand, and CC 1 (the mod wheel) how long this synth has waited. |
| Octave (Riffle) | −3 … +3 | 0 | Moves the notes that Riffle plays on its own track, in octaves. The ports have their own. |
| Octave (Port) | −3 … +3 | 0 | Moves the notes of this voice, in octaves. |
<!-- /params -->

### Riffle Port

<!-- params: Voice, Gate -->
| Parameter | Range | Default | What it does |
|---|---|---|---|
| Voice (only Port) | 1 … 8 | 1 | Which voice of the Riffle this track plays. |
| Gate (only Port) | 10 % … 200 % | 100 % | How long the notes of this voice are, in percent of what Riffle writes. |
<!-- /params -->

Group and Octave are in the tables above.

### Stored with the Set, not automated

<!-- params-hidden: riffle.amxd = Riffle, riffle-port.amxd = Port -->
| Parameter | Values | Kind | What it does |
|---|---|---|---|
| Slot 1 (only Riffle) | A · B · C · D · None | not stored | Which line plays here. The line itself is kept, also when it is not in the order. None takes this place away. |
| Slot 2 (only Riffle) | A · B · C · D · None | not stored | Which line plays here. The line itself is kept, also when it is not in the order. None takes this place away. |
| Slot 3 (only Riffle) | A · B · C · D · None | not stored | Which line plays here. The line itself is kept, also when it is not in the order. None takes this place away. |
| Slot 4 (only Riffle) | A · B · C · D · None | not stored | Which line plays here. The line itself is kept, also when it is not in the order. None takes this place away. |
| Scene (only Riffle) | Scene, Start, … Drums (11 values) | not stored | Loads a ready pattern: lines, order, tune and settings. Your own pattern is replaced. |
| Pattern (only Riffle) | data | stored with the Set | The four lines, their order and the tune, saved with the Set. |
<!-- /params-hidden -->

## Presets

Ten patterns, in the list **Scene**. Live presets come with the first release (`presets/R/`). A pattern cannot set the tempo or the
scale: set them in Live.

| Scene | What it is | Synths | Scale | Tempo |
|---|---|---|---|---|
| Start | the pattern of a fresh device | 5 | Dorian | 112 |
| Interlock | dry and dense | 4 | Pelog Selisir | 126 |
| Bows | slow, long notes that overlap | 5 | Minor | 116 |
| Seven | a line of 24 steps against bars of 16 | 7 | Mixolydian | 118 |
| Trio | a riff with octave leaps | 3 | Minor | 104 |
| Strums | fast runs pile up to chords | 8 | Lydian | 108 |
| Ternary | triplets, two lines answer each other | 4 | Dorian | 118 |
| Octave | a tune inside one octave | 4 | Dorian | 108 |
| Chord | follows held chords: hold A C E G | 6 | Major | 110 |
| Drums | five pads, before a Drum Rack | 5 | Chromatic | 122 |

## Status

Version 0.1 (in development). Changes: [`CHANGELOG.md`](CHANGELOG.md).

- **Tested on this computer, with our own model of Max:** the notes are the prototype's, for all ten patterns, in Riffle and its ports.
  Start, stop, loop jump, late script, edits while playing, keys, chords, two Riffles with one letter, load order, switching off at every
  moment of a bar, a scale change while playing. The model is ours: it can be wrong about Max.
- **Reviewed once** by a fresh reader; what it found is fixed or listed in [`TODO.md`](TODO.md).
- **Checked:** the structure of both device files (`tools/check.sh riffle`).
- **Not tested:** everything in Live: real timing, the look, colours and theme, the processor load, Push, saving and reopening.
- **Missing:** a release, Live presets.

## Origin and credits

An original design from this workbench. The fairness rule (a riffled deck keeps its parts whole) is the Gilbreath principle from
card magic: <https://en.wikipedia.org/wiki/Gilbreath_shuffle>. Licence: MIT ([`LICENSE`](../../LICENSE)).

## For developers

- Scripts: `js/src/*.ts` make `riffle_*.js` (`pnpm run build:riffle`). Never edit the results.
- Device files: `scripts/bootstrap_shell.py` made them and will not overwrite them without `--force`. Once edited in Max, the
  `.amxd` is the source. `scripts/check_shell.py` checks them.
- Presets: `scripts/make_presets.mjs`. Pictures: `test/preview/render_preview.py`.
- All checks: `tools/check.sh riffle`.
- Decisions and test steps: [`docs/build-notes.md`](docs/build-notes.md). Open work: [`TODO.md`](TODO.md).

```
devices/riffle/
├── riffle.amxd, riffle-port.amxd   # the devices (unfrozen)
├── riffle_*.js                     # generated from js/src
├── js/                             # sources and Node tests
├── presets/                        # the ten patterns as JSON
├── scripts/                        # generator and checks
├── test/preview/                   # pictures of the faces
└── docs/                           # build notes, images
```
