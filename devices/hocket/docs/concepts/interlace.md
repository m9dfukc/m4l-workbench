# Interlace: six plaited threads

Markers: [code] read from the code, [measured] counted or measured by a test or script, [hypothesis] not tested, [open] the user must check.
Nothing here has been heard. All sound claims come from levels and spectra.

## The idea in three sentences

Six threads run from left to right and cross each other; a crossing is called a **knot**.
At a knot the thread on top starts to sing and the thread below goes silent.
The place of the knot sets the time and the note. The thread on top sets the tone colour (and the octave, if Range is above 0).

## The rule, and why it always holds

- There are six rows, numbered 0 (low) to 5 (high). Each row holds one thread. A knot swaps two neighbouring threads.
- **The thread that comes from the even row goes on top.** That is the whole rule.
- Two neighbouring rows are always one even and one odd. So exactly one thread is on top: exactly one sings.
- A knot moves a thread by one row: from even to odd, or from odd to even. So every thread goes over, under, over, under.
- Between two of its notes a thread must dive under another thread, and that other thread sings at that moment.
  So **no thread ever sings two notes in a row**. (This holds with all threads in. When a thread is lifted out, its notes become rests, and a neighbour may then sing twice.)
- At most three threads sing at once, because only the three odd rows can sing.
- Time does not matter for the rule. Knots can sit anywhere, so the cloth can be as empty as you like.
- All this is tested on 400 random cloths and 2000 random edits, with turned sides and pattern B [measured: `interlace.test.ts`, 34 tests pass].

## How you play it

| Gesture | What changes in the music |
|---|---|
| Click between two threads (the mark shows X) | Ties a knot: a new note at this time and height. Nothing else is untied |
| Click a knot (the mark shows =) | Unties it: the note is gone |
| Click a thread | Keeps it marked until the mouse leaves the cloth. All others turn grey. Sound stays the same |
| Click empty paper | Frees a marked thread |
| Drag a knot sideways | Moves the note in time |
| Drag a thread up or down across others | Pulls it along your path. Each thread it crosses makes a note. The pulled thread and the crossed threads take turns |
| Shift-drag | Moves the whole cloth in time |
| Click a thread end (left edge) | Lifts the thread out: its notes become rests. The rests travel, because the threads change rows |
| Drag a thread end | Exchanges two threads everywhere: who sings changes, the notes stay |
| Drag a note name | Tunes one gap on the scale |
| Click a big letter | Look at that loop of the form. Click it again while playing: follow the song. Dragging does nothing |
| Click + | Adds a loop |
| Row below the settings | Changes the loop you look at: A or B, side, shift, and x to delete it |

**You can foresee an edit.** A new knot keeps the time and the note name of all others. It can end the note before it sooner, and it changes
who sings later on. At Range 0 only the tone colour changes then. [measured: test "an edit is local"]

## Music

- **Time:** a loop has 12 to 32 steps. The last step is always empty, so any loop can follow any other.
- **Room:** two knots that share a row need two steps between them. This keeps the cloth thin.
- **Pitch:** five gaps, five scale notes, free to tune. Held MIDI notes replace them.
- **Height is pitch:** at Range 0 (the default) a higher knot is a higher note, in all presets [measured: test]. Range 1 to 3 adds octaves by thread.
- **One voice (default On):** each note ends when the next one starts. Two knots on the same step still sound together.
- **Ring:** the longest a note may last, in steps. Longer gaps than that become rests. A thread always stops when it dives.
- **Real handover:** at a knot the thread below was still singing. This works when the next knot touches the row of the singer.
  A chain of such knots stays on one row and has only two notes. So a tune with more notes needs jumps, and 100 % is not possible.
- **Accent:** a long rest before a note makes it louder.
- **Form:** up to four loops, pattern A or B, each with a side and a shift. After 16 to 64 bars all threads are home.
- **Sides:** backwards keeps the real handovers. Upside down (also in "Both") breaks them, because odd and even rows change places: 0 to 29 % are left [measured].

## Sound

- Six voices, 12 partials each, no feedback, no drone. Neighbouring threads have opposite sets of partials, so a handover changes the colour.
- A note starts bright and turns darker. It keeps 55 % of its level until it ends, so the old thread is still heard when the next one starts.
- Thick threads: warm and in the middle. Thin threads: short and wide. Low notes get more level, and each thread has a fixed trim.
- A soft clip rounds rare peaks. It works far below its limit, so it adds almost nothing.

## The face (720 x 169 px, family rules)

Text rows are 16 px high. One step is 14 px wide (32 steps). Rows of threads are 28 px apart.

| Element | Rect | Meaning |
|---|---|---|
| Note names | 4, 4, 16 x 160 | One per gap, beside the paper |
| Paper | 20, 4, 568 x 160 | Solid = sings, outline = rests |
| Thread | 17 to 3 px wide | Width = tone colour (and octave, if Range is above 0). Lifted out: 1-px line |
| Numbers | both ends | Which thread. The right numbers are the left ones of the next loop |
| Grey part | 510 to 588 | What comes next: the start of the next loop |
| Line | moving | Now |
| Mark X or = | under the mouse | What a click would do |
| Big letters | 604, 4, four cells of 28 x 30 | The form. The letter is in the middle of its cell. Black cell = playing. Line = you look at it |
| Signs | below each letter | Arrow left = backwards, arrow down = upside down, number = shift |
| Tabs, 5 values, 1 row | 604, 36, 112 wide | Seven text rows. The last one changes the loop you look at |
| Small squares | below | Rounds of the form. After the last one every thread is home. Filled = playing |

Picks: the hero inverts with the theme, because ink = sound is the one meaning. No accent colour in the hero. No icons.
All vertices lie on whole pixels, or on 45-degree lines through pixel corners. Nothing is painted over: the lower thread ends at the knot and
the paper shows. So the threads are two filled paths (ink, then paper for the hollow parts) and need no clip.

Layouts tried (`build/hocket/interlace/studies/`): **A** flat 45-degree ribbons of six widths, outline while resting. **B** hairline while resting, thick
only while singing (clear, but the weave is lost). **C** smooth curves, equal widths, inner lines (reads as Celtic ornament). **D** all solid (best weave,
but the sound is invisible). A was chosen: it shows who sings, who is on top and how long, with one ink.

## Parameters

| Name | Range (default) | Meaning |
|---|---|---|
| Step | 1/4 to 1/32, triplets (1/16) | Length of a step |
| Steps | 12 to 32 (32) | Number of steps in a loop |
| Range | 0 to 3 oct (0) | Octaves between thickest and thinnest thread |
| Ring | 1, 2, 3, 4, 6, 8, 16 steps, Knot (4) | How long a note rings |
| One voice | Off, On (On) | Each note ends when the next one starts |
| Octave | -2 to 2 (0) | Moves all threads |
| Bright | 0 to 100 % (50 %) | Brightness and breath noise |
| Decay | 0.08 to 4 s (0.9 s) | Fade time of a held note |
| Accent | 0 to 100 % (30 %) | How much a long rest makes the next note louder |
| Level | -24 to 6 dB (0) | Output level |
| Thread 1 to 6 | Out, In (In) | Lifts a thread out |

All will be Live parameters. The drawing is stored as one list, 417 characters at most in the presets [measured].

## Sequencer version

The same cloth as a MIDI device: each thread is one synth. Six instruments, one per thread, play a hocket between them.
Note start, length and velocity are exact, the table of the next bars is computed in advance in v8 and played out from the grid in gen~.
The way to several synths (one small receiver device per track, not MIDI channels) is in `docs/research/notes/m4l-multi-out-midi-sequencer-2026-12-03.md`.

## CPU and GenExpr

- Logic: v8 fills a table of the whole period (8 to 24 loops in the presets) after each edit. It is cheap: 400 random cloths, built and checked, took 25 ms in Node [measured: first test].
- Sound: per voice one sin, one cos, 12 partials. Six voices. Each sample is fresh, no state grows [code].
- Rendered 212 to 247 times faster than real time in Node [measured: one run, not Max].
- Face: two filled paths for the threads plus dots, dashes and text; the cloth changes only on an edit or at a seam, so put it in one layer and the moving line in another.

## Measured

`measure.mjs`, 16 bars per preset, output before the frame's limiter. "Handover" = the old thread still sang at the knot (only threads that are in).
"Exact" = the new note starts when the old one ends. "Close" = jumps of at most 7 semitones.

| Preset | home (bars) | notes per bar | handover % | exact % | silent % | close % | pitches | level dB | crest dB | threads ± dB |
|---|---|---|---|---|---|---|---|---|---|---|
| default | 16 | 7.0 | 79 | 95 | 3 | 95 | 7 | -16.2 | 11.6 | 0.7 |
| ladder | 40 | 7.0 | 75 | 91 | 5 | 100 | 7 | -16.6 | 12.9 | 1.6 |
| twist | 48 | 6.4 | 76 | 91 | 4 | 98 | 9 | -16.2 | 12.4 | 0.6 |
| raft | 64 | 4.4 | 46 | 87 | 11 | 97 | 10 | -16.4 | 13.5 | 0.9 |
| loom | 16 | 5.4 | 59 | 71 | 22 | 92 | 7 | -15.7 | 13.6 | 0.6 |
| four | 20 | 8.0 | 69 | 100 | 0 | 100 | 7 | -16.6 | 12.3 | 1.2 |
| mill | 48 | 5.4 | 74 | 92 | 4 | 96 | 9 | -16.5 | 13.8 | 1.0 |
| seven | 35 | 4.9 | 59 | 66 | 24 | 90 | 7 | -16.5 | 13.3 | 0.4 |

No rule broken, two notes never overlap, pitch error at most 0.13 cents, limiter 0 dB. Loom and seven have one thread out.
Different bars of 16: 16 in every preset. By note name and rhythm alone: default 8, ladder 8, twist 6, raft 16, loom 15, four 4, mill 8, seven 16.
The threads' loudness uses a rough A-weighting. Aliasing of the soft clip (`alias.mjs`, the curve against 8 times oversampling, 0 to 18 kHz):
presets -153 dB or better, Octave +2 -95 dB, Octave +2 and Bright 100 % -80 dB, the same with One voice off and Range 3 -79 dB (worst).

## Decisions

| # | Decision | Reason |
|---|---|---|
| D1 | Row parity, not a choice per knot, decides who is on top | Then the rule cannot be broken, and knots may sit at any time. A checkerboard in time would have forced dense patterns |
| D2 | Pitch = height of the knot, not the row of the thread | With the rows, only three pitches would ever sound: singers always land on odd rows |
| D3 | Six threads, five gaps | Eight gives four voices at once and thin ribbons; six keeps to three voices at most and gives 28 px per row |
| D4 | Octave and colour belong to the thread, the note name to the place | So an edit keeps the melody and only moves the colour |
| D5 | Notes last until the next note, Ring or the dive | Strict hocket. The old rule (length from the rest before) let notes overlap |
| D6 | Two steps of room between knots that share a row | 45-degree ribbons need it, and it keeps the cloth thin |
| D7 | No walls | In a cloth with time running left to right a horizontal wall is just "no knot", and a vertical wall would turn time back. Clicking away a knot does the first, lifting a thread out does the second |
| D8 | Turning the cloth is part of the form | It keeps the rule. But only backwards keeps the handovers |
| D9 | The last step is the seam and stays empty | Any line can follow any line, also in short lines and turned lines |
| D10 | Graded widths instead of colours | Who sings is readable at a glance, also in black and white |
| D11 | Flat 45-degree ribbons, not curves | Curves drifted towards folklore. At 1x only 45 degrees has the same clean edge everywhere |
| D12 | Two pages of 5 values, big letters for the form | Seven text rows. Cut: Below, Hold, the four form rows |
| D13 | Triplets and short lines (Steps) are in | A fixed 32-step line could not give 3/4, 7/4 or triplet feel |
| D14 | Presets have gaps and a long form | 4.4 to 8 notes per bar, 0 to 24 % silence [measured] |
| D15 | Two patterns, A and B, in a form of four loops | The notes themselves change. All presets use A and B |
| D16 | Tie only where there is room; never untie a neighbour | Round 1 silently removed a knot. Now the mark shows what will happen, and where there is no room nothing happens |
| D17 | The step stays 14 px, the rest of the paper shows what comes next | At 16 px the long diagonals get small kinks |
| D18 | Low drive into the soft clip (0.8), loudness from plain gain | Aliasing stays at -79 dB or lower without oversampling, which would cost more CPU |
| D19 | "Below" is gone | With One voice the rest must be silent. It also saves six voices |
| D20 | Hover also greys the other threads and shows X or = | Exception to the family hover rule: without it nobody can follow a thread or foresee a click |

## Rejected

- Walls (D7). A mode where the user picks who is on top (the rule would break).
- Eight threads: four voices at once, 18 px per row, hard to hit.
- A full plait as a preset: 40 knots in 32 steps, a note on every second step in several voices at once. Nice to look at, too dense to follow [hypothesis].
- A column of small pictures of each loop: looked like noise (round 1). Now words, numbers and squares.

## Open questions

- [open] Does the long form sound like a development or like the same bar with other octaves? Only listening can tell.
- [open] Are six tone colours at the same octave enough to tell the threads apart? The music jury asks this too.
- [open] Does the picture stay crisp on a 2x display in Max?
- [open] CPU in Max.
- [open] Are the small targets (13 px) easy enough to hit?

## Round 2 (short)

The form column became words and squares, then in round 3 big letters. Two patterns, gaps of exactly 2.83 px, numbers at both ends, note names
beside the paper, scripted mouse tests. Clicks no longer remove a neighbouring knot. An old test had skipped turned sides by mistake; that is fixed.

## Round 3

| Request | Result |
|---|---|
| 1 Family rules | Done: 720 px, 16-px rows, 112-px column, big letters (type 22 px; a cell is 28 x 30 px, letter and signs together), 13-px targets. Seven text rows plus one row of squares. One exception: D20 |
| 2 Stuck highlight | Done: any setting or note name clears it, a click on empty paper too |
| 3 Words and crumbs | Done: Same, Upside down, Backwards, Both. One counter (squares). No thread piece was ever under 4 px; the crumbs were outline bits, now gone: 18 ticks in 40 dense cloths before, 0 after |
| 4 Height is pitch | Done: Range 0 is the default and in all presets. Price: the presets no longer use Range at all |
| 5 Real handover | Partly: 46 to 79 % of the knots are real handovers (8 to 49 % before, counted in a slightly different way), 66 to 100 % of notes end exactly when the next starts (the jury measured 15 % on average). "Below" is gone |
| 6 Raft, level, aliasing | Raft has 4.4 notes per bar but less silence (11 %, before 27 %). Level is 3.6 dB down on average (asked: 4). Worst aliasing -79 dB (jury: -44). Drive is low everywhere, so it needs no special rule for Octave +2 |

All patterns are new. A search program wrote them: it looks for handovers, varied notes and a mixed rhythm. I then read them as scores.
So the presets are not drawn by hand, and nobody has heard them.

**Last fix: the form letters.** The small signs used to sit between the letters and touch them. Now there are four equal cells. Each has its letter
in the middle and the signs in a row below. The black chip covers exactly one cell. Checked in both themes at 1x and 2x, also with the widest signs
in all four cells: nothing is more than 1 px off centre, and the signs stay at least 1 px inside their cell [measured: pixels of the screenshots].

**Mistakes found and fixed on the way**

- The search first cheated: it repeated one note to get many handovers.
- I thought that "Both" keeps the handovers. Measuring showed the opposite: only backwards does.
- My handover count also counted threads that are out. The corrected numbers are lower for loom and seven.
- A new test was named "aliasing" but did not measure it. It does now, and a drive ten times higher makes it fail.
- I broke six rules on purpose in a copy. Five were caught. The sixth (pieces under 4 px) can never happen in this cloth, so its test was empty; I replaced it.
