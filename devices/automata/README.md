# Automata 10

| | Light | Dark |
|---|---|---|
| **Automata 10** | *drawing to come:* `docs/img/automata-10-light.png` | *drawing to come:* `docs/img/automata-10-dark.png` |

<sub>The images are drawings still to be made; screenshots from Live replace them with version 1.0.</sub>

> **In development.** An earlier state runs in Live; this state has not been tested in Live yet.

**Automata 10** is a drone instrument for Ableton Live (a Max for Live instrument). It plays a moving picture: a
field of 160 × 160 cells, each alive or dead, that changes step by step after a simple rule. The cells inside an
orange window are read row by row as a waveform. The picture is what you hear.

## What it does

- **The picture** shows the whole field, one pixel per cell. A border of living cells holds it together.
- **The window** picks the cells you hear. Drag inside it to move it, drag a corner or a side to resize it, drag outside
  it to draw a new one. It can be as large as the whole field. **Shift** makes it square. **Cmd** keeps to one
  direction, horizontal or vertical.
- **Cell size.** In the settings a cell can be 1, 2, 4 or 8 pixels large. Larger cells are fewer, so the picture gets coarser and
  the sound darker; the pitch stays. The window, Gap and Brush still count in pixels.
- **Drawing.** Switch from *Win* to *Draw* and draw into the picture. A stroke that begins on a living cell erases, any
  other stroke draws. Hold **Cmd** and move the mouse to change
  the size of the brush, with or without drawing. It works while the picture runs and while it stands, and you hear it at once.
- **The start picture** is made of lines. *Gap* is the distance between them, *Pattern* makes a grid or only horizontal
  lines, with equal or unequal gaps, and *Seed* picks one of 999 variants.
- **Your own image as the start picture.** Drop an image file (PNG, JPEG and others) on the picture. It is stretched over
  the whole field: dark areas become living cells, light areas dead ones. The automaton starts from it, also after
  *Reseed*, until you change Seed, Gap or Pattern. Live remembers the file in the Set. If the file is gone, the Seed counts.
- **The clock.** *Sync* follows Live's tempo, *Free* runs on its own, and with *Notes* every MIDI note moves the picture
  on by one step.
- **Pitch.** It sounds without notes. A MIDI note sets the pitch; releasing it changes nothing. With *Hold* on, the
  picture stands and you can play melodies on it. With *Size*, the window's size makes the pitch, and *Pitch* and MIDI
  notes transpose it (C1 = untransposed).
- **Softer or harder.** *Smooth* rounds the steps between cells. *Age* and *Exposure* make cells fade in. *Drive* pushes
  the sound into the limiter.
- **Dynamics.** *Pump* gives the steady sound a pulse: to the right every change starts loud and dies away, to the left the
  level dips at every change and swells back. *Boom* adds a deep tone at every change, tuned to the sound. Both need a
  change that is heard: silence and a tone that stands get neither.

**Quick start**

1. **Protect your ears:** put a limiter after the device and turn your monitor down. The raw sound is loud and bright.
2. Load the device on a MIDI track. It sounds at once.
3. Drag the window across the picture.
4. Switch **Hold** on to stop the picture, and click **Step** to move it on by one step.
5. Turn **Gap** or **Seed**: the picture starts again with other lines. **Reseed** starts the same one again.
6. Click **Draw** and draw into the picture, or drop an image file on it.
7. Turn **Pump** and **Boom** for a pulse and a sub-bass.

## Install and requirements

There is no release yet. The device file `Automata 10.amxd` needs the other files in this folder beside it. It is
built for Live 12 with Max 9.1.5 (the version inside Live) or newer; no version has been tested.

## Parameters

The tables are made from the device file by `tools/readme_params.py` (run by `tools/check.sh automata`). Edit the
sentences around them, not the tables.

### Text column (right of the picture)

*Win* and *Draw* at the top choose what the mouse does in the picture. Below them stand the window's numbers (Win) or the
size of the brush (Draw). Drag a number up or down, or type it. Step is grey unless Hold is on. The small
squares beside Reseed, Hold and Step are inputs for Live's LFO (*Map*): each has a Schmitt trigger, so a wavering value does
not trigger twice.

<!-- params: Window X, Window Y, Window W, Window H, Seed, Pattern, Reseed, Hold, Step, Reseed In, Hold In, Step In -->
| Parameter | Range | Default | What it does |
|---|---|---|---|
| Window X | 0 … 159 | 72 | How far the window's left edge lies from the left side of the picture, in cells. |
| Window Y | 0 … 159 | 72 | How far the window's top edge lies from the top side of the picture, in cells. |
| Window W | 1 … 160 | 16 | The window's width, in cells. With Pitch Mode on Size it sets the pitch too (smaller = higher); with Key it only changes the timbre. |
| Window H | 1 … 160 | 16 | The window's height, in cells. With Pitch Mode on Size it sets the pitch too (smaller = higher); with Key it only changes the timbre. |
| Seed | 1 … 999 | 1 | The number of the start picture. The same number always gives the same picture. A new number takes a dropped image away. It starts the automaton again, unless On Seed is off in the settings. |
| Pattern | Grid · Grid Even · Lines · Lines Even | Grid | The lines of the start picture: a grid, or only horizontal lines. Even: all gaps are equal, and Seed shifts the lines. A change takes a dropped image away. |
| Reseed | 0 … 1 | 0 | Starts the automaton again from its start picture (Seed, Gap, Pattern, or a dropped image). |
| Hold | 0 … 1 | 0 | Stops the picture. The sound goes on; the window, the notes and drawing still work. |
| Step | 0 … 1 | 0 | Moves the picture on by one step. Works only while Hold is on. |
| Reseed In | 0 … 1 | 0 | Trigger input: map an LFO to it. Each rising edge restarts the automaton. Values from 0.6 count as on, from 0.4 down as off. |
| Hold In | 0 … 1 | 0 | Gate input: map an LFO to it. The picture stands while the value is on. Values from 0.6 count as on, from 0.4 down as off. |
| Step In | 0 … 1 | 0 | Trigger input: map an LFO to it. Each rising edge moves the picture on by one step while it stands. Values from 0.6 count as on, from 0.4 down as off. |
<!-- /params -->

### Automaton (first panel)

Rate and Rate Free sit in the same place; the switch below shows the one in use. Direction is drawn as a small 3 × 3
field with the chosen neighbour filled. Rate is grey while Rate Mode is Notes.
Survival holds at the whole numbers; between them every step takes the lower or the upper one by chance.

<!-- params: Rate, Rate Free, Rate Mode, Direction, Gap, Survival -->
| Parameter | Range | Default | What it does |
|---|---|---|---|
| Rate | 1/1, 1/2D, … 1/64 (19 values) | 1/16 | How often the picture changes, in note values of Live's tempo (D = dotted, T = triplet). Used while Rate Mode is Sync. |
| Rate Free | 0.25 Hz … 128 Hz | 8 Hz | How often the picture changes, in steps per second. Used while Rate Mode is Free. |
| Rate Mode | Sync · Free · Notes | Sync | What moves the picture on. Sync: note values of Live's tempo. Free: steps per second. Notes: one step per MIDI note. |
| Direction | NW · N · NE · E · SE · S · SW · W | NW | The neighbour that each cell looks at when it decides to live or die. Click one of the eight cells, or drag on the name to turn it clockwise. |
| Gap | 2 … 100 | 27 | The distance between the lines of the start picture, in cells (with uneven gaps: their mean). A new value takes a dropped image away. It starts the automaton again, unless On Seed is off in the settings. |
| Survival | 5 … 8 | 6 | How many of its 8 neighbours must be alive for a living cell to stay alive. The cell also stays alive if the neighbour chosen with Direction lives. Between two whole numbers every step takes one of them by chance, the same way each time for the same Seed. |
<!-- /params -->

### Sound (second panel)

Pitch works in both Pitch Modes; with Size it transposes. Age 1 and Exposure 0 read "Off".

<!-- params: Pitch, Pitch Mode, Age, Smooth, Exposure -->
| Parameter | Range | Default | What it does |
|---|---|---|---|
| Pitch | 12 … 96 | 36 | Key: the pitch of the sound. Size: transposes it in semitones; C1 = untransposed (one cell per audio sample). A MIDI note does the same without moving the dial; the last of the two counts. |
| Pitch Mode | Key · Size | Key | Key: Pitch and MIDI notes set the pitch. Size: the window's size sets the pitch (small = high), one cell per audio sample; Pitch and MIDI notes transpose it (C1 = untransposed). |
| Age | 1 gen … 32 gen | 1 gen | How many steps a cell needs to reach its full loudness after it came alive. Higher values sound softer. 1 = off. |
| Smooth | 0 % … 100 % | 100 % | How the wave goes from cell to cell: 0 % in hard steps, 100 % in straight lines. With Pitch Mode on Size and Pitch on C1 it has no effect. |
| Exposure | 0 … 16 | 0 | How many steps a cell must lie inside the window before it sounds in full. A jump to a new place then fades in. 0 = off. |
<!-- /params -->

### Output (third panel)

Out is the number at the bottom right. Pump and Boom follow the steps of the picture, at most two per beat (Free: four a
second; Notes: every note), but only if the sound has changed since the last one: the cells in the window by more than
about 1 %, the window's size, or the pitch. With *Hold* on, the sound stands until you change something; a repeated note of
the same pitch is no change. Pump makes the sound softer in places and never louder, so turn Drive up to make the pulse
stronger.

<!-- params: Width, Drive, Pump, Boom, Out -->
| Parameter | Range | Default | What it does |
|---|---|---|---|
| Width | 0 % … 100 % | 0 % | How far the left and the right side are apart. Stereo in the settings chooses how. |
| Drive | 0 dB … 24 dB | 0 dB | Pushes the sound harder into the limiter: louder and denser. |
| Pump | −100 % … +100 % | 0 % | Dynamics, driven by changes of the sound. To the right every change starts loud and dies away. To the left the level dips at every change and swells back. It only turns down. A sound that stands keeps its full level. 0 = off. |
| Boom | 0 % … 100 % | 0 % | A deep tone at every change of the sound, tuned to it (40 to 80 Hz). It pushes the sound down while it rings. No tone without a sound that is heard, or while the sound stands. 0 = off. |
| Out | −70 dB … 0 dB | 0 dB | Output level after the limiter. It can only turn down. |
<!-- /params -->

### Settings (the small sliders symbol)

They cover the two middle panels while open. They are saved with the Set but cannot be automated; Tool, Brush and the
dropped Image (on the picture) are not in the settings view. To keep a colour for every new device, use *Save as Default Preset* in the menu of Live's device title bar. **Keep State** and
**Keep Now** are grey in this version: the picture always starts from its Seed.

<!-- params-hidden: Automata 10.amxd = 10 -->
| Parameter | Values | Kind | What it does |
|---|---|---|---|
| Tool | Win · Draw | not stored | What the mouse does in the picture. Win: move and resize the window. Draw: draw and erase cells. |
| Brush | 1 … 48 | stored with the Set | The side of the square brush, in cells. In the picture: hold Cmd and move the mouse, or draw with Cmd held. |
| Palette | Black · White · Blue | stored with the Set | The colours of the picture. Black: living cells black on white. White: living cells white on black. Blue: living cells blue on white. They do not change the sound. |
| Cell Size | 1 · 2 · 4 · 8 | stored with the Set | How large one cell is, in pixels. Larger cells are fewer: a coarser picture and a darker sound. The window, Gap and Brush stay in pixels. A window smaller than about two cells is often silent. A change starts the automaton again. |
| Stereo | Shift · Mirror · Drift · Cross · Place | stored with the Set | What the Width dial does. Shift: the sides read the window apart from each other. Mirror: the right side reads it backwards. Drift: the distance between the sides swings slowly. Cross: the right side reads it column by column (in a wide window it then sounds higher). Place: Drift, led by the window: left and right move the sound to that side, up = much drift, down = little. |
| Keep State | Off · On | stored with the Set | Saves the picture with the Set when you switch Hold on, stop Live or click Keep Now. Not available in this version: the picture starts from its Seed. |
| Restart on Seed | Off · On | stored with the Set | Starts the automaton again when Seed, Gap or Pattern changes. Off: a change waits for the next Reseed. |
| Restart on Play | Off · On | stored with the Set | Starts the automaton again from its Seed when Live starts to play and at every loop pass, so a loop sounds the same each time. Not while Hold is on. |
| Image | file path | stored with the Set | Drop an image file on the picture: it is stretched over the whole field and becomes the start picture (dark = living cells, light = dead). It stays until Seed, Gap or Pattern changes. Live keeps the path of the file in the Set. |
| State | data | stored with the Set | The kept picture of the automaton, saved with the Set. Switched off in this version. |
<!-- /params-hidden -->

## Status

Version 0.1 (in development). Changes: [`CHANGELOG.md`](CHANGELOG.md).

- **Tested:** the sound engine on its own, outside Live (`test/host/check_engine.py`); the structure of the device file
  (`tools/check.sh automata`).
- **Also tested:** a copy of the device in standalone Max 9.2.1, without sound (`test/smoke/`).
- **Tested in Live 12.4.16 (Max 9.1.5), an earlier state:** it loads and sounds, the window, its numbers, the settings and
  Direction work.
- **Tested in Live later (2026-12-02):** the later changes up to Rate 1/2T, "all fine so far" in the user's words, without a
  report item by item.
- **Not tested:** the processor load, Push, and everything in the next line.
- **Also built, not tested in Live:** the image as start picture, Pitch in Size, Pump and Boom, the presets.
- **Missing:** keeping the picture in the Set (built, switched off), device images, a release.

## Origin and credits

An original design on the author's own cellular automaton, the web artwork `cellular-automaton-generator`. "10" is the
tenth Processing sketch, on which the rule is based. Licence: MIT ([`LICENSE`](../../LICENSE)).

## For developers

- Sound: `gen/automata.genexpr` → `automata.gendsp`. Scripts: `js/src/*.ts` → `automata_*.js`. Never edit the results.
- Presets: `presets/10/*.json`; Live's `.adv` files come with the release (`tools/m4l_presets.py`).
- Device file: `scripts/bootstrap_shell.py` made it and will not overwrite it without `--force`. Once it has been edited
  in Max, the `.amxd` is the source of truth. `scripts/check_shell.py` checks it.
- All checks: `tools/check.sh automata`. Engine: `test/host/check_engine.py`.
- Development switches (patching view only): `fadems`, `colour`, `limatt`, `keepenable`.
- Design: [`docs/automata-design.md`](docs/automata-design.md). What the user decided:
  [`docs/evaluation-2026-12-02.md`](docs/evaluation-2026-12-02.md). Open work: [`TODO.md`](TODO.md).

```
devices/automata/
├── Automata 10.amxd   # the device (unfrozen)
├── presets/            # presets as JSON, one folder per face
├── automata.gendsp     # generated from gen/automata.genexpr
├── automata_*.js       # generated from js/src: picture, state, image, nine painters
├── gen/  js/           # sources of the sound and of the scripts, js/test = Node tests
├── scripts/            # generator and check of the device file, model scripts
├── test/               # engine test (host/), display probe (display/)
└── docs/               # design, decisions, studies
```
