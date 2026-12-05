# Stringline: build notes

Built 2026-12-03, unattended, offline. Nothing here has run in Max or Live yet.
Markers: **[code]** = follows from our code or an offline test. **[measured]** = measured offline, the script is named.
**[open]** = only Max or Live can show it. **[hypothesis]** = a conclusion nobody tested.

The prototype is `devices/hocket/proto/stringline/`, the design is `devices/hocket/docs/concepts/stringline.md`.
The hand-over of notes to gen~ is described in `engine-interface.md`.

## Decisions

- **S1. One script runs logic and face.** `stringline_face.js` in one v8ui. It holds the plan, the running railway and
  the picture. Reason: everything shares one state, nothing has to be sent between scripts. Painting is wrapped in
  try/catch, so a fault in the picture cannot stop the notes. [code]
- **S2. gen~ owns time and holds.** gen~ counts steps from the song position and decides at each step which hold is on.
  v8 only follows gen~'s log. Reason: v8 runs in the slow thread and jitters; gen~ must take a hold at the next step. [code]
- **S3. Every hold is calculated before it happens.** For each of the next 4 steps v8 writes one page with 11 branches:
  one per value of Hold ("Hold takes this value at this step"). gen~ picks the branch. So a hold needs no answer
  from v8. [code]
- **S4. The plain timetable is always in a table of its own** (whole cycle, at most 256 steps). Without a hold the
  railway equals the plan, so gen~ can play on from it when v8 is late, after a loop jump, or at any start. [code]
- **S5. Notes are gates per step, not lengths.** Each step says which trains sound (8 bits) and which train arrives.
  A voice sounds when its bit is set and it sounded before or arrives now. So there are no note-offs that can get lost,
  and tempo changes need no correction. [code]
- **S6. Pitch lives in its own table** (one MIDI note per station row). A new chord, scale or root writes 8 numbers; no
  page has to be written again. It applies to the next arrivals; a sounding note keeps its pitch, as in the
  prototype. [code]
- **S7. A jump sounds at once.** After a loop jump or a click into the song gen~ plays the plain timetable at the new
  step. A hold that is still pressed is set again at the next step. The prototype kept holds across a jump; here the line
  is on plan after a jump. Reason: gen~ can do it without v8. [code]
- **S8. Written holds** (line Signal) are part of the pages. They come again in every round of the form A B C D (16 bars), at
  bars 5 and 13 (S31). After a jump they apply from the next page on. [code]
- **S9. The Line parameter** (9 factory lines) exists so that presets and Push can recall a scene. The edited line itself
  is kept in the Set as a blob parameter named State. Rule at load: when the blob belongs to the line the parameter
  shows, the blob wins, else the factory line is loaded. [code], restore order in Live [open]
- **S10. Scale and Root parameters.** Scale "Live" follows Live's scale; the other 19 entries are the prototype's scales
  with the Root parameter. The scenes carry their own scale, as in the prototype. [code]
- **S11. The name of the line sits in the top left cell of the picture** and opens a text page (Lines, Scales, Roots). The
  prototype had these in its test page, outside the face; a device needs them on the face. [code]
- **S12. Hold keys.** MIDI notes 0 to 9 (C-2 to A-2) act as momentary Hold: 0 = Next, 1 to 8 = train, 9 = All. They
  go through the script to gen~ (notein, v8ui, gen~), so they come with some jitter, but they touch no parameter and
  leave no undo entries. Notes from 24 up are the chord for the stations. An extension of the
  prototype, easy to take out. [code]
- **S13. Short taps count.** A tap that begins and ends inside one step still sets a hold for one step. [code]

- **S14. The seam of a loop.** When a jump lands on the same place of the cycle that would have come anyway (a loop of
  whole cycles), sounding trains go on. After any other jump, old notes end and only arrivals sound. A second landing
  within two signal vectors gives no second attack. [code]
- **S15. Pads and hold keys go from the script to gen~** (`holdkey`), not to the parameter Hold. Reason: a parameter that is set
  from inside floods Live's undo history. Price: pad presses are not recorded as automation; for that there is the
  parameter Hold (automation, Push, MIDI mapping). Pad and key win while they are down. [code]
- **S16. Line from outside loads only the trains.** Push, automation and presets bring the other values themselves. A pick on
  the face also sets sound, steps and scale, as the prototype's scenes do. It sends only values that differ (S29). [code]
- **S17. Steps and Grid are native boxes that draw nothing.** The face draws their row ("Steps 64 x 1/16"), the boxes in front
  of it take the mouse. The rows below are painted by `stringline_paint_row.js`. The painter has no hover state; the
  underline appears only with the focus. [code]
- **S18. Info text of the picture.** The script sets `annotation` of its own box while the mouse moves, so Live's Info
  View can say what is under the mouse. Whether Live shows it is [open]; the fixed text is there in any case.
- **S19. The line in the Set** is a list of whole numbers in a dict with Parameter Mode on (the pattern of aliasing and
  automata). It is written once at the end of a gesture, and only when something changed. An empty dict means: the
  factory line (fresh device, factory preset, Undo to the start). [code]
- **S20. Small differences of the engine to dsp.ts.** Silent voices calculate no sines. The pan of a train is a constant.
  Tone and Strike glide over 10 ms. A few History values start at their end value. The renders stay within
  4.1e-8 of dsp.ts. [measured: `js/test/audio.test.ts`]
- **S21. Double clicks are found by time** (320 ms, 4 px), as in the prototype's page. Max's own double-click message counts
  only when no click came before it. [code], what Max sends [open]
- **S22. Theme.** The script reads the brightness of `live_control_fg` and takes the dark or the light set of the family.
  Around the picture the device background stays Live's. [code]
- **S23. The text column is native where it can be**: One Voice, Hold For, Tone, Strike, Decay, Steps and Grid are live.* boxes, so
  automation, mapping and typing numbers work as in every device. The big Hold pads and the form letters belong to the
  v8ui. [code]
- **S24. Presets: nine, one per line.** They hold only parameters; the State dict of the template is empty, so the factory
  line comes. Live files (.adv) need a template that Live saves once from the frozen device. [open]
- **S25. The edited line stays with its number.** Line 0, edit, Line 3, back to Line 0: the edit is back. Only one edited line is
  kept: the one that was changed last. A pick of a line on the face loads its factory state; when the Set holds changes
  of just that line, they are replaced in the Set too. [code: `device.test.ts`]
- **S26. A wrapped line and the double click (known, as in the prototype).** Double-click on a line that started in the part
  before switches the train off in the part that is looked at, so nothing may happen ("nothing moves").


### After the review (docs/handoffs/hocket-overnight/review-stringline.md, 2026-12-03)

- **S27. A mouse that cannot stay pressed (H1).** Nobody knows in which order Max sends its double-click message. So `ondblclick` only
  counts when exactly one press came before it, and it is press and release in one. When the mouse moves without a button, a
  gesture that is still open ends (`onidle`). [code: `device.test.ts`, five orders of messages], Max's order [open: check 44]
- **S28. A double-click on a train number switches nothing (H3).** The first click switches the train, the second one switches it back
  and selects it. In between it is switched for as long as the double-click takes, and Live may keep two undo steps. [code]
- **S29. Fewer undo steps (M1).** A pick sends only the boxes that differ; Tone, Strike and Decay also go to the script, so it
  knows them. The line is written into the Set only when the Set holds changes of that very line. When Live gives back
  a dict of another line than the Line parameter shows, the script only remembers it; the parameter loads it when it
  comes. So face and parameter always say the same. [code: both orders of Undo], Live's order [open: check 32]
- **S30. A late copy of our own line is ignored (M8).** The script compares with what it stored last, not with what it has now, so a drag
  that runs meanwhile stays. [code]
- **S31. Written holds repeat with the form, not with the timetable (M6; coordinator's decision).** Signal's holds are 132 steps apart, its
  timetable repeats after 128. So the round is the form A B C D: 256 steps, 16 bars. The prototype plays them once. [code]
- **S32. The first sound (M4; coordinator's decision).** The defaults are Scale = Dorian and Root = D, so a fresh device plays Main
  Line as it was made. Live stays a choice in the Scale menu. [code]
- **S33. One step too many at the loop point (H2).** See `engine-interface.md`. The reviewer's fix, with two changes. The smoothed strike (channel
  12) is not set to 0 but follows its source with 0.35 ms, so there is no new click. The wrong note's gate closes with
  1.4 ms instead of 16 ms (new channel 24). Checked again, and a second fault was found: when the step after the loop end
  has **the same note** as the loop start, the first note of the loop was cut off (Freight and Call, 4 bars). It stays
  on now. [code: `protocol.test.ts`]

  The wrong note alone, first 100 ms, rms of both sides, loudest of six passes; 48 kHz, vectors of 64, the tempo of the line
  [measured: `node devices/stringline/js/test/loop_level.ts`, 2026-12-03]. "Late" = song position one vector late:

  | Line, loop | before | now | late, before | late, now | music |
  |---|---|---|---|---|---|
  | Rush, 4 bars | -31.3 dB | -39.5 dB | -27.2 dB | -32.7 dB | -16.6 dB |
  | Express, 2 bars | -31.0 dB | -39.3 dB | -27.3 dB | -32.3 dB | -17.1 dB |
  | Main Line, 1 bar | -31.4 dB | -39.1 dB | -27.8 dB | -33.5 dB | -14.6 dB |
  | Sunday, 2 bars | -31.8 dB | -39.3 dB | -28.1 dB | -34.0 dB | -18.8 dB |
  | Signal, 1 bar | same train, struck again | same | same | same | -16.3 dB |
  | Freight, 4 bars | same note, **cut off after 16 ms** | same note, goes on | cut off | goes on | -16.6 dB |
  | Call, 4 bars | same note, **cut off after 16 ms** | same note, goes on | cut off | goes on | -17.2 dB |
  | Main Line, 4 and 16 bars | none | none | none | none | -15.6 dB |

  The numbers are not the reviewer's: this measure hears only the train of the wrong step. His Freight (-15.3 dB) was the
  same note as the right one; his Signal (-20.8 dB) was the same train struck again. What is left (peak up to 0.23, late 0.36)
  is the first 1 to 3 ms, before gen~ knows of the jump.
- **S34. Bar numbers (L1).** A part that begins inside a bar shows bar.beat ("1.3"). Four beats in a bar are assumed. [code]
- **S35. The fixed info text of the face is checked (L4).** `check_shell.py` wants exactly this text, so a hover text that was saved by accident
  is found. [code]
- **The same faults in the prototype** (`devices/hocket/proto/stringline/`, not changed): H3 (a double-click on a train number also
  switches it, `face.ts:383`) and M5 (a letter clicked while stopped, `face.ts`: `ui.follow = d === play`), and L1 (bar numbers).

## CPU

- **gen~** [measured: `test/host/run_cpu.sh`, the engine text translated to C++, clang -O2, one core of this Mac, 48 kHz]:
  stopped 0.6 %, four trains 1.2 %, all eight trains sounding 1.7 %, eight trains at 200 BPM and 1/32 with the longest
  decay 2.1 %. At 96 kHz 3.4 %. Max compiles the text itself, so this is an order of magnitude: expect about 1 to 3 % in
  Live's meter for the sound. [hypothesis]
- Why it is small: eight voices, each five sines, two bar modes and a tick, no filters, no oversampling; a silent voice calculates
  no sines; the work at a step happens once per step.
- **v8**: a look every 10 ms (144 numbers), and per step one page: 704 numbers calculated (about 0.13 ms in Node) and written
  twice (invalid, then valid). At 120 BPM and 1/16 that is 8 pages a second, about 0.1 % of a core. [code]
- **Picture**: at most 30 a second while the song runs, none while nothing changes [code: `device.test.ts`]. How long one
  picture takes in Max is [open]; rectangles of one colour go out as one path.

## Where things are

| Part | Files |
|---|---|
| Engine | `gen/stringline.genexpr` -> `stringline.gendsp` |
| Dispatcher, unchanged from the prototype | `js/src/plan_model.ts`, `ops_model.ts`, `core_model.ts`, `graph_model.ts`, `scenes_model.ts` |
| Hand-over | `js/src/table_model.ts`, `docs/engine-interface.md` |
| Face | `js/src/face_model.ts`, `kit_model.ts`, `stringline_face.ts`, `stringline_paint_row.ts`, `paint_*.ts` |
| Shell | `scripts/bootstrap_shell.py` -> `Stringline.amxd`; checks `scripts/check_*.py` |
| Presets | `presets/` |
| Tests | `js/test/*.test.ts`; CPU `test/host/`; pictures `test/preview/` |

## Progress

- 2026-12-03: models ported and compared with the prototype; engine and hand-over written; `notes.test.ts` and
  `protocol.test.ts` pass with the engine code itself running in Node (`gen_interp.ts`, `rig.ts`).
- 2026-12-03: sound compared with `dsp.ts` (largest difference 4.1e-8 in six renders) [measured]. Face ported; preview
  page and pixel comparison with the prototype in `test/preview/`.
- 2026-12-03: shell, checks, nine presets; `device.test.ts` runs the whole script with stand-ins for Max's objects (every gesture,
  loading, undo, presets). It found and fixed three faults: buffers that appear late were never written; a click that
  changed nothing was stored; going back to an edited line lost the edit. CPU measured.
- 2026-12-03: README, TODO (test list, checks 27 to 43), CHANGELOG, `engine-interface.md`. `tools/check.sh stringline` passes: gencheck 9.1.5 and
  9.2.0 strict, Node tests, shell, presets, README tables. **Next: the test list in `TODO.md`, by the user, in Live.**
- 2026-12-03: review worked in (S27 to S35). `tools/check.sh stringline` passes, 55 Node tests.
