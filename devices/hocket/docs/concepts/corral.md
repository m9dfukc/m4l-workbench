# Corral

Prototype: `devices/hocket/proto/corral/index.html`. Pictures, renders, quizzes, stats: `build/hocket/corral/` (local only).
Markers: [measured] = checked by a test or script named in the text. [code] = follows from the code, not measured.
[hypothesis] = not tested. [open] = the user must check.
This document describes round 5 (§21) and round 6 (§22: dotted, triplet and 1/32 Rates). Rounds 1 to 4 are in §17 to §20.

## 1. The idea in three sentences

You fence in a few notes on the Tonnetz. The loop is the chain of chords around them: every chord on it keeps at least one
of your notes. A step to the next chord flips one triangle over one edge, so exactly one voice moves, by one small step of
Live's scale, and that is the note you hear.

**The Tonnetz decides what: which voice moves, to which note, in which order. The lanes decide when.**

## 2. The rule, and why it holds

- **The plane.** A point (a, b) is a note: it lies F·a + T·b scale steps above the root (mod the scale's size n). With the
  chromatic scale F = 7 and T = 4: a step to the right is a fifth, a step up and to the right a major third. With a
  seven-note scale F = 4 and T = 2: a fifth and a third of the scale. Other scales: §3. A triangle is a three-note chord.
- **Three voices that never cross.** The points fall into three classes, (a − b) mod 3. Every triangle has one point of each
  class: class 0 is Low, class 2 is Mid, class 1 is High. Each class has its own offset in the formula
  (`lattice.ts`, `pitchOf`), chosen so that in every triangle Low < Mid < High. [measured: `corral.test.ts`, every Live
  scale, 19 × 19 points, four loop positions]
- **One flip, one voice.** Crossing an edge mirrors one corner. The mirror point has the same class, so the same voice
  moves. How far depends on the kind of edge: dL = F + T, dR = T − 2F, dP = F − 2T scale steps (mod n, taken as small
  numbers that add up to 0). Chromatic: −1, +2, −1 semitones. Seven notes: −1, +1, 0 scale steps. The edge names the move:
  fifth edge = P, major-third edge = R, minor-third edge = L. [measured: every scale, every edge, at most two scale steps]
- **The loop.** Every triangle that holds one or two fenced notes. Each has exactly two such neighbours, so they form a
  closed chain. If the notes enclose a hole, the outer chain is used. One note gives 6 chords, two notes side by side 10,
  a whole triad 12, three notes in a column 14. [measured: 500 random fences]
- **Home again.** Each voice sits on a lattice point. A closed walk comes back to the same points, so every voice ends on
  its exact first pitch, not just the same pitch class. [measured: every scene and 684 random cases, §16]
- **A move per loop.** A loop remembers how far it has been moved, o = (oa, ob). Voices, classes and step functions are
  counted from o. When you drag a loop by (da, db), o grows by (da, db): every note keeps its voice, the rhythm and the step
  functions stay, and the loop is transposed by F·da + T·db scale steps. [measured: 80 random moves in each of four scales
  keep every onset, voice, length and velocity]
- **Turn.** Left walks with your notes on its left (counter-clockwise), Right the other way.

## 3. Tuning: Live's scale and root (new in round 3)

Corral follows Live's scale and root by default (Notes = Scale). No note leaves the scale unless you pick Chromatic.
[measured: 12 roots × 19 Live scales × 3 random settings, 0 notes off the scale] Every label names what really sounds:
the notes on the lattice, the chord name and the voice notes in the column, all from Live's root.

For each scale Corral picks F and T: fewest repeated notes first, then voice steps of at most two scale steps, then F near a
fifth and T near a major third.

| Live's scale | Notes | Right (F) | Up-right (T) | Voice step across L / R / P | Repeats | Widest step |
|---|---|---|---|---|---|---|
| Major, Minor, Dorian, Mixolydian, Lydian, Phrygian, Locrian, Melodic Minor | 7 | 4: a fifth | 2: a third | −1 / +1 / 0 | P | 2 semitones |
| Harmonic Minor | 7 | 4 | 2 | −1 / +1 / 0 | P | 3 semitones |
| Whole Tone | 6 | 3: a tritone | 2: a major third | −1 / +2 / −1 | none | 4 semitones |
| Minor Blues | 6 | 4 | 1 | −1 / −1 / +2 | none | 5 semitones |
| Minor Pentatonic | 5 | 3: mostly a fifth | 1 | −1 / 0 / +1 | R | 3 semitones |
| Major Pentatonic | 5 | 3: mostly a fifth | 2 | 0 / +1 / −1 | L | 3 semitones |
| Hirajoshi, In-Sen, Iwato, Kumoi, Pelog Selisir | 5 | 3 | 2 | 0 / +1 / −1 | L | 4 semitones |
| Chromatic | 12 | 7: a fifth | 4: a major third | −1 / +2 / −1 | none | 2 semitones |

[measured: `tuningOf` for every scale in the frame's list]

**What is kept everywhere:** one voice per step, steps of at most two scale steps, voices that never cross, every voice
home again, every note in the scale.

**What is lost, and how the face shows it:**

- **A repeated note.** With seven or five notes, one kind of edge moves its voice by 0 steps: that voice plays its note
  again, the chord repeats. This cannot be avoided with seven notes: in scale steps the third (2) is exactly the middle of
  root (0) and fifth (4), so its mirror across the root–fifth edge is itself. The face shows it: the two cells of the band
  are joined (no line between them), and the next-note frame sits on the note that is already sounding.
- **Chords that are not triads.** With five or six notes most triangles are sus chords, quartal chords or clusters. The
  chord name says so (Asus4) or lists the notes when no name fits.
- **Bigger steps.** Five- and six-note scales have wider gaps, so a voice may move 3 to 5 semitones.
- **Right is not always a fifth.** In Whole Tone it is a tritone; in the pentatonic scales it is three scale steps, mostly a
  fifth. The Info text of the plane says what right and up-right are in the scale in use.
- **Chromatic against Live's scale.** If you pick Chromatic while Live's scale has fewer than 12 notes, the key ("D
  Chromatic") turns orange: notes may leave Live's scale, which is not the normal plan.

The key row's Info text sums this up for the scale in use (kept, lost, and what a click does).

## 4. How time works

**Words.** *Loop*: the chain of chords round your notes. *Round*: one pass of a loop, from beat 1 to the end of its rest.
*Rate*: how long one step of a voice takes. *Length*: how long its note rings. Each word means one thing everywhere.

- **The grid** is 1/48 beat (a 1/16 split into 12) for ratchets, swing and every Speed. Nothing is off this grid.
  [measured: every render, "onset on grid"]
- **Speed** (×¼, ×½, ×1, ×1½, ×2, ×4) scales every step: at ×2 a Rate of 1/8 takes a 1/16 of Live's time, ×1½ turns the
  steps into triplets (six per beat). Rate, Length, the time drag and the length drag count in steps; a step is 48, 24, 12, 8,
  6 or 3 grid ticks. Kept in Live's time: a round still fills whole bars (or beats) of Live, a note rings at most one bar,
  ratchet repeats stay at least 1/32 apart. [measured: test "Speed"]
- **Rate** (per voice: 1/32T, 1/32, 1/16T, 1/16, 1/8T, 1/16D, 1/8, 1/4T, 1/8D, 1/4, 1/4D, 1/2; §22) is the default time of a
  step: from this voice's note to the next note. In the lanes it shows as how far apart the notes start.
- **Length** (per voice: the Rate values and Full) is how long the note rings. Full: until the same voice plays
  again (a 1/64 gap before it). A note never rings into its own next note, never into the round's rest, never longer than
  one bar; with One Voice on, it ends when the next note starts. In the lanes it is the black bar.
- **A round** starts with the **strike** on beat 1: all three notes of the first chord (with One Voice on, only the voice
  that closes the loop). Then one flip per chord.
- **Round** (Bar, Beat, Free): a rest fills the round up to the next whole bar or beat. Free: no rest; the round may drift
  against the bar. The rest is always silent.
- **Swing** (50 to 75 % in seven values) delays every second 1/16 by whole twelfths of a 1/16: 63 % = 3/12, 67 % = 4/12,
  75 % = 6/12. One value for the whole device. Notes on an odd 1/16 move; a note on an odd 1/32 moves half as far;
  triplet notes stay where they are (§22).
- **Moving a note in time.** Drag a note sideways in its lane: its step gets more or less time, in whole 1/16 (Shift-drag:
  in 1/32, §22). The notes after it move along; the notes before it stay. The round grows or shrinks, and Round pads it to
  the next bar or beat. The time before a note stays between 1/32 (or its Rate when that is shorter) and one bar, so two
  notes of one voice are never at the same time, the order never changes and no flip is dropped. Beat 1 of a loop cannot be moved. [measured: 200 random cases with up to four
  drags each, every check ok; 36 of 36 single drags move exactly the note and the notes after it, `stats-r3.txt`]
- **Several loops, In turn** (default): one after another, one round each, then from the start. **Together**: every loop
  plays at once as its own layer, each round its own length, all counted from the song's start; the whole pattern repeats
  after the least common multiple of the rounds (§21.6). **Hold** (column) keeps the loop on show playing alone until it is
  let go; a **muted** loop (Shift-click its number) keeps its time and plays nothing.
- **Example** (scene fifth, D and A fenced, Rate Low 1/4, Mid 1/8, High 1/8): 10 chords, 26 sixteenths, a rest of 6, so
  2 bars.

## 5. Step functions in the lanes (new in round 3)

| Function | Gesture on a note in its lane | Mark | What it does |
|---|---|---|---|
| Ratchet | click: 2, 3, 4, then 1 again | the bar splits into 2, 3 or 4 parts; the last part carries the count as a digit (when it is 8 px or wider) | 2, 3 or 4 repeats, evenly inside the step, on the grid, at least 1/32 apart (so a 1/16 step holds 2); each repeat but the last is 3/4 of the spacing, the last keeps the note's Length |
| Accent | drag up; drag down: none | the bar is 11 px tall instead of 8 | velocity 1.0 instead of 0.6 (0.68 on beat 1 and the strike) at the default Accent of 50 % (§21.9) |
| Length | drag the right end | the bar's width | this note's own length, in whole 1/16 |
| Time | drag sideways (one step per step width on the page) | a 1-px orange edge at the note's start | more or less time before this note (§4) |
| Plain | alt-click | — | all four back to the voice's defaults |

Hover on a note shows a 1-px line under it and names it in the Info view ("Mid, step 3 of loop 1") with its gestures.
A quick second click counts as a click, so quick clicks step through the ratchets. Chance and tie are not offered (§19).

**Where they are stored.** Per loop, per move and per voice. A note in a lane is one voice crossing one edge, so a step
function belongs to that edge: the two chords it joins, counted from the loop's move o. The voices that sound with the
strike but do not move belong to the strike's chord.

**What happens to them when you edit** [measured: `build/hocket/corral/stats-r3.txt` and tests]:

| Edit | Step functions |
|---|---|
| Move a loop | all stay, on the same notes (they are counted from o) |
| Change Turn | all stay: the walk crosses the same edges the other way, with the same voices (5 of 5 in scenes steps and minor) |
| Add a note | edges far from the new note stay; with 5 in use, 3 to 5 still apply (8 ways) |
| Remove a note | more edges change; with 5 in use, 2 or 3 still apply (2 ways) |
| An edge leaves the loop | its step functions stay stored, unused, and come back when the edge returns (for example when the note is clicked again) |
| Two loops merge | both loops' step functions come along, counted from the target loop's move; where that changes a voice, they stay stored, unused [code] |
| A loop splits | each part gets a copy and uses those of its own edges |
| Another start chord | every edge keeps its step functions; a time move on the edge into beat 1 is not used while it is the strike; the resting voices of the old beat 1 get theirs back when it is beat 1 again |

## 6. Three ways to play it, and the choice

1. **Stations.** You pin a few chords; the walk goes from pin to pin by the shortest route. Good: you name the harmony
   directly. Bad: the route between two pins has many equal choices, and the device picks one you cannot see. A walk out and
   back retraces itself, so the return sounds like the way out, backwards. Rejected.
2. **Chord by chord.** You click the chords of the loop one after another. Good: total control. Bad: slow, easy to break (one
   wrong click and the loop is not closed), and it is the same as a list of P, L and R moves on a clock, which exists.
   Rejected.
3. **Corral.** You click notes; the loop is always the chain around them. Good: one click makes a valid, closed loop. Every
   chord keeps one of your notes, so you choose the "centre of gravity" of the harmony and the device finds the chords.
   Bad: you cannot draw any loop you like. **Chosen**, because it is the only one of the three where every gesture gives a
   closed loop and the result can be foreseen from the picture: the band you see is what plays.

A fourth idea, stamps (ready-made shapes to place), is the same as Corral with presets. It can be added later.

**From Lasso.** Corral keeps Lasso's best ideas: a closed loop, one crossing = one voice moves, and the guarantee that
every voice comes home. It drops what made Lasso hard to play. Moving the loop kept 37 % of Lasso's rhythm before its round 3
[measured in Lasso's report]; any move in Corral keeps 100 % (§8). Lasso's notes overlapped; Corral's One Voice ends every
note before the next one starts [measured: 0 overlaps in every One Voice scene].

## 7. How you play it

| Gesture | What changes in the music | What you see |
|---|---|---|
| Click a free note | It is fenced in. It joins the loop it touches (two loops merge), or starts a new loop. At most four loops. | the band grows around it |
| Drag over free notes | All of them are fenced in, in one stroke | the band grows as you go |
| Click a fenced note | It is let go. If that splits the group, the parts become loops of their own | the band shrinks |
| Drag a fenced note | The whole loop moves to any free place. Rhythm, voices and step functions stay; the loop is transposed | a light band where it will land, its fenced notes labelled |
| Click a chord on the loop, or drag the start line along the loop (U27, 2026-12-05) | The round starts on that chord | that chord gets the number; under the pointer a chord darkens and shows the start there in grey; on the start chord the line grows to 4 px |
| Click a number (Form) | Nothing: the lanes show that loop (to look at and edit). Click the loop that plays: follow again | the cell turns paper; the label over the lanes names the loop and when it plays |
| Shift-click a number | Mute or unmute that loop: it keeps its time and plays nothing | grey number; its notes grey in the lanes |
| Alt-click a number | Remove that loop. Cmd-Z brings it back | the cell empties; the Info view says how to undo |
| Click Hold | Hold the loop on show: only it plays (orange). Click again: all play | orange chip with the loop's number; orange Form cell while it plays |
| Click In turn / Together | the loops play one after the other, or all at once | an inverted chip "Together" |
| Click or drag Speed, Swing, Turn; click One Voice | every step faster or slower, swing, direction, one note at a time | the value changes |
| Sliders glyph (right of the key) | opens the settings: Notes, Round, Keys, Out, Group, Accent, Clear all loops (§21.10) | a near-black panel over the column |
| Cmd-Z, Shift-Cmd-Z | undo, redo any edit of the loops, one step per gesture | — |
| Click a voice name | That voice on or off. Off: its steps keep their time but become rests | the name turns grey |
| Drag a voice's note up or down (double-click: back) | That voice moves by whole octaves (−2 to +2) | the note's octave number |
| Click or drag a Rate or a Length (double-click: default) | that voice's step time or note length | the value; where the notes start, or how long the bars are |
| Gestures on a note in a lane | accent, ratchet, length, time (§5) | the mark of that function |

Hover shows a 1-px line under the value or note and a sentence in Live's Info view. A loop needs room above and below, so
fenced notes lie in the three middle rows; since 2026-12-05 (U28) a click, a stroke or a move past the top or bottom lands
on the note's twin, the same note with the same voice where the loop fits (`corral-face.md` §9). A loop cannot be moved
onto another one.

## 8. How far does an edit reach? [measured: `build/hocket/corral/stats-r3.txt`, all ways to add or remove one note, seven scenes]

| Edit | Onsets that stay (step and voice) | Note |
|---|---|---|
| Move a loop, any direction | 100 % | exact; every note moves by the same interval |
| Change Turn | — | the order reverses; step functions stay (§5) |
| Drag one note in time | 100 % before it; the rest moves as a block | no onset is lost or reordered |
| Add one note | 58 % on average (29–69 % by scene); 71 % of onset steps stay | the loop changes only round the new note [measured: 300 random cases] |
| Remove one note | 30 % on average | more chords change |

A change shifts the steps that follow it, so the later part of the round keeps its pattern but moves in time. Moving a
loop and moving a note in time are the safe gestures; adding and removing notes are the bold ones.

## 9. Pitch, loudness, rests, form

- **Notes.** Scale (default): Live's root and scale (§3). Chromatic: Live's root, all twelve notes.
- **Register.** MIDI note = 48 + root + the voice's pitch through the scale + an octave shift. Loop 1's first low note lies
  in the octave from 48 + root. Every other loop sits nearest to loop 1, so a change of loop is a small step.
- **Octaves.** Each voice can move −2 to +2 octaves. Low −1 puts a bass under the chord (scene octaves). Wider spreads break
  the one-line rule (§13) and are meant for several synths.
- **Velocity.** Accent 1.0. Beat 1 and the strike 1 − 0.64 × Accent, every other note 1 − 0.8 × Accent; at the default
  Accent of 50 %: 0.68 and 0.6 (§21.9).
- **Rests.** From Round, from voices that are off, from Lengths shorter than the step. Silent 1/16 per scene: 14 % (minor)
  to 59 % (hocket) [measured: `stats-r3.txt`].
- **Form.** Up to four loops, numbered 1 to 4, played in order (In turn) or at once (Together).

## 10. What one synth gets, what several synths get

- **One synth, One Voice off (default):** chords that change one note at a time. With Length Full the notes that stay keep
  sounding, so the one note that moves is what you hear change. Each round starts with the whole chord and ends with a rest
  (Round). Shorter Lengths open the chord into a line with gaps.
- **One synth, One Voice on:** one note at a time, never two. A line of small steps that takes turns across three registers.
  A voice that never moves (a lone fenced note) is then never heard (scene single).
- **Several synths:** Out (settings) = Ports or Both. Low, Mid and High go to ports 1, 2 and 3: a Port device on each synth's
  track, the same Port as Riffle's, linked by the Group letter (decision O6, §21.11). Each synth gets one line of small
  steps with its own rests, one note at a time (In turn). Turning one voice off gives two synths a hocket (scene hocket).
  [hypothesis: nobody has heard it]
- **Together:** a port still plays one voice, Low, Mid or High, of every loop, so it gets up to one note per loop at once
  (§21.6).

## 11. What is new

From the search in `docs/research/notes/tonnetz-sequencer-prior-art-2026-12-04.md` (absence is not proof):

- Tools that exist walk the Tonnetz from a list of P, L, R moves on a clock, or let you play chords by hand. None found
  makes the loop out of **the notes you want to keep**.
- **One voice moves per edge, used as the routing rule**: three outputs, and only the voice that moved gets a new note.
  Not found.
- **Voices by lattice class, counted from the loop's move**, so voices never cross, each keeps its register, and a loop can
  move anywhere without losing its rhythm. Not found.
- **Closure as a guarantee:** every loop is closed and every voice comes home to its exact pitch. Not found as a design rule.
- **One plane for every scale** (§3): the same three voices and the same guarantees on any of Live's scales, with the loss
  stated per scale. The diatonic triad cycle is known; a playable plane for every scale was not found.
- **Step functions on edges:** a ratchet or a time move belongs to one voice crossing one edge, so it survives moves and a
  change of direction. Not found.

## 12. The face (720 × 169 px, family rules)

| Part | Place | Meaning and states |
|---|---|---|
| Picture | 4, 4, 584 × 160 | black or white paper, no frame |
| Tonnetz | x 9–585, y 13.5–101.5, five rows 22 px apart | hairlines (13 % ink) and small dots; no labels on unused notes; cut at the same x as the lanes' outer grid lines |
| Fenced notes | bold label | the notes you chose; orange when held keys fence them (Keys Fence) |
| Loop | a light band of its triangles | the walk; band notes labelled in grey; two cells joined where a step repeats its note; lighter when the loop cannot sound now (muted, or waiting while another is held) |
| Start | a 2-px line across the band, on the edge into the loop's first chord; the loop's number in that chord | where the round begins; grey when the loop does not play, orange when held or when held keys made or moved it. Used for nothing else |
| Sounding chord | solid triangle, its notes as inverted chips | what sounds now; Together: one per loop; a chip turns grey if its voice is off |
| **Next** | **a square 1-px frame** | **round the next note of the loop on show: on the Tonnetz, in its voice's row and round its bar in the lane. Nothing else on the face is boxed** |
| Label strip | y 104–116, between lattice and lanes | left: which loop the lanes show and which of Live's bars ("Loop 2 · bar 2", "Loop 4 plays next: bar 4", "Loop 1 waits: loop 2 is held", "Keys fence D F (F♯ as F)", "· continues →" on a long round); orange when keys change what plays. Small grey numbers at Live's bar lines; "rest" over the round's rest; Together: a dotted line and a number where another loop starts a round again. Right: the chord that sounds |
| Lanes | x 9–585, y 116–164, three lanes | **one round of one loop**, in Live's time: a page is 1 beat, 2 beats, 1, 2 or 4 bars, whichever holds the round; longer rounds are split at bar lines. Grid: steps faint (only while the loop walks), beats light, bars stronger, the round's start and end darkest; blank paper after the round. Black bar = a note, with a 1-px tick at its start and at least 1 px of paper before the next start; grey bar = a note that cannot sound now (muted or waiting), split bar with a digit = ratchet, taller bar = accent, orange edge = moved in time; 1-px now line while the loop on show plays |
| Form | x 604, rows 0–1 | four cells 28 × 32, numbers 1–4. Ink cell = plays now (Together: all that play), paper = on show, grey cell = empty. Grey number = muted; orange = held by hand |
| Key, settings | row 2 | the key, a readout ("D Minor"; orange when Chromatic leaves Live's scale); the sliders glyph (24 × 16) at the right end opens the settings over rows 3–9 |
| In turn / Together, Hold | row 3, two halves | a switch that names itself (inverted chip "Together"); Hold with the held loop's number as an orange chip, or Off |
| Speed, Turn | row 4, two halves | label and value each |
| Swing, One Voice | row 5, two halves | Swing label and value; One Voice as a chip that names itself |
| Table head | row 6 | Note (centred over the note chips), Rate, Length (right-aligned over their values) |
| High, Mid, Low | rows 7–9, level with their lanes | name (grey = off); note in a chip of one width (filled = sounds now, in the frame = comes next; drag = octave); Rate; Length |

When stopped, the solid chord is gone and the first chord's notes carry the frame: what plays first. An empty face says
"Click a note to fence it in."

**Two pictures of now.** The lanes have a 1-px now line (time runs to the right). The Tonnetz has the solid chord, one solid
shape that moves. Both follow rule 5, each in its own view, and they show the same moment.

## 13. Reasoned exceptions to the family rules

1. **Form uses numbers 1–4, not letters A–D.** Every label on this face is a note name, and A, B, C, D are notes.
2. **One Voice is off by default** (the family default is on "where the music allows"). Here it does not: the held notes are
   what make each one-note change audible as a change of chord. With several synths each synth gets one line anyway.
3. **"Length", not "Ring"** (rule 10 says Ring = how long a note rings). Here Rate and Length are a pair of note values in
   one table (1/16 … 1/2), and the user found the old pair confusing. "Length" reads as a note value; its value "Full"
   (until the voice plays again) avoids "Hold", which the family keeps for "stop and wait" (a loop held by hand).
4. **Two label–value pairs in one row** (rows 3, 4, 5: In turn / Together and Hold, Speed and Turn, Swing and One Voice).
   The column needs rows for the key and the table head; ten rows is the limit. Left values end at x 656, right values at 716.
7. **Settings over the column** (round 5, decision O30): what is set once and not played (Notes, Round, Keys, Out, Group,
   Accent, Clear all loops) sits in a near-black panel, as in Automata 10 and fsm. The key stays on the face as a readout.
5. **"Neighbouring notes close" holds for every scene (50–100 % of steps at most 7 semitones) but is not a guarantee.**
   With Mid off, Low and High take turns 6–9 semitones apart; octave spreads wider than Low −1 break it too. Both are meant
   for several synths. The random tests leave this rule out on purpose.
6. **Crest.** One Voice off scenes: 11.6–13.1 dB, inside the rule. The two One Voice scenes: 9.9 (single) and 12.5 dB
   (hocket); a single sine line has a low crest, and the preview is a stand-in. Voices within 1.4 dB in every scene with
   One Voice off. [measured: `stats-r3.txt`]

## 14. Parameters

| Name | Range | Default | Where | Live parameter |
|---|---|---|---|---|
| Play | In turn, Together | In turn | face | yes |
| Speed | ×¼, ×½, ×1, ×1½, ×2, ×4 | ×1 | face | yes |
| Turn | Left, Right | Left | face | yes |
| One Voice | Off, On | Off | face | yes |
| Swing | 50, 54, 58, 63, 67, 71, 75 % | 50 % | face | yes |
| Low, Mid, High Rate | 1/32T, 1/32, 1/16T, 1/16, 1/8T, 1/16D, 1/8, 1/4T, 1/8D, 1/4, 1/4D, 1/2 | 1/4, 1/8, 1/8 | face | yes |
| Low, Mid, High Length | the Rate values, Full | Full | face | yes |
| Low, Mid, High on | Off, On | On | face | yes |
| Low, Mid, High octave | −2 … +2 | 0 | face | yes |
| Notes | Scale, Chromatic | Scale | settings | stored only |
| Round | Bar, Beat, Free | Bar | settings | stored only |
| Keys | Fence, Move, Step | Fence | settings | stored only |
| Out | Ports, Track, Both | Both | settings | stored only |
| Group | A … H | A | settings | stored only |
| Accent | 0–100 % | 50 % | settings | stored only |

Stored in the Set, not automatable: up to four loops, each a list of fenced notes, a start chord, its move o, mute, and its
step functions (ratchet, accent, length, time per edge and voice); the held loop. A few KB at most. In the prototype Hold is
part of this state (so Cmd-Z undoes it); in Max it should be a Live parameter (Off, 1–4) so that it can be automated, like
Automata's Hold. [open]

## 15. Scenes [measured: `build/hocket/corral/<scene>.txt` and `stats-r5.txt`, 16 bars each]

D minor unless named. Every Length is Full unless named.

| Scene | BPM | What it shows | Round | Onsets per bar | Silent 1/16 |
|---|---|---|---|---|---|
| fifth | 100 | D and A fenced: 10 chords of the scale (the default) | 2 bars | 5.0 | 19 % |
| steps | 100 | fifth with step functions: two ratchets, two accents, a short note, a note moved a 1/16 later, swing 63 % | 2 bars | 6.5 | 25 % |
| single | 96 | one note, One Voice on: D never moves, so only Mid and High play | 1 bar | 6.0 | 44 % |
| triad | 92 | D F A fenced, start on Dm: 12 chords | 2 bars | 6.0 | 25 % |
| thirds | 104 | B♭ D F, a column: 14 chords, far from home and back | 3 bars | 4.7 | 17 % |
| minor | 96 | four loops D, B♭, G, A: a progression, with a step function or two in each loop | 4 × 1 bar | 6.8 | 14 % |
| hocket | 112 | One Voice on, Mid off: its steps are rests | 2 bars | 3.5 | 59 % |
| pentatonic | 100 | Live in A minor pentatonic: sus chords, one edge kind repeats | 2 bars | 5.0 | 19 % |
| chromatic | 100 | Live in D chromatic: the twelve-note Tonnetz, major and minor chords | 2 bars | 5.0 | 19 % |
| octaves | 90 | fifth's loop moved one step right (A, E), Low an octave down | 2 bars | 5.0 | 19 % |
| held | 100 | two loops, loop 2 held by hand (orange) | 2 bars | 5.0 | 28 % |
| muted | 96 | minor with loop 3 muted: a silent bar in the form | 4 × 1 bar | 4.5 | 39 % |
| together | 100 | Together: a loop of 2 bars and one of 3 bars, One Voice, short notes; they meet every 6 bars | 2 and 3 bars | 6.3 | 43 % |
| polymeter | 100 | Together and Round Free: 12 and 26 steps, no rest; they meet after 156 steps (9¾ bars) | ¾ and 1⅝ bars | 8.0 | 38 % |
| triplets | 100 | fifth at Speed ×1½: triplet steps; the round still fills whole bars | 2 bars | 5.0 | 47 % |
| fence | 100 | Keys Fence: D and F♯ held, F♯ taken as F; the keys' loop plays instead of the drawn one | 2 bars | 5.0 | 19 % |
| move | 100 | Keys Move: E held; the loop moves until its first fenced note, D, sounds as E | 2 bars | 5.0 | 19 % |
| step | 100 | Keys Step: one key held from the start, so the first chord sounds once; nothing else until the next key | — | 0.5 | 56 % |

Every scene passes every check (§16). Pitch of solo notes within 5 cents [measured: test "the sound has the pitch of the
note"].

## 16. Checks [measured]

- `node --test devices/hocket/proto/corral/*.test.ts`: 24 tests pass (`build/hocket/corral/tests-r5.txt`). Rounds 3 and 4:
  every Live scale gives voices in order and steps of at most two scale steps; every root × every Live scale × 3 random
  settings keeps every note in the scale and passes every check; Chromatic against Live's scale is flagged; any move keeps
  rhythm, voices and step functions; Length values are exact; ratchets split the step evenly, at least 1/32 apart; 200
  random time drags keep order, flips and checks; swing lands on the grid; Turn and merges keep the step functions.
  **New in round 5:** Speed ×2, ×1½ and ×½ play the same notes in 1/2, 2/3 and 2 times the time (Round Free, set lengths),
  and at every Speed a round fills whole bars; Together: each layer's notes equal what its loop plays alone, the pattern
  repeats after the least common multiple and the layers start together only there (scenes together, polymeter, minor);
  mute keeps the loop's time and removes only its notes, in both modes, and a held loop plays alone; Keys Fence equals the
  drawn loop round the held notes, snaps F♯ to F, adds a layer when Together, and lets go cleanly; Keys Move moves every
  note by the same interval (Chromatic, Minor, Minor Pentatonic; seven keys each) and nothing else; Keys Step plays one
  chord per new key, as the clock would (repeats and offsets included), and nothing without a key; an accent is 8.9 dB
  louder than a plain note in the preview.
- `render.mjs corral`: 19 renders (default and 18 scenes), every check ok: pitch on scale, onset on grid, valid notes, one
  voice moves at a time (in each layer), a voice never sounds twice at once (in each layer), small steps, home again, no
  drone, neighbouring notes close, One Voice ends each note before the next, engine = pattern, loop repeats (also for 24 and
  39 beats in Together); raw peaks −1.8 to −12.6 dB, limiter idle.
- A scripted mouse pass (`build/hocket/corral/gestures.js`, result `gestures.txt`): 70 of 70 checks, among them the round-4
  set and, new: Form click = look, follow again, edit a loop that does not play and undo it, Hold moves and lets go, Shift-
  click mute, Alt-click remove, Cmd-Z and redo, one undo per drag, the page that jumps at a round start and not inside it,
  "plays next", "waits", a long round in two pages ("continues", "end of round"), Together looking at loop 2 with its own
  bars, Keys Fence label and letting go, the settings (Notes, Round, Keys, Out with port routing, Accent, Group, Clear all
  and its undo), Speed ×1½.
- Text alignment, measured on the canvas at 1× and 2× (`build/hocket/corral/align.js`, results `align-r5@{1,2}x.txt`,
  before the fixes `align-r5-pre@{1,2}x.txt`): §21.5.

## 17. Round 1 (design rounds before the readers)

Five rounds of pictures (`build/hocket/corral/r1…r4-*.png`, `final-*.png`, sheets `sheet-r*.png`, `final-sheet-*.png`; the fifth design round's `r5-*` pictures were overwritten by round 5 (§21); the
round-3 pictures reuse the prefix `r3-`, so round 1's third set was replaced). An inset chord triangle read as an
arrowhead, so it fills its cell. A label on every note was a sea of letters, so unused notes became dots. Knock-out discs bit
the solid chord, so its notes became inverted chips. Letters in the band read as notes, so loops got numbers. The loop
number read as a subscript, so the start chord became a darker cell. Hairlines between pixel rows, so the lattice moved to
half pixels.

## 18. Round 2 (2026-12-04): two readers, and what changed

Section numbers in this section are those of the round-2 document.

**Quiz** (a fresh reader, only `r5-minor-light@2x.png`): the chord, the four loops and "loop 2 plays" were right. It could not
tell what comes next: the lattice circled the target note (E♭) while the column framed the source note (D3), two marks for
one signal that did not agree. It found the start triangle but named it vaguely, got "one bar" but not how a round begins,
and could not tell "held" from a still with no orange. It did not see how the lattice and the lanes belong together,
whether the lanes are a record or a plan, or what filled, hollow and grey notes mean. New quiz on the new picture:
`build/hocket/corral/quiz2.md` (`r2-minor-light@2x.png`).

**Gemini's six points** (weighed by the coordinator; all taken over):

| Point | What changed |
|---|---|
| 1. One Voice off by default | Done (§8, §11.2). One Voice on is now strict: one note at a time, also on beat 1, so a mono synth never gets three notes. The lap rest is silent in both modes. |
| 2. Octave offsets per voice | Done: Low, Mid, High −2 … +2, set by dragging the voice's note (no extra row). |
| 3. The snap forbids a fifth or a third move | Checked: true, (a − b) mod 3 = 0 allowed only every third place. Replaced by a frame per ring (§2): any move keeps rhythm and voices, and right = a fifth up. The snap is gone. (Round 3 replaced the frame by the move o.) |
| 4. Scale mode | Done for seven-note scales (§2). Closure and no crossing hold [measured]. A fifth-edge flip repeats the triad; this cannot be avoided (§2). Other scales: chromatic, orange. (Round 3: every scale.) |
| 5. Face: no landmarks, one next cue, link lattice and lanes, lanes = plan | The grey "D" landmarks are gone. "Next" is one mark, a square frame, in all three views on the same note. The round that plays now has its band's grey behind the lanes. |
| 6. Do not oversell "rhythm from shape" | §3 now says the shape sets only the order; the paces are a table. |

**Looked at and judged** (`r2-*.png`, sheets `r2-sheet-{light,dark}@{1,2}x.png`, states `r2-sheet-states@2x.png`): the frame
reads at 1× and 2× and in both themes; the lattice is calmer without landmarks.

## 19. Round 3 (2026-12-04): the user's four points, and timing

**1. "It does not follow Live's scale and its root."** True: Chromatic was the default and ignored Live's scale; Scale
mode worked only with seven notes. Now Corral follows Live's scale and root by default, for every Live scale (§3). One
formula covers all scales; for each, Corral picks the steps that lose least, and the face shows what is lost (joined
cells, the frame on a repeated note, chord names that are not triads, the key's Info text). Chromatic is a choice and turns
orange when it leaves Live's scale. Labels name what sounds, root included. Tested for every root × every Live scale; no
note leaves the scale.

**2. "How note lengths are set is not clear."** The old words were Pace (a step's time) and Ring (a share of it). Now two
plain columns per voice: **Rate** (how long one step takes) and **Length** (how long the note rings, as a note value or
Full). Each shows in the lane: Rate is the thin grey step line, Length the black bar. A single note's length is dragged at
its right edge.

**3. "The lower lanes need a light grid."** Done: 1/16 faint, beats light, bars as before, loop starts darker; about 5, 10
and 20 % ink on white (9, 15, 28 % on black).

**4. "How can you set ratchets?"** Step functions in the lanes (§5): accent (click), ratchet 2–4 (drag up), length (drag the
right end), time (drag sideways), plain again (double-click). One gesture and one mark each; all on the grid; stored per
loop, edge and voice, so they survive moves, transpositions and Turn; what happens on add, remove, merge and split is in §5.

**Timing** ("Do I have any way to influence the timing?"). Yes, now directly: the Tonnetz decides what, the lanes decide
when. Rate gives each voice's default step time; dragging a note sideways gives its step more or less time, in 1/16; the
notes after it move along and Round pads the round; Swing delays every second 1/16. Guarantees: never two notes of one
voice at once, the order never changes, no flip is dropped, beat 1 stays on the beat (§4).

**Not done, and why:**

- **An offset per voice** (one voice always a bit late). It would put two voices' moves at the same time or swap them. That
  breaks "one voice moves at a time", and with One Voice on, two notes would overlap. Swing and per-note drags cover the
  feel without that.
- **Chance per step.** The lanes promise the plan: what you see is what plays. A note that may or may not sound makes the
  plan a guess, and the loop no longer repeats exactly. Muting a voice already gives rests you can see.
- **Tie or legato.** The next note of a voice is always another pitch, so a tie would be a glide, which needs two notes of
  one voice at once. That breaks "a voice never sounds twice at once" and One Voice. Length Full already rings up to the
  voice's next note.

**Changed words:** loop (not ring) for the chain of chords; Round (not Lap); Rate (not Pace); Length (not Ring); Full (not
Hold) for a note that rings until its voice plays again (§13.3).

**Other changes.** The ring's frame f became the move o (a pair, not a number), so voices and step functions travel with
every move in every scale. The fine grid (12 per 1/16) carries ratchets and swing. Scene steps shows every step function;
scene minor carries one or two per loop; scenes pentatonic and chromatic show other scales; scene scale is gone (Live's
scale is now the default).

**Looked at and judged** (`r3-*.png`; sheets `r3-sheet-{light,dark}@{1,2}x.png`; states `r3-sheet-states@2x.png`: stopped,
empty, a loop drag, Chromatic against D minor, a hover on a lane note, a time drag, a ratchet drag). Fixes after the first
look: "Rate" and "Length" ran together in the table head (Rate moved left); the step lines were too dark (lightened to 32 %
ink); the empty state showed a hover label under its sentence (only in the picture script). Still weak: the accent is only
2 px taller at 1× [hypothesis: easy to miss, quiz question]; a note with its own length has no mark beyond its width.

**Quiz** for a new reader: `build/hocket/corral/quiz3.md` on `r3-minor-light@2x.png`: the six old questions plus ratchet,
Rate and Length, and timing. Round 4 changed the gestures and marks of §5 (click = ratchet, drag up = accent, alt-click =
plain) and removed the step line and the grey behind the lanes.

## 20. Round 4 (2026-12-04): the third reader, and lattice and lanes as one sheet

**Quiz 3** (a new reader, only `r3-minor-light@2x.png`, nine questions): right 1, 2 (a guess), 3, 4 and 9 (it found the
orange note, but not what it did to the notes after it); half right 6, 7 (it found the split notes but could not count the
repeats) and 8 (the column right, the note with its own length a guess). **Wrong for the third time: 5, where a loop starts**
(the darker numbered cell does not read as a start; it guessed the boxed E). It could not tell what a box means (next,
current or root), which blocks in the lanes belong to which loop, or what the thin grey lines and the grey shading mean. It
expected drag sideways for timing (as built) and a click for a ratchet (round 3 used drag up).

| Point | What changed |
|---|---|
| 1. The user: lattice and lanes are not aligned | Now one sheet: the lattice is cut where the lanes' outer grid lines are. **Measured on the rendered PNGs** (`r4-minor-light@1x.png`, `@2x`): lattice ink from x 9 to x 585, lanes ink from x 9 to x 585, at 1× and at 2× (before: lattice 15–576, lanes 9–585). Row lines end on those columns; diagonals are cut half a pixel inside so their width ends there too. |
| 1b. Can the lattice's columns match the lane grid? | Checked, not done. A lattice column is 28 px, a beat in the lanes 36 px (9 per 1/16). Matching needs one of three changes, each worse than the misfit: a 36-px lattice (rows 31 px apart do not fit five rows above the lanes; squeezed rows would be clearly flat), a 27-px lattice (every second row on half pixels, soft at 1×), or 7 px per 1/16 (28 = a beat, but four bars are 448 px, five bars an odd page, and ratchets 22 % narrower). The edges and outer lines agree; the columns do not, and nothing on the face suggests they should. |
| 2. Where a loop starts | One start mark, used for nothing else: a 2-px line across the band on the edge into the loop's first chord, the number beside it. The darker start cell is gone. The same mark stands over the lanes: in a strip between lattice and lanes each round has a short 2-px tick, its loop's number and a hairline to its end. So the number ties each part of the lanes to its loop on the lattice. To make room, the lattice rows are 22 px apart instead of 24 (a little flatter than equilateral). |
| 3. Ratchets that can be counted | Parts stay apart: repeats are at least 1/32 apart (a 1/16 step holds two; a click past that goes back to 1, with a sentence in the Info view), so a part is at least 2 px wide with a gap of 2 px or more at 1×. The last part carries the count as a white digit. Gesture: click, the gesture the reader expected; quick clicks step on. |
| 4. Accent at 1× | 11 px tall instead of 8 (it was 10). Gesture: drag up (down: none). |
| 5. One meaning for the box | Checked: the face draws a frame in three places, all "next" (lattice, voice row, lane). Nothing else is boxed. The Form cells are filled cells, not frames. |
| 6. The grey Rate line and the grey shading | Both removed. Rate now reads as how far apart the notes start (the column says the value); the loop numbers over the lanes say which part belongs to which loop, and the now line says which part plays. |

**Other changes.** Plain again is alt-click (double-click would fight quick ratchet clicks). Gestures, Info texts and
page text follow. Everything else is as in round 3.

**Looked at and judged** (`r4-*.png`; sheets `r4-sheet-{light,dark}@{1,2}x.png`; states `r4-sheet-states@2x.png`):
the cut lattice and the lanes read as one sheet; the start spokes and the numbered strip read together; at 1× the ratchet
digit is small and soft but readable, the parts countable; the accent is clearly taller.

**Quiz** for a new reader: `build/hocket/corral/quiz4.md` on `r4-minor-light@2x.png`, the same nine questions.

## 21. Round 5 (2026-12-04): the user's test of round 4

The user tried round 4 ("better already") and asked for: a way to mute and to remove a loop; one Speed; Round easier to
find; polymeter; aligned texts. Then four decisions followed: **U7** In turn / Together, **U8** Keys Fence / Move / Step,
lanes that page by round with a look-at, an audible accent, a settings menu (**O30**) and an Output as in Riffle.
Pictures: `r5-*.png`, sheets `r5-sheet-{light,dark}@{1,2}x.png`, states `r5-sheet-states@2x.png` (menu, look, waits, muted,
Together on loop 2, a long round on two pages, stopped, empty, ratchet). **The face at 1×:** `r5-minor-{light,dark}@1x.png`;
**the open menu at 1×:** `r5-state-menu-{light,dark}@1x.png`.

### 21.1 Mute and remove per loop

- **Shift-click a Form number: mute.** The loop keeps its time and plays nothing, In turn and Together. Its number turns
  grey (rule 8: grey = cannot sound now), its band and start line lighter, its notes grey in the lanes, and while its silent
  round passes its Form cell is a grey chip. A muted layer does not count for the length of the whole loop in Together.
- **Alt-click a Form number: remove.** As fsm clears a cell. Its step functions go with it. The Info view says "Cmd-Z
  (Ctrl-Z) brings it back".
- **Undo.** The page's frame now keeps a history of the pattern state: Cmd-Z / Ctrl-Z undoes, Shift-Cmd-Z redoes, one step
  per gesture (all edits of one mouse press are one step). It stands in for Live's undo: in the device the pattern is one
  stored-only parameter, and a write to it is one undo step in Live [sourced: `docs/research/notes/m4l-state-persistence-and-settings-menu-2026-12-02.md`, §4.3, Ableton's guidelines on the undo history]. Whether Cmd-Z then restores exactly the older pattern is [open] (as for Riffle, R13).
- **Why gestures, not chips.** Decision O30 puts them on the Form cells; the column has no free row. They are found through
  the page text and each cell's Info text ("Shift-click: mute … Alt-click: remove"). [hypothesis: a newcomer does not find
  Shift and Alt without the Info view; quiz 5 asks]
- **Clear all loops** is in the settings, away from quick reach (as fsm's Clear All), also undoable.

### 21.2 Speed

One parameter on the face: ×¼, ×½, ×1, ×1½, ×2, ×4. **×1½ is the triplet choice**: six steps per beat. It scales every Rate,
Length and step function. The grid stays 1/48 beat, so a step is 48, 24, 12, 8, 6 or 3 ticks; all are whole numbers, and a
bar (192 ticks) and a beat (48) hold whole steps at every Speed. So Round Bar still fills whole bars of Live, and the lanes
can show Live's real bars. Kept in real time: the no-drone cap (one bar) and the ratchet spacing (1/32). The gap before a
held voice's next note is a quarter step. Swing at ×4 has only three ticks per step, so its seven values fall on 0, 1, 2 or 3
ticks. [measured: test "Speed"; scene triplets]

### 21.3 Round: easier to find

- Round moved into the settings (O30). Its row has one line under it that says what the chosen value does: "A rest fills up
  to the next bar." / "… next beat." / "No rest: loops drift against bars."
- The lanes show the round itself: the page is one round, its start and end are the darkest lines, the rest after the last
  step has no step lines and the word "rest" above it, and the page after the round's end is blank paper.
- **More choices checked, not added.** "2 bars" is Bar with a walk over one bar; "a length in 1/16" is Free with a time drag
  on the last step. Both can be had now without a new word; a new value would also need a new line of text in the settings.

### 21.4 Polymeter and polyrhythm

- **Polyrhythm** comes from the per-voice Rates (inside one loop, as before).
- **Polymeter** comes from Round Free (a round drifts against Live's bars) and from Together (loops of different lengths
  at once). **Where Live's bars fall:** the lanes are in Live's time. Small grey numbers stand at Live's bar lines in the
  strip, and the label gives the position: scene polymeter shows "Loop 1 · 4.4 – 5.2", a round of three beats from bar 4
  beat 4 to bar 5 beat 2, with bar 5's line inside it.

### 21.5 Text alignment, measured

`build/hocket/corral/align.js` reads the canvas pixels (light, scenes fifth and minor) and compares each text's ink box with
what it should sit on, at 1× and 2× (`align-r5-pre@*.txt` before, `align-r5@*.txt` after the fixes).

| Text | Before | After (1× / 2×) |
|---|---|---|
| Note names in the lattice circles | within 0.5 px of the circle centres | unchanged: 0 to +0.5 / +0.25 px |
| **Voice notes under "Note"** | **chips left-aligned, their text 3 px left of the header, their boxes 4 px left of it** | **chips of one width (24 px), text and header both centred on x 645: −0.5 to −1 / 0 to −0.25 px** |
| Rate and Length values under their headers | right edges 0 to −1 px | the same (the −1 is the glyphs' side bearing) |
| Left-half values (rows 3–5) | 666 (Play) against 656 (Speed, Swing) | all end at 656: In turn / Together became a switch that names itself |
| Form numbers 1–4 in their cells | −1.5 to +0.5 px (the digit 1 leans left) | −0.25 to +0.5 / 0 to +0.5 px (the 1 is set 2 px right) |
| Strip: bar numbers | — | on the label's baseline, 2 px after their tick |
| Chord name | — | ends on the lanes' right grid line (x 585) |
| One Voice chip text | — | +0.5 / −0.5 px from the chip's centre |

Left as is: a value ending in the digit 1 stands up to 2 px inside its right edge (the digit's own side bearing).

### 21.6 In turn / Together (U7)

- **Together:** every loop that is not muted plays at once, each as its own **layer** with its own round length. All layers
  count from the song's start, so each layer is at (song position mod its cycle): a loop that is unmuted comes back in step.
  The whole pattern repeats after the **least common multiple** of the layers' cycles (scene together: 2 and 3 bars → 6;
  polymeter: 12 and 26 steps → 156 steps). Hold keeps one loop alone, as In turn.
- **What each layer keeps:** one voice moves per step, small steps, home again, a voice never twice at once, One Voice.
  [measured: test "Together": each layer's notes equal what its loop plays alone; the layers start together only at 0 and
  the lcm]
- **What Together relaxes, and why.** Across layers, several voices move at once, two layers can each sound a Low note, and
  the line of all notes can jump between layers, so "one voice moves at a time", "a voice never sounds twice at once" and
  "neighbouring notes close" now hold **in each layer**. That is what Together is for: layers that run against each other.
  The checks test them per layer.
- **One synth:** up to 3 notes per loop at once with One Voice off, 1 per loop with One Voice on: with four loops 12 or 4
  [code]; scenes together and polymeter have at most 2 at once (One Voice on, two loops) [measured: `stats-r5.txt`]. The
  preview has five notes per voice.
- **Several synths:** port 1, 2, 3 = Low, Mid, High **of every loop**, as In turn, so a switch between In turn and
  Together never re-routes a synth. A port then gets up to one note per loop at once: its synth should be polyphonic, or the
  user mutes loops. Rejected: "loop × voice" (ports 1–12): it needs more ports than Riffle's eight, re-routes when you switch
  modes, and loses the register split that O6 is about. Written down as the rule for the Port (§21.11).
- **Face:** the lattice has one solid chord per loop; the lanes show the loop on show in its own cycle; the other loops show
  only a dotted line with their number where they start a round again.

### 21.7 Keys: Fence, Move, Step (U8)

Held MIDI notes never pass through; they steer Corral. The prototype's keyboard sets `host.held`. Keys is in the settings.

- **Fence (default).** The held notes are the fenced notes; Corral plays the loop round them. The held pitch classes become
  lattice notes that touch, as near as possible to loop 1 (tried from every place of the lowest key's note). **In turn:**
  the keys' loop plays instead of the drawn loops while keys are held; the drawn loops wait (shown, silent). **Together:** the
  keys' loop is a layer of its own beside the drawn ones. Why: Together is about layers; replacing all layers by one would
  throw the polymeter away. **Let go:** the drawn loops come back at once, in step with the song. **A key outside the scale**
  (Notes = Scale): it becomes the nearest scale note, the lower one on a tie (F♯ in D minor → F), and the label says so:
  "Keys fence D F (F♯ as F)". Why not ignore it: every key then does something, and the result stays in Live's scale.
  **Shown:** fenced notes in orange on the lattice, the keys' loop's start line orange, the label orange. [measured: test
  "Keys Fence"; scene fence]
- **Move.** The lowest held key moves every loop by one lattice move, so that the lead loop's first fenced note becomes
  the key's note, **by the nearest way** (at most half an octave up or down; the key's octave does not matter, so the loops
  stay in their register). One move for all loops keeps the progression; moving each loop to the key would put every loop
  on one note. Rhythm, voices, step functions and lengths stay; every note moves by the same number of scale steps
  (semitones with Chromatic). While a key moves the loops, the lattice cannot be edited (the drawing would not be where it
  sounds). **Shown:** start lines and label orange: "keys move it D → E". [measured: test "Keys Move", three scales, seven
  keys]
- **Step.** Each new key plays the next chord of every layer; the clock does not move the loop. A key plays the chord as the
  clock would: its repeats, accents and lengths (Full = until this voice's next step at its Rate). Several keys that arrive
  in the same tick (1/48 beat) count as one press, so a chord on the keyboard is one step. **Start:** the walk begins at the
  strike; a key held while the transport starts counts as one press. **Stop:** notes end. The prototype counts presses only
  while the transport runs (the frame calls the core only then). [measured: test "Keys Step"; scene step]
- **How this maps to Max.** Corral becomes a MIDI effect: `notein` (or `midiin`) at high priority. Fence and Move change
  the pattern: the held set goes to v8, which recompiles and rewrites the table; the player uses it from the next step after
  the write, so a key can act up to one v8 delay late [open: how late, as Riffle's R2]. Step must not wait for v8: v8 writes
  the next event's notes ahead into the player's table, and a key-down in the high-priority thread plays them at once and
  moves a counter in the patch; v8 learns the counter afterwards (as Riffle's "mem" message). Whether Step should also play
  while Live is stopped (keys only, lengths from the tempo) is a choice for the device [open; recommended: yes].

### 21.8 The lanes: one round of one loop

- **One page = one round of one loop**, in Live's time. The page is as wide as the round needs: 1 beat, 2 beats, 1, 2 or 4
  bars. Rounds longer than four bars are split at bar lines; the label says "continues →" and, on the last page, "end of
  round". Pages change only at round starts (and at the split bar lines of a long round). [measured: gestures "the page jumps
  to loop 3, bar 3", "inside the round it stays", two pages of thirds at ×½]
- **The label says which loop and which bars:** "Loop 2 · bar 2". **Following** (the default): the lanes show the loop that
  plays now; its now line runs. **Look at** (rule 11): a click on a Form number shows that loop, to look at and to edit. If it
  does not play now, the label says when it will: "Loop 4 plays next: bar 4", without a now line; if it cannot play
  (another is held, or the keys' loop plays): "Loop 1 waits: loop 2 is held", its notes grey. A click on the loop that plays
  returns to following. Edits on a loop that does not play work and show as they will play. [measured: gestures]
- **Together:** the lanes show the loop you look at (by default loop 1, or the keys' loop) in its own cycle, with its own
  now line; the other loops show a dotted line and their number where they start a round.
- **Hold has its own control** in the column (row 3): "Hold Off" or the held loop's number as an orange chip. A click holds
  the loop on show, moves the hold to it, or lets go when it is already held.

### 21.9 Accent you can hear

The user could not hear the accent: plain notes had 0.70–0.82, the accent 1.0, and the preview followed velocity linearly.
Now: **plain notes 1 − 0.8 × Accent, beat 1 and the strike 1 − 0.64 × Accent, the accent 1.0.** Accent (settings) is how
much quieter the other notes are, 0–100 %, default 50 %: 0.6 and 0.68. The preview's level follows **velocity²** and a loud
note has a little more second harmonic (+0.25 × vel²). **Measured:** in a render of the loop of fifth, High voice only, every
second High note accented, the accented notes are **8.9 dB** louder than the plain ones (RMS over 30 ms after the attack)
[measured: test "accent", `tests-r5.txt`]. The preview's gain was raised by 4 dB to keep the level: raw peaks −1.8 to
−12.6 dB.

### 21.10 Settings (O30)

As in Automata 10 and fsm: the menu holds what is set once and not played; everything playable stays on the face.

- **Entry:** the sliders glyph at the right end of row 2, next to the key (24 × 16; automata's is 24 × 18, our rows are 16
  px). It is inverted while open. Not stored: the device loads closed. Drawn at 1× and looked at: it sits under Form cell 4,
  about 12 px below its number, and does not crowd the Form row (`r5-minor-light@1x.png`).
- **Panel:** near-black (`#1f232c`, Live's display background) over the column's rows 3–9 (x 600–718, y 52–164). Form, key
  and glyph stay visible. Flat text: the label left in grey, the chosen word in Live's display colour (`#ffb532`), the same
  palette as Automata 10's settings.
- **Entries:** Notes (Scale · Chromatic), Round (Bar · Beat · Free) with its line of text, Keys (Fence · Move · Step), Out
  (Ports · Track · Both), Accent (drag) and Group (click: next letter) in one row, Clear all loops.
- **In Live:** stored only, not automatable, not on Push, they travel with presets. Notes and Round lose their automation lane
  (they had one in round 4).

### 21.11 Output, as in Riffle

- **Out** (Ports · Track · Both, default Both) and **Group** (A–H) are Riffle's. Track: every note on Corral's own track.
  Ports: Low, Mid, High to the ports with voice 1, 2, 3 of the same Group letter. In the prototype the routing is in the event
  log: each note's `x` is [event, repeat, port (1–3, 0 = not to the ports), on the track (1/0), loop]
  (`build/hocket/corral/<scene>.json`).
- **One Port for both sequencers.** Riffle's Port compiles the pattern with the same core and keeps its voice (R10). To serve
  Corral too it would need to know: which sequencer sent the pattern (a type in the `pat` message) and carry both cores;
  Corral's pattern (loops with fenced notes, start, move, mute, step functions; hold; the parameters; Live's root, scale and
  tempo), which is larger than Riffle's (up to about 600 numbers with four loops full of step functions [code: estimate]);
  the held keys at high priority (Fence and Move change the notes; Riffle sends its keys the same way); in Step, each press
  and the position it played (as Riffle's `mem`). Voice 1–3 = Low, Mid, High of every loop; voices 4–8 stay silent with
  Corral. Octave and Gate work as with Riffle. [hypothesis: nobody has built it]

### 21.12 Note starts at 1×

At 1× with Length Full (the default) the lanes read as long solid bars: a note started only after a few pixels of paper, and
a reader could not see the rhythm (coordinator, after round 5). Now every note has a **start tick**: a 1-px line from the
bar's top up to an accent's height (3 px above a plain bar), in the bar's own colour (grey when it cannot sound). An accent is
already that tall and needs none; a note moved by hand keeps its orange edge, which covers the tick. And a bar always ends at
least 1 px of paper before the next start in its lane, also where a ratchet's parts or rounding would let them touch. Looked
at in `r5-minor-{light,dark}@1x.png` and `r5-steps-{light,dark}@1x.png` and at 2×. [code]

### 21.13 Kept

Everything else is as in round 4: the cut lattice, the start mark, the frame that means "next", the step functions and
their gestures, the Info texts (updated for the new controls), the One Voice and register rules.

**Quiz** for a new reader: `build/hocket/corral/quiz5.md`, the nine questions on `r5-minor-light@2x.png` and
`r5-state-look-light@2x.png`, and two on what the lanes show and when they jump.

## 22. Round 6 (2026-12-04 and 05): dotted, triplet and 1/32 Rates

The user asked why Rate and Length have no dotted and triplet values. Now they have, per voice, so voices can play real
polyrhythm against each other: High at 1/8T against Low at 1/8 is 3 against 2. Only the core changed (`rates.ts`,
`core.ts`, the tests); the face is being redesigned elsewhere and was only kept from breaking.

- **Values**, sorted by length, with Live's labels: Rate 1/16T, 1/16, 1/8T, 1/16D, 1/8, 1/4T, 1/8D, 1/4, 1/4D, 1/2;
  Length the same and Full. "3/16" is gone: it is 1/8D. Defaults as before (Rate 1/4, 1/8, 1/8; Length Full).
- **Old presets and scenes keep their durations.** The indices moved (1/16 was 0, now 1), so a preset stored before round 6
  maps Rate 0–3 to 1/16, 1/8, 1/8D, 1/4 and Length 0–5 to 1/16, 1/8, 1/8D, 1/4, 1/2, Full (`migrateParams`). The device
  must store a format number with its pattern to know when to map [open: how the Max device marks it]. The scenes now name
  their values ("1/8D"). All 18 scenes compile to exactly the notes of round 5 [measured: snapshot of every scene before and
  after, 18 of 18 identical].
- **Time stays exact.** Every value is a whole number of sub-steps at ×1 (1/16T = 8, 1/16D = 18 of the 1/48-beat grid).
  Positions inside a round are summed exactly and put on the grid once per note, so nothing drifts. At ×¼, ×½, ×1 and ×2
  every value is exact; the grid cannot hold triplet Rates at ×1½ (ninelets) or 1/16D at ×4: there a note is on the nearest
  sub-step, at most half a sub-step (1/96 beat) off, and the round keeps its length [measured: test "every Rate at every
  Speed", which also lists exactly these four cases].
- **Drag:** still in whole 1/16 steps; the notes after it move by exactly that. A step stays at least 1/16, or its Rate when
  that is shorter, so a 1/16T, 1/8T or 1/16D step can be made longer but not shorter by a drag [measured: test "a drag in a
  triplet voice"].
- **Ratchet inside a triplet step:** repeats are spread evenly and exactly when the step divides: 2 in a 1/8T step (8
  sub-steps apart), 2 or 4 in a 1/4T step. 3 in a 1/4T step falls on 0, 11, 21 (the nearest sub-steps). A 1/16T step is
  shorter than two 1/32 and takes no ratchet. Changed with this: in a swung step, whose length the count does not divide,
  the repeats are now spread evenly too (before, the last one took the remainder); this touches no scene [measured: test
  "a ratchet inside a triplet step"; snapshot].
- **Swing** moves only notes that fall on an odd 1/16 of the grid. Triplet notes and other notes off the 1/16 grid stay
  where they are, so a triplet voice is not swung. At 67 % a swung off-beat 1/16 lands exactly on the second 1/8T of the
  beat, so a swung straight voice and a triplet voice meet there [measured: test "swing moves only notes on an odd 1/16"].
- **Together:** each loop's cycle is the exact sum of its steps (padded to whole bars or beats unless Free); the whole
  loop is their least common multiple, and it repeats exactly [measured: test "Together with triplet and straight loops"].
- **Renders:** fifth, minor, together (×1½) and steps (×4, swing 67 %) with triplet and dotted Rates pass every render
  check (on the grid, one voice moves at a time, no drone) [measured: offline render, no audio played].
- **Face:** the Rate column is 22 px wide; "1/16T" and "1/16D" are drawn a little smaller there (down to 8 px type) so they
  never run into the note chip. Nothing else moved. Gesture checks 70 of 70.

**Then 1/32 and 1/32T (2026-12-05, the user: "Why no 1/32?").** Both now sit at the short end of Rate and Length: 1/32T =
4 sub-steps, 1/32 = 6. The lists are 1/32T, 1/32, 1/16T, 1/16, 1/8T, 1/16D, 1/8, 1/4T, 1/8D, 1/4, 1/4D, 1/2 (Length: and
Full).

- **Presets:** the indices moved again. `migrateParams(p, round)` maps a preset of round 5 (and before) or of round 6 to
  the same durations. The 18 scenes still compile to exactly the notes of round 5 [measured: snapshot, 18 of 18].
- **Ratchet:** hits stay at least 1/32 apart in Live's time, so a 1/32 or 1/32T step takes no ratchet (a ratchet set
  there plays once); a 1/16 step holds two, as before [measured: test "1/32: a ratchet needs at least 1/32"].
- **Swing and 1/32 (decided):** a note on an odd 1/16 moves by the swing; a note on an odd 1/32 moves by half of it, so it
  stays halfway between its two 1/16s. That is what stretching the first 1/16 of each 1/8 and squeezing the second would
  give at those points, and it can never collide: at 75 % the 1/32 notes of a beat fall on 0, 9, 18, 21. Leaving them
  would put the swung 1/16 onto the next 1/32 at 75 %; moving them with the full swing would put the last one onto the
  next 1/8. With swing 54, 63 or 71 % half the swing is half a sub-step, rounded up. Triplet notes still stay. One more
  guard: swing never moves a note onto or past the next one (it could, with a swung 1/16 followed by a 1/32T step); such
  a note then lands one sub-step before the next [measured: tests "swing and 1/32", "swing never moves a note onto or
  past the next one", 300 random fences at every Speed].
- **Nudges in 1/32 (the user's decision, 2026-12-05): a plain drag moves a note by whole 1/16, a Shift-drag by 1/32.**
  A step now stores its nudge as `n`, in 1/32 (before: `d`, in 1/16). A state stored earlier still plays the same: a `d`
  is read as `n = 2·d`, `migrateState` rewrites it, and `setStep` turns a `d` from an older face into `n` [measured: test
  "old states"]. The face calls one function:
  `nudge(state, compiled, params, event, delta, unit = 32, from?) → number | null`: it moves the note of `event` by
  `delta` steps of 1/`unit` (16 plain, 32 Shift) from `from` (the nudge at the press, so a drag does not add up), clamps,
  stores and returns the nudge in 1/32; null for beat 1 of a loop and for the keys' loop. The rules stay: the notes after
  it move along, beat 1 never moves, no flip is lost, a voice never sounds twice at once. The step before the note stays
  at least 1/32 (or its Rate, when that is shorter: 1/32T and 1/16T steps cannot be made shorter) and at most 16 steps;
  this floor was 1/16 before, which would have kept a Shift-drag from moving a 1/16 note earlier at all. With a plain
  drag the change stays whole 1/16 even when clamped [measured: test "a 1/32 nudge on 1/16 and on triplet Rates", 1/16,
  1/8, 1/8T, 1/16T, 1/32; gestures 71 of 71, with a Shift-drag].
- **Swing comes after the nudge.** A nudge moves the note on the straight grid; swing then treats it like any note at the
  place where it lands: on an odd 1/16 it moves by the swing, on an odd 1/32 by half of it, elsewhere not at all. So a
  note on a beat nudged a 1/32 later moves half the swing more [measured: test "swing comes after the nudge"].
- **The 18 scenes** still play exactly the notes of round 5: a test holds a fingerprint of each scene's compiled notes,
  taken from round 5's code [measured: test "the 18 scenes play exactly the notes of round 5"].
- **Exactness:** 1/32T and 1/32 are exact at ×¼ to ×2, except 1/32T at ×1½ (2⅔ sub-steps); 1/32 at ×4 is 1½ sub-steps.
  Both are on the nearest sub-step, at most half a sub-step off, without drift [measured: test "every Rate at every
  Speed"]. At ×4 a 1/32T step is a single sub-step (1/48 beat).
- **Lanes:** at the new scale of the face variants (1 px = 1/48 beat) a 1/32 is 6 px and a 1/32T 4 px. With the start tick
  and the 1-px gap each note still reads as its own: a tick, a bar of 3 to 5 px, paper before the next
  (`build/hocket/corral/r7-vA-32-{light,dark}@{1,2}x.png`, all three voices at 1/32 or 1/32T). The variants' faces were
  not touched; corral-vA, vB and vC build with this core and pass their layout test (11 of 11).

## 23. What could go wrong

- **Shift and Alt on Form cells are hidden.** Mute and remove are found only through the Info text and the page.
  [hypothesis]
- **The page changes its scale.** A 1-bar round fills the lanes as a 4-bar round does; only the label and the bar numbers
  say how long it is. [hypothesis: a reader may take all rounds for equally long]
- **Together can be dense.** Four loops with One Voice off may sound 12 notes; a port may get four notes at once. The
  neighbouring-notes rule holds only per layer. [code]
- **Long common cycles.** Round Free with Together can give a whole loop of many bars (156 steps in scene polymeter). The
  device need not show it; the frame's checks look at most 512 beats. [code]
- **Keys Fence places notes by a rule** (touching, near loop 1). With far-apart keys the group may not touch; then only the
  first touching group is used and the others are grey. [code]
- **Keys Step and overlapping notes.** Keys faster than a note's length let a voice sound twice at once; the device should
  end a voice's note when the voice plays again (as One Voice does). [open]

- **Scale repeats.** With seven- and five-note scales one kind of edge repeats a note: about one step in three plays its
  note again. A single-note loop has 3 different chords, each twice. [hypothesis: may sound static]
- **Other scales sound different.** Five- and six-note scales give sus chords, quartal chords and clusters, and steps up to
  5 semitones. In Whole Tone right is a tritone. [hypothesis: nobody has heard them]
- **Shape edits change the rhythm a lot.** Adding a note keeps 58 %, removing one 30 % of the onsets. Moves, Turn and time
  drags keep it. [measured]
- **Hidden gestures.** Alt-click (plain again) and the drag at a note's right end (length) are only in the Info text.
  [hypothesis: a newcomer will not find them]
- **The start mark is new.** Whether a thick line across the band reads as "start" is for quiz 4. [open]
- **Hidden step functions.** After an edit, step functions whose edge left the loop are kept but not shown. A user may think
  they are lost, or be surprised when they come back. [open: show them, or drop them after a while?]
- **A drag across a bar line costs a bar.** With Round Bar, a time drag that pushes a round past a bar line adds almost a
  bar of rest. Round Beat or Free avoid it. [code: `roundUp` in `core.ts`]
- **A fenced note can be silent.** With one fenced note its voice never moves. With One Voice on it is never heard.
- **Small field.** Fenced notes must lie in the three middle rows; about 18 notes per row. Since U28 a note of the top or
  bottom row lands on its twin, so no loop is out of reach in 7-note scales, Chromatic, Whole Tone and the pentatonic
  scales; Minor Blues has no near twin and keeps the edge [code].
- **Antialiased diagonals.** The triangle sides are diagonal and cannot sit on the pixel grid. At 1× they are soft.
- **Live's scale in Max.** The device must read Live's root and scale and follow a change while playing. Which values:
  `live_set` `root_note`, `scale_intervals`, `scale_mode` (Live ≥ 12.0.5), all observable; the scale belongs to the clip,
  and Live's own devices follow the clip on their own track (Clip properties since Live 12.4.15); the new scale arrives
  deferred, not on the beat [sourced: `docs/research/notes/live-scale-title-bar-2026-12-05.md`]. [open: root checks 74–79;
  whether a change mid-round should wait for the next round]
- **Max build:** v8ui must give each target inside one box its own Info text [open: how, in Live's Info view]; the
  column's values must mirror `live.*` parameters both ways (automation, undo, presets); the step functions must be stored
  in the Set with undo; MIDI out must come from the high-priority scheduler, not from v8, or timing will jitter; the fine
  grid is 1/48 of a beat. [open]
- **Nobody has listened or played it by hand.** MIDI timing in Live, the receiver devices and the CPU of the face are [open].
