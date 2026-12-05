# TODO — Stringline

Start here for work on this device. The workbench's own items are in the root [`TODO.md`](../../TODO.md). Status first, then
the test list, then open checks in Max/Live, then ideas, then the done log. Evidence markers as in `AGENTS.md`.

The open checks carry the numbers 27 to 47. They count on across all TODO files.

## Status (2026-12-03)

- **Built, offline only:** engine, scripts, device file, checks, nine presets, README. `tools/check.sh stringline` passes.
- **Nothing has run in Max or Live.**
- **Next:** the test list below (user).

## Test list: first time in Live

**Before:** put a limiter after the device. Turn the monitors down. Empty Set, tempo 112.

| # | Do | Listen / look for | Report if not |
|---|---|---|---|
| 1 | Drag `devices/stringline/Stringline.amxd` onto a MIDI track. Open the Max console (or read it later in `MaxPlugLib.log`). | The face appears: train lines, letters A B C D. No red lines in the console. | the first red line; a screenshot; which Max version |
| 2 | Start Live. | Main Line in D Dorian. Never two *starts* at the same time; notes overlap, and about a fifth of the steps is silent. A line moves through the picture. No clicks. | silence? clicks? picture stands? |
| 3 | Loop 16 bars, then 4 bars, then 1 bar. Let each run three times. | 16 bars: no gap, no double note. 4 and 1 bars: long notes end at the loop point, the next note comes in time. Perhaps a very short tick just before it. | which loop, what you heard |
| 4 | Press the big Hold for one bar, let go. Then a very short tap. | The train waits from its next departure: at once, or up to 3 beats later. Late trains are orange. Back on plan within 2 to 3 bars. The short tap may change little. | how long until it heals; anything that hangs |
| 5 | Put the mouse on the pads under the picture, then press them. | Thin orange lines before, about the same after. The preview assumes a hold of 8 steps. | a pad that does nothing |
| 6 | Change the tempo while it plays; stop; start in the middle of a bar. | The steps follow. Silence after stop. | stuck notes |
| 7 | Drag a line, a bar, a station name; draw a new line; double-click a line, a train number, a station name. | The picture follows the mouse; grey lines show what was before. After a double-click nothing moves with the free mouse. | which gesture does not work |
| 8 | Undo (Cmd-Z) after step 7, several times. | One step back per gesture. | what Undo did |
| 9 | Click the name at the top left, choose *Freight*, then a scale, then *Live*. | Line, sound and scale change. Live's own scale is followed. | what did not change |
| 10 | Save the Set, close it, open it again. | Your changed line is there. | what is different |
| 11 | Hold a chord (notes above C0). Then hold C-2 to A-2. | The chord becomes the notes of the stations. The low keys hold trains. | nothing happens |
| 12 | Switch Live's theme to light and back; zoom 100 % and 200 %. | All readable, lines sharp. | a screenshot |
| 13 | Read Live's processor meter: stopped, playing, with the device window open and closed. | Expected: 1 to 3 % for the sound. The picture's cost is unknown. | the four numbers |

Saving in the Max editor: move the mouse off the face first (else a hover text is saved as its info text).

Then click `diag` in the patching view (Max editor) while it plays, and send me that console line.

## Open checks in Max and Live

- [ ] **27** It loads without red lines in the console, in Max 9.1.5 and 9.2.1. The gen~ code compiles with audio on.
- [ ] **28** gen~ finds its three buffers by the attributes `@slplan ---slplan ...`, and v8's `Buffer` finds the same names.
      The script looks for them ten times a second until they are there.
- [ ] **29** Time: is `plugsync~` outlet 6 at most one vector late? What comes at a loop jump, at a tempo automation, and at a
      start in the middle of a bar? Loops of 1, 4 and 16 bars.
- [ ] **30** The v8 poll every 10 ms: how late does it get with a heavy Set, with the Max editor open, while a window is dragged?
      `diag` shows pages, lines and lost steps.
- [ ] **31** Order at load: values, then the stored line, then `ready`. Does the State dict come back, also in a copied device,
      a duplicated track and a saved preset? Does an empty dict send a message when a preset is loaded?
- [ ] **32** Undo: one step per gesture? Does Undo send the old dict? How many steps does a pick on the text page make (Freight from
      a fresh device: 8 parameters)?
- [ ] **33** Line, Scale and Root from Push and automation; Hold as automation and mapped to a key.
- [ ] **34** Live's scale: do `scale_intervals` and `root_note` arrive at load, and when the scale changes? With scale awareness off?
- [ ] **35** Two devices in one Set: each has its own buffers and its own line.
- [ ] **36** Mouse: a press and a release outside the face; the double click; Cmd and Shift; hover when another window is in front.
- [ ] **37** Info View shows the text of what is under the mouse (set by the script at run time), else the fixed text.
- [ ] **38** The text column: names and values drawn right, dots for automation and mapping visible, Steps and Grid can be dragged and typed
      although they draw nothing.
- [ ] **39** Light and dark theme, a theme change while the device is open, zoom 100 % and 200 %.
- [ ] **40** Processor load: gen~ (expected 1 to 3 %), v8, the picture. One picture: about 39 texts, 117 rectangles, 26 lines, about 25
      pictures a second. If the picture costs too much: `FRAME_MS = 66` in `stringline_face.ts` (15 a second).
- [ ] **41** Sound by ear against the prototype: attack, release without clicks, loudness with all eight trains held.
- [ ] **42** Presets: a template saved by Live from the frozen device, then `tools/m4l_presets.py make`. Does a generated preset load the
      factory line over an edited one?
- [ ] **43** Freeze on stock Live (Max 9.1.5), loaded on a machine path without this folder.
- [ ] **44** Mouse messages: in which order do `onclick`, `ondrag` with button 0 and `ondblclick` come? Does a release ever get lost? Does
      `onidle` come while a button is down? (docs/build-notes.md S27)
- [ ] **45** Loops that are not a whole cycle: can the short tick before the first note be heard (S33)? If yes: ask Live for the loop end
      and leave out the step there.
- [ ] **46** A key mapped to Hold: does it let go when the key is released? Hold, Line, Scale, Root, Steps and Grid are lists of names, so
      Live's LFO cannot move them (measured on automata).
- [ ] **47** The first note after Start: is it ever missing? gen~ accepts "playing" up to 2 vectors late, as tg and automata.

## Ideas and known points

- [ ] No output level control yet; the user decides. Levels: rms -14 to -18 dBFS, peaks 0.50 to 0.74, nothing clips (measured in the rig).
- [ ] Only for development: after a change of the script while the device is open, the face is dead until the device is loaded again (a hot
      reload loses `buffers` and `ready`).
- [ ] A double-click on the line's name opens the page and closes it again at once.
- [ ] Bar numbers and bar lines assume 4/4.
- [ ] The prototype (`devices/hocket/proto/stringline/`) still has three faults that are fixed here: a double-click on a train number also
      switches it; a letter clicked while stopped; bar numbers of short parts.

- [ ] A double-click on a line that started in the part before switches the train off in the part that is looked at, so nothing may
      happen. The prototype does the same.
- [ ] Pad presses cannot be recorded as automation (docs/build-notes.md S15). If that is missed: a switch, or an own recording.
- [ ] Only one edited line is kept (S25).
- [ ] Screenshots from Live for the README.

## Done

- 2026-12-03: review (docs/handoffs/hocket-overnight/review-stringline.md): H1 to H3, M1 to M6, M8, M9, L1 to L4, L8 worked in; M7, L5, L6, L7, L9
  are notes or open checks above.
- 2026-12-03: first version, offline (docs/build-notes.md, "Progress").
