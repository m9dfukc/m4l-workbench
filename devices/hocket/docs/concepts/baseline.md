# Baseline

Status: playable prototype, round 3, 2026-12-03. Nobody has listened to it yet. Markers as in `AGENTS.md`.

## The idea

1. Five voices stand on a ruler, like antennas. One voice alone makes no note. Two voices together make one.
2. The note is the distance between the voice that comes in and the voice that was there before. A jump up plays above
   the root, a jump down plays below it. The same voice twice is a rest.
3. The melody is in no part. Each part only says "now me".

## The rule, and why it holds

- The score is a list of entries. An entry says which voice comes in on a step. No entry: the pair keeps ringing.
- Note = mark of the new voice minus mark of the old voice. Two voices are always needed, so no voice can play alone.
- All distances on the ruler differ (a Golomb ruler). Five voices give 20 different jumps.
- A mark can only be dragged to places that keep all distances different. Tests check this with 400 random patterns,
  rulers and settings [measured: `baseline.test.ts`, 12 tests, all pass].
- Two jumps can still land on the same note name, because the line is folded into two octaves (D10).

## How a player steers it

| Gesture | What it does |
|---|---|
| Draw from column to column | One stroke writes many entries. Each column takes the nearest voice. A level stroke is a rest |
| Move the mouse over the picture | The Info text names the note this place would play, for example "voice 3, A3, up 7" |
| Drag a note name up or down | Chooses that note among the notes that can stand here |
| Press a note's own place again | Removes the entry. The note before it rings on |
| Drag a mark on the ruler | Every note with this voice changes, all others stay |
| Drag in the bass lane | Chooses the slow voice of that bar. This moves the root |
| Click a form letter | Looks at that bar. Drag chooses another part (A-D). Double-click follows the music again |

One honest limit: a note starts from the voice before it. So changing one note also changes the note after it. The
name drag leaves out the one choice that would turn the next note into a rest.

## Time, pitch, loudness, rests, form

- **Time:** 16 steps per bar, 12 at the triplet rates.
- **Pitch, Tune = Scale steps:** the distance counts scale steps. **Series:** overtones up, undertones down, moved to
  the nearest scale note. **Pure:** the same, tuned as exact ratios where the scale has the note.
- **Range:** the line is folded into G2 to G4. The bass stays an octave below it.
- **Loudness:** a jump that has not been heard for a while is louder. There is no velocity lane.
- **One voice:** On (default) ends each note when the next one starts. Some and Off let up to three voices ring.
- **Rests:** the bass sounds only while the line rests, so the two lines interlock.
- **Form:** 8 bars, four written parts (A-D), and a slow pair that sets the root of each bar.
- **Turn:** in every second round, bars 5 to 8 move up by some scale steps. Rhythm and shape stay the same.

## The sound

The light of an interferometer, `cos(pi x)^2` to a power, is also the waveform. There is no feedback and no filter,
except one at 18 Hz that removes constant offset.

- **Start:** a short bright burst in the colour of the entering voice, at its place left or right.
- **Body:** the colour of the leaving voice, at its place.
- **Colour follows the mark:** a low mark is dark and full, a high mark is bright and hollow. Jumps down are darker.
- **Film curve:** each voice is bent softly, so it is fuller and peaks less.

## The face (720 x 169)

| Element | x, y, w, h | Meaning |
|---|---|---|
| Picture | 4, 4, 584, 160 | black or white paper, changes with Live's theme |
| Left half, right half | 44 and 316, 20, 272, 128 | this bar, and the next bar. One time axis, left to right, 17 px per step (22 px with 12 steps) |
| Ruler | 4, 20, 36, 128 | stands upright. Thick marks sound now. Small ticks during a drag: free places |
| Bar | between two marks | one note. It reaches from the old mark to the new one, so its height is the distance |
| Stripes in a bar | texture | a wide jump is a fine comb, a short jump has broad wedges. They get thinner as the note fades |
| Ink on paper, or the negative | in a bar | jump up, or jump down |
| Thick edge | end of a bar | where the new voice comes in |
| Thin level line | one or more steps | rest, at the voice that waits |
| Note names | 44, 4, 544, 16 | one per note. Inverted: this note sounds now |
| 1-px line | over the picture | now |
| Bass lane | 44, 148, 544, 16 | outlined: the bass may play. Filled: it plays. Thin line: it is silent in this bar. The name is its note |
| Form | 604, 4, 112, 32 | letter = part, small name = root. Inverted: plays now. Outlined: the bar you look at |
| Text rows | 604, 36, 112, 128 | eight values, 16 px each |

States checked on screen: stopped, playing, hover, drawing, name drag, mark drag, empty pattern, other bar picked by
hand, all seven scenes in both themes at 1x and 2x (`build/hocket/baseline/face/`).

## Parameters

Live parameters: Sharp 1-16 (2.4), Fade 0-12 dB (6), Accent 0-100 % (70), Bass Off, -30 to 0 dB (-5), Tune Scale
steps/Series/Pure (Scale steps), One voice On/Some/Off (On), Rate 1/8 to 1/32 (1/16), Turn 0-6 (0). In the Set: the
marks, four parts, the form.

## MIDI sequencer version [hypothesis: not built]

Each entry sends a note to the port of the entering voice. The melody hops between synths, and the pitch depends on
who sang before. The bass has its own port. Pure tuning needs pitch bend.

## CPU and GenExpr [hypothesis]

At most 11 notes sound. Each needs two powers and four sine or cosine values per sample, in a plain loop over fixed
arrays. The JavaScript version renders 82 to 121 times faster than real time [measured: `render.mjs`]. In Max, the
bars should be drawn once per change into an offscreen image.

## Measured (16 bars each; `measure.txt`, `close.txt`, `low.txt`, `attack.txt`, `timbre.txt` in `build/hocket/baseline/`)

| Scene | Line notes per bar | Steps without a line note | Steps of at most 7 semitones | Jumps over an octave | Peak over average (crest) |
|---|---|---|---|---|---|
| array | 8.6 | 16 % | 66 % | 27 % | 13.3 dB |
| slow | 4.2 | 22 % | 71 % | 13 % | 13.6 dB |
| comb | 9.2 | 18 % | 66 % | 29 % | 13.5 dB |
| ring | 8.4 | 17 % | 68 % | 19 % | 13.2 dB |
| wide | 8.0 | 16 % | 66 % | 15 % | 13.8 dB |
| glass | 5.6 | 21 % | 66 % | 25 % | 13.3 dB |
| night | 3.2 | 17 % | 67 % | 16 % | 12.8 dB |

- **Range:** the lowest line note is 196 Hz, the highest bass note 98 Hz. 4 to 8 % of the energy is below 150 Hz.
- **Start of a note:** six of seven test notes reach 90 % of their peak within 2 ms. The seventh takes 5.5 ms by this
  measure. Its first pulse comes at 1 ms, 1.6 dB below the peak; the next pulse, one period later, passes the 90 % mark.
  So the 5 ms target is met in six of seven cases.
- **Burst:** its peak is 5 to 8 dB above the average level of the body.
- **Level:** the test notes are within 2.9 dB of each other, so within plus or minus 1.5 dB.
- **Tuning and timing:** the worst pitch error is 0.06 cents. Notes start within 1 sample of the grid.
- **Limiter:** it never works. Raw peaks are -3.4 to -2.4 dB.
- **Same pitch, different pair (220 Hz):** the body's centre of gravity moves from 324 Hz (leaving mark 3) to 501 Hz
  (leaving mark 29). The same two voices in the other order differ by 13 dB in left against right. Nobody has heard it.

## Decisions

- **D1 Signed distances.** Up and down are different notes and swap black and white. This doubles the notes.
- **D2 Five marks on a ruler of 32, at least 4 units apart.** A mark then has about 2.8 other places to go (average over the seven scenes), and each
  mark has a target of 16 px. More marks could hardly move. Earlier rulers: 20 and 24 units [measured].
- **D3 One time axis, this bar left and the next bar right.** Replaces the two strips of rounds 1 and 2.
- **D4 The texture is one formula:** light falls where level x cos^2 is above a threshold (0.3). Loudness, sharpness
  and fade are all in the stripes, without grey.
- **D5 A thick edge marks the entering voice.** Replaces the split stripe.
- **D6 The bass sounds only in the rests,** in its own lane under the picture, filled where it sounds.
- **D7 The slow pair is edited like a value:** drag in the lane. Replaces the narrow strip with eight rows.
- **D8 "One voice" is On by default.** Three voices ring only where the player allows it, or in "Some" when the bass rests.
- **D9 The paper changes with the theme,** by the family rules. Replaces "a print never inverts".
- **D10 The line is folded into two octaves.** This gives up "wider is always higher". The picture still shows the true
  distance, and the name shows the note you hear.
- **D11 Turn moves the figure** instead of swapping the marks. The old Turn made a new melody, so nobody heard it as a return.
- **D12 The name is the second way to write.** Drawing is fast and free, the name drag is for one note on purpose.
- **D13 "Decay" is called Fade,** because Decay means seconds in the family and here it is an amount in dB.

Not used: a contact sheet of all bars, tapping voices with MIDI keys, a fuller bass part.

## Round 2 (short)

Now bar in the gutter, beat numbers, 18-px rows, 714 px wide, empty row as a rest, device pixels at 2x, crest from
17-20 dB down to 11-14 dB. A crash with an empty pattern was fixed. Round 3 replaces most of the face.

## Round 3 (jury and coordinator, 2026-12-03)

Layouts studied (`build/hocket/baseline/studies/r3.png`, `r3b.png`):

- **A, chosen: a staircase, two bars side by side.** One direction of time, names above, next bar always visible.
- **B: two rows, one bar each.** The bars were only half as tall, so the stripes and the targets were too small.
- **C: like A, but up and down look the same.** A rest and a short jump looked alike, and the direction was lost.
- Three textures were drawn inside the bars. The one that fades in wedges was kept. It is the old picture, only cut into bars.

What changed, point by point:

1. **Family rules:** 720 px, 16-px rows, 112-px column, paper follows the theme, no orange, a 1-px now line, form as
   capital letters, "One voice" setting, an empty pattern says what to draw.
2. **Time:** one axis, left to right, with the next bar on the right. If you hold the view on another bar, the now line
   shows only when that bar or the one after it plays.
3. **Reading and writing notes:** each note has its name above it, and the sounding one is inverted. Drag the name to
   choose a note. The Info text names the note under the mouse before you draw it.
4. **Music:** line in G2 to G4, bass at least an octave below, Turn keeps the figure, burst louder and faster. The seven
   scenes were written again so that at least 66 % of the steps are 7 semitones or less.
5. **Found while checking:** a down-jump hid its outline; the next-note text never showed; a name drag could turn the next note
   into a rest; the now line cut the inverted name. All fixed.

Where it does not fully meet the list: the 5 ms target in one of seven test notes, see "Measured". `slow` uses
"One voice" = Off on purpose, because it is the scene about ringing voices.

## Open [open]

- **Listening:** are the start and the body heard as two voices? Is the bass loud enough? Is the folded line still a line?
- **Two jumps with the same name:** folding can give two different jumps the same note. Is that confusing?
- **Jumps over an octave:** 13 to 29 % of the steps. Enough for one line?
- **Triplet rates** leave 16 px of the picture empty at the right.
- **Max:** the bars should be drawn once per change at 2x. Not tried.
