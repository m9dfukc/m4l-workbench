# aliasing — changelog

SemVer per device; tags `aliasing-v<version>` (monorepo). Earlier internal builds (v0.1–v0.3b) were
never released; their decisions are in `docs/`.

## Unreleased

- **Device files renamed** in the development folder (user, 2026-12-04): `Aliasing A.amxd` → `aliasing-a.amxd`,
  `Aliasing R.amxd` → `aliasing-r.amxd`. The release names stay *Aliasing Anti* and *Aliasing Rungler*.
- **Modulation ring** (G126): under Live's LFO in Modulate mode a dial's pointer, arc and value stay at the base value
  and the stretch of the ring between the base and the modulated value is drawn in Live's theme colour Modulation;
  the Size slider shows it as a thin line along its bottom edge; number fields and the matrix cells show the base.
  Before, the whole control moved with the LFO. A new script `aliasing_modbase.js` carries the base values from Live.

## 0.4.0-beta.1 — 2026-11-30

Second public beta (GitHub pre-release, tag `aliasing-v0.4.0-beta.1`), now **two devices** with one
download each: *Aliasing Anti* and *Aliasing Rungler*, frozen with Live's bundled Max 9.1.5 and tested
in Live 12.4.16 on macOS, each with its presets. CPU: about 9 % in Live's meter on the test machine.
Not yet verified: a real sample drag from Live's browser or the Finder, a Set saved with a dropped or
drawn table and reopened, Windows, Push 3 Standalone.

- **Presets:** Live presets for both devices (23 in Aliasing Anti, 24 in Aliasing Rungler), in a
  `Presets` folder next to each device: Init, the v0.2 start sound, thirteen sounds based on snapshots of
  the Reaktor ensemble aliasing Synth by D. Pank (a tribute, see the README's credits), new sounds, and
  six sounds of our own per device, each with a short poem as its info text.
  The device files no longer carry a version in their name, so presets and Sets keep finding them after
  an update.
- **Pan Rotate** (both devices): moves the five voices around the stereo field by places, like a
  carousel. At +1 every voice sits one place further right and the rightmost comes in from the left; at ±2
  the lowest and highest voice sit side by side near the centre. The voice that changes sides sweeps across
  the field, so turning or modulating it never clicks; 0 is the stereo image as before. Aliasing Anti: on
  the Global page between Width and Output. Aliasing Rungler: on the Global page, and a mod target (a Saw
  LFO at 100 % turns the voices round and round); its Resync label is now just "Resync" and Sync now ·
  Ramp AA sit side by side under the Resync switch.
- **Twin band mode** (Aliasing Rungler, now its default): after Rob Hordijk's Twin Peak resonator in the
  Blippoo Box, two resonant low-passes, one subtracted from the other, leave a band with a peak at each
  edge. Slope 12 dB (two state-variable low-passes) or 18 dB (two 3-pole ladders that ring on by
  themselves at full Res; Pass and Reject keep 24 dB there). New control **Band Colour**: each peak's
  frequency follows its own filter (self-FM), from overtones to chaos; greyed outside Twin. **Band Width**
  in Aliasing Rungler now goes from −10 to +10 octaves: below 0 Twin's peaks cross and the band's
  polarity flips (Pass and Reject use the magnitude). The display's double-click in the band steps through
  Twin, Pass and Reject. **Drive** moved to the Res page in Aliasing Rungler (its column holds Colour).
- **Mod targets Band Width and Band Res** (Aliasing Rungler, after Band Center). Band Res's upward
  modulation is pulled back while a voice keeps ringing far above its input; short pings stay.
- **Layout: one grid per area.** Aliasing Anti's four pages share three columns (dials no longer change
  width and position between LFO · Env, Tone and Global), their first lines sit at one height; Aliasing
  Rungler's side pages all use the same six dial columns (Band was narrower); margins, gutters and label
  baselines follow the same rules on both devices. The tone curve's band label no longer covers the edge
  handle in Aliasing Rungler.
- **Two devices.** *Aliasing Anti* (`Aliasing A.amxd`: two LFOs, the whole mod matrix on one page) and
  the new *Aliasing Rungler* (`Aliasing R.amxd`: one LFO and a Rungler, side pages and a modulation
  strip). `Aliasing.amxd` is renamed to `Aliasing A.amxd`; `Aliasing B.amxd` is gone, its layout is the
  Rungler's. **Sets made with 0.3.0-beta.1 do not find the renamed devices by themselves.**
- **Rungler** (Aliasing Rungler): per voice an 8-step shift register clocked by one pointer and fed by
  the other; its last three steps are a stepped mod source of 8 levels. Controls: Clock (Write | Read),
  Divide (÷1 … ÷4096), Change (how much new data comes in; fully right a loop of 8 steps, fully left of
  16), Reset (Off | Note | Sync).
- **Retrig / Reset in sync with an interval:** the choice "Bar" is now "Sync", with *Interval* (a note
  value) × *Mult* (1 … 32), for the LFOs' Retrig and the Rungler's Reset; the two controls show only on
  Sync. The default, 1 bar × 1, is the old "Bar".
- **Mod targets:** *Output* is renamed *Level* (the parameter names change: `… > Level`); it always
  acted per voice, before the limiter. Aliasing Rungler has six more: Transpose, Sync Rate, LFO Rate,
  Rungler Change, Rungler Divide, Offset. Its target menu follows the signal flow: write, read, both
  pointers, the window, tone, the modulators, Level last.
- **Removed: the Write Gate target** (both devices). A voice writes in Write and Clean, never in Freeze.
  **Sets and presets of 0.3.0-beta.1 that use a `… > Write Gate` depth lose it.** Its row in Aliasing
  Anti's matrix now holds **Offset** (after Size), so Anti can move the window too.
- **Read Spread reaches 96 semitones** (was 6), on an exponential dial that stays fine near 0, for
  extreme ratios between the five read voices. The middle voice keeps Read Pitch. Sets saved with the old
  range may recall a different Spread (not yet checked).
- **Matrix depths of a target that does nothing at the moment are greyed** like its control (Write Pitch
  in Anti and Write Sym in Freeze / Clean, Transpose, Sync Rate, Band Center, Res Freq).
- Fixed: **a value changed on a greyed control (or matrix cell) had no effect** once the control became
  active again; it had to be changed once more. Now the value set while greyed takes effect.
- Fixed: **Sync now did nothing** (since v0.3). It restarts both pointers of every voice again.
- **Offset:** the Size window can be moved through the table row and wraps around its end. A new
  automatable parameter in both devices, shown as a field at the top left of the display ("TABLE @
  0 %"); the strip at the bottom of the display and Cmd-drag in the display move it too, a double-click
  on the strip sets 0.
- **Freeze and Clean grey out what does nothing:** Shape and Sym in both devices; in Aliasing Anti also
  the write pitch (Hz | Sync, Pitch, Fine, Rate, × and ÷). In Aliasing Rungler these stay active: the
  write pointer clocks or feeds the Rungler in every state.
- **A dropped sample shows its file name** at the start of the display's header, also after the Set is
  reopened, until the voices write again (Write or Clean) or you draw into the table.
- Fixed: a recalled table was flagged for the DSP on the wrong buffer channel once the display data
  grew by a channel (found by the tests before any release).
- The Max console stays quiet: the "ready", "dropped", "mod targets" and "clear target" lines are gone;
  only real errors are posted.
- Known behaviour of Live's dials and number boxes: a plain drag moves stepped controls such as
  Transpose or Rungler Change by about two steps, so a value (or the centre) may be skipped. **Shift-drag**
  moves one step at a time, a **double-click** sets the default.
- Checked in Live on silent takes (load, console, parameters, Rungler, Sync reset, the new targets).
  Not yet listened to in this form; the Offset gestures are checked in tests only.
- **Resync restarts Hz pointers too.** With Resync at 1, 2, 4 or 8 bars both pointers restart at the
  transport start and on every Nth bar, in Hz and in Sync mode; until now only pointers in Sync mode
  did, so the switch did nothing on a free-running patch. Resync Off is unchanged (Hz pointers ignore
  the transport, synced ones restart once at its start). A Set saved with Resync on and a Hz pointer
  sounds different now. Checked offline; not yet listened to.
- **Info texts on the face** (Live's Info View, Max's clue window): every control shows its text under
  its long name as the title. The texts of 0.3.0-beta.1 had reached only `parameter_info` (and the
  README); the faces still showed older wordings, and four objects showed nothing.
- **Device description:** what the instrument does and which controls it has, as the info text of the
  title lines "Aliasing v0.3b / after D. Pank" on the Global page, and in the patcher's description; one
  text per face. (The device's title bar and empty areas keep Live's own "The Aliasing Instrument": a
  device cannot set that text.)
- Labels show the text of their control; section titles (Write, Read, LFO 1/2, Env Follower, Mod, Tune,
  Output), the mod matrix headers (what a source sends, what ±100 % does to a target), the meters and
  the table display (drawing, sample drop, Line / 2D, tone curve) have texts of their own.
- Live never shows the info text of a panel or a comment (measured, `test/probe-info/`), so each label's
  text sits on an invisible hover zone (`ubutton`) in front of it. 34 new boxes in A, 18 in B; no
  parameter, cord or rect changed.
- Checked in Live: the controls' texts. Not yet checked: the label zones, the meters and the display.

## 0.3.0-beta.1 — 2026-11-26

First public beta (GitHub pre-release, tag `aliasing-v0.3.0-beta.1`). Tested in Live 12.4.16 on macOS
with Live's bundled Max 9.1.5 and with Max 9.2.1; not yet verified: a Set saved with a dropped or
drawn table and reopened, a frozen copy loaded with this repository out of reach, Windows. Two faces of the same instrument, released side by side so testers can say which
one should stay for 1.0:

- **Aliasing A** (`Aliasing.amxd`, 918 px): hybrid face, the whole 8 × 9 mod matrix on its page.
- **Aliasing B** (`Aliasing B.amxd`, 800 px): larger table display with side pages, the modulation of
  one target at a time in a strip (targets in use are marked with a dot, Clear resets one target).

Both share the DSP (`aliasing.gendsp`) and the parameters:

- 5 voices, each writes the phase of its read pointer into a 1024-cell table at the write pointer and
  reads it back; write and read run at different speeds (Pitch −64 … +130 st, Fine in 0.001 st, or
  tempo sync with × N ÷ D and a global Sync Rate).
- Write shapes Ramp, Tri, Pulsar, Spike, Noise with a shape parameter; write state Freeze | Write | Clean;
  read shapes Ramp and Tri; Size, Read Spread, Transpose, Resync, Ramp anti-aliasing.
- Modulation: LFO 1, LFO 2, envelope follower, velocity, mod wheel, the voice itself, its neighbour and
  its read oscillator onto 9 targets.
- Tone: Drive, Band (center, width), Resonator; color limiter (gain, saturation, color, release,
  ceiling), 5 Hz DC blocker and a safety clip at the end.
- Table display (line or 2D view) that can be drawn into.
- **Sample drop:** an audio file dropped onto the table display becomes the table of all five voices,
  **FIT** (whole file, up to 10 min, band-limited resampling) or **1:1** (first 1024 samples); the
  drop switches the write state to Freeze.
- Freeze-ready: the device project lists every runtime file, so a frozen copy carries them all.
