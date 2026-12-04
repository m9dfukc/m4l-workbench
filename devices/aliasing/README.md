# Aliasing

| | Light theme | Dark theme |
|---|---|---|
| **Aliasing Anti** (`aliasing-a.amxd`) | ![Aliasing Anti, light theme](docs/img/aliasing-a-light.png) | ![Aliasing Anti, dark theme](docs/img/aliasing-a-dark.png) |
| **Aliasing Rungler** (`aliasing-r.amxd`) | ![Aliasing Rungler, light theme](docs/img/aliasing-r-light.png) | ![Aliasing Rungler, dark theme](docs/img/aliasing-r-dark.png) |

<sub>Preview renders of the device files (default page), drawn outside Live by
`test/preview/readme_images.py`; screenshots from Live replace them with version 1.0.</sub>

**Aliasing** is a five-voice drone synthesizer for Ableton Live (a Max for Live instrument) whose sound
is made of errors. Every voice writes into an audio table and reads it back at the same time, but at
different, "careless" speeds; what the reader finds there was written at the wrong moment, and those
mistakes are the sound: buzzing, stepped, glitching waveforms that change drastically with the
smallest move of either speed. Filters, a resonator and a colouring limiter shape it from bizarre to
atmospheric. It comes as two devices on the same sound engine: **Aliasing Anti** (the file
`aliasing-a.amxd`, short "A"), the classic one with two LFOs and the whole mod matrix on one page, and
**Aliasing Rungler** (`aliasing-r.amxd`, short "R"), where a Rungler driven by the two pointers takes
the place of the second LFO. Each comes with its own presets.

## What it does

- **The table.** Each of the five voices owns one row of 1024 cells. A **write pointer** stores, at its
  position, where the voice's **read pointer** currently is (its phase); the read pointer plays back
  what it finds. Both pointers have their own pitch (−64 … +130 semitones around middle C, plus a fine
  control in 0.001 st steps) or run in sync with Live's tempo (note value × N ÷ D). **Size** limits
  both pointers to a part of the row (0.1 … 100 %), **Offset** moves that part through the row (it wraps
  around the end), **Read Spread** fans the five voices' read pitches apart.
- **Writing.** The **Write Shape** sets the path of the write head: Ramp, Tri, Pulsar and Spike
  (bursts with pauses in between), Noise (random cells). **Sym** bends the shape (its label follows the
  shape: Curve, Skew, Duty, Width, Smooth). **Write State**: *Freeze* keeps the table as it is, *Write*
  lets the write head change it, *Clean* writes exactly where the reader reads, so the voice plays the
  plain read waveform (ramp or triangle) and the table heals.
- **Modulation.** LFOs, an envelope follower on the device's own output, velocity, the mod wheel and
  three audio-rate sources (each voice's own output, its neighbour's output and its read oscillator)
  reach their targets through a **mod matrix**: 8 sources × 9 targets in Aliasing Anti, 8 × 17 in
  Aliasing Rungler. The audio-rate and follower sources are feedback loops: the errors modulate the
  errors.
- **The Rungler** (Aliasing Rungler only, after Rob Hordijk's Benjolin). Each voice has an 8-step shift
  register. One pointer clocks it (once per cycle, or every 2nd … 4096th cycle: **Divide**), the other
  pointer gives the data: where it stands in its cycle at that moment. The last three steps make a
  stepped value of 8 levels, a mod source like the LFO. Send it to *Write Pitch* or *Read Pitch* and it
  changes the pointers that drive it: patterns that lock, drift and break. **Change** sets how much new
  data comes in: in the middle the most, fully right the pattern repeats after 8 steps, fully left after
  16. **Reset** puts every voice back to its start pattern, on a note or in sync with Live; together
  with *Resync* a pattern then repeats exactly.
- **Tone and output.** Per voice: **Drive** (soft saturation), **Band** (band-pass or band-reject with
  resonance, audio-rate FM and a spread of the centre across the voices; Aliasing Rungler adds **Twin**,
  two resonant peaks that can cross, with a **Colour** control for self-FM) and a **Resonator** (a comb that
  can follow each voice's read pitch). Then the stereo mix (**Width**), **Output**, a 5 Hz DC blocker and
  the **Color limiter** (gain, saturation tilted towards lows or highs, release, ceiling; zero latency).
- **The display.** It shows the five rows with their write and read heads, as lines or as a 2D image.
  You can **draw into it**: drag in a lane to draw that voice's row, Shift draws all five, Alt draws a
  straight line, a double-click resets the row to a plain ramp (Shift: all rows). The table is saved
  with the Live Set. **Offset** sits at the top left ("TABLE @ 0 %"): where the Size window starts in
  the row. Drag that field or the thin strip at the bottom of the display (it shows where the window
  lies), or Cmd-drag anywhere in the display; a double-click on the strip sets it back to 0.
- **Sample drop.** Drop an audio file from Live's browser or the Finder onto the display and it becomes
  the table of all five voices: **FIT** (pill in the display header) resamples the whole file (up to
  10 minutes) into the 1024 cells, **1:1** takes its first 1024 samples. The drop switches Write State
  to Freeze, so the sample stays, and the header leads with the file's name; switch to Write and the
  write head eats it (the name goes, too). In Freeze and Clean the write controls that do nothing then are
  greyed: Shape and Sym in both devices, and in Aliasing Anti also the write pitch, which in Aliasing
  Rungler still clocks or feeds the Rungler; their matrix depths are greyed too. A greyed control still
  takes a new value; it acts once the control is active again. With a small Size, Offset picks the part
  of the sample that is played; Offset is a mod target in both devices, so an LFO (or the Rungler) can
  scan the sample, and at Size 100 % a modulated Offset bends the playback's phase.
- **Drone or MIDI.** By default (Gate *Drone*) the device sounds as soon as it is loaded. With Gate
  *MIDI* it sounds while a note is held, and every note-on restarts the pointers. Notes do not set the
  pitch; their velocity and the mod wheel are modulation sources.

### Quick start

1. **Protect your ears first:** put a limiter after the device and turn the monitors down. Feedback and
   FM into the filters can jump to full scale.
2. Drag *Aliasing Anti* or *Aliasing Rungler* onto a MIDI track. It drones at once: both pointers at
   0 st (261.6 Hz), Write Shape Tri, Write State Write. Or start from one of its presets (below).
3. Turn **Write Pitch** and **Write Fine** slowly: the smallest changes matter. Try **Read Pitch** against it.
4. Change **Write Shape** and **Sym**; *Freeze* holds a pattern you like, *Clean* returns to the plain
   waveform.
5. Change **Size** and **Read Spread**; then route the LFO to *Write Pitch* in the mod matrix.
   In Aliasing Rungler: set **Write Pitch** to about −36, pick *Read Pitch* in the Mod menu and turn
   *Rungl* up to 40–60 %; then turn **Change**.
6. For notes, set **Gate** to *MIDI* (Global page).

## Install

The current version is **0.4.0-beta.1**, a pre-release
([release page](https://github.com/m9dfukc/m4l-workbench/releases/tag/aliasing-v0.4.0-beta.1)) with one
download per device: `Aliasing-Anti-0.4.0-beta.1.zip` and `Aliasing-Rungler-0.4.0-beta.1.zip`. Each
unpacks to a folder with the frozen device and its presets:

```
Aliasing Anti/
  Aliasing Anti.amxd
  Presets/01 Init.adv … 23 Tribute to Reich.adv
```

Put the whole folder anywhere Live can browse (your User Library, or a folder added to Places), drag the
device onto a MIDI track, or drag a preset from `Presets/` onto a MIDI track to load the device with
that sound. Keep the device and its `Presets` folder together and do not rename the device: the presets
find it by its file name next to them. The device files carry no version in their name, so a later
version replaces them in place and your Sets and presets keep working.

Live Sets made with 0.3.0-beta.1 (`Aliasing.amxd`, `Aliasing B.amxd`) do not find these devices by
themselves. Unfrozen, the devices load from a clone of this repository as `aliasing-a.amxd` and
`aliasing-r.amxd` (add the folder to Live's Places).

**Requirements:** Ableton Live 12 with Max for Live (Suite, or Standard with the Max for Live add-on)
and **Max 9**, which Live bundles since 12.2 (the device uses Max's `v8` JavaScript engine). Tested on
macOS with Live 12.4.16 and its bundled Max 9.1.5, and with Max 9.2.1. Not tested: Max 9.0.x (Live
12.2, 12.3), Windows, Push 3 Standalone.

## Two devices: Anti and Rungler

Both run the same DSP file; each uses its own part of it.

- **Aliasing Anti** (`aliasing-a.amxd`, 918 px): two LFOs. The Write and Read rows on the left, the
  table display with the Size slider in the middle, four pages on the right: *LFO · Env*, *Mod* (the
  whole 8 × 9 matrix, one row per target), *Tone* (Drive, Band, Resonator; the display shows the tone
  curve) and *Global*.
- **Aliasing Rungler** (`aliasing-r.amxd`, 800 px): one LFO and the Rungler. A wider table display at
  the top with seven side pages (*LFO*, *Rungler*, *Env*, *Band*, *Res*, *Limit*, *Global*); below it a
  **modulation strip** that shows the eight depths of one of 17 targets, picked in the *Mod* menu (a dot
  marks every target that is modulated; *Clear* sets the shown target's depths to 0); at the bottom a
  fixed row of dials: Write, Read, Size, Width, Output and the output meter.

## Parameters

Every parameter Live can automate, with the name Live shows. The descriptions are the texts of Live's
Info View. The tables between the `params` markers are generated from the device files by
`tools/readme_params.py` (run by `tools/check.sh aliasing`); edit the sentences around them, not the
tables.

Live's LFO reaches every parameter in *Remote* mode; in *Modulate* mode Live refuses the stepped ones (the
synced Rates, the shapes and modes, Slope: "The selected parameter does not support this operation"), so map
those in Remote mode. Under the LFO in Modulate mode a dial keeps its pointer at your setting and shows the
modulation as a ring in Live's modulation colour.

### Write (A: top left · R: bottom left)

<!-- params: Write Mode, Write Pitch, Write Rate, Write Mult, Write Div, Write Fine, Write Sym, Write Shape, Write State -->
| Parameter | Range | Default | What it does |
|---|---|---|---|
| Write Mode | Hz · Sync | Hz | Write pointer rate: Hz = free pitch, Sync = note value × N ÷ D × Sync Rate at Live's tempo. |
| Write Pitch | −64 st … +130 st | 0 st | Write pointer pitch in semitones around note 60 (−64 … +130). Above about half the sample rate the pattern depends on the sample rate (44.1 and 48 kHz differ). |
| Write Rate | 8 bars, 4 bars, … 1/64 (19 values) | 1/16 | Sync mode: write pointer note value (bars are 4/4). |
| Write Mult | ×1 … ×128 | ×1 | Sync mode: multiplies the note value's rate by N, so synced write rates reach the audio range. |
| Write Div | ÷1 … ÷32 | ÷1 | Sync mode: divides the rate by D, for odd cycle lengths such as 5/16 that drift against the bar. |
| Write Fine | −1.000 st … +1.000 st | 0.000 st | Fine pitch in semitones; in Sync mode a detune against the tempo grid (Resync re-locks it). |
| Write Sym | −1 … +1 | 0 | The write shape's parameter: Curve (Ramp), Skew (Tri), Duty (Pulsar), Width (Spike), Smooth (Noise). |
| Write Shape | Ramp · Tri · Pulsar · Spike · Noise | Tri | Path of the write head (the read phase is written along it): Ramp, Tri, Pulsar and Spike (bursts, then no writing), Noise (random cells). |
| Write State | Freeze · Write · Clean | Write | Freeze keeps the table, Write lets the write head change it, Clean writes where the read pointer reads (the original's "=read": the plain read waveform; heals the table). |
<!-- /params -->

*Write Pitch* is used in Hz mode, *Write Rate*, *Write Mult* and *Write Div* in Sync mode; the face shows
the controls of the current mode (the same holds for Read and the LFOs). The note values run from 8 bars
to 1/64, with dotted (D) and triplet (T) values: 8, 4, 2, 1 bars, 1/2, 1/2D, 1/2T, 1/4, 1/4D, 1/4T,
1/8, 1/8D, 1/8T, 1/16, 1/16D, 1/16T, 1/32, 1/32T, 1/64.

### Read (A: bottom left · R: bottom middle)

<!-- params: Read Mode, Read Pitch, Read Rate, Read Mult, Read Div, Read Fine, Read Spread, Read Shape, Smooth -->
| Parameter | Range | Default | What it does |
|---|---|---|---|
| Read Mode | Hz · Sync | Hz | Read pointer rate: Hz = free pitch, Sync = note value × N ÷ D × Sync Rate at Live's tempo. |
| Read Pitch | −64 st … +130 st | 0 st | Read pointer pitch in semitones around note 60 (−64 … +130). Above about half the sample rate the pattern depends on the sample rate (44.1 and 48 kHz differ). |
| Read Rate | 8 bars, 4 bars, … 1/64 (19 values) | 1/16 | Sync mode: read pointer note value (bars are 4/4). |
| Read Mult | ×1 … ×128 | ×1 | Sync mode: multiplies the note value's rate by N, so synced read rates reach the audio range. |
| Read Div | ÷1 … ÷32 | ÷1 | Sync mode: divides the rate by D, for odd cycle lengths such as 5/16 that drift against the bar. |
| Read Fine | −1.000 st … +1.000 st | 0.000 st | Fine pitch in semitones; in Sync mode a detune against the tempo grid (Resync re-locks it). |
| Read Spread | 0.00 st … 96.00 st | 2.00 st | Read pitch spread across the 5 voices: the middle voice keeps Read Pitch, voice 1 (left) lies 0.4 × Spread below it, voice 5 (right) 0.4 × Spread above. Fine at the start of the dial, up to 96 semitones for extreme ratios. |
| Read Shape | Ramp · Tri | Ramp | Read pointer: ramp, or triangle up and down. |
| Smooth | Off · On | Off | Read interpolation: off reads whole cells (raw), on is linear. |
<!-- /params -->

### Table (A: slider below the display · R: dial row; Offset: in the display)

<!-- params: Size, Offset -->
| Parameter | Range | Default | What it does |
|---|---|---|---|
| Size | 0.1 % … 100 % | 10 % | Pointer span: both pointers cover only this part of the table; the display zooms to it. |
| Offset | 0 % … 100 % | 0 % | Where the Size window starts in the table row; it wraps around the row's end. Drag this field or the strip at the bottom of the table display, or Cmd-drag in the display; a double-click on the strip sets it back to 0. |
<!-- /params -->

At 100 % the pointers run through all 1024 cells of a row; at the default 10 % through 102 of them. The
display zooms to Size; a voice whose span is modulated shows it as a moving edge. Offset is the field
at the top left of the display; the strip at the bottom of the display and Cmd-drag in it move it too.

### LFOs (A: LFO · Env page, LFO 1 and LFO 2 · R: LFO page, one LFO)

<!-- params: LFO 1 Mode, LFO 1 Shape, LFO 1 Rate, LFO 1 Sync Rate, LFO 1 Phase, LFO 1 Spread, LFO 1 Retrig, LFO 1 Retrig Interval, LFO 1 Retrig Mult, LFO 2 Mode, LFO 2 Shape, LFO 2 Rate, LFO 2 Sync Rate, LFO 2 Phase, LFO 2 Spread, LFO 2 Retrig, LFO 2 Retrig Interval, LFO 2 Retrig Mult -->
| Parameter | Range | Default | What it does |
|---|---|---|---|
| LFO 1 Mode (only A) | Hz · Sync | Hz | LFO 1 rate: Hz or a note value. |
| LFO 1 Shape (only A) | Sine · Tri · Saw · Square · S&H · Random | Sine | LFO 1 waveform. |
| LFO 1 Rate (only A) | 0.01 Hz … 20 Hz | 0.15 Hz | LFO 1 rate in Hz (each voice runs slightly faster or slower: Spread). |
| LFO 1 Sync Rate (only A) | 8 bars, 4 bars, … 1/64 (19 values) | 1/4 | LFO 1 note value at Live's tempo. |
| LFO 1 Phase (only A) | 0° … 360° | 0° | LFO 1 start phase (used on retrigger). |
| LFO 1 Spread (only A) | 0 % … 100 % | 50 % | LFO 1 rate spread across the 5 voices (100 % = ± half an octave). |
| LFO 1 Retrig (only A) | Off · Note · Sync | Off | LFO 1 restart: never, on every MIDI note-on, or in sync: every Interval × Mult while Live's transport runs. |
| LFO 1 Retrig Interval (only A) | 8 bars, 4 bars, … 1/64 (19 values) | 1 bar | Sync: LFO 1 restarts every this note value × Mult while Live's transport runs (bars are 4/4), counted from the transport's start. |
| LFO 1 Retrig Mult (only A) | ×1 … ×32 | ×1 | Sync: multiplies the interval, for lengths such as 3 bars or 5/16. |
| LFO 2 Mode (only A) | Hz · Sync | Sync | LFO 2 rate: Hz or a note value. |
| LFO 2 Shape (only A) | Sine · Tri · Saw · Square · S&H · Random | Random | LFO 2 waveform. |
| LFO 2 Rate (only A) | 0.01 Hz … 20 Hz | 0.07 Hz | LFO 2 rate in Hz (each voice runs slightly faster or slower: Spread). |
| LFO 2 Sync Rate (only A) | 8 bars, 4 bars, … 1/64 (19 values) | 1 bar | LFO 2 note value at Live's tempo. |
| LFO 2 Phase (only A) | 0° … 360° | 90° | LFO 2 start phase (used on retrigger). |
| LFO 2 Spread (only A) | 0 % … 100 % | 50 % | LFO 2 rate spread across the 5 voices (100 % = ± half an octave). |
| LFO 2 Retrig (only A) | Off · Note · Sync | Sync | LFO 2 restart: never, on every MIDI note-on, or in sync: every Interval × Mult while Live's transport runs. |
| LFO 2 Retrig Interval (only A) | 8 bars, 4 bars, … 1/64 (19 values) | 1 bar | Sync: LFO 2 restarts every this note value × Mult while Live's transport runs (bars are 4/4), counted from the transport's start. |
| LFO 2 Retrig Mult (only A) | ×1 … ×32 | ×1 | Sync: multiplies the interval, for lengths such as 3 bars or 5/16. |
<!-- /params -->

<!-- params: LFO Mode, LFO Shape, LFO Rate, LFO Sync Rate, LFO Phase, LFO Spread, LFO Retrig, LFO Retrig Interval, LFO Retrig Mult -->
| Parameter | Range | Default | What it does |
|---|---|---|---|
| LFO Mode (only R) | Hz · Sync | Hz | LFO rate: Hz or a note value. |
| LFO Shape (only R) | Sine · Tri · Saw · Square · S&H · Random | Sine | LFO waveform. |
| LFO Rate (only R) | 0.01 Hz … 20 Hz | 0.15 Hz | LFO rate in Hz (each voice runs slightly faster or slower: Spread). |
| LFO Sync Rate (only R) | 8 bars, 4 bars, … 1/64 (19 values) | 1/4 | LFO note value at Live's tempo. |
| LFO Phase (only R) | 0° … 360° | 0° | LFO start phase (used on retrigger). |
| LFO Spread (only R) | 0 % … 100 % | 50 % | LFO rate spread across the 5 voices (100 % = ± half an octave). |
| LFO Retrig (only R) | Off · Note · Sync | Off | LFO restart: never, on every MIDI note-on, or in sync: every Interval × Mult while Live's transport runs. |
| LFO Retrig Interval (only R) | 8 bars, 4 bars, … 1/64 (19 values) | 1 bar | Sync: LFO restarts every this note value × Mult while Live's transport runs (bars are 4/4), counted from the transport's start. |
| LFO Retrig Mult (only R) | ×1 … ×32 | ×1 | Sync: multiplies the interval, for lengths such as 3 bars or 5/16. |
<!-- /params -->

Each voice runs its own copy of an LFO; *Spread* sets how far their rates differ. The LFOs only act
through the mod matrix. *Retrig Interval* and *Mult* show only while Retrig is on *Sync*: the LFO then
restarts every Interval × Mult, counted from the transport's start (1 bar × 3 = every three bars,
1/16 × 5 = every five sixteenths).

### Rungler (R: Rungler page)

<!-- params: Rungler Clock, Rungler Divide, Rungler Change, Rungler Reset, Rungler Reset Interval, Rungler Reset Mult -->
| Parameter | Range | Default | What it does |
|---|---|---|---|
| Rungler Clock (only R) | Write · Read | Write | The pointer that clocks the Rungler: one step per cycle of it (see Divide). The other pointer gives the data: where it stands in its cycle at each step. |
| Rungler Divide (only R) | ÷1, ÷2, … ÷4096 (13 values) | ÷1 | The Rungler steps on every 2nd, 4th … 4096th cycle of its clock pointer: turns a pointer in the audio range into a pattern you can follow. |
| Rungler Change (only R) | −100 % … +100 % | 0 % | How much new data enters the Rungler (the Benjolin's loop offset). 0: the most change. Fully right: none, the pattern repeats after 8 steps. Fully left: it repeats after 16 steps, the second half inverted. In between the data pointer changes it less and less often. |
| Rungler Reset (only R) | Off · Note · Sync | Off | Sets the Rungler back to its start pattern (a different one per voice): never, on every MIDI note-on, or in sync: every Interval × Mult while Live's transport runs. With Resync at the same length, a pattern then repeats exactly. |
| Rungler Reset Interval (only R) | 8 bars, 4 bars, … 1/64 (19 values) | 1 bar | Sync: the Rungler is reset every this note value × Mult while Live's transport runs (bars are 4/4), counted from the transport's start. |
| Rungler Reset Mult (only R) | ×1 … ×32 | ×1 | Sync: multiplies the interval, for lengths such as 3 bars or 5/16. |
<!-- /params -->

One Rungler per voice; it only acts through the mod matrix (source *Rungler*). At the default pitches
write and read run at the same speed and the Rungler of the middle voice hardly moves: it needs two
different rates. With a fast write pointer (the device's best-known sound) use *Divide*, or the Rungler
is noise rather than a pattern.

### Envelope follower (A: LFO · Env page · R: Env page)

<!-- params: Env Attack, Env Release, Env Gain -->
| Parameter | Range | Default | What it does |
|---|---|---|---|
| Env Attack | 0.1 ms … 100 ms | 5 ms | Envelope follower attack (the follower reads the output before the limiter). |
| Env Release | 10 ms … 2000 ms | 150 ms | Envelope follower release. |
| Env Gain | −24 dB … +24 dB | +12 dB | Envelope follower gain: the source is the follower level × this, clipped to 0 … 1. |
<!-- /params -->

The follower listens to the stereo sum after the tone section, Output and the DC blocker, before the
limiter; the face shows its level as a bar.

### Drive and Band (A: Tone page · R: Band page, Drive on the Res page)

Aliasing Rungler's Band has a third mode, **Twin** (its default), after Rob Hordijk's Twin Peak filter
in the Blippoo Box: two resonant low-passes, one subtracted from the other, leave a band with a peak at
each edge. Width is the distance of the peaks and may go below 0: the peaks cross and the band's
polarity flips, so with the voices spread, crossed and uncrossed voices pull the stereo image apart (and
the sum loses mono compatibility); near 0 the band closes. Slope's steep setting is 18 dB per octave in
Twin (two 3-pole ladders that ring on by themselves at full Res) and 24 dB in Pass and Reject.
**Band Colour** lets each peak's frequency follow its own filter's inner signal: overtones first, then
chaos. In the display a double-click in the band steps through the modes. Rows marked (A) and (R) are
parameters that the two devices define differently. <!-- params-differ: Band Mode, Band Slope, Band Width, Band Res -->

<!-- params: Drive On, Drive, Band On, Band Mode, Band Slope, Band Center, Band Width, Band Res, Band FM, Band Spread, Band Colour -->
| Parameter | Range | Default | What it does |
|---|---|---|---|
| Drive On | Off · On | On | Switches the drive section on or off (off = exact bypass). |
| Drive | 0 dB … 24 dB | 0 dB | Saturation before the band (tanh); 0 dB = clean. |
| Band On | Off · On | On | Switches the band section on or off (off = exact bypass). |
| Band Mode (A) | Pass · Reject | Pass | Pass keeps the band, Reject removes it (band-stop). |
| Band Mode (R) | Twin · Pass · Reject | Twin | Twin: two resonant low-passes, one subtracted from the other, a band with a peak at each edge (after Rob Hordijk's Twin Peak, Blippoo Box). Pass keeps the band, Reject removes it (band-stop). |
| Band Slope (A) | 12 · 24 dB | 24 dB | Band edge slope: 12 or 24 dB per octave. |
| Band Slope (R) | 12 · 18/24 | 18/24 | Band edge slope: 12 dB, or the steep one: 18 dB per octave in Twin (two 3-pole ladders), 24 dB in Pass and Reject. |
| Band Center | 20 Hz … 20000 Hz | 632 Hz | Band centre frequency (Spread fans it across the voices). |
| Band Width (A) | 0.2 oct … 10.0 oct | 10.0 oct | Band width in octaves; 10 = open (practically bypass). |
| Band Width (R) | −10.00 oct … +10.00 oct | +10.00 oct | Band width in octaves; 10 = open (practically bypass). In Twin the distance of the two peaks: below 0 they cross, which inverts the band's polarity, and near 0 the band closes. Pass and Reject use the width's magnitude. |
| Band Res (A) | 0 % … 100 % | 0 % | Resonance at the band edges. |
| Band Res (R) | 0 % … 100 % | 0 % | Resonance at the band edges; in Twin the peaking of both peaks (Twin 18 dB rings on by itself at 100 %). A modulated Res is pulled back while a voice keeps ringing far above its input. |
| Band FM | 0 % … 100 % | 0 % | Audio-rate FM of the band centre from the unfiltered core signal (100 % = ±4 octaves). |
| Band Spread | 0 % … 100 % | 25 % | Band centres across the 5 voices (100 % = ±2 octaves). |
| Band Colour (only R) | 0 % … 100 % | 0 % | Twin only: each peak's frequency follows its own filter's inner signal (self-FM), from warm overtones to chaos and sub-octaves. |
<!-- /params -->

### Resonator (A: Tone page · R: Res page)

<!-- params: Res On, Res Track, Res Freq, Res Feedback, Res Mix -->
| Parameter | Range | Default | What it does |
|---|---|---|---|
| Res On | Off · On | Off | Switches the resonator section on or off (off = exact bypass). |
| Res Track | Off · On | On | Resonator follows each voice's read pointer frequency. |
| Res Freq | 20 Hz … 5000 Hz | 140 Hz | Resonator frequency (inactive while Track follows the read pointer). |
| Res Feedback | −95 % … +95 % | +50 % | Resonator feedback: positive values give peaks (metallic), negative values notches (hollow). |
| Res Mix | 0 % … 100 % | 50 % | Resonator mix. |
<!-- /params -->

### Color limiter (A: Global page · R: Limit page)

<!-- params: Limiter On, Limiter Gain, Saturation, Color, Limiter Release, Ceiling -->
| Parameter | Range | Default | What it does |
|---|---|---|---|
| Limiter On | Off · On | On | Switches the limiter section on or off (off = exact bypass). |
| Limiter Gain | 0 dB … 24 dB | 0 dB | Gain into the limiter. |
| Saturation | 0 % … 100 % | 0 % | Saturation before the limiter (0 = clean). |
| Color | −100 % … +100 % | 0 % | Tilts the saturation: negative values drive the lows harder (warm), positive values the highs (edgy). |
| Limiter Release | 1 ms … 1000 ms | 100 ms | Limiter release. |
| Ceiling | −12 dB … 0 dB | −0.3 dB | The output never goes above this (zero latency). |
<!-- /params -->

### Global (A and R: Global page)

<!-- params: Gate, Resync, Sync, Ramp AA, Transpose, Sync Rate -->
| Parameter | Range | Default | What it does |
|---|---|---|---|
| Gate | Drone · MIDI | Drone | Drone: the voices always run (Live's device switch turns them off). MIDI: sound while a note is held; every note-on restarts the pointers. |
| Resync | Off · 1 · 2 · 4 · 8 | Off | Restarts both pointers every 1, 2, 4 or 8 bars while Live's transport runs (counted from its start), in Hz and in Sync mode. Off: only synced pointers restart, once at the start. |
| Sync | Off · On | Off | Restarts both pointers now. |
| Ramp AA | Off · On | Off | Anti-aliased ramps (PolyBLEP) for both pointers, like the original's oscillators; off = naive. |
| Transpose | −48 st … +48 st | 0 st | Transposes both pointers in Hz mode; greyed while both are synced. |
| Sync Rate | ÷16 · ÷8 · ÷4 · ÷2 · ×1 · ×2 · ×4 · ×8 · ×16 | ×1 | Multiplies every synced pointer rate by a power of two, so synced pointers stay on the grid; greyed while no pointer is synced. |
<!-- /params -->

### Output (A: Global page · R: dial row, Rotate on the Global page)

The five voices sit side by side in the stereo field, voice 1 (the lowest with a positive Read Spread) on
the left. **Rotate** moves them around it by places, like a carousel: at +1 every voice sits one place
further right and the rightmost one comes in from the left; at ±2 the lowest and the highest voice sit side
by side near the centre and the middle voices go to the edges. Between whole numbers the voice that changes
sides sweeps quickly across the field, so turning or modulating Rotate never clicks. In R, Rotate is also a
mod target: a Saw LFO at 100 % turns the voices round and round.

<!-- params: Width, Pan Rotate, Output -->
| Parameter | Range | Default | What it does |
|---|---|---|---|
| Width | 0 % … 200 % | 100 % | Stereo spread of the 5 voices: 0 mono, 100 even, 200 wide. |
| Pan Rotate | −2.50 … +2.50 | +0.00 | Moves the 5 voices around the stereo field, by places: at +1 each voice sits one place further right and the rightmost one comes in from the left; at ±2 the lowest and the highest voice sit side by side near the centre. ±2.5 is the same place; 0 keeps voice 1 left and voice 5 right. |
| Output | −36 dB … 0 dB | −6 dB | Output level (the 5-voice sum is compensated by −14 dB). |
<!-- /params -->

### Mod matrix (A: Mod page · R: modulation strip)

<!-- params-matrix -->
Parameters named `<Source> > <Target>` (e.g. `LFO 1 > Write Pitch`), each −100 % … +100 %, default 0 %.

- **A: 72 parameters.** Sources (8): LFO 1, LFO 2, Env, Velocity, Mod Wheel, Voice, Neighbour, Read Osc. Targets (9): Write Pitch, Write Sym, Read Pitch, Read Spread, Size, Offset, Band Center, Res Freq, Level
- **R: 136 parameters.** Sources (8): LFO, Rungler, Env, Velocity, Mod Wheel, Voice, Neighbour, Read Osc. Targets (17): Write Pitch, Write Sym, Read Pitch, Read Spread, Transpose, Sync Rate, Size, Offset, Band Center, Band Width, Band Res, Res Freq, LFO Rate, Rungler Change, Rungler Divide, Pan Rotate, Level
<!-- /params-matrix -->

What a depth of ±100 % does to each target (pitch targets follow a cubic curve, so small depths stay fine):

| Target | ±100 % moves it by |
|---|---|
| Write Pitch, Read Pitch | ±24 semitones (cubic: ±50 % = ±3 st) |
| Write Sym | ±1 on Sym's −1 … +1 scale |
| Read Spread | ±6 semitones |
| Size | × 8 / ÷ 8 (±3 octaves of span) |
| Band Center | ±4 octaves |
| Band Width (R) | ±10 octaves (in Twin it can cross the peaks) |
| Band Res (R) | ±100 points; the upward part is pulled back while a voice keeps ringing far above its input |
| Res Freq | ±3 octaves |
| Level | ±24 dB on the voice's level (at most +12 dB), before the voices are summed and before the limiter |
| Transpose (R) | both pointers of the voice by ±24 semitones (cubic), so their ratio stays; pointers in Hz mode |
| Sync Rate (R) | the voice's synced pointers by ±4 octaves, in whole octaves, so they stay on the grid |
| LFO Rate (R) | ±4 octaves |
| Rungler Change (R) | across its whole range |
| Rungler Divide (R) | ±12 steps (each halves or doubles the Rungler's rate) |
| Offset | the voice's window through the whole row and around its end |
| Pan Rotate (R) | ±2.5 places around the stereo field, half a turn each way |

| Source | Signal |
|---|---|
| LFO 1, LFO 2 (A), LFO (R) | −1 … +1, one LFO per voice |
| Rungler (R) | 8 levels from −1 to +1, one Rungler per voice, stepping at its clock pointer's rate ÷ Divide |
| Env | envelope follower level, 0 … 1 (a feedback loop: it hears the device's own output) |
| Velocity | the last note-on's velocity, 0 … 1 |
| Mod Wheel | MIDI CC 1, 0 … 1 |
| Voice | the voice's own table output, audio rate |
| Neighbour | the next voice's table output (1 → 2 → … → 5 → 1), audio rate |
| Read Osc | the voice's read pointer as a waveform, audio rate: pitch-locked FM and phase distortion |

### Stored and hidden parameters

Not automatable: they are either stored with the Live Set or not stored at all. *Table* holds the five
rows as they were written, drawn or dropped, so a Set reopens with the same table; *Sample Drop* is the
invisible drop zone behind the display.

<!-- params-hidden: aliasing-a.amxd = A, aliasing-r.amxd = R -->
| Parameter | Values | Kind | What it does |
|---|---|---|---|
| Sample Drop | file path | not stored | Drop an audio file onto the table display: it becomes the table of all five voices (FIT or 1:1, see Drop Fit). |
| Display Mode | Line · 2D | stored with the Set | Table display: Line or 2D (the icons in the display). |
| Drop Fit | Fit · 1:1 | stored with the Set | Sample drop: Fit = the whole file resampled to the table row, 1:1 = its first 1024 samples (the FIT / 1:1 pills in the display). |
| Table | data | stored with the Set | The table's five voice rows as they were written, drawn or dropped; saved with the Live Set. |
| Page | A: LFO · Env · Mod · Tone · Global; R: LFO · Rungler · Env · Band · Res · Limit · Global | stored with the Set | Shows one page of controls. |
| Mod Target (only R) | Write Pitch, Write Sym, … Level (17 values) | stored with the Set | The target whose eight modulation depths the strip shows; a dot marks the modulated targets. |
| Mod Clear (only R) | Off · On | not stored | Sets the eight modulation depths of the shown target to 0. |
<!-- /params-hidden -->

## Status

- **0.4.0-beta.1:** both devices frozen with Live's bundled Max 9.1.5 and played in Live 12.4.16 on
  macOS with it, console clean; also tested with Max 9.2.1. Presets load from the `Presets` folder next
  to the device, also when the device's size and checksum no longer match the preset's record (as after
  a new freeze). Not yet verified: a real drag of a sample from
  Live's browser or the Finder onto the display, a Set saved with a dropped or drawn table and reopened,
  Windows, Push 3 Standalone.
- **Known behaviour:** a preset or a Set recalls the controls, not the moment: the pointers start anew
  (a Set also keeps the table, a preset does not), and since the smallest difference changes the sound,
  a preset or a Set can sound a little different each time it loads.
- **Known behaviour:** a plain drag moves stepped controls (Transpose, Rungler Change, …) by about two
  steps, so a value or the centre may be skipped: **Shift-drag** moves one step at a time, a
  **double-click** sets the default.
- Not yet there: Push banks (`live.banks`). Presets carry no drawn or dropped table.
- Changes: [`CHANGELOG.md`](CHANGELOG.md).

## Origin and credits

Aliasing is an original design, **inspired by** the Reaktor User Library ensemble **aliasing Synth** by
**D. Pank** (2008, User Library version 1.0, Reaktor 5). It takes up that ensemble's idea — an audio table
written and read at different speeds by five voices, the errors shaped by filters with FM — and builds its
own instrument around it: DSP, controls, modulation, tone section and GUI are new, not an emulation or a
port.

**Presets, a tribute:** thirteen presets in each device (Quak, Machine Room, Fett Hummel, Saw, Kernel,
Excited Kinkong, Killer Bass, Anal Bs, Oral Bs, Helicopta, Berliner Ring 2050, Zeppelin Kanzel, Singing
Metal) are based on snapshots of **aliasing Synth**, D. Pank's originals and our own variations made in
that ensemble, carried over to this instrument. They sound related, not the same.

The **Rungler** in Aliasing Rungler follows the circuit of that name in **Rob Hordijk**'s Benjolin: a
shift register clocked by one oscillator and fed by the other, its last stages read as a stepped value
that goes back into the oscillators. Here the two oscillators are a voice's write and read pointer; the
implementation is our own. Its **Twin** band mode follows **Rob Hordijk**'s Twin Peak resonator of the
Blippoo Box (two resonant low-passes, one subtracted from the other; the self-FM of a filter pole as
"Colour"), also implemented from the published descriptions, not from any code.

- Reaktor User Library: <https://userlibrary.native-instruments.com/reaktor/item/5241>
- Discussions: [scsynth.org (SuperCollider replication)](https://scsynth.org/t/replicating-aliasing-synth-a-gem-in-reaktors-user-library/9054),
  [dogsonacid](https://www.dogsonacid.com/threads/introducing-aliasing-synth-reaktor-synth-for-sick-drones-reeses.690224/)

**Licence:** the device's code and docs are MIT ([`LICENSE`](../../LICENSE)). The User Library terms
leave the copyright of the original with its author and grant no licence to redistribute it. This
device is an own implementation with credit to the original: no file, code or table of the original is
shipped. Thirteen presets carry over parameter settings from snapshots of the ensemble (partly D. Pank's,
partly our own variations made in it) as a tribute; everything else is our own.

## For developers

How the devices are built: the DSP is GenExpr text (`gen/aliasing.genexpr` → `aliasing.gendsp`), one
file for both devices: each shell drives its own parameters and leaves the other's at their defaults.
The display, page switcher and control painters are TypeScript (`js/src/` → `aliasing_*.js`), and both
`.amxd` shells are kept unfrozen in git (generated by `scripts/bootstrap_shell.py --face hybrid|r`).
Offline checks: `tools/check.sh aliasing` from the repository root.

- Status, open items and open checks: [`TODO.md`](TODO.md); changes: [`CHANGELOG.md`](CHANGELOG.md).
- Design and decisions: [`docs/v0.4-design.md`](docs/v0.4-design.md) (D55–D59: two devices, Sync
  intervals, targets, Offset), [`docs/rungler-experiment.md`](docs/rungler-experiment.md) (G1–G8),
  [`docs/v0.3-design.md`](docs/v0.3-design.md) (D1–D54, DSP §2), earlier
  [`docs/port-decisions.md`](docs/port-decisions.md), [`docs/redesign-t1.md`](docs/redesign-t1.md),
  [`docs/v0.2-build.md`](docs/v0.2-build.md).
- The original, analysed: [`docs/inventory.md`](docs/inventory.md),
  [`docs/signal-flow.md`](docs/signal-flow.md); sources in
  [`aliasing-synth-sources-2026-11-24.md`](../../docs/research/notes/aliasing-synth-sources-2026-11-24.md).
  Its core: one shared Audio Table of 1024 × 5 cells (values 0 … 1); each voice writes its read
  pointer's phase at the write pointer's position and reads it back (`2·value − 1`); Ramp oscillators
  or asymmetric triangles as pointers; post chain Peak EQ ("Notch") → 4-pole HP + FM → saturator →
  4-pole LP + FM → DC block → saturator; per-voice pan.
- README images: `python3 test/preview/readme_images.py` (canvas preview, headless Chrome); the
  parameter tables: `tools/readme_params.py`.
- Local reference material (not in git): `reference/reaktor/` — see its README.
- `StepProbe.amxd` (not in git, `test/probe-steps/make_stepprobe.py`) is a throwaway probe for the
  stepped-dial problem; the parameter reference leaves it out: <!-- params-skip: StepProbe.amxd -->

```
devices/aliasing/
├── aliasing-a.amxd        # unfrozen shell (Max Instrument): Aliasing Anti
├── aliasing-r.amxd        # unfrozen shell: Aliasing Rungler (same runtime files, D55)
├── aliasing.gendsp        # generated from gen/aliasing.genexpr (one gen~, 5-voice loop, both devices)
├── aliasing_*.js          # bundled from js/src/*.ts (v8ui display incl. sample drop, v8 pages, painters)
├── gen/                   # GenExpr sources
├── js/src/                # TypeScript (display, pages, painters in ES5) + js/test/
├── scripts/               # bootstrap_shell.py (shell generator), check_shell.py, table_sim.py
├── test/                  # host/ (gen~ export test), smoke/ (standalone Max), preview/ (canvas preview,
│                          # README images), probe-ui/, dial-probe/, probe-steps/, shapes/ (v0.3 study)
├── docs/                  # design, inventory, signal flow, port decisions; img/ = README images
└── reference/
    ├── reaktor/           # local only: original .ens + screenshots
    └── renders/           # local only: reference renders from Reaktor
```
