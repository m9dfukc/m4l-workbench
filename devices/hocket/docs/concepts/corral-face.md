# Corral: the face, laid out again (2026-12-04)

The user played round 5 and said: the menu and the settings are full, the grid is wild (things not aligned, wrong
padding, overflow), and the lanes cannot be navigated because they jump between zoom levels. This document measures the
old face, gives Corral a layout system, solves the lanes and shows three variants built on the real core.

Markers: [measured] = a script's output, named in the text. [code] = follows from the code. [hypothesis] = not tested.
[open] = the user must decide or check.

**State (2026-12-05):** Gemini judged the three variants; the user chose **A**. A was refined after that review
(section 8), after the user's first look (section 8.5), and after the user's five points of 2026-12-05 (section 9:
U25–U32). Sections 2, 3 and 5 describe the face as it is now. The lanes are a window (U30). Left on the prototype page:
the Form cells' body (outline decided, paper kept until the user lets it go).

**Not done yet:** nobody has used the face with a real mouse; the gestures are tested by script only.

## 0. Decision register

Every decision that shapes Corral's face or its way of playing, in one table (started 2026-12-05). **Every new picture is
checked against this table before it is shown.** U = the user, O = Claude, both numbered in the decision log
`devices/hocket/docs/overnight-2026-12-03.md` (U10–U24 were recorded only in `corral.md` and here before 2026-12-05);
C = Claude or a house rule, recorded here only. "Check" names what holds the decision: a test, a rule of the layout check
(section 5), or "eye" (looked at, no script).

| ID | Decision | Date, who | Implemented in | Check |
|---|---|---|---|---|
| U3 | No sound engine of our own: MIDI only | 12-04, user | the concept | — |
| U4 | Makes sense with one synth (Out = Track works alone) | 12-04, user | `core.ts` Out | gestures |
| U7 | Play: In turn (default) / Together (layers, polymeter) | 12-04, user | `core.ts`; the Play row | `corral.test.ts` "Together" |
| U8 | Keys: Fence (default) / Move / Step; played notes never pass | 12-04, user | `core.ts`; settings column Keys | `corral.test.ts` "Keys …" |
| U9 | Face variant A (calm: one column, one pair per row) | 12-04, user | `grid.ts` `A` | layout check |
| U10 | Follow Live's scale and root by default; Chromatic only by choice | 12-04, user | `lattice.ts` `tuningOf`; settings Notes | `corral.test.ts` scales |
| U11 | Rate and Length as two words; note length by dragging a note's right end; light lane grid | 12-04, user | `sheet.ts` table, lanes | gestures |
| U12 | Step functions: click = ratchet 2/3/4, drag up = accent, Alt-click = plain | 12-04, user | `sheet.ts` `mouse` | gestures |
| U13 | Accent audible: plain 0.6, accent 1.0; Accent amount in the settings | 12-04, user | `core.ts`; settings Feel | test "accent" |
| U14 | Timing: drag a note = 1/16, Shift-drag = 1/32; nudges stored in 1/32 (`n`) | 12-05, user | `core.ts` `nudge`; `sheet.ts` | `layout.test.mjs` 4, `corral.test.ts` |
| U15 | Rate and Length 1/32T … 1/2 with dotted and triplet values; Length also Full | 12-04/05, user | `rates.ts` | test "every Rate at every Speed" |
| U16 | Mute a loop: Shift-click its Form cell; remove: Alt-click (Cmd-Z undoes) | 12-04, user | `sheet.ts` `drawForm` | gestures |
| U17 | Speed ×¼ … ×4, ×1½ = triplets; on the face | 12-04, user | row "Speed" | test "Speed" |
| U18 | Round Bar / Beat / Free in the settings, with one line of help | 12-04, user | settings Round | layout check |
| U19 | Form cells with an outline (paper stays behind the page switch until the user lets it go) | 12-05, user | `sheet.ts` `drawForm` | eye; `layout.test.mjs` 3 |
| U20 | Overview quiet: two 1-px lines in the top of the ruler's row; a 4-px handle only on hover or drag; the whole row is its track | 12-05, user | `sheet.ts` `drawNavigator` | `layout.test.mjs` 2; rule `air` |
| U21 | Tonnetz 96 px high (y 4–100), full width and flush with the lanes (x 8–584), a slight symmetric cut at the sides, whole rows of notes top and bottom | 12-05, user | `grid.ts` `LAT`, `A.lat` | rule `crisp`; eye |
| U22 | Settings sheet exactly as tall as the Tonnetz (y 4–100) | 12-05, user | `grid.ts` `SHEET_H` | rule `air` |
| U23 | Ruler texts at least 2 px below the overview line | 12-05, user | `grid.ts` `NAV` | rule `air` |
| U24 | Lanes at one constant scale: 1/16 = 12 px | 12-04, user | `grid.ts` `TICK` | `layout.test.mjs` 2 |
| U25 | No scale toggle on the face (Live's icon looked out of place there); the key ("D Minor") stays a readout, Notes stays in the settings. Live gives a device no title-bar scale (research note `live-scale-title-bar-2026-12-05.md`) | 12-05, user | `sheet.ts` `drawKey` | eye |
| U26 | The settings close by "Close" alone in the sheet's top right corner, and by any click outside the sheet, which then does nothing else; the glyph still toggles, drawn as an icon only (no block, open or closed). No Esc. The last column has no title; its verb says "Clear all loops" | 12-05, user | `sheet.ts` `drawMenu`, `drawKey`, `draw` | `layout.test.mjs` 5; rule `sheet` |
| U27 | The start of a round can be found: the pointer on a chord of a loop darkens it and shows the start there in grey; on the start chord the start line grows to 4 px (the handle) and can be dragged along the loop. A reasoned exception to family rule 9 (section 7) | 12-05, user | `sheet.ts` `drawBands`, `mouse` | `layout.test.mjs` 5; state `start-hover` |
| U28 | Twin at the lattice's top and bottom: a click, a stroke or a move past the edge lands on the twin that fits (same chords, voices, pitches; 7-note scales two rows away at the same x, Chromatic three rows and 1½ edges aside); the pointer shows the band where it lands, with a dotted hairline to it. Loops are never cut | 12-05, user | `sheet.ts` `twinOf`, `fence`, `mouse`, `drawGhost` | `layout.test.mjs` 5; state `twin-hover` |
| U29 | The column 12 px beside the paper, right margin 4, the face 716 px wide | 12-05, user | `grid.ts` `A` | `layout.test.mjs` 5; `tokens.json` exception |
| U30 | Lanes: the window (pages at bar lines); the tape is gone from the prototype | 12-05, user | `sheet.ts` `shownOf` | `layout.test.mjs` 3 |
| U31 | One Voice back on the face, in the Play row: Play's state on the left (a click flips it), "One Voice" on the right, no chip: on = the value tone, off = the inactive tone. Swing and Turn stay in the settings (Feel) | 12-05, user | `grid.ts` `A.rows`; `sheet.ts` `playOneRow` | `layout.test.mjs` 5; state `one-on` |
| U32 | The voice table shows each voice's note as text (D3, B♭2), the note it sounds now; drag up or down = octave. Replaces the octave number | 12-05, user | `grid.ts` `noteText`; `sheet.ts` `drawTable` | `layout.test.mjs` 5 |
| U33 | Form shows its four places at all times: an empty place is a quiet block (light: the slot tone; dark: the panel tone, since the dark slot tone does not show on the device background), 1 px apart, no number; no hole at the top of the column (from an earlier round's look) | 12-05, user | `sheet.ts` `drawForm` | eye (`A-single-*`) |
| O30 | Settings hold what is set once and not played: Notes, Round, Keys, Out + Group, Accent, Clear all | 12-04, Claude, Out by the user | `grid.ts` `menu` | layout check `air`, `contrast` |
| C7 | Swing: odd 1/16 by the swing, odd 1/32 by half of it, triplets stay | 12-05, Claude | `core.ts` | tests "swing …" |
| C12 | Play (In turn / Together) and Hold stay on the face | 12-04, Claude after Gemini | `grid.ts` `A.rows` | — |
| C19 | One cue for "next": a square frame on the lattice; nothing else boxed | 12-04, Claude after Gemini | `sheet.ts` `drawNotes` | rule `next` |
| C20 | Orange only for the player's hand: Hold chip, a note moved by hand, held keys. Not for a gesture in progress (the start or a loop in the hand) | 12-04/05, Claude; house rule Q1 | `sheet.ts` | eye |
| C21 | One type size and weight (Ableton Sans Medium 9.5); Form numbers 19 px | house rule Q7 | `sheet.ts` `put` | rule `font` |
| C22 | Text family measures: 16-px module, 4-px quantum, 112-px column, 4-px frame margin | house rules | `grid.ts` | rules `grid`, `bounds` |

## 1. Audit of the round-5 face

Two tools. `audit_png.py` reads the rendered PNGs (`build/hocket/corral/r5-minor-light@{1,2}x.png`,
`r5-state-menu-light@{1,2}x.png`) and lists every word's ink box; output in
`build/hocket/corral-design/audit-png-current.txt`. `layout-check.mjs corral` records the draw calls of a frame in eleven
states; output in `build/hocket/corral-design/audit-layout-check-current.txt`: **419 broken rules** [measured].

### 1.1 Type

| Finding | Measured |
|---|---|
| Six type styles instead of one | 9.5 medium (25 texts), 9 medium (21), 9 bold (7), 8.5 bold (6), 7.5 medium (1), 22 medium (4), in state "play" |
| A stopgap seventh | "1/16T" and "1/16D" are set in 8 px so that they fit (round 6) |
| Bold | lattice notes, loop numbers, the strip's label, ratchet digits: the text family has one weight |

### 1.2 Lines that do not line up

All x and y in face pixels, 1× (the 2× picture gives the same values within 0.5 px).

| Finding | Measured |
|---|---|
| Four left edges in the column | 604 (labels), 614 (Form), 628 ("In turn"), 635 ("Note"); inside the rows more starts: 660, 662, 666, 672, 686, 700 |
| Two value lines | left-half values end at 654 to 656, right-half values at 716 |
| Halves of a row | 52 px, 6 px gap, 54 px: none is a multiple of 4 |
| Form ends 1 px early | the cells are 27 px with a 1-px gap, so the last one ends at 715; every value below ends at 716 |
| The settings glyph floats | ink 700 to 709 in a 24-px zone: 8 px to its left, 7 px to its right |
| Lanes sit off centre in the paper | paper 4 to 588, lanes 10 to 586: 6 px left, 2 px right [code: `SX`, `LANEW`] |
| Lattice off the module | vertices every 28 px, rows every 22 px; the row grid is 16 px |
| Baselines off the rows | the strip's texts at 113 (the row gives 111); the Form at 28; the menu's rows at 67, 82, 97, 112, 142, 157 |
| The menu has its own pitch | 15 px a row against the face's 16 px: only one of its seven rows (127) meets a face row |

### 1.3 Padding

| Finding | Measured |
|---|---|
| Chips | 2.5 px of padding left and right (block = text + 5 px): half pixels [code] |
| Menu panel | x 600 to 718: 4 px left of the column, 2 px into the face's right margin; the text starts 4 px inside, ends 2 px inside |
| Menu rows | choices 7 px apart ("Scale" ends 662, "Chromatic" starts 669); from a label to its first choice 11 px (Keys, Notes), 15 px (Out) or 18 px (Round): four rows, three distances |
| Voice table | from name to chip 10 px, from chip to Rate 3 px ("1/8D"), from Rate to Length 9 px ("1/16T", "1/16D") |

### 1.4 Overflow and collisions

| Finding | Measured |
|---|---|
| A sentence leaves the device | "No rest: loops drift against bars." ends at x 725.6; the face ends at 720 (Round = Free) |
| Two numbers on one spot | Together with Round Free: the loop numbers "2" and "3" in the strip overlap by 3.9 px |
| 8.5-px sentence | the same line is the only 8.5-px medium text of the face [code] |

### 1.5 The lanes

Five scales [code: `SPANS`]: a page is 1 beat, 2 beats, 1, 2 or 4 bars, always 576 px wide. So a 1/16 is 144, 72, 36, 18
or 9 px. The scale changes when a loop's round changes length, and between loops of one form. Nothing on the face says
which scale is on show but the small bar numbers. There is no way to move through a long round but a click on the label
(a hidden target), and no sign whether the lanes follow the song.

## 2. The layout system

One system for all three variants. The numbers are `grid.ts`; the check in section 5 holds every frame against them.

### 2.1 Measures

| Measure | Value | Rule |
|---|---|---|
| Face | A: 716 × 169 (U29); B, C: 720 × 169; margin 4 on every side | family rule 1; A's width, section 7 |
| Module | 16 px: one text row | every text stands on a row |
| Quantum | 4 px | every cell edge, gap and padding is a multiple of it |
| Rows | row r: top 4 + 16 r, baseline 11 below | ten rows, 0 to 9 |
| Type | Ableton Sans Medium 9.5, nothing else | hierarchy by tone and place. The Form's numbers are two rows high: 19 px (2 × 9.5) |
| Chip | a block 14 px high (row + 1), the text 4 px inside | "on", "now" or, in orange, "held" |
| Hover | a 1-px line 2 px under the baseline; on the lattice a chord of a loop darkens (U27) | family rule 9; section 7 |
| Gutter | A: 12 px between paper and column (U29); B: 16 px | A: the voice table is the lanes' heads; B: one module |
| Content edges | 4 px inside the paper: x 8 and x 584 (A) | every text and block on the paper starts or ends there. Only the lattice's own lines run to the paper's edge |

### 2.2 The paper, from top to bottom

| Band | y | Height | Holds |
|---|---|---|---|
| Lattice | 4 to 100 | 96 | the Tonnetz: five rows of notes on pixel rows 12, 32, 52, 72, 92 (20 px apart), a note every 24 px; 8 px of paper above the first and below the last row |
| Overview | 100 to 102 | 2 | a hint line in the top of the ruler's row: the whole form in pixel row 101, the window's line in row 100 |
| (air) | 102 to 104 | 2 | clear paper; the ruler's capitals start at y 104.1 |
| Ruler | row 6 (100 to 116) | 16 (12 below the overview and its air) | Live's bars, beats and 1/16; the loop that starts; "rest"; Follow. The voice table's head stands in the same row |
| Lanes | rows 7, 8, 9 (116 to 164) | 48 | High, Mid, Low, each level with its row of the voice table |
| Margin | 164 to 169 | 5 | section 7, point 1 |

The lattice is the hero of the face and has 96 of the picture's 160 px. The overview costs no height of its own: it
lies in the 4 px above the ruler's capitals and leaves 2 of them clear.

**The lattice has deliberate borders.** It begins and ends on a row of notes. It is as wide as the lanes: 24 triangles
from x 8 to x 584, with the lanes' 4 px of paper on each side. The top, middle and bottom rows end on a note exactly on
those edges. The two rows between them have their last note half an edge inside and end with half an edge; that is the
only cut, and it is the same on both sides. A triangle is 24 × 20 px; an equilateral one would be 24 × 20.8.
Notes can be shown and touched from x 32 to x 560, so a note's circle never leaves the paper.

A note in a lane is 7 px high, from the row's cap line to its baseline: as tall as a capital letter of the same row. An
accent is 3 px taller. The lanes hold notes and the now line, nothing else.

### 2.3 Time: one scale

**1 px = 1/48 beat, always.** That is Corral's own grid, so every note starts on a whole pixel at every Speed and Rate.

| Value | px | Value | px |
|---|---|---|---|
| 1/16T | 8 | 1/8D | 36 |
| 1/16 | 12 | 1/4 | 48 (a beat) |
| 1/8T | 16 | 1/4D | 72 |
| 1/16D | 18 | 1/2 | 96 |
| 1/8 | 24 | a bar | 192 |
| 1/4T | 32 | | |

The lattice shares the lanes' grid in A and C: its notes stand on the lanes' 1/16 lines (24 px = an 1/8).

### 2.4 Every element's box

Paper and column: A paper x 4 to 588, column x 600 to 712 (112), face 716 (U29); B paper x 4 to 588, column x 604 to
716, face 720. C: paper x 4 to 716.

| Element | A | B | C | Rule |
|---|---|---|---|---|
| Lanes, ruler, overview | x 8 to 584 (576 = 3 bars) | x 128 to 584 (456 = 2 bars and 1½ beats) | x 128 to 712 (584) | one shared left and right edge, 4 px inside the paper on the right |
| Lattice | x 8 to 584 (the lanes' edges), centre x 296 | the same | x 24 to 696, centre x 360 | the lines end on the same edge left and right; no frame |
| Form | x 600, 4 cells of 28 × 32, rows 0 and 1 | x 604 | x 604, on the paper | cells touch; an empty cell is not drawn. A and B: the cells have a body (section 8.2) |
| Key and settings glyph | row 2: key left at 600, glyph 704 to 712 | row 2: key at 604, glyph 708 to 716 | row 2: key right-aligned at 696, glyph 708 to 716 | the glyph is 8 px wide and ends on the row's right edge; open or closed it is drawn the same, an icon without a block (U26), the sheet is the cue |
| Column rows | row 3: Play's state left ("In turn") and "One Voice" right (U31); rows 4, 5: Hold, Speed | rows 3 to 8: Play, Hold, Speed, Swing, Turn, One Voice | none | one label (left edge) and one value (right edge) per row; A's row 3 holds two words that name themselves (section 7) |
| Voice table | in the column: name 600, Note right 644 (the note as text, U32), Rate right 676, Length right 712 | on the paper: name 8, note chip 32 to 56, Rate right 88, Length right 124 | as B | head in row 6, voices in rows 7 to 9 |
| Chord, keys' words | ruler's row, right-aligned 8 px before Follow | the same | the same | the chord's name ("Gm"), or what held keys do ("Keys step", "Keys move D to F", "Keys fence D F A", orange). The ruler's labels end 8 px before it. Nothing lies over the lattice |
| Settings sheet | x 4 to 588, rows 0 to 5; six columns of 76, gaps 24; text from 8 to 584; "Close" right-aligned at 584 in row 0 (U26) | the same | x 4 to 596; seven columns of 72, gaps 12 | a title in row 0, the choices below it; one rectangle (rule `sheet`) |

**Why the table has no note chip in A.** "High", a note chip, "1/16T" and "Length" do not fit 112 px with 4-px gaps: the
head needs 34 px for "Length" beside "Rate" [measured: text widths 19.5, 24, 26.9 and 29.3 px]. A first showed the octave
as a number; since U32 it shows the voice's note as plain text in the same 24 px ("B♭2" is about 19 px), which fits
without the chip's padding: about 5 px stay between "High" and its note [measured: `build/hocket/corral-design/A-play-*@1x.png`,
layout check 0 broken rules]. B and C put the table on the paper, 128 px wide, and keep the chip.

### 2.5 What is on screen, and what waits one click

Counted in state "play" (scene minor) [measured: the texts `layout-check.mjs` records]:

| | Round 5 | A | B | C |
|---|---|---|---|---|
| Controls on the face (Form, key, glyph, globals, 12 voice cells) | 21 | 18 | 21 | 15 |
| Words and values of those | 30 | 26 | 32 | 20 |
| Words about time (ruler, chord; round 5: the strip) | 3 | 9 | 8 | 9 |
| Pairs per row | two in three rows | one | one | one |
| In the settings | Notes, Round, Keys, Out, Group, Accent, Clear | those and Swing, Turn, One Voice | as round 5 | those and Play, Hold, Speed, Swing, Turn, One Voice |

The ruler adds words: bar numbers, the loops' names, Follow. They replace the strip's sentences and stand on the time
axis, so they are read as one line. New controls in every variant: the overview, the ruler, Follow.

Gone from every variant, with the reason:

- **The label strip's sentences** ("Loop 4 plays next: bar 4", "continues →", "end of round"). The lanes are a timeline
  now; what plays next is to the right.
- **The note chip's frame in the voice row, and the frame in the lane.** "Next" was marked three times. Now once: on the
  lattice. In the lanes, what comes next is what stands right of the now line.
- **The ratchet's digit.** A ratchet is 2, 3 or 4 parts; they can be counted. The digit needed a 7.5-px bold type.
- **Empty Form cells, bold type, the second and third type sizes.**

### 2.6 The settings

A sheet over the lattice, exactly as tall as the lattice's band: six rows, y 4 to 100, in Live's display colours. One column per subject, a title in row 0,
the choices one under the other. A choice is a whole row of its column (76 × 16 px), so the targets are large.

| Tone | Colour | Used for |
|---|---|---|
| Display colour | `#ffb532` | the chosen word of a choice (Scale, Bar, Fence, Both), nothing else |
| Value | `#c8cbd2` | the other words of a choice; plain values (50 %, Left, Off, A); the verbs "Clear all loops" and "Close" |
| Title | `#8e929b` | column titles, the labels of value rows, Round's one line of help ("Rest to the bar") |

[measured: rule `contrast` of the layout check: every text on the sheet has at least 4.5 : 1 against `#1f232c`; the
title tone has 5.0 : 1. The sheet has the same colours in the light and in the dark theme.]

Columns: Notes, Round, Keys, Out, Feel (Swing, Turn, Accent), and a last column without a title. The choices stand in rows
1 to 3; row 5, the last, holds what is not a choice: Round's line of help, Group, and "Clear all loops". The last column
holds that one verb, away from Notes, where a slip of the hand would hit it; its title went so that "Close" stands alone in
the sheet's top right corner (U26; with a title beside it, "Loops  Close" read as a label and its value, Gemini). Both
verbs stand right-aligned on the sheet's content edge (x 584), "Close" in row 0 and "Clear all loops" in row 5: without a
title the column has no left edge to share (the user saw the verb float at x 508, 2026-12-05).

**Closing (U26).** "Close" in the top right corner closes the sheet; so does a click anywhere outside it (the ruler, the
lanes, the column, the margins), and that click does nothing else, so nothing changes by accident. The glyph still opens
and closes it. There is no Esc: a device in Live does not reliably get keys [hypothesis]. Rejected: a sheet that reaches
into the column so that the glyph lies on it (an L shape whose values touch its edge; the user: "geht gar nicht"), and an
inverted block behind the glyph while open (it looked off-centre, the glyph being 8 px in a 16-px block).

The ruler, the lanes and the column stay visible while the sheet is open; a click there closes it first. The lattice is
not drawn then.
The sheet ends at y 100, the lattice's last pixel row; one pixel row of paper lies between it and Follow (from 101).
The overview keeps to its lower pixel row while the sheet is open. Gemini had asked for more air between sheet and
Follow; the user wants the sheet as tall as the lattice, and that came later (2026-12-05).

**Decision O30.** B keeps its split exactly. A moves Swing and Turn into the sheet's column "Feel": they stay Live
parameters (automatable); only their place changes. O30 says "everything playable stays on the face", so this is a change
to it. Reason: the column has no free row once every row holds one pair. One Voice went into Feel too and came back to
the face in the Play row (U31: it matters for the sound; the face must not get full). Play (In turn, Together) stays on
the face: it is a performance switch. C breaks O30 on purpose (section 4).

## 3. The lanes

### 3.1 What they are now

The lanes are a **window on a timeline** at the one scale of section 2.3. The timeline is the layer on show: In turn,
the whole form (every loop, one after the other, again and again); Together, the chosen loop's own cycle.

- **Ruler** (row 6): a line at every bar with Live's bar number, a 4-px tick at every beat, a 2-px tick at every 1/16.
  Where a loop's round starts: its name ("Loop 2") in ink. "rest" over the rest that fills a round. If the window starts
  inside a round, the loop's name stands at the left edge.
- **Lane grid:** beats light, bars stronger, a round's start darkest. There are no step lines: steps have ten lengths
  now, and a 1/16 grid under triplets reads as an error. Every note carries its own start tick, and the ruler has the
  1/16 ticks. A triplet or dotted note is exactly as wide as it is long (8, 16, 18, 36 px).
- **Overview** (2 px in the top of the ruler's row): a quiet hint line, the whole form scaled to the ruler's width.
  Lower pixel row: **a 1-px stroke is a round's walk, a gap its rest** (a muted loop: dashes). The strokes are light
  (22 % ink); the round that plays is darker (60 %). Upper pixel row: **one line over the part the lanes show**, so
  the hint is 2 px thick there. It was a frame 4 px high first; that touched the ruler's text, and a frame needs three
  pixel rows where only two are free. The line ends 8 px before the chord's name.
  **It is a slider, and its track is the whole row of the ruler** (16 px high, up to Follow). A click beside the
  window's line jumps there: the window is centred under the pointer. A press on the line takes it where it is; a drag
  moves the window with the hand, in whole beats. Under the pointer, and while held, the window's line shows as a frame
  4 px high: the handle. It goes back to one line when the pointer leaves.
  **Every text of the ruler's row starts at least 2 px under it** (capitals 2.1 px; a flat sign is taller, so the line
  ends before the chord's name). [measured: rule `air`]
  There is no now mark in the overview. The lanes' line is the only one, so two marks can never disagree.
  A form that fits the lanes is drawn at the lanes' own scale: each stroke stands exactly over its round, and there is
  no window line, because everything is on show.
- **Follow** (a chip at the ruler's right end): inverted = the lanes follow the song. Using the slider
  or clicking a Form number switches it off; the window then stays, and the now line passes through it when the song
  comes by. A click on Follow goes back to the song.
- **Form numbers:** a click shows that loop: the window goes to its round (Together: to its layer).

[measured: `layout.test.mjs`, test "one time scale, and a window that can be moved", all three variants: the window is
as many 1/48 beats as pixels in five scenes; a click on the slider switches Follow off and jumps; the window stays
while the song moves on; a drag moves it in whole beats; Follow brings now back on show; a Form number shows its loop]

### 3.2 Two options for following (decided: the window, U30)

Pictures: `build/hocket/corral-design/sheet-lanes-window@1x.png` and `sheet-lanes-tape@1x.png` (variant A at beats 3.5,
7.5, 11.5, 12.5 of scene minor).

| | 1. Window (default) | 2. Tape |
|---|---|---|
| While following | the lanes stand still, the now line runs; every two bars the page turns | the now line stands a quarter in from the left; the notes run under it |
| What comes next | at least 1½ beats after the page's last bar are always on show (A, C: a whole bar) | always three quarters of the window |
| Editing while it plays | a note stays put for two bars | every note moves all the time |
| Reading rhythm | the bars stand where they stood | the eye must follow |
| Cost in Max | lanes repaint at a page turn; the now line is one rectangle [hypothesis] | the whole lane picture repaints at every frame [hypothesis] |

**Recommended: the window.** A page turn at constant scale is what a score does. Pages start at the form's start, so a
form shows the same pictures every time round. The tape is calmer as a still picture and worse to work in.

**Decided (user, 2026-12-05, U30): the window.** Both had been built into A behind a page switch; the tape, its switch
and its states in the layout check are gone. The pictures of the comparison stay in `build/hocket/corral-design/`
(`sheet-lanes-*`, local). [measured: `layout.test.mjs` 3: the page has no lanes switch and the view no tape field]

Limits: in the first pass of a form, bars before the song's start have no number. A form shorter than the window shows
its repeats beside it (nothing to navigate; the overview has no frame then).

## 4. Three variants

Each in light and dark, 1× and 2×, in ten states: `build/hocket/corral-design/<A|B|C>-<state>-<theme>@<n>x.png`.
States: `play` (In turn, playing), `stop`, `menu`, `together`, `look` (Follow off), `single`, `rates` (1/16T, 1/8D,
1/16D), `steps`, `held`, `empty`. One sheet per variant and theme: `sheet-<A|B|C>-<theme>@1x.png`.

| Variant | Picture (1×) | Idea |
|---|---|---|
| **A, calm** | `A-play-light@1x.png`, `A-menu-light@1x.png` | The round-5 arrangement, on the grid. One column, one pair per row: Form, key, Play, Hold, Speed, then the voice table (Oct, Rate, Length) level with its lanes. Three bars of lanes. Swing, Turn and One Voice in the settings |
| **B, heads** | `B-play-light@1x.png`, `B-menu-light@1x.png` | Everything playable on the face (O30 untouched). The voice table stands left of its lanes, as track heads, with the note chip. The column lists the six globals, one per row. The lanes lose 120 px: 2 bars and 1½ beats |
| **C, one sheet** (radical) | `C-play-light@1x.png`, `C-menu-light@1x.png` | No column. Paper from edge to edge, a lattice 29 notes wide. Form and key in the paper's top right corner. Every global waits in the settings; the face shows the notes, the time and the form, nothing else |

What each costs:

- **A** hides three playable settings one click away, and shows octaves as numbers. The note names with their octave are
  in the Info text of a lane's note only.
- **B** is the fullest face (32 words, 21 controls), though every one is on a line. Its window is the shortest.
- **C** hides Play, Hold and Speed. Hold is a performance control; behind a sheet that covers the lattice it is hard to
  play. The corner block cuts a hole into the lattice (x 596 to 716, y 4 to 56).

## 5. The layout check

`layout-check.mjs <concept>` opens the built page in headless Chromium with Max's own Ableton Sans, puts the face into
seventeen states (the shortest values 1/32T, playing, stopped, menu, Together, held, steps, keys, a pentatonic scale, the longest labels with and
without the menu, empty, Follow off, outlined Form cells; since 2026-12-05 the start's preview under the pointer, a
twin's band at the edge, One Voice on) and records every canvas call of one
frame: rectangles, texts with their measured ink, paths. A face built from `sheet.ts` also declares the cell of each
text. No hook in the shared frame was needed; it is untouched.

| Rule | Asserts |
|---|---|
| font | one size and weight (9.5 / 500); 19 px only in a Form cell |
| pixel | every filled rectangle and every text origin on whole pixels |
| bounds | nothing outside the face; nothing but the background in the 4-px margin |
| panel | every drawing inside one panel (paper or column), never across an edge |
| baseline | a text's baseline on a row; free texts only inside the lattice |
| cell | a text's ink inside its declared cell |
| align | left, right or centre on the cell's edge with the cell's padding |
| grid | cells on the 4-px quantum and on the rows; a chip's text at least 2 px inside its block |
| collide | two texts never overlap, and never stand closer than 3 px on one baseline |
| edge | every text and block on the paper stays inside the content edges (4 px inside the paper); Follow ends on the lanes' right edge. The lattice's own lines are exempt |
| air | the settings sheet covers the lattice's band exactly and keeps 1 px of paper to whatever is below it; nothing crosses its lower edge. Every text of the ruler's row starts at least 2 px under the overview line above it |
| crisp | a stroked horizontal or vertical line covers whole pixels; the lattice's origin and edges are whole pixels |
| next | no frame in the lanes; at most one frame on the lattice |
| contrast | every text on the settings sheet has at least 4.5 : 1 against what is under it |
| sheet | the settings surface is one rectangle: nothing else on the face is filled with its colour (2026-12-05, after the user rejected a sheet reaching into the column and a block behind the glyph) |

The last five came with the refinement and run on faces built from `sheet.ts`. Each was tried on a frame changed by
hand (the sheet 96 px high, a dim text, a text at x 5, Follow moved by 4 px, a frame in a lane, two frames on the
lattice, a 1-px line between two pixel rows): each change breaks its rule. [measured: a script run once, not kept]

A glyph's ink may hang up to 1 px over its advance ("Off" reaches 716.9): Max sets text by its advance too.

**Results** [measured 2026-12-05: `node --test devices/hocket/proto/corral-face/layout.test.mjs`, 12 of 12 pass]:

| Face | Broken rules |
|---|---|
| A, B, C, light and dark, 17 states | 0 |
| Round 5 (`corral`), 11 states, first pass | 419: font 316, baseline 99, bounds 3, collide 1 |

The rule `sheet` was tried on the recorded `menu` frame of A with one extra block in the sheet's colour over the
column (x 588, y 36, 124 × 64, the rejected L shape): it reports exactly that block [measured: a script run once, not
kept]. The old face declares no cells, so cell, align and grid do not run on it; section 1 lists those by measurement.
What the check does not see: tones, the lattice's own geometry, and whether a layout is good.

The frame's, Riffle's, Stringline's and Corral's own tests still pass (87 of 87).

## 6. Recommendation

**A with the window lanes.** It answers the three complaints and keeps the arrangement the user knows: every text on a
line (0 broken rules instead of 419), one pair per row, 18 controls instead of 21, a settings sheet with room in it, and
three bars of lanes at one scale. Its table keeps the family's 112-px column and still fits "1/16T".

A is not much emptier than round 5 in words (26 for 30): the calm comes from the lines, not from the count. Only C is
clearly emptier.

If Swing, Turn and One Voice must stay on the face, take **B**: it is A's system with the table moved to the paper.
C is the test of how little the face needs; it shows that the paper alone carries the instrument, and that Hold and
Play should not leave the face.

**Decided (user, 2026-12-04): A.** [open] for the user: the window or the tape (both can be played, section 3.2); the
body of the Form cells (section 8.2); whether the octave as a number is enough in A.

## 7. Exceptions to the family rules and the style guide

0. **The lattice is off the 16-px rows** (rows of notes 20 px apart) by intent: its
   triangles come first (section 8.5). No text stands in it but the notes' letters.
1. **The bottom margin is 5 px, the guide says 4.** The text family's picture is 160 px high and starts at y 4, so it
   ends at y 164 on a face of 169 px. The face follows the family. [open: the style guide should say which one holds]
2. **The settings glyph** stays (as in Automata 10): the one drawn sign of the face, in a 16-px block.
3. **C puts Form and key on the paper** and has no grey column.
4. **Swing reads "50 %"** on these faces; the core's labels say "50%". [open: one spelling in `core.ts`]
5. Kept from `corral.md` §13: numbers instead of letters in the Form, "Length" instead of "Ring", One Voice off by default.
6. **The column stands 12 px beside the paper, not one module, and A is 716 px wide** (U29). The voice table's rows are
   the heads of the lanes beside them; Gemini measured 20 px from the lane bars' ink to "High" at 16/4, one module (16)
   at 12/4. Style guide §5.4 allows it ("closeness that shows belonging", as Automata 10); the 4-px frame margin stays.
   Recorded in the style guide's `tokens.json` `exceptions` (face `corral/*`, rule `gutter`). Breaks family rule 1.
7. **Hover on the lattice changes more than a line** (U27): a chord of a loop under the pointer darkens and shows in
   grey where a click would start the round; on the start chord the start line grows to 4 px. Family rule 9 says hover
   is a 1-px line and the Info text, nothing else. Reason: the start gesture was not found without it (the user, the
   third quiz reader); style guide §7.3 lets a field draw its own hover; Riffle's hover shows the bar after a click too.
   A note on a lattice row whose loop would leave the paper shows the twin's band where the click lands (U28), for the
   same reason.
8. **Row 3 of A holds two words that name themselves** (U31): Play's state on the left ("In turn" or "Together"),
   "One Voice" on the right, no label. Every other row is a label on the left and a value on the right, so "In turn"
   stands where a label stands. Reason: One Voice must be on the face, and the column has no free row. One Voice has no
   chip (the user): on = the value tone, off = the inactive tone, as a voice's name in the table.

## 8. Refinement of A (2026-12-04)

### 8.1 Gemini's review and what was done with it

Gemini saw the pictures of all three variants. Its order: A with the window lanes, then B; C cannot be played. The
coordinator agreed. Its points, and what the face does now:

| Point | Now | Held by |
|---|---|---|
| Three left edges (chord at 12, lanes at 8) and Follow 4 px short of the lanes' end | one left edge at 8, one right edge at 584 for chord, overview, ruler, lanes and Follow. B's lanes end 4 px inside the paper too | rule `edge` |
| The settings sheet (to y 100) touched Follow (from 101) | the sheet ends at y 84; 16 px of paper lie between | rule `air` |
| Lattice rows on half pixels | every row of notes on a whole pixel row; every horizontal line is a rectangle | rule `crisp` |
| The navigator read as a broken divider | an overview of the form: a stroke per round, a frame round the window, no second now mark. First as a row of blocks, then made quiet (section 8.5) | section 3.1 |
| "Next" marked on the lattice and in every lane | one cue, on the lattice: a square frame round one note. When several voices strike at once: one triangle outline, not a box per note | rule `next` |
| Orange for more than the player's hand | orange is: the Hold row while a loop is held; a note moved by hand in a lane; held keys (their letters on the lattice, the sentence "Keys move"). The Form cell of a held loop is not orange (the Hold row says it). Chromatic against Live's scale: a dotted line under the key | section 8.3 |
| Display colour on plain values; Clear under Notes; a gap above Group; dim help text | section 2.6 | rule `contrast` |
| A loud lattice | unused hairlines at 8 % ink (dark: 13 %), free notes' dots at 18 % (24 %), the letters round a fenced chord at 40 % (45 %) | by eye |

Not taken: Play (In turn, Together) into the settings. It is a performance switch and stays on the face.

### 8.2 The Form cells' body

The user: the row 1 2 3 4 "should get a border or a background, otherwise it looks lost". Two bodies are built; the
page's buttons "Form: paper / outline" (or `?form=outline`) switch them.

| | a. Paper | b. Outline (default) |
|---|---|---|
| Body | the cells of the loops that exist are one strip of the picture's paper, 28 × 32 each | a 1-px line round each cell, shared between neighbours |
| Plays | inverted (ink, number in paper) | the same |
| On show, not playing | a 1-px ink frame inside the cell | the cell filled with paper |
| Muted | the number in a light tone | the number in the inactive tone |
| Held | no mark in the cell: the Hold row is orange | the same |
| Pictures (1×) | `form-paper-light@1x.png`, `form-paper-dark@1x.png` | `form-outline-light@1x.png`, `form-outline-dark@1x.png` |

The pictures show loop 1 playing, loop 2 on show, loop 3 muted.

**Decided (user, 2026-12-05): outline.** It is the default. Paper stays behind the page's button and `?form=paper`
until the user says it can go. (I had recommended paper; the user saw both.)

### 8.3 Orange

| Orange | Meaning |
|---|---|
| The Hold row's value (a chip) | a loop is held by hand |
| A note's start tick in a lane | the note was moved by hand |
| A note's letter on the lattice | a key is held on the keyboard |
| The sentence "Keys move D to F" in row 0 | held keys move the loops |

Nothing else is orange. A face without a Hold row (C) marks the held loop's Form cell instead.

### 8.4 Pictures

`build/hocket/corral-design/`: `A-<state>-<theme>@<n>x.png` for ten states, `sheet-A-light@1x.png` and
`sheet-A-dark@1x.png`, `sheet-lanes-window@1x.png`, `sheet-lanes-tape@1x.png`, the four `form-*` pictures at 1× and 2×,
`A-page-switch.png` (the page with its buttons). B and C were rebuilt and pass the check; their pictures are from the
first pass.

### 8.5 After the user's first look (2026-12-05)

The user said three things about the refined A. What changed:

1. **"The bar above the lanes should be thinner and much less obtrusive."** The overview was a row of 8-px blocks with
   a black one. It is a hint line now: 1 px, light, with a second line over the window (section 3.1). It gave its 16-px row to the
   lattice.
2. **"The Tonnetz grid is cut off unpleasantly" and "has lost a lot of height."** The lattice ran to the paper's edge
   and was cut through its triangles; its band was 80 px. Now it is 96 px high, begins and ends on a row of notes, and
   as wide as the lanes (section 2.2).
3. **Form numbers: outline** (section 8.2).

The vertical budget of the picture (y 4 to 164):

| Band | Refined A (first) | Now |
|---|---|---|
| Lattice | 4 to 84 (80), rows of notes 16 px apart | 4 to 100 (96), rows 20 px apart |
| Overview | 84 to 100 (16) | 100 to 102 (2), inside the ruler's row, then 2 px of air |
| Ruler | 100 to 116 (16) | 100 to 116 (16) |
| Lanes | 116 to 164 (48) | 116 to 164 (48) |

What was traded:

- **The lattice leaves the 16-px rows.** Near-equilateral triangles of 24 px need rows 20 or 21 px apart; 16 looked
  flat. Five rows at 20 px with 8-px margins are 96 px. Rows 21 px apart would be closer to equilateral (24 × 20.8) but
  need 100 px and would push the overview into the ruler's text.
- **The lattice's width** was first cut to 20 triangles with wide paper margins. The user: full width, flush with the
  lanes, a slight symmetric cut is fine. So it runs from x 8 to x 584 now (section 2.2). Loops can be fenced as far out
  as before (centres up to 216 px from the middle).
- **The chord's name left the lattice.** With no side margin it would lie over notes. It stands in the ruler's row
  before Follow, with the words about held keys. Those were sentences ("Keys step: each new key plays the next chord");
  they are two to five words now. [open: the longer explanation belongs in the Info text of the Keys setting]
- **The overview is a smaller target** (6 px instead of 16). The ruler below it can be dragged too.
- **The lanes kept everything:** 16-px rows level with the voice table, notes 7 px high.

[measured: layout check, 0 broken rules in 16 states, A, B and C, light and dark; `layout.test.mjs` 10 of 10, including
the drag on the overview at y 102]

### 8.6 The settings' height, the slider, and 1/32 (2026-12-05)

1. **The settings sheet is as tall as the lattice** (y 4 to 100, six rows; section 2.6). It keeps the paper's width
   (x 4 to 588) with its text on the content edges (8 and 584): a sheet from 8 to 584 would put the text on its edge.
2. **The overview is a slider that can be grabbed** without being loud (section 3.1): the whole row of the ruler is
   its track, and the handle shows only under the pointer. The ruler's own drag (the window one to one under the hand)
   is gone: one row, one gesture. [measured: `layout.test.mjs`, "one time scale, and a window that can be moved": a
   click on the line and a click in the row jump; a drag from the line and a drag in the row move the window by
   dx / scale in whole beats; a held drag and a hover show the handle]
3. **A note in a lane moves by a 1/16 on a plain drag and by a 1/32 with Shift** (the core's `nudge`, round 7). The 1/32
   grid is drawn in the lanes only while Shift is held in such a drag; where a 1/32 is under 4 px (Speed ×4) it is left
   out. [measured: `layout.test.mjs`, "a note moves by 1/16, with Shift by 1/32, and the fine grid shows only then"]

Pictures: `A-menu-<theme>@1x.png`, `A-hover-<theme>@1x.png` (the handle), `A-play-<theme>@1x.png`.

## 9. The user's five points (2026-12-05)

After the refinement the user named five points; a new session took them up. Each change was drawn first at 1×, light and
dark, shown in the chat, judged by Gemini, and then decided by the user in two rounds of questions (U25–U32, section 0).
Drafts: `build/hocket/corral-design/drafts/` (local; `p1-*` … `p5-*`, `r2-*`).

| Point | Drawn | Gemini | Decided |
|---|---|---|---|
| 1. Live's scale on the title bar | Research first: Live gives a Max for Live device no title-bar toggle and no scale readout there, only its name (Live 12.0–12.4.25b3, Max 9.2.1; `docs/research/notes/live-scale-title-bar-2026-12-05.md`). Ableton's own Max sequencers put a "Use Current Scale" toggle on the face. Drawn: that toggle with Live's ♭♯ icon as an inverted chip, off (Chromatic), and in Live's purple | not asked | U25: no toggle (the icon looked out of place there); the key stays a readout, Notes stays in the settings |
| 2. Closing the settings | A: "Close" in the sheet's top right corner and a click outside closes; B: the sheet reaches into the column (L shape), so the glyph lies on it | A; B's values touch its edge and swallow Play, Hold, Speed; "Loops  Close" reads as a pair; invert the glyph (guide §8.2) | U26: A; "Close" alone (the last column lost its title, "Clear all loops"); the glyph without a block (the user: the block looked off-centre); B rejected |
| 3. The start of a round | the pointer on a chord darkens it and shows the start there in grey; on the start chord the line grows; the start can be dragged along the loop | justified exception; the start chord's hover too weak (now a 4-px line), the dark tint too strong (now 22 %); orange while dragging | U27: as drawn. Orange while dragging rejected (C20: orange marks lasting departures from the plan, not a gesture in progress) |
| 4. The top and bottom edge | stop (as before), Twin (the click lands on the twin that fits), Wrap (7-note scales: the band goes on at the other edge) | Twin; Wrap draws a chord with five circles; the twin's band must not cover the lattice; link the jump in Chromatic | U28: Twin, with the lattice visible through the band and a dotted hairline to the twin |
| 5. Space beside the column | 16/4 (720 px), 12/4 (716 px), 12/8 (720 px, breaks the frame margin) | 12/4: 16 px from the lane bars to "High", the frame margin kept | U29: 12/4 |

In the same rounds: U30 (the window, not the tape), U31 (One Voice back on the face, in the Play row, without a chip),
U32 (the voice table shows each voice's note as text). The twin (U28) is exact: a twin vector moves every note to the
same pitch class with the same voice (class (a − b) mod 3) and, through the voice-led pitch, the same pitch; in 7-note
scales (−1, 2): straight up two rows; in Chromatic and Whole Tone (0, 3): three rows, 36 px aside; in the pentatonic
scales one row, 36 px aside [measured: a script over `noteAt` and `pitchOf` for nine scales, run once]. Minor Blues has
no twin within ±4 rows and 96 px: there the edge stops a loop as before [code].

What changed in the code: `grid.ts` (A: 716 px, column at 600, the Play row `play+one`, `noteText`), `sheet.ts`
(`twinOf`, the start's hover and drag, Close and the click outside, `playOneRow`, the note column; the tape gone),
`layout-check.mjs` (rule `sheet`; states `start-hover`, `twin-hover`, `one-on` in place of the tape's two),
`layout.test.mjs` (test 3 without the lanes switch; test 5 for U26–U32), `shots.mjs` (A at 716 px; states `start`,
`twin`, `one`; the lane sheets gone), `corral-vA/face.ts` (the lanes switch gone).

Pictures (1×, light and dark): `A-play-*`, `A-menu-*` (Close, the Feel column without One Voice), `A-start-*` (the start's
preview), `A-twin-*` (a twin's band), `A-one-*` (One Voice on) in `build/hocket/corral-design/`.
