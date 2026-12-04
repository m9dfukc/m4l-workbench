# Tangled Geometry

| | Light theme | Dark theme |
|---|---|---|
| **Tangled Geometry** (`tg.amxd`) | ![Tangled Geometry, light theme](docs/img/tg-a-light.png) | ![Tangled Geometry, dark theme](docs/img/tg-a-dark.png) |

<sub>Preview renders of the face (face revision 5), not screenshots: drawn outside Max and Live by
`test/preview/render_preview.py` from the device's own display and painter scripts, with demo values in
the bars, the table, the Sync menus and the scope. Panels and labels are approximations;
screenshots from Live replace them with version 1.0.</sub>

**Tangled Geometry** (folder and file name `tg`) is an eight-voice instrument for Ableton Live (a Max for Live instrument) in
which the voices play each other. Every voice is an oscillator whose pitch comes almost entirely from
frequency modulation, and every voice writes its output into a small shared table. Each voice reads two
places in that table: one scales its FM, the other its loudness. So each voice's pitch and level follow
other voices' output, and the network couples into rhythms, drones, chirps and tones. You don't play
notes. You set where each voice listens, how fast it runs and how it is filtered, and then move the
whole network with one X/Y point. Per voice it can lock to Live's tempo or be restarted by MIDI notes.
A reverb is part of the sound; at small sizes it acts more like a resonator.

The device is `tg.amxd` (called tg A while it had sibling variants, which now rest in `_legacy/`), at its
fifth face revision, with presets converted from the original's snapshot banks. It is in development:
automatic tests in Live ran up to face revision 4, the user has heard parts of it, the presets nobody yet
(see Status).

## What it does

- **Eight voices, one table.** Each voice is an FM oscillator followed by a band-pass filter and a peak
  normaliser that keeps it at full level. It writes its output into slot 1 … 8 of the shared table.
  **Freq Read** sets where a voice reads the value that scales its FM (in effect, which voice bends its
  pitch), and **Amp Read** sets where it reads the value that shapes its amplitude. Near the top of
  either range a voice reads an empty slot and runs on its own. **FM** sets the voice's FM rate: below
  about 20 Hz (the dashed line in the display) the voice pulses as a rhythm, above it the voice sounds as
  a tone. **Band** sets the band-pass pitch, which colours the voice and decides what it passes on to
  the others. **Level** sets its share of the mix and of the table. Each voice sits in the stereo field
  according to what it reads.
- **The bar editor.** The tab on the left (**FM · Freq · Amp · Band**) picks the channel that the eight
  bars show. The row of numbers under the bars (**Value**) shows the same values exactly; they can be
  typed, mapped and automated. Three edit modes sit to the right of the bars:
  *Draw* sets the bars under the mouse (Shift-drag draws a straight line, Cmd-drag moves one bar
  finely), *Morph* moves all eight bars by the same amount and folds them back at the edges, *Rand*
  moves the other bars by random amounts up or down. A double-click sets a bar to 0.5.
- **The dice.** A die sits at the right end of the Value, Level and Sync rows. A click rolls that row
  once: the Value die sets the eight values of the shown channel at random (**Shift-click**: all four
  channels at once; Shift-click on the Value row's reset glyph sets all four back to 0.5), the Level die the eight
  levels, the Sync die a random note value (1/32T … 1/1D) or Off for every voice not on Man (about one
  voice in four goes Off; voices on Man stay as they are, and with all eight on Man the die is drawn
  inactive). The rolled values are written into the parameters the way a bar drag
  writes them; the dice themselves are not parameters (nothing to automate or map).
- **What the display shows.** Above the bars: each voice's raw oscillator as a stepped line, and a thin
  band with the table's eight slots, in which each voice's read positions are marked (freq reads blue,
  amp reads pink; where both fall on one pixel the band splits, blue above pink). At the top right of
  the bars the X/Y factor of the shown channel (e.g. "×1.12", see X/Y macro). Hovering over a column
  highlights that voice in both displays and shows its values in the scope's footer.
- **Scope and network.** The right-hand display shows every voice as a fading line over its last 20 ms,
  with its freq read on x and its amp read on y (**SCOPE**); the small switch at its bottom right shows the
  output instead, left against right (**L/R**). **NET** switches to the network: eight nodes in a ring and the
  empty slot ∅ at the top. A small dot inside the ring marks where each voice reads (freq on the outer
  track, amp on the inner one), with an arrow to the voice that reads there; a voice reading its own slot
  shows a small loop. Click a node to select a voice (its arrows light up). **Rewiring:** drag a dot onto
  another voice or onto ∅ to change that voice's Freq Read or Amp Read so it reads from there; Cmd-drag
  (Ctrl on Windows) places it between two voices. Like a bar drag, the sound follows during the drag and
  the parameter is written at mouse-up.
- **X/Y macro.** **Macro X** and **Macro Y** (the X and Y dials, or plain drag in the scope; **Center** or
  a double-click resets) scale all four channels of every voice at once. Each channel owns one corner:
  bottom left Freq Read, top left Amp Read, top right FM, bottom right Band. Near a corner its channel is
  scaled by up to × 1.5 and the opposite one falls to about × 0.5; at the centre nothing changes. Changes
  glide over 100 ms. The factor for the shown channel appears at the top right of the bars. **FM Curve**
  and **Read Curve** bend how the FM bars and the read bars map onto their ranges.
- **Sync per voice.** Each voice's **Sync** menu sets what restarts its oscillator. A **note value**
  (triplets 1/32T … 1/1T, straight 1/32 … 4/1, dotted 1/32D … 1/1D) restarts it on Live's grid while the
  transport runs, and sets the voice's FM rate from the tempo (**Sync Length** scales that rate, not the
  restarts). **Off** never restarts it. **Man** restarts it on a MIDI note: the pitch classes C, C♯, D,
  D♯, E, F, F♯, G (any octave) restart voices 1 … 8, A restarts every voice on Man, and other notes do
  nothing. **Sync
  Phase** sets where in its cycle the oscillator starts again. On every restart the outline of the
  voice's Sync menu flashes. With the transport
  stopped there are no grid restarts; synced voices keep their tempo-derived rate. A restart on the grid resets
  only the slow oscillator, as in the original, so voices above 1 Hz go on without a click (a MIDI trigger on
  Man restarts the fast one too, so you hear it); **Hard Sync** ("Hard", right
  above the Phase box) makes every restart reset the fast oscillator too: each pulse is heard at any FM rate, tight, with
  a short attack (the fast oscillator's restarts are softened over about 1 ms, so they do not click). **Sync On** (the
  power glyph above Sync Length) switches the clock sync off for a moment: every voice on a note value
  then runs as on Off (no grid restarts, its FM glides to its own value in half a second), voices on Man
  still restart from MIDI, and the note values and Sync Length stay for when it comes back on. Leaving the
  grid glides the same way when a single voice's menu goes from a note value to Off or Man.
- **Reverb.** A stereo reverb sits between the voices and the output: three allpass diffusers and a
  delay per side in one loop through both channels. **Size** scales every delay time (+12 doubles them;
  turning it bends the tail's pitch for a moment, and low values give a short, metallic resonator).
  **Decay** sets how long the tail rings (about 2.5 s at the default 36), **Mod** makes the delay times
  wobble slowly, **Lo Cut** and **Hi Cut** take that much off the lows and highs on every pass of the
  loop, and **Mix** sets the balance between the dry voices and the reverb. **Reverb On** (the power
  glyph above Lo Cut, at the height of the Sync On glyph) turns it off and on: off fades the reverb out within 30 ms, cuts its
  tail and stops it, and draws the panel dimmed; on again starts it from an empty space. The dials keep
  their settings and can be changed while it is off. Before the reverb, two fixed
  +9 dB shelves (at 500 Hz and 2 kHz) lift the lows and highs; they are always on, also with the reverb
  off (no control on the face).
- **Output.** After the reverb a stereo normaliser keeps the output level up, then come a soft
  saturator, the **DC Block** (on by default) and **Output**. A ceiling then rounds the last few percent
  below full scale, so peaks never quite reach it. **Damping** sets the release of each voice's
  normaliser (time to −20 dB, 2.3 ms … 23 s). Short times pull every voice straight back to full
  level (dense and hard), long times let a loud moment hold a voice down for a while.
- **AA (Anti-Aliasing).** Runs the voices at a higher rate and filters the result back down: **2×** (the
  default) as the original does with 2× oversampling, **4×** further still. Less fold-back, and the voices'
  one- and two-sample loops get shorter, so the sound changes character, not only its top end. The voices
  keep playing when you switch (the sum dips for about 20 ms). 2× costs about twice the voices' CPU of
  **AA Off**, 4× about twice that again; 4× works up to 48 kHz (above, it acts as 2×), 2× up to 96 kHz.

### Quick start

1. **Protect your ears first:** put a limiter after the device and turn the monitors down. The
   normalisers keep the voices at full level whatever the settings, and the default state starts with a
   swing close to full scale (about −0.5 dBFS at the default Output of −6 dB).
2. Drag `tg.amxd` onto a MIDI track. It runs as soon as it is loaded; there is no note to hold.
3. On the **FM** page, draw the bars low for rhythms, high for tones. Then try the **Freq** and **Amp**
   pages: they decide who listens to whom (watch the network view).
4. Move the X/Y point in the scope, and try **Damping**.
5. Set a voice's **Sync** to 1/8 or 1/16 and start Live's transport; set another to *Man* and play its
   MIDI note (voice 1 = C, voice 2 = C♯, … voice 8 = G; A restarts all of them).

## Install

**Release:** [**0.1.0-beta.1**](https://github.com/m9dfukc/m4l-workbench/releases/tag/tg-v0.1.0-beta.1) (GitHub pre-release, tag `tg-v0.1.0-beta.1`), asset
`Tangled-Geometry-0.1.0-beta.1.zip`. Unzip it anywhere, add the folder `Tangled Geometry` to Live's Places
(or copy it into your User Library), and drag `Tangled Geometry.amxd` onto a MIDI track. The presets lie in
`Presets/` next to it: `Init` and one folder per bank; they find the device by its file name, so keep the
folder as it is.

**Requirements:** Ableton Live 12 with Max for Live and **Max 9** (the displays use Max's `v8`
JavaScript engine), which Live bundles since 12.2. Tested on macOS in Live 12.4.16 with its **bundled Max
9.1.5** and with the standalone Max 9.2.1; frozen with Live's bundled Max 9.1.5. Not tested: Max 9.0.x
(Live 12.2, 12.3), Windows, Push.

**Presets:** 310 presets: Init and 309 conversions of the original's snapshots in one folder per bank (see
Origin and credits), level-matched offline with this version's defaults; 7 are flagged as uncertain
conversions and 3 as quiet in their info texts ([`docs/presets.md`](docs/presets.md)). They are
conversions, not the original's sound: in a first A/B the device sounds more metallic than the original
(see Status).

**Development version:** clone this repository, add `devices/tg/` to Live's Places and drag `tg.amxd`
onto a MIDI track; it loads its runtime files (`tg.gendsp`, `tg_*.js`) from the same folder.

## The face

One face, 828 px wide, in five panels from left to right:

- **Voices:** the channel tab, the display with the oscillator strip, the table band, the bars and the
  X/Y factor; right of it a narrow column with the edit modes on top and a die at each row below; under
  the bars the Value row, the eight Level dials and the eight Sync menus, each row with a reset glyph
  beside its label (back to the defaults: values 0.5, levels full, syncs Off).
- **Scope:** the scope or network view (SCOPE · NET in its header, Center at the right); the scope draws
  each voice as a fading line over the last 20 ms.
- **Perform:** X, Y, FM Curve ("FM"), Read Curve ("Read"); the Sync On power glyph; "Sync Len" and
  Hard Sync ("Hard") above Sync Length and Phase on the bottom line (Phase has no caption).
- **Reverb:** Size, Decay, Mod, Mix; the Reverb On power glyph; Lo Cut and Hi Cut on the
  bottom line.
- **Out:** Damping (its arc in the theme's accent colour), Output, DC, AA on the bottom line. The output level shows in Live's device title bar.

Push gets eight parameter banks: Main (Damping, Output, X, Y, FM Curve, Read Curve, Sync Length, Sync
Phase; buttons Sync On, Hard Sync, Anti-Aliasing, DC Block), Reverb (the six reverb dials, Damping, Output; button Reverb On), FM,
Freq Read, Amp Read, Band, Level and Sync. They are defined in the device but not yet seen on a Push.
The dice, the row resets and the network view's rewiring are mouse gestures on the face, not parameters, so Push has no
control for them.

## Parameters

Every parameter Live can automate, with the name Live shows. The descriptions are the texts of Live's
Info View. The tables between the `params` markers are generated from the device file by
`tools/readme_params.py` (run by `tools/check.sh tg`); edit the sentences around them, not the tables.

Live's LFO reaches every parameter in *Remote* mode; in *Modulate* mode Live refuses the stepped ones (the
Sync menus, Sync Length, AA, the switches: "The selected parameter does not support this operation"), so map
those in Remote mode. Under the LFO in Modulate mode a dial keeps its pointer at your setting and shows the
modulation as a ring in Live's modulation colour.

### Voice channels (Voices panel: the bars and the Value row)

The bars and the Value row show one channel at a time (the tab on the left). All 32 values run from 0 to
1 and are scaled by the X/Y macro on their way to the sound. On the FM page the dashed line marks 20 Hz;
on the Freq and Amp pages the ∅ line marks where a voice starts to read the empty slot. Three gestures
write these parameters besides the Value row: a bar drag, the Value die (the shown channel's eight values
at random) and, for Freq Read and Amp Read, dragging a voice's read dot in the network view.

<!-- params: 1 FM, 2 FM, 3 FM, 4 FM, 5 FM, 6 FM, 7 FM, 8 FM -->
| Parameter | Range | Default | What it does |
|---|---|---|---|
| 1 FM | 0 … 1 | 0.5 | The FM rate of voice 1: below the 20 Hz line in the display it pulses as a rhythm, above it sounds as a tone. While the voice syncs to a note value, Live's tempo sets the rate instead. |
| 2 FM | 0 … 1 | 0.5 | The FM rate of voice 2: below the 20 Hz line in the display it pulses as a rhythm, above it sounds as a tone. While the voice syncs to a note value, Live's tempo sets the rate instead. |
| 3 FM | 0 … 1 | 0.5 | The FM rate of voice 3: below the 20 Hz line in the display it pulses as a rhythm, above it sounds as a tone. While the voice syncs to a note value, Live's tempo sets the rate instead. |
| 4 FM | 0 … 1 | 0.5 | The FM rate of voice 4: below the 20 Hz line in the display it pulses as a rhythm, above it sounds as a tone. While the voice syncs to a note value, Live's tempo sets the rate instead. |
| 5 FM | 0 … 1 | 0.5 | The FM rate of voice 5: below the 20 Hz line in the display it pulses as a rhythm, above it sounds as a tone. While the voice syncs to a note value, Live's tempo sets the rate instead. |
| 6 FM | 0 … 1 | 0.5 | The FM rate of voice 6: below the 20 Hz line in the display it pulses as a rhythm, above it sounds as a tone. While the voice syncs to a note value, Live's tempo sets the rate instead. |
| 7 FM | 0 … 1 | 0.5 | The FM rate of voice 7: below the 20 Hz line in the display it pulses as a rhythm, above it sounds as a tone. While the voice syncs to a note value, Live's tempo sets the rate instead. |
| 8 FM | 0 … 1 | 0.5 | The FM rate of voice 8: below the 20 Hz line in the display it pulses as a rhythm, above it sounds as a tone. While the voice syncs to a note value, Live's tempo sets the rate instead. |
<!-- /params -->

<!-- params: 1 Freq Read, 2 Freq Read, 3 Freq Read, 4 Freq Read, 5 Freq Read, 6 Freq Read, 7 Freq Read, 8 Freq Read -->
| Parameter | Range | Default | What it does |
|---|---|---|---|
| 1 Freq Read | 0 … 1 | 0.5 | Where voice 1 reads its frequency modulation in the shared table, i.e. which voice's output bends its pitch. Near the top it reads the empty slot and runs on its own. |
| 2 Freq Read | 0 … 1 | 0.5 | Where voice 2 reads its frequency modulation in the shared table, i.e. which voice's output bends its pitch. Near the top it reads the empty slot and runs on its own. |
| 3 Freq Read | 0 … 1 | 0.5 | Where voice 3 reads its frequency modulation in the shared table, i.e. which voice's output bends its pitch. Near the top it reads the empty slot and runs on its own. |
| 4 Freq Read | 0 … 1 | 0.5 | Where voice 4 reads its frequency modulation in the shared table, i.e. which voice's output bends its pitch. Near the top it reads the empty slot and runs on its own. |
| 5 Freq Read | 0 … 1 | 0.5 | Where voice 5 reads its frequency modulation in the shared table, i.e. which voice's output bends its pitch. Near the top it reads the empty slot and runs on its own. |
| 6 Freq Read | 0 … 1 | 0.5 | Where voice 6 reads its frequency modulation in the shared table, i.e. which voice's output bends its pitch. Near the top it reads the empty slot and runs on its own. |
| 7 Freq Read | 0 … 1 | 0.5 | Where voice 7 reads its frequency modulation in the shared table, i.e. which voice's output bends its pitch. Near the top it reads the empty slot and runs on its own. |
| 8 Freq Read | 0 … 1 | 0.5 | Where voice 8 reads its frequency modulation in the shared table, i.e. which voice's output bends its pitch. Near the top it reads the empty slot and runs on its own. |
<!-- /params -->

<!-- params: 1 Amp Read, 2 Amp Read, 3 Amp Read, 4 Amp Read, 5 Amp Read, 6 Amp Read, 7 Amp Read, 8 Amp Read -->
| Parameter | Range | Default | What it does |
|---|---|---|---|
| 1 Amp Read | 0 … 1 | 0.5 | Where voice 1 reads its amplitude modulation in the shared table, i.e. which voice's output shapes its loudness. Near the top it reads the empty slot. |
| 2 Amp Read | 0 … 1 | 0.5 | Where voice 2 reads its amplitude modulation in the shared table, i.e. which voice's output shapes its loudness. Near the top it reads the empty slot. |
| 3 Amp Read | 0 … 1 | 0.5 | Where voice 3 reads its amplitude modulation in the shared table, i.e. which voice's output shapes its loudness. Near the top it reads the empty slot. |
| 4 Amp Read | 0 … 1 | 0.5 | Where voice 4 reads its amplitude modulation in the shared table, i.e. which voice's output shapes its loudness. Near the top it reads the empty slot. |
| 5 Amp Read | 0 … 1 | 0.5 | Where voice 5 reads its amplitude modulation in the shared table, i.e. which voice's output shapes its loudness. Near the top it reads the empty slot. |
| 6 Amp Read | 0 … 1 | 0.5 | Where voice 6 reads its amplitude modulation in the shared table, i.e. which voice's output shapes its loudness. Near the top it reads the empty slot. |
| 7 Amp Read | 0 … 1 | 0.5 | Where voice 7 reads its amplitude modulation in the shared table, i.e. which voice's output shapes its loudness. Near the top it reads the empty slot. |
| 8 Amp Read | 0 … 1 | 0.5 | Where voice 8 reads its amplitude modulation in the shared table, i.e. which voice's output shapes its loudness. Near the top it reads the empty slot. |
<!-- /params -->

<!-- params: 1 Band, 2 Band, 3 Band, 4 Band, 5 Band, 6 Band, 7 Band, 8 Band -->
| Parameter | Range | Default | What it does |
|---|---|---|---|
| 1 Band | 0 … 1 | 0.5 | The pitch of voice 1's band-pass filter: it colours the voice and decides which part of its spectrum feeds the others. |
| 2 Band | 0 … 1 | 0.5 | The pitch of voice 2's band-pass filter: it colours the voice and decides which part of its spectrum feeds the others. |
| 3 Band | 0 … 1 | 0.5 | The pitch of voice 3's band-pass filter: it colours the voice and decides which part of its spectrum feeds the others. |
| 4 Band | 0 … 1 | 0.5 | The pitch of voice 4's band-pass filter: it colours the voice and decides which part of its spectrum feeds the others. |
| 5 Band | 0 … 1 | 0.5 | The pitch of voice 5's band-pass filter: it colours the voice and decides which part of its spectrum feeds the others. |
| 6 Band | 0 … 1 | 0.5 | The pitch of voice 6's band-pass filter: it colours the voice and decides which part of its spectrum feeds the others. |
| 7 Band | 0 … 1 | 0.5 | The pitch of voice 7's band-pass filter: it colours the voice and decides which part of its spectrum feeds the others. |
| 8 Band | 0 … 1 | 0.5 | The pitch of voice 8's band-pass filter: it colours the voice and decides which part of its spectrum feeds the others. |
<!-- /params -->

### Level and Sync (Voices panel, under the bars)

The Level dials show no value on the face; it appears in the scope's footer and in Live's status bar.
The 22 Sync choices are the note values in three families, triplets 1/32T, 1/16T, 1/8T, 1/4T, 1/2T,
1/1T, straight 1/32, 1/16, 1/8, 1/4, 1/2, 1/1, 2/1, 4/1 (bars are 4/4) and dotted 1/32D, 1/16D, 1/8D,
1/4D, 1/2D, 1/1D (one and a half times the straight value), then Off and Man (shown with the voice's
note, e.g. "Man C"). The Level die and the Sync die at the right end of the rows roll these parameters
(see The dice); there is no Trig button any more: the MIDI note A restarts every voice on Man.

<!-- params: 1 Level, 2 Level, 3 Level, 4 Level, 5 Level, 6 Level, 7 Level, 8 Level -->
| Parameter | Range | Default | What it does |
|---|---|---|---|
| 1 Level | 0 … 1 | 1 | Level of voice 1. The voice writes its output into the table at this level too, so turning it down also weakens what it does to the others. |
| 2 Level | 0 … 1 | 1 | Level of voice 2. The voice writes its output into the table at this level too, so turning it down also weakens what it does to the others. |
| 3 Level | 0 … 1 | 1 | Level of voice 3. The voice writes its output into the table at this level too, so turning it down also weakens what it does to the others. |
| 4 Level | 0 … 1 | 1 | Level of voice 4. The voice writes its output into the table at this level too, so turning it down also weakens what it does to the others. |
| 5 Level | 0 … 1 | 1 | Level of voice 5. The voice writes its output into the table at this level too, so turning it down also weakens what it does to the others. |
| 6 Level | 0 … 1 | 1 | Level of voice 6. The voice writes its output into the table at this level too, so turning it down also weakens what it does to the others. |
| 7 Level | 0 … 1 | 1 | Level of voice 7. The voice writes its output into the table at this level too, so turning it down also weakens what it does to the others. |
| 8 Level | 0 … 1 | 1 | Level of voice 8. The voice writes its output into the table at this level too, so turning it down also weakens what it does to the others. |
<!-- /params -->

<!-- params: 1 Sync, 2 Sync, 3 Sync, 4 Sync, 5 Sync, 6 Sync, 7 Sync, 8 Sync -->
| Parameter | Range | Default | What it does |
|---|---|---|---|
| 1 Sync | 1/32T, 1/16T, … Man C (22 values) | Off | What restarts voice 1's oscillator: a note value at Live's tempo (triplet, straight or dotted; it then also sets the voice's FM rate from the tempo), Off, or Man: the MIDI note C in any octave or the note A. The outline flashes on every restart. |
| 2 Sync | 1/32T, 1/16T, … Man C♯ (22 values) | Off | What restarts voice 2's oscillator: a note value at Live's tempo (triplet, straight or dotted; it then also sets the voice's FM rate from the tempo), Off, or Man: the MIDI note C♯ in any octave or the note A. The outline flashes on every restart. |
| 3 Sync | 1/32T, 1/16T, … Man D (22 values) | Off | What restarts voice 3's oscillator: a note value at Live's tempo (triplet, straight or dotted; it then also sets the voice's FM rate from the tempo), Off, or Man: the MIDI note D in any octave or the note A. The outline flashes on every restart. |
| 4 Sync | 1/32T, 1/16T, … Man D♯ (22 values) | Off | What restarts voice 4's oscillator: a note value at Live's tempo (triplet, straight or dotted; it then also sets the voice's FM rate from the tempo), Off, or Man: the MIDI note D♯ in any octave or the note A. The outline flashes on every restart. |
| 5 Sync | 1/32T, 1/16T, … Man E (22 values) | Off | What restarts voice 5's oscillator: a note value at Live's tempo (triplet, straight or dotted; it then also sets the voice's FM rate from the tempo), Off, or Man: the MIDI note E in any octave or the note A. The outline flashes on every restart. |
| 6 Sync | 1/32T, 1/16T, … Man F (22 values) | Off | What restarts voice 6's oscillator: a note value at Live's tempo (triplet, straight or dotted; it then also sets the voice's FM rate from the tempo), Off, or Man: the MIDI note F in any octave or the note A. The outline flashes on every restart. |
| 7 Sync | 1/32T, 1/16T, … Man F♯ (22 values) | Off | What restarts voice 7's oscillator: a note value at Live's tempo (triplet, straight or dotted; it then also sets the voice's FM rate from the tempo), Off, or Man: the MIDI note F♯ in any octave or the note A. The outline flashes on every restart. |
| 8 Sync | 1/32T, 1/16T, … Man G (22 values) | Off | What restarts voice 8's oscillator: a note value at Live's tempo (triplet, straight or dotted; it then also sets the voice's FM rate from the tempo), Off, or Man: the MIDI note G in any octave or the note A. The outline flashes on every restart. |
<!-- /params -->

### Perform (Perform panel)

At the X/Y centre (0.354, 0.354) every channel factor is exactly 1. Corners: X 0 / Y 0 → Freq Read
× 1.5, X 0 / Y 0.7 → Amp Read, X 0.7 / Y 0.7 → FM, X 0.7 / Y 0 → Band (each about × 1.49 there).

<!-- params: Macro X, Macro Y, FM Curve, Read Curve, Sync On, Hard Sync, Sync Length, Sync Phase -->
| Parameter | Range | Default | What it does |
|---|---|---|---|
| Macro X | 0 … 0.7 | 0.354 | Moves the X/Y point that scales all four channels of every voice at once; at the centre nothing changes. Drag in the scope to move X and Y together. |
| Macro Y | 0 … 0.7 | 0.354 | Moves the X/Y point that scales all four channels of every voice at once; at the centre nothing changes. Drag in the scope to move X and Y together. |
| FM Curve | 0 … 1 | 0.504 | Bends the response of all FM values: how much of each FM bar lies in rhythm and how much in tone. |
| Read Curve | 0 … 1 | 0.504 | Bends the response of all Freq Read and Amp Read values: how they spread across the table's slots. |
| Sync On | Off · On | On | Switches the clock sync of the voices on note values on or off. Off, they run free as on Off: no restarts on the grid, and their FM glides to its own value in half a second. Voices on Man still restart from MIDI. The note values and the Sync Length stay; Sync Length is drawn dimmed while it is off. |
| Hard Sync | Off · On | Off | Off: a restart on the grid resets only the slow oscillator, as in the original, so voices above 1 Hz go on without a click; a MIDI trigger on Man still restarts the fast one, so you hear it. On: every restart also resets the fast oscillator, so each grid pulse is heard at any FM rate, tight, with a short soft attack. |
| Sync Length | ×8 · ×4 · ×2 · ×1 · ×½ · ×¼ · ×⅛ | ×1 | Scales the tempo-derived FM rate of every voice that syncs to a note value; the restarts keep their note value. |
| Sync Phase | −1 … +1 | 0 | Where in its cycle an oscillator starts again on a restart: 0 is the rising zero crossing, ±1 a whole cycle away. |
<!-- /params -->

### Reverb (Reverb panel)

Size and Decay are pitch-like scales: +12 doubles the delay times or the decay time. A Size change glides
over 100 ms. The reverb keeps running at Mix 0 %, so turning Mix up brings in a tail that is already
there; Reverb On off stops it instead (and saves its processing), so switching it on again starts from
silence.

<!-- params: Reverb On, Reverb Size, Reverb Decay, Reverb Mod, Reverb Mix, Reverb Lo Cut, Reverb Hi Cut -->
| Parameter | Range | Default | What it does |
|---|---|---|---|
| Reverb On | Off · On | On | Switches the reverb after the voices on or off. Off bypasses it with a short fade: the tail is cut, and the reverb starts empty when you switch it on again. While it is off its controls are drawn dimmed; they keep their settings and can still be changed. |
| Reverb Size | −48 … +60 | +12 | Size of the reverb's space: +12 doubles every delay time, so turning it bends the pitch of the tail for a moment. Low values give a short, metallic resonator. |
| Reverb Decay | 0 … 120 | 36 | How long the tail rings: +12 doubles the decay time (about 2.5 s at 36, about 10 s at 60). |
| Reverb Mod | 0 … 2 | 0.5 | A slow wobble of the reverb's delay times: higher values move them further and faster, a chorus that keeps a long tail from ringing on one pitch. |
| Reverb Mix | 0 % … 100 % | 30 % | Balance between the dry voices and the reverb. |
| Reverb Lo Cut | 0 dB … 30 dB | 0 dB | Cuts the lows inside the reverb's loop, by this much on every pass, so the low end of the tail dies first. |
| Reverb Hi Cut | 0 dB … 30 dB | 6 dB | Cuts the highs inside the reverb's loop, by this much on every pass, so the tail grows darker as it fades. |
<!-- /params -->

### Out (Out panel)

Damping's dial is spread so that 23 ms, 230 ms and 2.3 s sit at about a third, a half and two thirds of
its travel. Live shows it in seconds from 1 s on.

<!-- params: Damping, Output, Anti-Aliasing, DC Block -->
| Parameter | Range | Default | What it does |
|---|---|---|---|
| Damping | 2.303 ms … 23025.85 ms | 2302.585 ms | Release of each voice's peak normaliser (time to −20 dB). Short times pull every voice straight back to full level, dense and hard; long times let a loud moment hold a voice down for a while. |
| Output | −48 dB … 0 dB | −6 dB | Output level of the device. |
| Anti-Aliasing | AA Off · AA 2× · AA 4× | AA 2× | Runs the voices at a higher rate inside the device and filters the result back down: less fold-back and a finer sound. 2× is like the original with 2x oversampling; 4× goes further and costs about twice as much CPU again. The voices keep playing when you switch. 4× works up to 48 kHz (above it acts as 2×), 2× up to 96 kHz. |
| DC Block | Off · On | On | Removes any DC offset from the output. |
<!-- /params -->

### Stored and hidden parameters

Not automatable; stored with the Live Set.

<!-- params-hidden: tg.amxd = A -->
| Parameter | Values | Kind | What it does |
|---|---|---|---|
| Edit Channel | FM · Freq · Amp · Band | stored with the Set | Which channel the bars and the Value row show and edit: FM, Freq Read, Amp Read or Band. |
| Edit Mode | Draw · Morph · Rand | stored with the Set | What a drag on the bars does: Draw sets the bars under the mouse, Morph moves all bars by the same amount, Rand moves the other bars by random amounts up or down. |
| Display View | Scope · Net · L/R | stored with the Set | What the right-hand display shows: the scope of the read positions, the network of who reads whom (SCOPE · NET in its header), or the scope of the output, left against right (the switch at the scope's bottom right). |
<!-- /params-hidden -->

## Earlier variants (`_legacy/`)

Two experiments on the same idea, each with its own DSP, rest in [`_legacy/`](_legacy/README.md) with
everything they need to load (their own copies of the scripts, frozen): **tg B "Step"** (instrument: the
voices look at the table only on their note values, an eight-part pattern in a scale; it is becoming a
device of its own, [`devices/hocket/`](../hocket/TODO.md)) and **tg D "Guest"** (audio effect: the track's
audio takes eight more slots of the table) — [`docs/variant-b.md`](docs/variant-b.md),
[`docs/variant-d.md`](docs/variant-d.md), the ideas: [`docs/variants-ideas.md`](docs/variants-ideas.md).
They are not part of the parameter reference above.

## Status

- **0.1.0-beta.1, the first public beta** (2026-12-01), face revision 5. The first version had one short
  first listening; the user has since heard the anti-aliasing steps in Live and offline renders of the
  sync restarts with and without their click. The converted presets have not been heard, and there
  are no reference renders of the original to compare with.
- **Checked offline** (`tools/check.sh tg`): the GenExpr passes gencheck for Max 9.1.5 and 9.2.0; the
  display models pass their 55 Node tests; the shell passes its structure check (67 automatable and 3
  stored parameters, every rect, the box order that keeps the small glyphs clickable); every preset
  passes its check against the shell. The engine, exported to C++ by standalone Max 9.2.1, passes its
  host test: determinism, tempo sync within ±1 sample at 90 and 120 BPM and 44.1 and 48 kHz (dotted values,
  jumps, loops, a stopped transport), Man triggers, the X/Y law, the reverb and its switch, AA Off / 2× /
  4× (every render finite and below full scale; loading equals a reset), Sync On, Hard Sync with its
  softened restart (the click after a pulse drops from +10 dB to about +1 dB), and every earlier scenario
  unchanged sample for sample. The converted presets were level-matched through the C++ export to
  −20 dBFS rms with this version's defaults (302 of 309 within ±1 dB).
- **Checked in standalone Max 9.2.1** (smoke test of face revision 5, no sound): the shell loads with a
  clean console and all its cords, gen~ compiles and fills both display buffers, the displays and painters
  load at their sizes, the init reaches every control, the MIDI pitch classes restart the right voices on
  Man, the dice (fed a message, not a mouse click) roll their rows, the Value die's Shift path loads, and
  the default state renders finite. The network view's switch and rewiring ran there too.
- **Checked in Live 12.4.16 on the standalone Max 9.2.1, up to face revision 4** (automatic tests on an
  empty Set, tracks muted, light theme; `docs/live-test-2026-12-01.md`, `docs/face-r4-2026-12-01.md`): the
  device loads with a clean console, every parameter arrives as defined, the takes are healthy with AA
  Off, 2× and 4× and with Sync On on and off. Earlier rounds (face revision 2) showed the dotted grid, the
  Reverb switch, the face at 1× and real clicks on the device: each die roll, rewiring drag and bar drag
  is **one undo step**. The first version also ran on Live's **bundled Max 9.1.5** (clean console, a voice
  on 1/4 one sample after every beat, also in 6/8 and 3/2). CPU: the DSP takes about 5 % on Live's meter
  (AA Off); the displays add about 9 % of one core while in view; out of view the device still adds about
  30 % of a core to Live's process while Live's meter shows 5 %, which is not explained yet.
- **Open — needs Live, hands or ears:** face revision 5 in Live (Hard Sync, Shift-click, the reverb's
  power glyph on its new row); real clicks on the power glyphs, the row resets and the Sync die; the dark
  theme; face revisions 2–5 on Live's bundled Max 9.1.5 (before a release); Push (the banks are to be
  revisited); whether the network view stays chosen after a Set is reopened; arrangement recording of a
  bar drag, a die roll or a rewiring drag; the X/Y drag in the scope; count-ins and loop wraps; a frozen
  copy; Live presets. Levels jumped by automation reach the output at once (they are not smoothed yet).
  By ear: AA 2× against 4×, Sync On's glide, the presets, the Reverb switch, the fixed Boost before the
  reverb, the default Output (−6 dB, or −12 dB for more headroom), the reverb's damping shelves and
  modulation depth.
- **Known difference from the original (A/B by the user, 2026-12-01):** with the same snapshot the device
  sounds **more metallic, the original fuller and rounder**, also with AA 4×. The suspects (the voices'
  band-pass, the saturator, the reverb, the table's read order) are listed in [`TODO.md`](TODO.md); the
  measurements against the original come next.
- **Known behaviour:** the network is chaotic. The same settings start the same way when the device
  loads, but the smallest change can lead somewhere else.
- **Development switches** (patching view only, not parameters): `boost` 0 / 1 (the shelves before the
  reverb, default 1), for A/B in the Max editor. What a sync restart resets is the face's Hard Sync.
- Changes: [`CHANGELOG.md`](CHANGELOG.md).

## Origin and credits

tg is an original design, **inspired by** the Reaktor User Library ensemble **TG-1S** (v1.1, 2023). TG-1S
is one stage of a chain of modifications by three authors: **TG-8H** (2003/2013), a set of eight tone
generators that its info text calls an early prototype of the Skrewell ensemble; **TG-8H Live** (2013);
and TG-1S, which keeps one of those tone generators ("Parlaball") and syncs each voice to the tempo. The
authors are named in the ensemble and on its User Library pages. tg takes up TG-1S's idea, eight
oscillators driven by linear FM that modulate each other through a shared table, with band-passes,
normalisers and an X/Y control over four per-voice channels. It builds its own instrument around that:
DSP, controls, displays and face are new, written from our own analysis of how the ensemble works. No
file, code or table of the original is copied or shipped. The presets in the bank folders (mongrel, lazyfish, light-speed-drivers, lsd-lf, m9dfukc) carry over
the parameter settings of the ensemble's snapshot banks (Mongrel, lAZyfISh, Light Speed Drivers, LSD /
LF and the user's own), converted onto tg's controls as a tribute: they are conversions, not the
original's sound ([`docs/presets.md`](docs/presets.md)). Each preset's info text names its bank and slot.

The **reverb** follows the **R60L Reverb**, a Reaktor library macro by another author that TG-1S
embeds; the **X/Y corner law** follows the **4-corNer xY** macro from the TG-8H Live author's library.
Both were studied in the ensemble and re-implemented from their behaviour (delay times, diffusion, decay
law, modulation, damping shelves; the distance-to-corner law), as is common practice in the Reaktor
community. No code was copied. Where tg departs from them is listed in [`CHANGELOG.md`](CHANGELOG.md)
and, in detail, in [`docs/reverb.md`](docs/reverb.md) §12 and [`docs/port-decisions.md`](docs/port-decisions.md) §7, §9.

- TG-1S, Reaktor User Library: <https://userlibrary.native-instruments.com/reaktor/item/14839>
- TG-8H, Reaktor User Library: <https://userlibrary.native-instruments.com/reaktor/item/7181>
- Video about TG-1S: <https://www.youtube.com/watch?v=gu9ReNCz3r0>

**Licence:** the device's code and docs are MIT ([`LICENSE`](../../LICENSE)). The Native Instruments User
Library terms leave the copyright of an upload with its author and grant downloaders no licence to
redistribute it ([terms](https://www.native-instruments.com/en/company/legal-information/ul-terms-and-conditions/);
the two item pages themselves refuse automated reads). This device is an own implementation with credit
to the originals: no file, code or table of them is shipped. The presets hold only parameter values
carried over from the snapshots, as a tribute.

## For developers

How the device is built: the DSP is GenExpr text, `gen/tg.genexpr` (the engine) with the reverb as a
library `gen/lib/tg_reverb.genexpr`. `tools/check.sh` (step 2, `tools/gen_inline.py`) writes the
library's text into `tg.gendsp` in place of the `require` line, so `tg.gendsp` is self-contained: a plain
clone and a frozen device need no library file (nested `require` fails on Max 9.1.x, so a library must
not require another). The two displays (`tg_voices.js`, `tg_scope.js`) and the five painters
(`tg_paint_*.js`) are TypeScript in `js/src/`, bundled by `pnpm run build:tg`. The shell `tg.amxd` is
generated by `scripts/bootstrap_shell.py` and checked by `scripts/check_shell.py`; once it is edited in
Max, the `.amxd` is the source of truth. The earlier variants B and D are frozen in `_legacy/` with their
generators, checks and tests (paths adjusted to that folder; `_legacy/README.md`). Offline checks:
`tools/check.sh tg` from the repository root.

- **Host test** (`test/host/run.sh`): renders scenarios from the C++ export of the engine
  (`tools/gen-export.sh tg`, standalone Max, which quits by itself) and checks them; never plays audio.
- **Smoke test** (`test/smoke/run_smoke.sh`): runs the shell's patcher in standalone Max with the
  NonRealTime driver (no sound, about 20 s) and checks the console, cords, init, Value rows, MIDI, a
  dotted Sync value, the Reverb switch, the dice, the painted sizes and a default render. Both Max runs
  need a Max without unsaved work (`AGENTS.md`).
- **Network view** (`test/net/run_net.sh`): the view switch and the rewiring's message paths in
  standalone Max, with the mouse handlers called by message; renders of the view:
  `test/preview/make_preview_net.mjs`.
- **Presets** (`presets/`, [`docs/presets.md`](docs/presets.md)): converted by a local tool that is not
  part of this repository; `scripts/check_presets.py` (run by `tools/check.sh`) checks every preset
  against the shell; `test/presets/render_presets.py` renders them for level matching.
- **Reverb** (`test/reverb/`): a numerical reference of the reverb in Python, its design check and a
  line-by-line cross-check of the GenExpr text against it.
- **Display cost** (`test/paintprof/run_paintprof.sh <tag>`): replays real engine states into the two
  displays in standalone Max and profiles their paint times ([`docs/display-cost.md`](docs/display-cost.md)).
- **Earlier variants:** their host, smoke and preview scripts are in `_legacy/test/`; their results are in
  each variant's document.
- **Live:** [`docs/live-test-2026-12-01.md`](docs/live-test-2026-12-01.md) (the automatic loads of the first
  version and of the variants B, C and D on Live's bundled Max 9.1.5, and of face revision 2 on the
  standalone Max 9.2.1); later rounds in `docs/face-r3-…` and `docs/face-r4-…` "Tests".
- **README images:** `test/preview/render_preview.py --readme docs/img` (Node 24 on the PATH; the
  parameter tables: `tools/readme_params.py`).
- Status, open items and open checks: [`TODO.md`](TODO.md); changes: [`CHANGELOG.md`](CHANGELOG.md).
- Design and decisions: [`docs/gui.md`](docs/gui.md) (the face as built, G1–G41),
  [`docs/face-r2-2026-12-01.md`](docs/face-r2-2026-12-01.md) (face revision 2 and the presets, R1–R8),
  [`docs/face-r3-2026-12-01.md`](docs/face-r3-2026-12-01.md) (face revision 3, S1–S10),
  [`docs/face-r4-2026-12-01.md`](docs/face-r4-2026-12-01.md) (face revisions 4 and 5, F1–F10),
  [`docs/port-decisions.md`](docs/port-decisions.md) (engine, sync, X/Y),
  [`docs/reverb.md`](docs/reverb.md) (the reverb, RV1–RV18), [`docs/engine-interface.md`](docs/engine-interface.md)
  (gen~ Params, inlets, display buffers), [`docs/shell.md`](docs/shell.md) and
  [`docs/shell-interface.md`](docs/shell-interface.md) (the patch and its scripts),
  [`docs/overnight-2026-12-01.md`](docs/overnight-2026-12-01.md) (decisions N1–N15 and open questions of
  the night the device was built).
- The original, analysed: [`docs/inventory.md`](docs/inventory.md),
  [`docs/signal-flow.md`](docs/signal-flow.md); the render plan [`docs/renders.md`](docs/renders.md).
- Local reference material (not in git): `reference/reaktor/` — see its README.

```
devices/tg/
├── tg.amxd                # unfrozen shell (Max Instrument): Tangled Geometry
├── _legacy/               # the earlier variants tg B, tg D, loadable, with frozen copies of their files
├── tg.gendsp              # generated from gen/tg.genexpr + gen/lib/tg_reverb.genexpr (inlined)
├── tg_*.js                # bundled from js/src/*.ts (two v8ui displays, five painters)
├── gen/                   # GenExpr sources; lib/ = the reverb library
├── js/                    # TypeScript sources (src/) and Node tests (test/)
├── presets/               # presets.json (manifest) and A/: Init + one folder per converted bank
├── scripts/               # bootstrap_shell.py (the shell generator), check_*.py
├── test/                  # host/ (gen~ export tests), smoke/, net/ (standalone Max),
│                          # reverb/ (reference model), paintprof/ (display cost), presets/ (level
│                          # renders), preview/ (README images)
├── docs/                  # face, port decisions, reverb, presets, interfaces, analysis; img/ = README images
└── reference/             # local only: the original's ensembles and screenshots, renders
```
