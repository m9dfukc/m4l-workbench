# Lasso: working notes (kept so that a resumed session can continue)

## From the coordinator (the correction replaces the first message, which was meant for Baseline)
1. Line families have different roles. Bass: fifths and fourths. Two middle voices: thirds. Two upper voices: steps.
   Coming home still holds, whatever interval a family has. Spacing and stroke show the role.
2. Do not force 16 or 32 crossings. A lap lasts a whole number of bars.
3. Aim at 7 to 12 crossings per 16 steps, so rests of 2 to 6 steps and tight clusters appear by themselves. A test checks it.
4. Lines far from the loop may be thinner or dimmer. Decide by looking.

## Ideas fixed so far
- Voice 0 bass = flat lines. Voices 1, 2 middle = 4:3 slopes "/" and "\". Voices 3, 4 upper = 1:3 slopes "/" and "\".
- Loop up or down = bass moves round the circle of fifths. Loop left or right = new chord over the same bass.
- The bass ladder folds into one octave: up a fifth, down a fourth, and so on. It stays low.
- Rope direction decides who plays, rope length decides how long, rope place decides the chord.
- Every line is a plucked string. Crossing angle = loudness, crossing point on the line = colour, line length = ring time,
  x = pan. Outside the frame there are no strings: silent, but the count goes on.
- Lap length depends on the rope's length only, so moving the loop never changes the duration.
- Form: pins. The loop hangs from one pin per lap; a row of pins is a chord progression.
- Look: studies looks1-*.png. A wedge rope, B beads, C two-colour inside + lines outside, D two-colour everywhere, E/F dimmed.
  Picked C: every colour change on the rim is one note; the lines stay airy outside. D hides the loop, A is messy, B is mush.
- Layout: studies layouts-*.png. L1 panels + dials, L2 one black/white sheet with 32-px rows, L3 chart margin + dials.
  Picked L2 (700 x 169: field 432, voices 144, settings 124). It flips with the theme.
- Roles: Fifth (folded circle of fifths), Skip (every second scale note), Step.
- Files: geom.ts, loops.ts, core.ts (rules + edits + scenes), dsp.ts, face.ts, lasso.test.ts.
- Round 1 (r1-*.png): works. To fix: too many thick lines at once; no beat count on the rope; slivers at near triple points.
- Style rule for all texts: plain words, understood on first read.
- Round 3 (r3-*.png): rope cut at every beat, wider cut at every bar; spiral is a winding band; 9 tests pass.
- Next: smoother curve (FINE points per stored point), state checks, renders + report, concept document.
- Muted voices make no cut. Final PNGs face-*.png, 16-bar renders *.wav (raw, float), report.txt (measure.py). Left: concept document.

## Round 2 (coordinator's critique, 7 points) — decisions so far
- Full bleed: field 440 x 169, no inner frame, rows 33 px + 1-px rules (5*33+4 = 169). No double frame.
- Gestures: outside the loop = draw (first thing people try), inside = move, rope = pull, start bar = slide, line end at the
  border = spread, table glyph = drag up/down spread, left/right turn, click mute. Open stroke -> ribbon, closed -> loop.
- Marks: one dot = now. Start = bar across the rope. Other places = small crosses with number. Glyph in row thickens with the line.
- Places row with chips, Lap row "7 bars x2" (hold merged in). Even-odd faces at self-crossings (half-edge faces, no fill rule needed).
- Sound: PM attack, role-dependent tilt, uppers higher; report centroid/crest/balance per voice.
- Round 2 looks (studies/marks-sheet.png, z-sheet.png): rope mark 3 (holes = 16ths, cuts = beats), words for intervals, even-odd.
- stroke.ts: any stroke -> good loop. gestures.mjs: scripted mouse test of every gesture.
- gestures.mjs: all pass (13 strokes, every drag, hover, table). Next: scenes v2 (tune2.mjs), dsp v2 (PM attack, tilt per voice), measure2.py.
- Scenes v2 written (bean, still, dance, ground, cadence, spiral). Sound v2 measured with solo.mjs + measure2.py. Tuning crest to 11-14 dB.
- Sound v2 on target, 12 tests pass. Left: look at faces, rerun gestures, renders, Round 2 in lasso.md.

## Round 3 (family.md + three juries): plan
- Picture 584 x 160 at (4,4); column x 604, 112 wide, 10 rows of 16: Form letters (2 rows), 5 voices, 3 rows of settings.
- Parts A..F (were places). No "Hold": each part plays once, or twice when Answer is on (None, Mirror, Back, Turn).
- All voices are anchored to the start of part A (X = Y = 0): the table note there IS the home note; first bass note = root.
- Keep beat = isorhythm: rhythm of part A for every part and every move; extra crossings pass silently (hollow ring).
- One voice (default): a note ends when the next one starts. Loop stays >= 24 px inside; hidden rope = 1-px line at the edge.
- Walker = drop with a nose. Next line = outlined thick line, next voice = outlined note; sounding = filled chip.
- One note: drag it along the rope = other step; click = silent. Across the rope = pull.
- Round 3 done: layout, Keep beat, One voice, homes, hand edits, drag limit, hidden rope. 19 tests, 27 scripted gestures pass.
- Scene search: build/hocket/lasso/seeds3.mjs + tune3.mjs (names, tries, seed) -> write_scenes3.mjs -> scenes.ts. Pictures: shots3.sh <theme> <scale>, states3.sh.
- Measured with solo.mjs + measure2.py (report3.txt) and the jury's scripts copied to build/hocket/lasso/jury (jury3.txt, move3.txt).
- Text column now has two tabs (Voices, Play), one setting per row; rows3.sh makes the 1x check picture.
