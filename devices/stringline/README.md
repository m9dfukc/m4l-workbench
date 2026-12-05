# Stringline

| | Light | Dark |
|---|---|---|
| **Stringline** | ![Stringline, light theme](docs/img/stringline-light.png) | ![Stringline, dark theme](docs/img/stringline-dark.png) |
| **A train is held** | ![Stringline, a hold, light theme](docs/img/stringline-delay-light.png) | ![Stringline, a hold, dark theme](docs/img/stringline-delay-dark.png) |

<sub>Preview pictures: the device's own drawing code in a browser, with a stand-in for Max. Screenshots from Live replace
them with version 1.0.</sub>

> **In development.** This version has not run in Live or Max yet.

**Stringline** is an instrument for Ableton Live (Max for Live). Eight trains run on one railway line and play a pattern
together. No two notes ever start at the same time. Hold one train back: the others wait for it, the pattern shifts, and when
you let go, it finds its way back.

## What it does

- **Left to right is time, bottom to top is pitch.** Each of the eight rows is a station, and each station is a note of the
  scale.
- **A train that stands sounds. A train that runs is silent.** A line in the picture is a run, a bar is a stop.
- **There is only one track between two stations.** Trains can pass each other only at a station with two tracks (a double line).
  So one train waits until the other is in. That is how the rhythm comes about.
- **Who goes first?** The order of the trains under the picture. A train waits only for the trains left of it.
- **Hold** stops the train that is about to leave. You hear it when that train should have left: at once, or up to three beats
  later. Everything that depends on it gets late. Late is orange. A thin grey line
  shows where the train should be. Let go, and the delay gets smaller at every stop until it is gone, mostly within 2 to 3
  bars.
- **The scale** of a fresh device is D Dorian, the scale Main Line was made for. To follow the scale that is set in Live, choose
  *Live* in the Scale menu: click the name at the top left.
- **The form** has four parts, A B C D. Each train can be on or off in each part. The letters show which part plays.
- **The sound** is a rail: a tone with five overtones, and the strike of the wheels when a train arrives. Fast trains
  are brighter. Thick trains have more wheels and strike more often.

**Quick start**

1. **Protect your ears:** put a limiter after the device and turn your monitor down.
2. Load the device on a MIDI track and start Live. It plays with Live's clock, without notes.
3. Press **Hold** for a bar, and let go.
4. Put the mouse on a pad under the picture: thin orange lines show what a hold of 8 steps would do (or of as many
   steps as *Hold For* says). Press it.
5. Click a station name on the left: two tracks, one track, closed.
6. Drag the bar of a stop to the right: the train stands longer.
7. Click **Main Line** at the top left and choose another line.

## Install and requirements

There is no release yet. The device file `Stringline.amxd` needs the other files in this folder beside it. It is built for
Live 12 with Max 9.1.5 (the version inside Live) or newer. No version has been tested.

## Playing it with the mouse

| Where | What you do | What happens |
|---|---|---|
| A running line | drag sideways | the train runs earlier or later |
| | drag up or down | it runs faster or slower |
| | click | look at this train alone; a square appears at its end: drag it to another last station |
| | double-click | the train is off in this part |
| The number where a line starts | drag | another time, another first station |
| A bar (a stop) | drag sideways | the train stands longer or shorter |
| | drag up or down | thicker or thinner: more or fewer wheels |
| | click | the train runs through without stopping |
| A point where a line crosses a station | click | the train stops here |
| Empty place | draw a line from station to station | a new train; steep is fast |
| Station name | click | two tracks, one track, closed (trains run through) |
| | drag up or down | another note of the scale |
| Train number (under the picture) | click | on or off in this part |
| | drag sideways | another order |
| | double-click | look at this train alone (it is not switched) |
| Pad beside the number | press | hold this train |
| **Hold**, **All** | press | hold the next train, hold all trains |
| A B C D | click | look at this part; click the playing letter to follow the song again |
| The name at the top left | click | choose the line, the scale and the root note |

After each change, thin grey lines show where the trains ran before. They go when you move the mouse on.

## MIDI

- **Notes from C0 (24) up: a chord.** While you hold it, the stations play the notes of your chord instead of the scale.
- **Notes 0 to 9 are Hold keys**, in effect while you hold them: 0 = next train, 1 to 8 = train 1 to 8, 9 = all.
- The device plays without any notes.

## Parameters

The tables are made from the device file by `tools/readme_params.py` (run by `tools/check.sh stringline`). Edit the
sentences around them, not the tables.

### Text column (right side)

The big letters and the two Hold fields are part of the picture. Below them: drag a number up or down, or type it.

<!-- params: Steps, Grid, One Voice, Hold For, Tone, Strike, Decay -->
| Parameter | Range | Default | What it does |
|---|---|---|---|
| Steps | 16 · 32 · 64 | 64 | Steps from the left edge to the right edge: one part of the form. What leaves at the right comes back at the left. |
| Grid | 1/8 · 1/16 · 1/32 | 1/16 | Length of one step. Every train arrives and leaves on this grid. |
| One Voice | 0 … 1 | 0 | On: each note ends when the next one starts. The train still stands, but silent: its block is open there. |
| Hold For | 0 steps … 32 steps | 0 steps | 0 (the face says press): a train is held as long as you press. A number: one tap holds it for that many steps. |
| Tone | 0 % … 100 % | 50 % | Brightness. Fast trains are brighter than slow ones. |
| Strike | 0 % … 100 % | 40 % | How loud the wheels strike the rail when a train arrives. A thick train strikes more often. |
| Decay | 0.12 s … 6.00 s | 1.40 s | How fast a standing train fades away. A train that leaves stops sounding at once. |
<!-- /params -->

### Not on the face as a control

For automation, Push and MIDI mapping. The face sets Line, Scale and Root on its text page. Its Hold pads do the same as
the parameter Hold but are not recorded as automation: to record a hold, use the parameter.

<!-- params: Hold, Line, Scale, Root -->
| Parameter | Range | Default | What it does |
|---|---|---|---|
| Hold | Off, Next, … All (11 values) | Off | Stops a train. Next = the train that leaves next. The others wait for it. For automation and controllers; the pads on the face do the same. |
| Line | Main Line · Express · Freight · One Loop · Call · Shuttles · Sunday · Rush · Signal | Main Line | The line. Another value loads that factory line. Your changes to the trains are kept for one line: the one you changed last. The menu on the face also sets the line's sound and scale. |
| Scale | Live, Major, … Chromatic (20 values) | Dorian | The scale of the eight stations. Live = the scale that is set in Live. |
| Root | C, C#, … B (12 values) | D | The root note of the scale. With Scale on Live it comes from Live. |
<!-- /params -->

### Stored with the Set

<!-- params-hidden: Stringline.amxd = Stringline -->
| Parameter | Values | Kind | What it does |
|---|---|---|---|
| State | data | stored with the Set | The edited line (trains, stations, order), saved with the Set. |
<!-- /params-hidden -->

## Presets

Nine presets, one for each factory line (`presets/stringline/`). They come as Live presets with the first release. Until then,
choose a line with the name at the top left. It sets the sound, the steps and the scale too; the tempo stays Live's.

| Line | What it is | Tempo it was made for |
|---|---|---|
| Main Line | the start | 112 |
| Express | fast trains, few stops, one voice | 124 |
| Freight | heavy trains on eighths, long notes | 116 |
| One Loop | few stations with two tracks: all trains meet at the same pitches | 120 |
| Call | low trains ask for one bar, high trains answer for one bar | 108 |
| Shuttles | question and answer in half bars, one voice | 126 |
| Sunday | few trains, much silence | 110 |
| Rush | more trains in every part, one voice | 122 |
| Signal | two holds are written into the line, in bars 5 and 13 of every 16 bars; they spread and heal | 118 |

## Status

Version 0.1 (in development). Changes: [`CHANGELOG.md`](CHANGELOG.md).

- **Tested on a computer, without Max and Live:** the notes are the same as in the prototype, also with holds; the sound is the same
  as in the prototype; loops, stops, tempo changes and a slow script; the gestures of the face in the table above; the structure of the device
  file. How, and what these tests cannot show: [`docs/engine-interface.md`](docs/engine-interface.md),
  [`docs/build-notes.md`](docs/build-notes.md).
- **Not tested:** everything in Live: whether it loads, its timing, the mouse, the Set, undo, Push, the processor load.
- **Missing:** Live presets, screenshots, a release.

## Origin and credits

An original design. The picture is a train graph: a diagram that railways have used since the 19th century to plan trains
on a line; "stringline" is one of its English names. Licence: MIT ([`LICENSE`](../../LICENSE)).

## For developers

- Sound: `gen/stringline.genexpr` → `stringline.gendsp`. Scripts: `js/src/*.ts` → `stringline_face.js`,
  `stringline_paint_row.js`. Never edit the results.
- Device file: `scripts/bootstrap_shell.py` made it and will not overwrite it without `--force`. Once it has been edited in
  Max, the `.amxd` is the source of truth. `scripts/check_shell.py` checks it.
- All checks: `tools/check.sh stringline`. Processor load: `test/host/run_cpu.sh`. Pictures:
  `node devices/stringline/test/preview/make_preview.mjs`.
- In the patching view, the message `diag` prints one line about the hand-over of notes into the Max console.
- How notes get to gen~: [`docs/engine-interface.md`](docs/engine-interface.md). Decisions:
  [`docs/build-notes.md`](docs/build-notes.md). Open work: [`TODO.md`](TODO.md).

```
devices/stringline/
├── Stringline.amxd           # the device (unfrozen)
├── stringline.gendsp         # generated from gen/stringline.genexpr
├── stringline_face.js        # generated from js/src: logic and face
├── stringline_paint_row.js   # generated from js/src: the rows of the text column
├── gen/  js/                 # sources of the sound and of the scripts, js/test = Node tests
├── presets/                  # presets as JSON
├── scripts/                  # generator and checks of the device file
├── test/                     # host/ = processor load, preview/ = pictures without Max
└── docs/                     # protocol, decisions, images
```
