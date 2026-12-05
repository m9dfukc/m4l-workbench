# Riffle: one tune, shared out to many synths (concept, 2026-12-03)

Markers as in `AGENTS.md`. Nothing has been heard, and nothing has run in Max or Live. Prototype: `devices/hocket/proto/riffle/`.

**Round 4 (section 14) replaces the way of playing and the face of sections 2, 4, 8 and 9; round 4b (14.11) changes the field's picture again.** The rule (section 3) stays. The Max build in
`devices/riffle/` is still round 3.

## 1. The idea
- Riffle is a MIDI sequencer for 2 to 8 synths. It makes no sound of its own.
- You draw a short **tune** and a **line**. The line says who plays next: up = right hand, down = left hand, flat = silence.
- The right hand reads the tune forwards, the left hand reads it backwards. Each note goes to the next synth in turn.
- **Promise: in every bar, all synths play once before one plays twice.** The same holds for the notes of the tune.

## 2. Round 3: what changed
1. **Family rules.** 720 px wide, picture 4–584, text column 112 px at 600, ten rows of 16 px. Every target is at least 13 px. "Now" is a
   1-px line. An inverted chip means "on" or "playing now". Orange means "played by hand". Hover is a 1-px line. Sizes are
   tested [measured: test]. Two exceptions: tune columns are 12 px at 12 notes (as asked), and hovering a step draws a second line that shows the reach of an edit.
2. **The notes own the ink.** Threads went from 40 % to 17 % ink (20 % on black). I drew two versions: full-height black blocks, and a thin
   bracket over each round of the synths. The blocks pulled the eye away from the notes, so the bracket stayed.
3. **Form letters are safe.** Click = look. The small triangle opens a list: A, B, C, D, Remove. Dragging does nothing. The last letter
   cannot be removed, and a line is never deleted, only taken out of the order. [measured: test drags every letter]
4. **Nothing can drift unseen.** The cause of drift is gone, not just marked (see section 3). The row *Players*, always on the face, says "Stay" or "Move 1".
   Flags on the tune show where each bar starts.
5. **Music.** All synths have the same octave, tunes span at most 8 scale steps, every preset has a key goal (section 6).
6. **Tune columns** are 12 px wide at 12 notes, 18 px at 8 notes.
7. **One Voice** (family rule): each note ends when the next one starts. On by default. Off in bows, seven, strums and chord, which ring on purpose.
8. **Words.** *Ring* = how long a note lasts. The old *Ring* and *Hold* are now *Other* (until the other hand plays) and *Long*.
   The keys V and M are no longer on the face. *Round off* is gone; it is not needed any more.

**Wrong in round 2, now fixed:** notes transposed below the lowest line were drawn at the wrong pitch; the tune did not move when
the score was transposed; two controls had the same name, so hovering one marked the other.

## 3. The rule
- **Every bar starts again** at a place you choose: one note of the tune (the bar's *start*). Who opens the bar follows from *Players*.
- Inside a bar, the hands take notes from that start: right hand upwards, left hand downwards. What has been taken is always one
  piece without a gap. So the first N notes of a bar come from N different synths.
  This is the Gilbreath principle from card magic [sourced: https://en.wikipedia.org/wiki/Gilbreath_shuffle].
- **Why the bar restart?** Before, one endless count ran through the whole song. One added note moved everything after it. Now an edit
  can reach the end of its bar and no further.
- **What we gave up:** the count starts again at each bar, so the last round of a bar can be short. The promise is "once before twice",
  not "every N notes of the song".
- A silent note in the tune or a muted synth keeps its turn. Rests do not count as turns.
- Tested: 400 random states, 49,017 rounds, 0 broken; random gestures, two live keys and edits while playing, 0 broken [measured: `riffle.test.ts`, 23 tests pass].
- I broke the code on purpose in seven ways. Six were caught. The one not caught swapped two tune notes that do not touch any rule.

## 4. How you play it
| Gesture | What happens |
|---|---|
| Drag over the threads | the line follows your mouse |
| Shift-drag | the hands take turns |
| Click a corner of the line | two neighbouring notes swap, nothing else changes |
| Click in the top or bottom row | add or remove one note. A line shows how far the change reaches |
| Draw on the tune, click a note | change the tune, make a note silent |
| Drag a flag above the tune | this bar starts on another note |
| Letters | click = look, triangle = change, add or remove |
| By Hand | two keys (or the pads R and L) play the hands. What you play becomes the line |

By Hand in the prototype: press Play, switch By Hand on, then V = left, M = right. Tap = one note, hold = one per step, both = the hands
take turns. The figures ahead of "now" show which synth each hand would play next.

## 5. How far does an edit reach?
Every possible single edit in every preset, compared over 16 bars [measured: test; last row `build/hocket/riffle/tools/local.mjs`].
The jury tried random edits, so the two columns are close but not the same method.

| | Round 2 (music jury) | Round 3 |
|---|---|---|
| other notes changed by adding or erasing one note, middle case | 37–40 % | **3.6 %** |
| nine of ten edits | – | below 14 % |
| worst edit (in `seven`) | – | 37 % |
| other notes changed by moving a note to the other hand, middle case | 83 % | 9.5 % |

The worst cases stay inside one bar. The bar repeats in the form, so it shows up several times in 16 bars.

## 6. Music: the key goal
A search script (`build/hocket/riffle/tools/compose.mjs`) found tunes and bar starts that pass all of these [measured: test]:
- The root is on beat 1 of every second bar. Line A ends on the fifth, line B ends on the root.
- All synths have the same octave; tune span at most 8 scale steps (rule: 9).
- At least half of all steps are at most 7 semitones. Measured: 51–69 %. The search aimed for about 70 %, so leaps remain.

Exceptions: *drums* has no key. In *seven* the bars are the line's own (24 steps), not Live's. *chord* follows the held keys, so its notes
are pulled to the chord.

| Scene | Notes per bar | Ring | Handover exact / gap / overlap |
|---|---|---|---|
| default | 7.0 | One Voice | 52 / 48 / 0 % |
| interlock | 10.5 | One Voice | 58 / 42 / 0 % |
| trio | 7.0 | One Voice | 60 / 40 / 0 % |
| ternary | 4.8 | One Voice | 56 / 44 / 0 % |
| octave (new, tune inside one octave) | 8.0 | One Voice | 53 / 47 / 0 % |
| bows | 3.0 | rings | 11 / 13 / 77 % |
| seven | 10.0 | rings | 28 / 26 / 47 % |
| strums | 11.0 | rings | 30 / 34 / 37 % |
| chord | 7.0 | rings | 5 / 44 / 50 % |
| drums | 11.3 | One Voice | 0 / 100 / 0 % |

"Gap" is silence between two notes. Rests are part of the music, so gaps are fine. "Exact" = one note stops as the next starts.

**Is it an arpeggiator?** No, but it is closer than before. From the three notes before, the next one can be guessed in 42–71 % of cases.
An up-down arpeggiator gives 87–97 %, random notes give 0–1 % (13 % in *chord*). In round 2 it was 0–10 %, because wide octaves and drift hid the tune.
The jury saw the same when it tried close octaves (25 % rose to 73 %). Honest risk: bars now repeat. Only 3 to 8 different bars in 16; the players change, the notes do not.
Whether that gets boring is for the ear [open].

## 7. Sound (stand-ins only)
Eight plain synths and five drums stand for the real ones. In round 3 they were evened out [measured]:

| | Old sounds, new tunes | New sounds | Family rule |
|---|---|---|---|
| Peak above average, tonal scenes | 15–20 dB | 12–14 dB (strums 15) | 11–14 dB |
| Loudest to softest synth, tonal scenes | up to 4.1 dB | at most 2.5 dB | ±2 dB = 4 dB |
| Pitch error | | under 6 cents | |

Loudness was taken from the first 100 ms of each note in the full mix, so ringing notes of other synths are in it.

Exception: *drums* has a peak of 20 dB above average and 5.7 dB between pads. That is a drum kit; it may be reconsidered.
The limiter does nothing; no bad samples in 160 bars. Raw peaks are between −4 and +0.2 dB before the frame's 12 dB of headroom.

## 8. The face
| Element | Place (x, y, w, h) | What it shows |
|---|---|---|
| R and L pads | 4, 4 and 148, 16, 16 | hands; also keys to press. Orange while down |
| Note names | 4–20 | the root in each octave |
| Tune | 20, 20, 144, 128 | one column per note. Flags above it: number of the bar that starts there. Letters R and L below: next note of each hand |
| Right hand row | 168, 4, 416, 16 | figure = synth. Grey = played already or silent, full ink = coming, inverted = now |
| Field | 168, 20, 416, 128 | threads, notes, bar lines with the bar's number, a bracket per round |
| Left hand row | 168, 148, 416, 16 | as above |
| Letters | 600, 4, 112, 32 | order of the lines |
| Settings | 600, 36, 112, 128 | Synths, Players, Tune, Steps, Transpose, Ring (R and L), One Voice, By Hand |

Notes are filled, the silent tune note is a thin line, threads are thin. A note's short stroke points up for the right hand and down for the left.
Thickness = loudness, length = length. Empty line: "Drag here: up = right hand, down = left hand."

## 9. Parameters
Line (Form, A to D), Synths 2–8, Players (Stay, Move 1–7), Grid, Ring R, Ring L, One Voice, Accents, By Hand, Right Key, Left Key,
Out (Ports, Track, Both). Port: Voice, Octave, Gate. *Accents* and *Out* are parameters without a place on the face.
Stored in the Set as one blob: four lines (characters `/ \ -`, a transposition and four bar starts each), the order, the tune, mutes.

## 10. The MIDI device
- **Main** = MIDI Effect with the face. **Port** = small MIDI Effect on each synth's track (72 × 169 px, one big number; still: `port.html`).
- **Each port plays its own copy of the score.** A note depends only on the song position, so the main device sends the pattern (under 1 KB)
  when it changes. No note crosses tracks, so timing cannot suffer [hypothesis].
- Only notes played by hand are sent live. After the bar they are over, because every bar starts again. This makes ports simpler than in round 2.
- **Without ports:** *Out = Track* sends everything through the main track, for example into a Drum Rack (make the tune as long as the number of synths).
- **Per note:** pitch, velocity, length, CC 74 = share of the right hand in this round, CC 1 = waiting time. CCs go out just before the note.
- **Clip keys:** C−1 = left hand, D−1 = right hand, E−1 to A−1 = lines A to D; above C0 = chord. [hypothesis]
- **Stuck notes:** a port holds one note at a time. It ends the note on stop, jump, mute, delete or a new pattern.
- **Loops and jumps:** the rule works from the song position, also backwards [measured: test].
- **Cost** (plan, not built): no audio. Threads and notes are drawn into an off-screen image once per edit; per frame only the now line and the figures change.

## 11. Decisions
- **D1 Tune order is free, not sorted.** A sorted tune is an arpeggiator.
- **D2 Two numbers: synths and tune notes.** Both stay fair inside a bar.
- **D3 Flat = silence, slope = density.** One hand movement sets rhythm, direction and rests.
- **D4 Threads you can grab anywhere,** as sand under a rake. One bold line was tried: pure, but it hides the pitch.
- **D5 Notes sit at their real pitch; the synth is the figure.** Eight rows would be a step sequencer.
- **D6 Rows of figures above and below** explain the rule without words.
- **D7 Two ring lengths, one per hand.** Without them the hands cannot be told apart.
- **D8 One Accents control.** Accents come from the line: a change of hand is loud, then it gets softer.
- **D9 Held chord = magnet.** A queue of held keys would be an arpeggiator.
- **D10 Each port plays its own copy.** Safest timing, possible because the rule is a formula.
- **D11 No swing, no chance, no random notes.** The line is the only source of surprise.
- **D12 Every bar starts again (round 3).** Makes edits local and drift impossible. Price: a round can be cut at the bar line.
- **D13 Bracket instead of black blocks (round 3).** Notes must be the loudest ink.
- **D14 List, not drag, for the order (round 3).** One wrong drag must not lose anything.
- **D15 The tune's presets were searched by machine (round 3).** The rules are measurable. The choice between passing tunes is not taste-tested.

## 12. Rejected
Filled blocks · one endless count · rows = synths · a round-off button (no longer needed) · a key for each hand drawn on the face ·
removing a letter by dragging · tune and players drifting at once (close to random notes) · note names in the rows.

## 13. Open
- Nothing has been heard. Do bars that repeat stay interesting? Is the restart at the bar line heard as a break? [open]
- The computer keys and pads: do they feel right, and is By Hand late on slow grids? A note sounds on the next step. [open]
- Timing of the ports in Live, and how the pattern reaches them [open].
- Players are locked or moving: the row *Players* says it. There is no extra sign in the picture.
- Edits: 3.6 % in the middle, but the worst one is 37 %. The line under the step shows the reach.
- A line that is not a whole number of bars long (like *seven*) counts its own bars, which slide against Live's bars.
- The *drums* pads are not balanced to 2 dB; strums has a peak of 15 dB.
- Screen cost in Max and sharpness at 125 % zoom [open]. Three line weights for loudness: enough? [open]

## 14. Round 4 (2026-12-04)

The user played round 3. They like the look, and Riffle + Port is their likely choice. But the controls do not explain themselves,
and it is not clear when you edit and when it plays. Thick slanted bars were drawn unclean. Two new rules hold for every device:
only MIDI, no sound engine of our own; and a device must make sense with one synth.

### 14.1 Why it confused

Round 3 asked you to think in hands and slopes, and the picture showed only the result. Round 4 shows the choice itself.

| Element in round 3 | A first-time user guesses | What it really did | Round 4 |
|---|---|---|---|
| The drawn line (all threads bent) | a pitch curve: up = higher | its slope chose the hand; its height meant nothing | gone: you choose notes, not slopes |
| Wavy grey threads | decoration, or a pitch grid | the tune's pitch lines, bent by the line | gone; two threads with a new meaning (14.2) |
| Tune on the left | a short melody that plays in order | read forwards by one hand and backwards by the other, from another note in every bar | stays, as the material; the threads show the reading |
| Flags with numbers above the tune | markers or loop points | "bar 2 starts on this note" | gone; the first note of a bar shows all tune notes as marks |
| R and L under the tune | left and right channel | the next tune note of each hand | gone; a legend: solid = forwards, dashed = backwards |
| Figures above and below the field | step numbers | the synth of a note; the row was the hand | one row under the field: the player of the note above |
| Brackets over the field | phrases or tuplets | one round of all synths | gone |
| Slanted note heads | a glide | the hand (up = right) | gone; they aliased. Notes are plain bars |
| Note thickness | nothing | loudness | three heights only (7, 5, 3 px = loud, middle, soft), set by the player and Accent |
| R and L pads in the corners | buttons | keys that force a hand | not on the face; two parameters for mapping |
| Letters A–D and triangles | Live's scenes or presets | order of four lines; click = look, but while playing the view followed the music | stay as *parts*; the view never jumps (14.4) |
| By Hand | a monitor switch | a mode: the line went silent and what you played was written over it | gone |
| Players: Stay / Move 1 | how many players move | which synth opens each bar | *Rotate*: Off, 1 … 7 |
| Ring R / L: Other, Long; One Voice | two unrelated settings | a length per hand, and a cap | one *Ring*; *One voice* is one of its values |
| A thin line in the tune | a deleted note | a silent turn | gone from the face (the core still knows it) |

Hidden modes in round 3: the view followed the playing line while the transport ran, but the clicked letter while it stood still.
By Hand silenced the line and wrote over it. On the field, a click swapped two notes and a drag combed the line. Shift changed the drag.

The same test on round 4's own elements (honest guesses; the quiz in 14.9 checks them):

| Element | A first-time user guesses | What it does | Risk |
|---|---|---|---|
| Tune | a melody that plays in order | the notes Riffle deals from | medium: the order is not the playing order |
| Filled bars in the field | the notes that play | yes | low |
| Solid and dashed lines | lines that join notes | the next note forwards and backwards; each note sits on one | medium: "join" is half right, they join the notes of one direction |
| Short marks at a bar's first note | a scale, decoration | every note of the tune; click = start the bar there | high without the Info text |
| Figures under the field | step numbers or voices | the player of the note above | low with the word *Players* in the text column |
| Letters on paper / inverted | scenes | on show / plays now | medium: the two looks are close |
| One orange letter | an error, or a selected part | a clip holds this part (the parameter *Part*) | low with the Info text |
| Thick and thin notes | accents | loud, middle, soft (the player's rank) | low |

### 14.2 The idea now

- Every bar starts on one note of the tune. From there two threads run through the tune: the **solid** one reads it forwards, the
  **dashed** one backwards.
- Each step plays the next note of one thread, or rests. A thread moves on only when its note is taken.
- In the picture, a note is a filled bar on the thread it comes from. The other thread runs past as a thin line. So you see what
  plays and what could play instead.
- The first note of a bar may be any note of the tune. Its column shows all of them as short marks.
- The rule is the one of section 3: in every bar each player plays once before one plays twice, and each tune note comes once before
  one comes twice [measured: test, 56,094 rounds]. Only the way to steer it and the picture are new.
- Musically, Riffle now reads as one idea: **the tune and its own reversal, interleaved; you choose at every step which one goes on.**

### 14.3 How you play it

| Gesture | Result |
|---|---|
| Click a thread in a column | this step plays that thread's note |
| Click a note | the step rests |
| Drag over empty steps | draw a melody: each step takes the thread nearer to the mouse |
| Press a note and drag up or down | the note moves onto the other thread, or (at a bar's first note) onto another mark |
| Press a note and drag sideways | erase: every step the drag crosses rests |
| Click a mark at a bar's first note | the bar starts on that tune note |
| Draw on the tune | change its notes |
| Click a letter | show that part. Click the letter on show: a list to change or remove it. *+* adds a part |
| Hold *Forward Key* or *Backward Key* (M and V in the prototype) | every step takes that thread, drawn in orange. The part does not change |
| Text column | drag up or down; double-click resets |

Everything works the same while stopped and while playing. Nothing waits for the next bar: an edit is heard at the next step it
reaches. An edit reaches the end of its bar and no further; clicking a thread changes only that step and the later notes of its bar
[measured: test]. A click on a mark changes the notes of that bar but keeps its rhythm and its players [code].

### 14.4 No hidden modes

- The field shows the part whose letter is on paper. It never jumps with the music. While another part plays, the field shows the
  next time this part comes (the labels *Bar 7*, *Bar 8*) and has no now line. The letter that plays is inverted [measured: test].
- The face shows what will play: every note drawn is the note the engine plays, stopped and playing, in every scene [measured: test].
- Notes played with a key are orange (rule 7), also the one coming at the next step.
- Cut: By Hand and its recording, Shift-drag, the comb and swap gestures. The press point decides the drag: on an empty step =
  draw; on a note it waits until the mouse moves (up or down = move the note, sideways = erase, no move = rest).
- A clip that holds one part (the parameter *Part*, for clip automation) is not the normal plan: that letter is orange, and only
  it is shown [code].

### 14.5 One synth

- New parameter **Out**, on the face: *Track* (default), *Channels*, *Ports*. It says what the players are.
- **Track:** all players play the synth on Riffle's own track. The players become **loudness ranks**: player 1 loudest, the last
  softest. **Accent** sets the spread (default 50 %: velocity 102, 77, 52 for three players; 0 % = all equal) [code]. Default:
  3 players, Rotate Off, Ring One voice.
- The picture shows the loudness: a note is 7 px high when loud, 5 px in the middle and 3 px when soft (velocity ≥ 0.75, ≥ 0.5,
  below) [code].
- What you hear: the forward thread deals players 1, 2, 3 …, so a forward run gets softer; the backward thread deals 3, 2, 1, so
  it gets louder. The two directions become audible on one synth. *Rotate 1* moves the accent one place every bar [hypothesis].
- Why loudness and not register or length: an octave player breaks the family rule of close neighbours (two of three steps would
  leap); a length is hard to see at 13 px per step. Loudness leaves the melody alone and can be read from the figures.
- *Players* may be 1: then Riffle is a plain melody sequencer over the tune.
- **Channels:** player 1 on MIDI channel 1, player 2 on channel 2, … for a multitimbral synth [hypothesis: not built in Max].
- **Ports:** as before, one Riffle Port on each synth's track.
- The preview in the browser follows *Out*: on Track every player uses the same stand-in synth, so you hear what one synth would do.
  The stand-ins are a plain preview, not a product (`dsp.ts`).

### 14.6 The face

| Element | Place (x, y, w, h) | What it shows |
|---|---|---|
| *Tune*, root names | 4–164, rows 0–8 | the tune, one column per note; the label *Tune* |
| Legend | 20, 148, 144, 16 | solid = forwards, dashed = backwards |
| Bar labels | 168, 4, 416, 16 | *Bar n*, counted in the song |
| Field | 168, 20, 416, 128 | notes, the two threads, the marks at each bar's first note, bar lines, the now line |
| Players | 168, 148, 416, 16 | the player under each note; inverted = plays now, grey = played already |
| Letters | 600, 4, 112, 32 | the parts; paper = on show, inverted = plays now, orange = held by a clip, *+* = add |
| Text column | 600, 36, 112, 128 | Out, Players, Accent, Rotate, Tune, Steps × grid, Transpose, Ring |

- Only rectangles and text on whole pixels; no slanted strokes anywhere [measured: test, all scenes, stopped and playing].
- Notes are 7, 5 or 3 px high (loudness), centred on the 1-px pitch rows (8 px apart); two notes in a row are 2 px apart. A step is
  416 / steps px, rounded down, 13–26 px, so 24 steps also land on whole pixels. Threads and marks are 42 % ink on white, 56 % on
  black; notes are full ink. The dashed thread is 3 px on, 2 px off; single dots shimmered at 1× and at 125 %.
- The threads keep their vertical steps (risers). Without them, short solid and dashed pieces look alike and the threads stop
  reading as threads; tried at 1× and 2× on two scenes.
- Info texts: every target has one [measured: test]. Field: "Every step plays the note of the solid thread (the tune forwards) or the
  dashed thread (backwards), or rests. Click a thread to play it. Click a note to rest, or drag it up or down onto the other thread.
  Drag over empty steps to draw a melody." Over a bar's first note: "The bar may start on any note of the tune: click a mark, or drag
  the note onto one." Letters: "Click: show this part. Click the part on show: a list to change or remove it."
- Empty part: "Draw a melody here: each step takes the nearer thread."
- Pictures, light and dark, 1× and 2×, contact sheets: `build/hocket/riffle4/` (`face-<scene>-…`, `state-empty|key|otherpart|held-…`,
  `sheet-…`).

Family-rule notes: hover in the field is a 1-px line under the step's column, not under a value. The players row has no gesture; it
only explains. On Track the players differ in loudness on purpose, against the music rule "voices within ±2 dB"; Accent 0 % evens them.

### 14.7 Measured

- 27 tests pass [measured: `riffle.test.ts`]. `render.mjs` checks pass on all ten scenes; raw peaks −5.5 to +0.3 dB (strums +0.27,
  as in round 3), the limiter is idle [measured: `build/hocket/riffle4/wav/*.txt`].
- An added or erased note changes 4.2 % of the other notes in the middle case, under 14 % in nine of ten edits, 37 % at worst
  [measured: test]. Close steps (at most 7 semitones): 51–73 % per scene [measured: test].
- Silent tune notes were replaced by sounding ones in three presets (default, trio, ternary); the key goals still hold [measured: test].

### 14.8 Still unclear

- Does a newcomer read "solid = forwards, dashed = backwards" from the picture, or only "a note sits on one of two lines"? [open]
- Drawing follows the mouse only as far as the rule allows: a bar always plays one block of the tune around its first note. A flat
  line over a full bar still runs through the whole tune. Frustrating, or the point? [open]
- The marks at a bar's first note: understood without the Info text? [open]
- Loudness as the one-synth role is a choice, not a finding. Length or register may be wanted as options [open].
- The keys lost their recording. Is playing by hand still wanted, and how could you keep what you played without a mode? [open]
- Changing *Players* in the middle of a bar may break the rule once, in that bar [hypothesis].
- Where two tune notes share a pitch, both threads lie on one row and the dashed one disappears under the solid one [code].
- The settings mix per-part values (*Steps*, *Transpose*) with values for all parts, in one column without a mark [open].
- Nothing has been heard; nothing has run in Max or Live. The Max build is round 3 [open].

### 14.9 Comprehension test

Six questions for a fresh reader, with answers for the examiner: `build/hocket/riffle4/quiz.md`. Not taken yet [open].

### 14.10 Gemini's check

Gemini looked at the pictures and the code of this round (2026-12-04), before the quiz. Taken over:

- Loudness had no cue in the picture: Accent now spreads wider (velocity 0.62 + a × (0.36 − 0.78 r)), and a note's height shows it.
- 1-px dots shimmer at 1× and vanish on overlap: the backward thread is dashed (3 on, 2 off).
- A real trap: pressing a bar's first note to drag it to a neighbouring mark erased it. A press on a note now waits (14.3).
- A part held by a clip had no cue: its letter is orange (rule 7: not the normal plan).
- *Tune* and *Bar n* now share one size (9 px).
- Its idea to drop the vertical steps of the threads was tried and rejected (14.6).

Not taken over, with the reason:

- The text column looks static: it is the family's text column, the same in all six concepts.
- Grey digits for players that played already, paper letters on the grey panel: as in round 3; the family rules allow grey for
  "past". Whether paper and inverted letters are too close stays open (14.1).
- Rule 6 ("the next sound is visible") breaks while another part plays: on purpose. The view must not jump under the mouse; the bar
  labels say when the part comes.
- Tune columns of 12 px at 12 notes and 8-px marks: the round-3 exception; the marks are aimed by height, the column is 13 px or more.
- The empty text crosses the bar line, and the field touches x = 584: accepted; both look clean at 1×.
- A held chord bends the notes in the field but not the tune: noted, open.
- The Max build will need `live.*` or `ubutton` targets over the canvas rows for MIDI mapping and Live's Info View: noted for the
  port, not for the prototype.

### 14.11 Round 4b: the quiz, and what changed

**Quiz result (round 4).** A fresh reader (pictures A and B only, no other context) answered four of six. What plays and who
plays it read well: the next note, its height and its player (Q1), the players of a bar (Q2), the marks as possible first notes
(Q4). Wrong or unclear:

- Q3: the reader took the thin lines for links from one note to the next and could not say what a click on one does. They did not
  see the two threads as the two choices of each step.
- Q5: they expected one long D for a flat drag. Nothing in the picture said that drawing follows the threads.
- Q6, and the reader's biggest confusion: picture B looked the same as A. They saw that B plays, but not what the field shows when
  it does not play, nor when it will play.

So "what plays" reads; "what a gesture will do" did not. Round 4b makes the smallest changes that answer this. They replace the
thin threads in 14.2, the click on a thread in 14.3 and the legend in 14.6.

| Change | What you see | Why |
|---|---|---|
| Outline = the other choice | beside every filled note, a hollow box (one step long, 5 px high) at the note the other direction would give. Click it: it plays | rule 4: filled = plays, outline = could play instead. The choice is a note shape, not a line, so it cannot read as a link |
| Thin threads only in a bar without notes | an empty bar shows both threads (solid = forwards, dashed = backwards) as the guide for drawing; a bar with notes shows none | tried at 1×, see below |
| Legend | under the tune: a filled box "plays", a hollow box "could play instead" | it explains the two shapes of the field, the only ones a newcomer must learn |
| Pointing shows the click | over an outline, a mark, a note or an empty step, the field shows the part as it will be after the click: changed notes grey, the rest as it is. The figures follow | you can foresee every click before you make it. The preview is exactly what the click makes [measured: test, four scenes, stopped and playing, every third column at 25 heights] |
| Drawing shows itself | a drag writes each step as it goes, so the drawn result is in the field while the button is still down | [measured: test] |
| When the part on show plays | while another part plays, the bar labels give way to one label in ink: "Part A plays next: bars 7–8". No now line, no inverted player | Q6: B must not look like A |
| Empty state and Info | "Drag to draw a melody; it follows the two threads." On an empty step: "A rest. Click: the nearer thread plays here. Drag to draw a melody; it follows the two threads." On an outline: "Outline = what this step could play instead. Click it: it plays." | Q5 |

The threads, compared at 1× on the default scene (light) and on interlock (dark): through every step with vertical steps (round 4),
only in rests, two outlines in every rest, none, and only in an empty bar. With threads in every rest they still read as links
between notes. Two outlines per rest make a wall of boxes. With none the field is the clearest, but an empty bar has nothing to
draw along. Only in an empty bar keeps the clear field and the guide. The variants are a constant in `face.ts` (`THREADS`).

**Family-rule exception.** Rule 9 says hover changes nothing but a 1-px line and the Info text. In the field, pointing also shows the
click's result in grey. Reason: goal (b), you must foresee what a gesture will do, and the field is the only place where one click
changes several notes. Grey is the family's "cannot sound now": the previewed notes do not sound until you click. Nowhere else
does hover change the picture.

**One synth.** Unchanged: Out = Track, the players are loudness ranks, the note height shows them (14.5).

**Measured.** 29 tests pass, among them the preview test, the outline test (a click on any outline plays its note) and the label
in picture B. `render.mjs` checks pass on all ten scenes (raw peaks −5.5 to +0.3 dB) [measured: `riffle.test.ts`,
`build/hocket/riffle4/wav/*.txt`]. The core did not change in 4b.

**Pictures.** `build/hocket/riffle4/`: the faces and states as before, plus `state-hover-outline|note|mark|empty-…` (the preview), in
light and dark at 1× and 2×. The contact sheets `sheet-…` include them.

**Still unclear.**

- The direction (forwards, backwards) is no longer visible in a bar with notes; only the empty bar, the Info texts and the preview
  show it. Does the player still need to see it? [open]
- A grey preview note of a soft player is 3 px high and grey: it is easy to miss [open].
- The hover line under the step sits right above the figure row and looks like a bar over the digit at 1× [open].
- In Max, the preview needs the mouse position without a click (v8ui `onidle`, or `mousemove` in jsui) [hypothesis].
- Quiz 2: `build/hocket/riffle4/quiz2.md`, the same six questions on the new pictures; Q5 now uses the empty part (picture C),
  where the hint for drawing is. Not taken yet [open].
