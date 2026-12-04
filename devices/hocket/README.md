# Hocket

No images yet: the device has not been rendered or loaded in Live under this name. Until then it looks
and plays as the variant **tg B "Step"** of Tangled Geometry did (`devices/tg/_legacy/`,
[`docs/variant-b.md`](docs/variant-b.md)).

**Hocket** is an eight-voice instrument for Ableton Live (a Max for Live instrument) that turns a network
of voices into an interlocking pattern. Like Tangled Geometry, every voice writes its output into a small
shared table and reads its pitch and its level from other voices' slots. In Hocket a voice on a note value
listens only on its own beat: it samples what it hears, holds that pitch and level until its next beat,
and snaps the pitch to a scale. Eight voices on eight note values make one pattern that almost repeats —
the medieval hocket, a line shared out between voices. **Step** blends back to the free-running network,
**Pluck** turns the steps into plucks, **Scale**, **Root** and **Glide** shape the pitches. The voices on
*Man* step on MIDI notes (C to G for voices 1 to 8, A for all).

### Quick start

1. **Protect your ears first:** put a limiter after the device and turn the monitors down. The
   normalisers keep the voices at full level whatever the settings.
2. Drag `hocket.amxd` onto a MIDI track and start Live's transport: the voices step on their note values.
3. Change a voice's **Sync** to another note value, try **Scale** and **Root**, then **Pluck**.
4. Play MIDI notes C to G (any octave) to step the voice on *Man*; A steps all of them.

## Install

There is **no release yet**. To try the development version, clone this repository, add the folder
`devices/hocket/` to Live's Places, and drag `hocket.amxd` onto a MIDI track. The device loads its runtime
files (`hocket.gendsp`, `hocket_*.js`) from the same folder.

**Requirements:** Ableton Live 12 with Max for Live and **Max 9** (the displays use Max's `v8`). Not yet
loaded in Live under this name; as tg B it ran in Live 12.4.16 on Max 9.1.5 and 9.2.1.

## Parameters

Live's LFO reaches every parameter in *Remote* mode; in *Modulate* mode Live refuses the stepped ones (the
Sync menus, Scale, Root, the switches: "The selected parameter does not support this operation"), so map those
in Remote mode. Under the LFO in Modulate mode a dial keeps its pointer at your setting and shows the
modulation as a ring in Live's modulation colour.

### Voice channels (Voices panel: the bars and the Value row)

<!-- params: 1 FM, 2 FM, 3 FM, 4 FM, 5 FM, 6 FM, 7 FM, 8 FM, 1 Freq Read, 2 Freq Read, 3 Freq Read, 4 Freq Read, 5 Freq Read, 6 Freq Read, 7 Freq Read, 8 Freq Read, 1 Amp Read, 2 Amp Read, 3 Amp Read, 4 Amp Read, 5 Amp Read, 6 Amp Read, 7 Amp Read, 8 Amp Read, 1 Band, 2 Band, 3 Band, 4 Band, 5 Band, 6 Band, 7 Band, 8 Band -->
| Parameter | Range | Default | What it does |
|---|---|---|---|
| 1 FM | 0 … 1 | 0.62 | The FM rate of voice 1, the top of its pitch range: on every step the voice picks a pitch between this rate and 0 Hz from what it hears. Below the 20 Hz line in the display it pulses as a rhythm, above it sounds as a tone. |
| 2 FM | 0 … 1 | 0.74 | The FM rate of voice 2, the top of its pitch range: on every step the voice picks a pitch between this rate and 0 Hz from what it hears. Below the 20 Hz line in the display it pulses as a rhythm, above it sounds as a tone. |
| 3 FM | 0 … 1 | 0.68 | The FM rate of voice 3, the top of its pitch range: on every step the voice picks a pitch between this rate and 0 Hz from what it hears. Below the 20 Hz line in the display it pulses as a rhythm, above it sounds as a tone. |
| 4 FM | 0 … 1 | 0.8 | The FM rate of voice 4, the top of its pitch range: on every step the voice picks a pitch between this rate and 0 Hz from what it hears. Below the 20 Hz line in the display it pulses as a rhythm, above it sounds as a tone. |
| 5 FM | 0 … 1 | 0.71 | The FM rate of voice 5, the top of its pitch range: on every step the voice picks a pitch between this rate and 0 Hz from what it hears. Below the 20 Hz line in the display it pulses as a rhythm, above it sounds as a tone. |
| 6 FM | 0 … 1 | 0.66 | The FM rate of voice 6, the top of its pitch range: on every step the voice picks a pitch between this rate and 0 Hz from what it hears. Below the 20 Hz line in the display it pulses as a rhythm, above it sounds as a tone. |
| 7 FM | 0 … 1 | 0.77 | The FM rate of voice 7, the top of its pitch range: on every step the voice picks a pitch between this rate and 0 Hz from what it hears. Below the 20 Hz line in the display it pulses as a rhythm, above it sounds as a tone. |
| 8 FM | 0 … 1 | 0.7 | The FM rate of voice 8, the top of its pitch range: on every step the voice picks a pitch between this rate and 0 Hz from what it hears. Below the 20 Hz line in the display it pulses as a rhythm, above it sounds as a tone. |
| 1 Freq Read | 0 … 1 | 0.004 | Where voice 1 reads its frequency modulation in the shared table, i.e. which voice's output bends its pitch. Near the top it reads the empty slot and runs on its own. |
| 2 Freq Read | 0 … 1 | 0.06 | Where voice 2 reads its frequency modulation in the shared table, i.e. which voice's output bends its pitch. Near the top it reads the empty slot and runs on its own. |
| 3 Freq Read | 0 … 1 | 0.294 | Where voice 3 reads its frequency modulation in the shared table, i.e. which voice's output bends its pitch. Near the top it reads the empty slot and runs on its own. |
| 4 Freq Read | 0 … 1 | 0.587 | Where voice 4 reads its frequency modulation in the shared table, i.e. which voice's output bends its pitch. Near the top it reads the empty slot and runs on its own. |
| 5 Freq Read | 0 … 1 | 0.749 | Where voice 5 reads its frequency modulation in the shared table, i.e. which voice's output bends its pitch. Near the top it reads the empty slot and runs on its own. |
| 6 Freq Read | 0 … 1 | 0.855 | Where voice 6 reads its frequency modulation in the shared table, i.e. which voice's output bends its pitch. Near the top it reads the empty slot and runs on its own. |
| 7 Freq Read | 0 … 1 | 0.935 | Where voice 7 reads its frequency modulation in the shared table, i.e. which voice's output bends its pitch. Near the top it reads the empty slot and runs on its own. |
| 8 Freq Read | 0 … 1 | 0 | Where voice 8 reads its frequency modulation in the shared table, i.e. which voice's output bends its pitch. Near the top it reads the empty slot and runs on its own. |
| 1 Amp Read | 0 … 1 | 0.311 | Where voice 1 reads its amplitude modulation in the shared table, i.e. which voice's output shapes its loudness. Near the top it reads the empty slot. |
| 2 Amp Read | 0 … 1 | 0.597 | Where voice 2 reads its amplitude modulation in the shared table, i.e. which voice's output shapes its loudness. Near the top it reads the empty slot. |
| 3 Amp Read | 0 … 1 | 0.754 | Where voice 3 reads its amplitude modulation in the shared table, i.e. which voice's output shapes its loudness. Near the top it reads the empty slot. |
| 4 Amp Read | 0 … 1 | 0.858 | Where voice 4 reads its amplitude modulation in the shared table, i.e. which voice's output shapes its loudness. Near the top it reads the empty slot. |
| 5 Amp Read | 0 … 1 | 0.936 | Where voice 5 reads its amplitude modulation in the shared table, i.e. which voice's output shapes its loudness. Near the top it reads the empty slot. |
| 6 Amp Read | 0 … 1 | 0 | Where voice 6 reads its amplitude modulation in the shared table, i.e. which voice's output shapes its loudness. Near the top it reads the empty slot. |
| 7 Amp Read | 0 … 1 | 0.004 | Where voice 7 reads its amplitude modulation in the shared table, i.e. which voice's output shapes its loudness. Near the top it reads the empty slot. |
| 8 Amp Read | 0 … 1 | 0.065 | Where voice 8 reads its amplitude modulation in the shared table, i.e. which voice's output shapes its loudness. Near the top it reads the empty slot. |
| 1 Band | 0 … 1 | 0.66 | The pitch of voice 1's band-pass filter: it colours the voice and decides which part of its spectrum feeds the others. |
| 2 Band | 0 … 1 | 0.71 | The pitch of voice 2's band-pass filter: it colours the voice and decides which part of its spectrum feeds the others. |
| 3 Band | 0 … 1 | 0.69 | The pitch of voice 3's band-pass filter: it colours the voice and decides which part of its spectrum feeds the others. |
| 4 Band | 0 … 1 | 0.74 | The pitch of voice 4's band-pass filter: it colours the voice and decides which part of its spectrum feeds the others. |
| 5 Band | 0 … 1 | 0.7 | The pitch of voice 5's band-pass filter: it colours the voice and decides which part of its spectrum feeds the others. |
| 6 Band | 0 … 1 | 0.68 | The pitch of voice 6's band-pass filter: it colours the voice and decides which part of its spectrum feeds the others. |
| 7 Band | 0 … 1 | 0.72 | The pitch of voice 7's band-pass filter: it colours the voice and decides which part of its spectrum feeds the others. |
| 8 Band | 0 … 1 | 0.75 | The pitch of voice 8's band-pass filter: it colours the voice and decides which part of its spectrum feeds the others. |
<!-- /params -->

### Level and Sync (Voices panel, under the bars)

<!-- params: 1 Level, 2 Level, 3 Level, 4 Level, 5 Level, 6 Level, 7 Level, 8 Level, 1 Sync, 2 Sync, 3 Sync, 4 Sync, 5 Sync, 6 Sync, 7 Sync, 8 Sync, Trig -->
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
| 1 Sync | 1/32T, 1/16T, … Man C (16 values) | 1/16 | When voice 1 takes a step: on a note value at Live's tempo (while the transport runs), Off (it never steps and runs freely), or Man: the MIDI note C in any octave, the note A or the Trig button. On a step the voice holds a new pitch and level and its oscillator restarts. The outline flashes on every step. |
| 2 Sync | 1/32T, 1/16T, … Man C♯ (16 values) | 1/8 | When voice 2 takes a step: on a note value at Live's tempo (while the transport runs), Off (it never steps and runs freely), or Man: the MIDI note C♯ in any octave, the note A or the Trig button. On a step the voice holds a new pitch and level and its oscillator restarts. The outline flashes on every step. |
| 3 Sync | 1/32T, 1/16T, … Man D (16 values) | 1/8T | When voice 3 takes a step: on a note value at Live's tempo (while the transport runs), Off (it never steps and runs freely), or Man: the MIDI note D in any octave, the note A or the Trig button. On a step the voice holds a new pitch and level and its oscillator restarts. The outline flashes on every step. |
| 4 Sync | 1/32T, 1/16T, … Man D♯ (16 values) | 1/4 | When voice 4 takes a step: on a note value at Live's tempo (while the transport runs), Off (it never steps and runs freely), or Man: the MIDI note D♯ in any octave, the note A or the Trig button. On a step the voice holds a new pitch and level and its oscillator restarts. The outline flashes on every step. |
| 5 Sync | 1/32T, 1/16T, … Man E (16 values) | 1/16 | When voice 5 takes a step: on a note value at Live's tempo (while the transport runs), Off (it never steps and runs freely), or Man: the MIDI note E in any octave, the note A or the Trig button. On a step the voice holds a new pitch and level and its oscillator restarts. The outline flashes on every step. |
| 6 Sync | 1/32T, 1/16T, … Man F (16 values) | 1/2 | When voice 6 takes a step: on a note value at Live's tempo (while the transport runs), Off (it never steps and runs freely), or Man: the MIDI note F in any octave, the note A or the Trig button. On a step the voice holds a new pitch and level and its oscillator restarts. The outline flashes on every step. |
| 7 Sync | 1/32T, 1/16T, … Man F♯ (16 values) | 1/8 | When voice 7 takes a step: on a note value at Live's tempo (while the transport runs), Off (it never steps and runs freely), or Man: the MIDI note F♯ in any octave, the note A or the Trig button. On a step the voice holds a new pitch and level and its oscillator restarts. The outline flashes on every step. |
| 8 Sync | 1/32T, 1/16T, … Man G (16 values) | Man G | When voice 8 takes a step: on a note value at Live's tempo (while the transport runs), Off (it never steps and runs freely), or Man: the MIDI note G in any octave, the note A or the Trig button. On a step the voice holds a new pitch and level and its oscillator restarts. The outline flashes on every step. |
| Trig | Off · On | Off | Restarts every voice whose Sync is on Man, like the MIDI note A. |
<!-- /params -->

### Perform (Perform panel)

<!-- params: Macro X, Macro Y, FM Curve, Read Curve, Step, Step Decay, Scale, Root, Glide -->
| Parameter | Range | Default | What it does |
|---|---|---|---|
| Macro X | 0 … 0.7 | 0.354 | Moves the X/Y point that scales all four channels of every voice at once; at the centre nothing changes. Drag in the scope to move X and Y together. |
| Macro Y | 0 … 0.7 | 0.354 | Moves the X/Y point that scales all four channels of every voice at once; at the centre nothing changes. Drag in the scope to move X and Y together. |
| FM Curve | 0 … 1 | 0.504 | Bends the response of all FM values: how much of each FM bar lies in rhythm and how much in tone. |
| Read Curve | 0 … 1 | 0.504 | Bends the response of all Freq Read and Amp Read values: how they spread across the table's slots. |
| Step | 0 % … 100 % | 100 % | How strictly the voices keep to Live's grid. At 100 % every voice on a note value or Man listens to the others only on its own beat and holds the pitch and level it heard until the next one: the drone becomes a pattern. At 0 % the voices listen all the time: a free-running drone. Voices on Off always run freely. |
| Step Decay | 20 ms, 31 ms, … Off (16 values) | Off | Every beat of a stepping voice restarts a fade of its sound, from 20 ms (clicks) to 10 s; fully right (Off) a voice sounds on until its next beat. Only what you hear fades: the voices keep influencing each other at full strength. Step sets how deep the fade goes. |
| Scale | Off · Harm · Chrom · Major · Minor · Pent · Whole | Harm | The scale the held pitches snap to. Harm: the overtone series of Root in a low octave, so the voices always form one harmonic chord. Chrom, Major, Minor, Pent (minor pentatonic) and Whole (whole tone) use Root as their key. Off: no snapping. Rhythms below 20 Hz are never snapped. |
| Root | C, C♯, … B (12 values) | C | The key of the scale, C to B; with Harm the fundamental of the overtone series (in the lowest octave, C = 33 Hz). |
| Glide | 0 ms … 500 ms | 15 ms | How a stepping voice moves to its next pitch: 0 jumps, longer times slur the pattern. |
<!-- /params -->

### Reverb (Reverb panel)

<!-- params: Reverb Size, Reverb Decay, Reverb Mod, Reverb Mix, Reverb Lo Cut, Reverb Hi Cut -->
| Parameter | Range | Default | What it does |
|---|---|---|---|
| Reverb Size | −48 … +60 | +12 | Size of the reverb's space: +12 doubles every delay time, so turning it bends the pitch of the tail for a moment. Low values give a short, metallic resonator. |
| Reverb Decay | 0 … 120 | 36 | How long the tail rings: +12 doubles the decay time (about 2.5 s at 36, about 10 s at 60). |
| Reverb Mod | 0 … 2 | 0.5 | A slow wobble of the reverb's delay times: higher values move them further and faster, a chorus that keeps a long tail from ringing on one pitch. |
| Reverb Mix | 0 % … 100 % | 30 % | Balance between the dry voices and the reverb. |
| Reverb Lo Cut | 0 dB … 30 dB | 0 dB | Cuts the lows inside the reverb's loop, by this much on every pass, so the low end of the tail dies first. |
| Reverb Hi Cut | 0 dB … 30 dB | 6 dB | Cuts the highs inside the reverb's loop, by this much on every pass, so the tail grows darker as it fades. |
<!-- /params -->

### Out (Out panel)

<!-- params: Damping, Output, Run, DC Block -->
| Parameter | Range | Default | What it does |
|---|---|---|---|
| Damping | 2.303 ms … 23025.85 ms | 2302.585 ms | Release of each voice's peak normaliser (time to −20 dB). Short times pull every voice straight back to full level, dense and hard; long times let a loud moment hold a voice down for a while. |
| Output | −48 dB … 0 dB | −6 dB | Output level of the device. |
| Run | Off · On | On | Runs the voices. Switching it on starts the network afresh from a quiet state. |
| DC Block | Off · On | On | Removes any DC offset from the output. |
<!-- /params -->

### Stored and hidden parameters

<!-- params-hidden -->
| Parameter | Values | Kind | What it does |
|---|---|---|---|
| Edit Channel | FM · Freq · Amp · Band | stored with the Set | Which channel the bars and the Value row show and edit: FM, Freq Read, Amp Read or Band. |
| Edit Mode | Draw · Morph · Rand | stored with the Set | What a drag on the bars does: Draw sets the bars under the mouse, Morph moves all bars by the same amount, Rand moves the other bars by random amounts up or down. |
| Display View | Scope · Net | stored with the Set | What the right-hand display shows: the scope of the read positions or the network of who reads whom (SCOPE · NET in its header). |
<!-- /params-hidden -->

## Status

- **A device of its own since 2026-12-01, in development, no release.** Its files are a copy of tg B
  "Step" (Tangled Geometry's variant, now frozen in `devices/tg/_legacy/`) under Hocket's own names
  (`hocket.amxd`, `hocket.gendsp`, `hocket_*.js`), so both can be loaded side by side. What it plays is
  still tg B's; the user's plans for it (Step always full, a new display, faster sync patterns, pattern
  presets) are in [`TODO.md`](TODO.md).
- **Checked offline** (`tools/check.sh hocket`): gencheck for Max 9.1.5 and 9.2.0, the display scripts'
  Node tests, the shell's structure check. Not yet loaded in Max or Live under this name; nobody has
  heard it as Hocket. As tg B it was tested offline, in standalone Max and in Live, and had one short
  first listening ([`docs/variant-b.md`](docs/variant-b.md)).

## Origin and credits

Hocket grows out of Tangled Geometry ([`devices/tg/`](../tg/README.md)), an original design **inspired
by** the Reaktor User Library ensemble **TG-1S** (v1.1, 2023), one stage of the TG-8H family of
ensembles by three authors, who are named in the ensemble and on its User Library pages. Its reverb
follows the R60L Reverb macro and its X/Y corner law the 4-corNer xY macro, both re-implemented from
their behaviour; the stepping, the scales and the plucks are Hocket's own. No file, code or table of the
originals is copied or shipped. Details: Tangled Geometry's README, "Origin and credits".

- TG-1S, Reaktor User Library: <https://userlibrary.native-instruments.com/reaktor/item/14839>

**Licence:** the device's code and docs are MIT ([`LICENSE`](../../LICENSE)).

## For developers

The DSP is GenExpr, `gen/hocket.genexpr` with the reverb library `gen/lib/tg_reverb.genexpr` (inlined into
`hocket.gendsp` by `tools/check.sh`). The displays and painters are TypeScript in `js/src/`
(`hocket_*.ts` entries, bundled by `pnpm run build:hocket`; copied from Tangled Geometry's on 2026-12-01).
The shell `hocket.amxd` is generated by `scripts/bootstrap_shell.py` on top of `scripts/shell_v01.py` (tg
A's v0.1 generator, a copy) and checked by `scripts/check_shell.py` (on `scripts/shellcheck_v01.py`, a
copy); once edited in Max, the `.amxd` is the source of truth. Offline checks: `tools/check.sh hocket`.
`test/` holds the host, smoke and preview tests copied from tg B, not yet ported to Hocket's names
(`TODO.md`). Presets: `presets/301-tg-b-preset*.json`, the user's tg B preset, not yet mapped.

```
devices/hocket/
├── hocket.amxd            # unfrozen shell (Max Instrument)
├── hocket.gendsp          # generated from gen/hocket.genexpr + gen/lib/tg_reverb.genexpr (inlined)
├── hocket_*.js            # bundled from js/src/hocket_*.ts (two v8ui displays, five painters)
├── gen/  js/  scripts/  presets/  test/  docs/
```
