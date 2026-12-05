# Lasso

Prototype: `devices/hocket/proto/lasso/index.html`. Pictures, renders, report: `build/hocket/lasso/` (local only).
Markers: [measured] = checked by a script or test named in the text. [hypothesis] = not tested. [open] = the user must check.

## The idea in three sentences

Five sets of parallel lines cross a field; each set belongs to one voice. You lay a closed loop on the field, and a
point walks round it. Every line the point crosses moves that line's voice one rung up or down, and that is one note.

## The rule, and why it holds

- **One voice at a time.** Two notes never share a step. With "One voice" on (the normal case), a note also ends when the
  next one starts.
- **The loop comes home.** A closed loop crosses each line as often upward as downward. So every voice ends where it
  began, whatever the shape is and whatever interval the voice uses.
- **A place is a chord.** Where the point stands decides all five notes. Move the loop away and back, and the old
  notes return exactly.
- **Shape is rhythm, place is harmony.** With "Keep beat" on (the normal case), moving the loop changes the notes, not the beat.
- A line touched less than 1.5 px deep does not count. Both of its crossings are dropped, so the loop still comes home.

[measured] `lasso.test.ts`: 19 tests pass (300 random loops, 400 random strokes, all scenes, all edits). `gestures.mjs`: 27 checks
with a scripted mouse pass. Nobody has played it by hand yet. [open]

## How to play it

| Gesture | What changes in the music | What you see first (hover) |
|---|---|---|
| Draw outside the loop, one stroke | A new loop. Beat 1 is the bass on the root where it can be. | a small pen ring |
| Drag inside the loop | The notes. Up and down: every voice. Sideways: new notes over the same bass. | the whole rope gets thicker |
| Pull the rope | The order and timing of the notes. A longer rope takes more bars. | the part that bends gets thicker |
| Drag a crossing along the rope | This one note moves to another step. Click: silent. Double-click: normal again. | a ring round the crossing |
| Drag the start bar along the rope | The beat moves. The loop and the notes stay. | the bar gets longer |
| Pull a line end at the edge | The spacing of its set. Shift moves the set instead. | squares at the line ends |
| Drag a part's box | Moves one part, so one chord. | the loop as it will hang there |

In the text column: drag a line sign sideways to turn that set, up or down to spread it, click to turn the voice off. Click
the interval to change it. Drag the note to change it. + adds a part, − removes the part that is shown.

## Time, pitch, loudness, rests, form

- **Time.** The point walks at a nearly even speed. Each crossing moves to the nearest free 1/16 step. The point then
  speeds up or slows down a little, so it meets each line exactly when the note sounds. Distance on the rope is time.
- **Length.** One round is always a whole number of bars. "Auto" uses the rope's length: about 185 px per bar.
- **Keep beat.** Part A gives the beats. In every other place the crossings take these beats in order, each the nearest one
  that fits. Too few crossings: a beat rests. Too many: the extra ones pass silently (a ring on the rope).
- **Pitch.** Each voice has its own ladder of scale notes. *Step*: the next scale note. *Skip*: every second one.
  *Fifth*: a fifth up or a fourth down. In scales without a fifth, the note nearest to it.
- **Home notes.** In part A the first note of each voice is its home note. The homes lie 3 to 7 semitones apart. The bass
  has Fifth and starts on the root; the others have Step. So the five voices sound like one line.
- **Scale.** Live's scale. If MIDI notes are held, these notes become the scale.
- **Loudness.** The angle decides. Head-on is loud, grazing is soft.
- **Rests.** A stretch of rope without a crossing is a rest when the note before it has faded. Rope outside the picture is silent.
- **Form.** Up to four parts, A to D: the same loop at other places. *Answer* plays each part a second time: Flip (left and
  right swapped), Back (walked the other way) or Turn (upside down). After all of them, home.

## The sound

Every line is a plucked string, and the crossing decides everything:

| In the picture | In the sound |
|---|---|
| where on the line it is crossed | tone colour (middle = round, near the end = bright) |
| angle | loudness and a sharper pluck |
| length of the line | how long it rings |
| left or right | stereo side (the bass stays near the middle) |

A note is a short pluck (one sine, bent by another sine at a whole-number ratio, so it adds only harmonics) plus a body of
up to 24 harmonics that fade, the high ones first. The harmonics have fixed plus and minus signs in an order that keeps the
peaks low. Bass, middle and top voices have their own balance. There is no feedback, and nothing sounds without a crossing,
so there is no drone. A wave read from the field (the first idea) was dropped: its base tone can vanish. [hypothesis]

## The face (720 x 169 px, family rules)

The picture is black or white paper and changes with Live's theme. The rest is Live's grey panel.

| Part | Place | Meaning and states |
|---|---|---|
| Picture | 4, 4, 584 x 160 | No frame. Outside it nothing sounds. |
| Lines | 1 px, bass 2 px | Thick = its note sounds. Double outline = its note comes next. Grey = voice off. |
| Inside of the loop | black and white cells | Every colour change on the rim is a note. |
| Rope | 3 px | Cut at every beat, wider cut at every bar, a small hole at every other 16th. |
| Start | bar across the rope | Beat 1. |
| Now | one solid drop | Its nose shows the way the point goes. |
| Next round | thin outline of the loop | Shown in the last bar of a round, if the round is longer than a bar. |
| Other parts | box 24 x 13, cross and letter | Solid paper behind. Never leaves the picture. |
| Changed by hand | orange dot / orange ring | Moved note / silent note. A black ring = passes silently by the beat rule. |
| Hidden rope | 1-px line at the edge | Where part of the loop lies outside. |
| Form | x 604, rows 1-2 | Letters A to D in a 32-px row. Filled = plays (or is shown). Grey = not used. + and − beside them. |
| Tabs | row 3 | Voices or Play. Filled = this tab is open. |
| Voices | rows 4-8 | Line sign, note, interval. Filled = sounds now, frame = comes next. Below: Lap, Answer. |
| Play | rows 4-9 | Keep beat, One voice, Ring, Pick, Loop X, Loop Y. Label left, value right. On = filled chip. |

**Reasoned exceptions.** (1) The picture shows more on hover than a 1-px line: it has no labels, so the hover must show what a drag
would take. (2) The zone for line ends is 5 px inside the edge plus the 4 px of grey outside, because the jury asked for it.
It is 9 px deep and 18 px wide.

## Parameters

| Name | Range | Default | Live parameter |
|---|---|---|---|
| X (Loop X) | -292..292 px | 0 | yes: automate it to fly the loop across the picture |
| Y (Loop Y) | -80..80 px | 0 | yes |
| Lap | Auto, 1, 2, 3, 4, 6, 8 bars | Auto | yes |
| Answer | None, Flip, Back, Turn | None | yes |
| Keep beat | off, on | on | yes |
| One voice | off, on | on | yes |
| Ring | 20 to 250 % | 100 % | yes |
| Pick | 0 to 100 % | 50 % | yes |

Stored in the Set, not automatable: the loop (144 points), up to 4 parts, the notes changed by hand, and per set its direction,
spacing, shift, interval, home note and on/off. That is about 2 KB. Drawing a new loop sets Lap to Auto.
X and Y cannot push the loop out: at least 24 px of it stay inside.

## Scenes [measured: `build/hocket/lasso/report3.txt`, 16 bars each]

| Scene | Scale, BPM | What happens | Notes per bar (mean, range) | Crest |
|---|---|---|---|---|
| bean | D Dorian, 112 | two parts, each with a flipped answer | 8.8 (6-10) | 13.1 dB |
| still | A minor, 84 | four parts, long lines, much air | 5.5 (4-9) | 13.6 dB |
| dance | E minor pentatonic, 126 | four parts, short notes, shared beat | 11.5 (10-13) | 13.3 dB |
| ground | C Hirajoshi, 100 | a knot, two parts, each answered backwards | 6.8 (6-8) | 12.3 dB |
| cadence | F Lydian, 120 | a small eight at four places: a chord progression | 8.0 (6-10) | 12.5 dB |
| spiral | G Mixolydian, 118 | a band that winds in, two parts of eight bars | 7.6 (6-9) | 13.2 dB |

Every scene lasts 16 bars before it repeats, and no bar is like another. All frame checks pass: pitch on the scale, every onset
exact to the sample. The loudness of the five voices is within +-1.5 dB. Every pitch alone is within 0.03 cents (`pitch.txt`).
Silence (below -40 dB) is 0 to 8 % of the time.
## MIDI version

Each voice sends its own notes, with length and loudness from the picture. Following decision O6, a small receiver
device sits on each synth track. X and Y stay automatable, so a clip can fly the loop over five synths. The sound
engine is simply not used. Sample-exact MIDI timing is [open].

## CPU and mapping to Max

- v8 builds the table of the next round once per edit (0.32 ms for the longest scene [measured]). gen~ then reads one
  table row per step, so timing is exact to the sample.
- gen~: 5 voices x 2 slots. Each slot has one phase, three sines, and up to 24 multiplications; the recurrence
  sin(n x) = 2 cos(x) sin((n-1) x) - sin((n-2) x) saves the rest. Amplitudes and decays live in a Data. [code]
- The picture needs no clip. Cells are cut in JS and filled as one path. The field can be drawn into an offscreen
  image. The cost in Max is [open].

## Decisions

- **D1 The loop's inside is black and white; outside are only thin lines.** Every colour change on the rim is a note,
  so the picture is the score. Tested against a wedge rope (messy), beads (mush), and two colours everywhere (hides
  the loop).
- **D2 Walking speed makes the rhythm; crossings snap to 1/16.** It gives rests and syncopation for free.
- **D3 One round is a whole number of bars, and depends on the rope's length.** Moving the loop does not change it. Only with
  Keep beat off, a place with more crossings than steps adds a bar.
- **D4 Intervals: bass in fifths and fourths, all others in steps.** Skip (thirds) stays selectable. Changed in round 3.
- **D5 The bass lines are flat.** Up and down is the bass and the key. Left and right gives new chords over the same bass.
- **D6 A line is a plucked string; the crossing decides its sound.** You can read the sound in the picture.
- **D7 Outside the picture is silent, but the voices count on.** Since round 3 the loop can only go out in part.
- **D8 Parts (places) instead of automatic drift.** You choose the chord progression, and you can see it.
- **D9 A quiet loop edit: you pull the rope, there are no handles.** Handles would be clutter on a black and white sheet.
- **D10 Black and white paper, flips with the theme.** Orange = changed by hand.
- **D11 Voices that are off make no cut.** Otherwise the picture would show notes you do not hear.
- **D12 Only Auto and whole bars are offered, no 16 or 32 crossings to aim for.** The loop should be free.
- **D13 to D17 (round 2).** Drawing is the normal gesture outside the loop. A new loop sets Lap to Auto and starts on a bass
  line. Even-odd where the loop crosses itself. One shape for now, one bar for the start, crosses for the parts.
- **D18 One picture, one column with two tabs.** Two columns would take 128 px from the picture.
- **D19 "Keep beat" takes the beat from part A.** Its shape decides the rhythm, its place the notes. One sentence explains it.
  Matching crossings to beats keeps the order and has the smallest shift. A test compares it with all other ways.
- **D20 Home notes hang on the first note of part A.** So the text column shows the note you will hear first.
- **D21 A note is changed on the rope, not in a list.** Along the rope = later or earlier, across = bend. One gesture, one place.
- **D22 Four parts instead of six.** Four 32-px letters fill the column. With Answer that makes eight rounds.

## Rejected

One crossing per step (an even stream). Forced 16 or 32 notes (kills the free loop). Wave read from the field (see The
sound). Drift and slow turning of the loop (parts do this better). Beat ticks outside the rope (looked like hairs). Dials. Colour for voices (direction and stroke tell them apart).

## Round 2 (short)

Drawing became the normal gesture (400 random strokes never broke a rule). Beats are cuts on the rope and 16ths are holes.
Where a loop covers itself twice, it counts as outside. Odd line distances keep lines and cells sharp at 1x.

## Round 3 (after the design jury, the music jury and Gemini)

1. **Family rules.** New layout as above. Words: "Form" = the order of parts, "Ring" = how long a note rings. The old "Form"
   is "Answer", the old "Hold" is gone (a part plays once, or twice with its answer).
2. **The loop stays in the picture.** At least 24 px, in every round, even when X or Y are automated. The drag stops there. The
   hidden rope is a 1-px line at the edge. Test: 60 random positions per scene, with all parts pushed outside.
3. **Parts.** One box, solid paper, letter 2 px from the cross. New parts lie 24 px to the right. Pressing a letter while the
   song runs shows that part as a thin outline. Only + and − add and remove; dragging never deletes.
4. **Direction and next.** The drop has a nose. The next line is a double outline, the next voice has a frame in the column, the
   sounding voice is filled. The next round's loop appears as a thin outline in the last bar.
5. **One voice, home notes, Keep beat.** All on from the start. Measured with the jury's own scripts, mean of the six scenes
   [measured: `jury3.txt`, `move3.txt`]:

   | | before | now |
   |---|---|---|
   | one voice heard alone | 15 % | 90 % |
   | old note gone after | 435 ms | 20 ms |
   | steps of at most 7 semitones (the jury's other count: 28 %) | 20 % | 58 % (54 to 64) |
   | jumps over an octave | 59 % | 15 % |
   | root notes in the line | 15 % | 23 % |
   | rhythm kept when the loop moves 20 px sideways | 37 % | 94 % |

6. **One note.** Drag its crossing along the rope: another step, always between its neighbours. Click: silent. Double-click:
   normal. Orange shows it. The change counts in every part, because all parts share the beat.
7. **Text column.** Every setting has its own 16-px row: label left, value right, only the value is a chip. Six settings and
   five voices need more than ten rows, so there are two tabs, as in Interlace. Checked at 1x in both themes (`rows3.png`).
8. **What got weaker.** A program names the voice from its sound alone in 58 % of cases (before: 65 %), because the voices
   now lie closer. Pitch, pan, the column and the picture still tell them apart.

## Weak points

- In other parts the beat list of part A is stretched over the rope. The point then speeds up and slows down more.
- With "Keep beat" on, all parts share the beats of part A. So they differ mainly in their notes.
- Nobody has heard the sound or touched the rope by hand. Nothing has run in Max or Live. [open]

## Open questions

- [open] Does one note at a time feel like one line when you hear it? Is 15 % of big jumps still too much?
- [open] Does the sound hold up in Live next to a real synth? Is the rope pleasant to pull in v8ui at 30 fps?
- [open] Should Grid (1/8, 1/16, triplets) become a parameter?
- [open] Does MIDI timing from gen~ reach the receiver devices without jitter?
