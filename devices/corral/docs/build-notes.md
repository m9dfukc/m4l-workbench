# Corral: build notes

Version 0.1.0, 2026-12-05. How the Max for Live device Corral is built, what was decided and why, and what nobody has tested yet.
The idea and the rule of the music: `devices/hocket/docs/concepts/corral.md`. The face: `devices/hocket/docs/concepts/corral-face.md`
(layout A, decisions U3 to U32). The prototype: `devices/hocket/proto/corral/` and `devices/hocket/proto/corral-face/`.
The plan of the build was decided with the user on 2026-12-05 (nine questions, "Q1" to "Q9" below).

**Markers.** [code] = read from our code or shown by our Node tests. [sourced] = from Max's manual pages or a research note.
[measured] = seen in Max or Live. [open] = only Live can show it; the number is the check in `../TODO.md`.
**Nothing here has run in Max or Live yet.** "Tested" always means a Node test on this computer [code]. The tests read the real
`corral.amxd` and play it in a small model of Max (`js/test/maxsim.ts`, from Riffle's). The model is ours and can be wrong about Max.

## 1. The device in one picture

```
corral.amxd (MIDI effect, 716 x 169)
  face: one v8ui (the prototype's drawing)          live.* boxes in front, see-through (automation, mapping, Push)
      |  edit <done> <json>, param <id> <v>              |  their values: p <id> <v>
      v                                                  v
  corral_main.js  -- compiles the loops with the prototype's core, writes the score --+     slow: may come late
      |  stores the pattern (dict ---crstate)                                         |
      |  reads Live's scale (root, steps, name, Scale Mode)                           v
      |                                                                  score: buffer~ ---crscore
  clock (metro / transport, 10 ticks) --> player (patch objects only) --> 15 voice slots --> noteout   fast: high priority
                                                                                      ^
  MIDI in: notes are taken (they will steer Keys); everything else passes --> midiout
```

## 2. Stage 1 (Q8) and what is not built yet

Built: the shell, the clock and player, the stored pattern, the face with all of the prototype's mouse gestures, the settings sheet,
Live's scale. **Not built yet:** Keys (Fence, Move, Step: held notes are swallowed and do nothing), the Port (Out = Ports is silent,
Group does nothing), presets and a scene list. The Keys parameter and Out say so in their Info texts.

## 3. Time

**B1. The clock is Riffle's (R1).** `metro @interval 10 ticks @quantize 10 ticks`, a tiny `delay` so that MIDI of the same moment
arrives first, `transport` for the position, rounded to 10 ticks; `plugsync~` notices start and stop. One sub-step of the core is
1/48 beat = 10 ticks, so every Rate (1/32T to 1/2, dotted and triplet), every Speed (x1/4 to x4, x1.5) and every Swing falls on
it [code: `table.test.ts` compares the score with the core's own step function, sub-step by sub-step]. Notes do not depend on
the tempo.

**B2. The script never plays a note.** v8 runs at low priority. `corral_main.js` only compiles and writes the score; patch objects
play it at the clock's priority. *Tested:* with the slow queue 40 clock pulses late the notes stay exact; `check_shell.py`
proves that the way from the clock to `noteout` needs no script.

**B3. The score.** `buffer~ ---crscore`, 9 channels, 32 + 2 x 65536 frames (`js/src/table_model.ts`).

| Frame | Channel 1 | Channel 2 | Channels 1 to 9 |
|---|---|---|---|
| 0 | the bank that plays (1 or 2) | | |
| 8 b (bank b) | number of layers | | |
| 8 b + 1 + l (layer l, 0 to 4) | its size in sub-steps | its first frame | |
| 32 + (b - 1) x 65536 + ... | | | one frame per sub-step of a layer: velocity Low, Mid, High (0 = none), pitch Low, Mid, High, length in ticks Low, Mid, High |

A layer is one loop (In turn: the form of all loops is one layer; Together: each loop is one, up to four, plus the keys' loop
later; hence five). Each layer plays its frame k mod size, k = song position / 10 ticks counted from the song's start, so a
loop is locked to Live's position, also after a jump. Velocity = round(vel x 127), 1 to 127; length = round(len x 480) ticks,
at least 10. A bank holds 65536 sub-steps for all layers together (341 bars of 4/4); a layer that does not fit is left out with
a line in the Max console.

*Two banks.* The script writes the bank that does not play, in pieces of 4096 frames, the header last, then changes frame 0: one
number, so the player never reads half a pattern. A rebuild comes 5 ms after a change and once per pass of the slow queue, so a
drag rebuilds once per picture, not per mouse event. Whether a rebuild can start writing a bank while the player still reads one
sub-step of it (Max's two threads on two cores) is Riffle's open question too [open: 104].

**B4. The player** (`p player`, patch objects only).

- *Which sub-steps:* a pulse up to 60 ticks after the last one plays every sub-step in between (`uzi`), so a late pulse loses
  nothing; it plays them at once, up to 60 ticks late. A jump (backwards, or more than 60 ticks ahead) ends every note first
  and plays only where it landed. Stop ends every note, and the next position counts as a jump. *Tested:* start in the middle,
  loop jump, a missed pulse, stop at every third sub-step of a beat (also between the pulse and the slow queue).
- *Fifteen voice slots,* slot 3 l + v for layer l and voice v (Low 0, Mid 1, High 2): Riffle's voice (R5). A slot holds one note
  and ends it itself: when its length is over (counted in song ticks), when its own next note starts, when another slot starts
  the same pitch (the player tells every slot each pitch first), and on a flush (stop, jump, Out to Ports, device off, device
  deleted).
- *The same pitch in two slots at one tick:* the player reads layer 4 first and layer 0 last, and in each layer High first and
  Low last, so the lowest slot keeps the note. The other slot's note-on and its note-off go out at the same moment
  [open: 102, does a synth click?]. *Tested:* scene "together" has such notes.

## 4. Parameters and the stored pattern

**B5. Parameters** (`js/src/device_model.ts` PARAMS, read by the generator through `scripts/params.ts`).

| Where | Parameters | Kind |
|---|---|---|
| Column, on the face | Play, One Voice, Hold, Speed | automatable |
| Voice table, on the face | Low, Mid, High: Voice, Octave, Rate, Length | automatable |
| Settings sheet, "Feel" | Swing, Turn | automatable; their boxes are hidden until the sheet opens |
| Settings sheet | Notes, Round, Keys, Out, Group, Accent | stored only: saved with the Set and presets, no automation lane, not on Push |

Live's values map to the core's: enum index = the core's index, Octave -2 to +2 = the core's offset, Accent 0 to 100 % = 0 to 1.
**Hold** is a Live parameter (Off, 1 to 4; Q5), not part of the pattern: a click on the face's Hold sets it, automation can
hold a loop, and a hold on a loop that is not there does nothing. Push banks: Corral (Play, Hold, Speed, Swing, Turn, One Voice),
Rates (three Rates, three Lengths), Voices (three Voices, three Octaves).

**B6. The stored pattern.** `dict ---crstate` is a parameter (Long Name "Pattern", Blob, stored only). It holds the loops as text
under the key `state`: `{"v": 1, "parts": [...]}` (fenced notes, start chord, move, mute, step functions; Q5). The face sends each
edit; the script stores it once per gesture, when the mouse is let go, so one gesture should be one step of Live's undo
[measured: t1, a click, a drag, an Alt-click]. At load the script restores it before its first rebuild; a `dictionary` message (undo, a preset) restores it again,
the script's own echo is ignored. **An empty store is the default pattern** (one loop, C and G): a new device starts with one,
and Live's undo back to before the first edit puts one back. Keeping the loops then would show a pattern that the Set does not
keep [measured: t1, Live 12.4.16 with Max 9.1.5, testlog/corral/2026-12-05.md "check 95"]. `decodeState` refuses anything
malformed (then the device keeps its pattern and says so in the console) and migrates older forms (nudges in 1/16 before the
prototype's round 7). *Tested:* every scene comes back as stored; a second device opened from the stored dict plays the same
notes; Live's undo (the dict gets the older value and sends its name) brings the older pattern back, and the empty value the
default one. *In Live (t1):* a click, a drag and an Alt-click on a Form number are one undo step each; undo, redo, delete and undo
of the device bring the right loops back; the saved Set holds them [measured: same log].

## 5. The face

**B7. One v8ui, the prototype's drawing, see-through boxes in front.** `corral_face.js` (v8ui, the whole device, 716 x 169) runs
the prototype's face code unchanged: `sheet_model.ts` (layout A), `grid_model.ts`, `kit_model.ts`, drawn on mgraphics through
`canvas_max.ts` (`MgCanvas`, a Canvas 2D subset). `face_model.ts` gives it a View filled by the device instead of a web page
(`DeviceView`) and the page's mouse dispatch (`Pointer`). Every parameter's `live.*` box lies in front of the face, on the cell
the face draws for it, with an empty painter (`corral_paint_glass.js`): it draws nothing but Live's automation dots. So Live's
automation, MIDI mapping, Push and Info View work on real boxes, and every value is drawn by the prototype's code.

*Deviation from Q3:* Q3 planned two v8ui (paper and column). One v8ui is simpler: one View, one picture, no state to keep in step
between two scripts; the boxes do not care which v8ui lies behind them.

The face redraws at most 25 times a second and only after a change (an edit, a value, the song position, which the shell sends
from `transport` 30 times a second). The copies of the prototype's modules are checked against the prototype by `sync.test.ts`
(import lines and one renamed type aside).

**B8. Clicks and the Info View.**

- *The boxes take their own clicks:* Play, One Voice, the three voice names (switches) and Octave, Rate, Length, Speed (drag).
  **Hold lets its clicks through** (`ignoreclick`): the face decides what a click holds (the loop on show) and sets Hold through
  the script and the shell (`param` -> `set` -> the box -> `p` back).
- *Only the face:* the paper (lattice, start chords, moves), the Form cells (show, mute with Shift, remove with Alt), the lanes and
  their step functions, the settings glyph and the sheet.
- *The settings* (U26): the face sends `menu 1` when the sheet opens; the shell shows the Swing and Turn boxes over the sheet's
  Feel column and an invisible `ubutton` over the column (x 588 to 716). A press on it tells the face `shut`: the sheet closes and
  the click does nothing else. `menu 0` hides them again.
- *Info View:* every box has its own text. Over the paper and the cells without a box the face sets the v8ui's own annotation to
  what is under the mouse (Q7, an experiment: does Live's Info View follow a change while the mouse stays on the box? [open: 100]).
- *Known gaps* [hypothesis]: where a box lies in front, the prototype's click-to-step and double-click-to-default do not reach the
  face, and the face gets no mouse movement there, so it draws no hover line; the boxes' own behaviour applies [open: 98].

## 6. Live

**B9. Live's scale** (Q6). The script observes `live_set` `root_note`, `scale_intervals`, `scale_name` and `scale_mode`, and reads
them together 15 ms after the last change. Scale Mode off = chromatic (and no orange mark on the key). If Live's values cannot be
read, Corral keeps D Minor and says so in the console. Notes = Chromatic in the settings overrides Live's scale. The scale of the
own track's clip comes later. *Tested:* a change while it plays is followed; Scale Mode off plays chromatic.

**B10. MIDI in.** `midiin` -> `midiparse @hires 2`: note messages are taken and never passed on (Keys will use them, U8); poly
pressure, CC, program change, aftertouch and pitch bend (14 bit) pass through `midiformat @hires 2` -> `midiout` on their own
channel. *Checked:* `check_shell.py`.

**B11. Out and Group** (Q1, Q2). Out = Track or Both: every note on Corral's own track (the only output in 0.1). Out = Ports: the
track is silent (a gate after the player; the change ends every sounding note). The Port comes in phase 2: Corral's core only, a
neutral bus name and a type tag (`pat corral <rev> ...`); Riffle's core joins it later. Group does nothing yet.

**B12. Files and the generator.** `scripts/bootstrap_shell.py` writes the whole shell from Live's MIDI effect template: clock,
player, slots, boxes, face, project list (every runtime file, so Freeze embeds them). It refuses to overwrite `corral.amxd`
without `--force`: once the user edits the shell in Max, the unfrozen `.amxd` is the source of truth. `scripts/check_shell.py`
holds every name, range, rect, cord rule and the load order as written-out expectations.

## 7. Tests

| File | What it shows |
|---|---|
| `js/test/sync.test.ts` | the copies equal the prototype |
| `js/test/table.test.ts` | the score read as the patch reads it = the core's notes, every scene, two cycles; bank switch; Out = Ports |
| `js/test/device_model.test.ts` | parameters, mapping, the stored pattern, Live's scale |
| `js/test/device.test.ts` | the real `corral.amxd` in the model of Max: every scene plays the core's notes on the tick and ends them; late script; jump; missed pulse; stop anywhere; off, Ports, delete; stored edits; Live's scale; the settings; the face sets Live's parameters |
| `js/test/face.test.ts` | every scene draws in both themes, stopped and playing; the mgraphics adapter; one store per gesture; Hold, settings, Info View |
| `scripts/check_shell.py` | the shell's structure (see its header) |

## 8. What only Live can show

The checks 91 to 104 in `../TODO.md`. The first ones decide whether the design holds: it loads without an error line (91), the
notes match the lanes (92), nothing hangs (93, 94), the pattern comes back and undo works (95).
