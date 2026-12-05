# Ideas, lens "structures and notations"

Each idea rests on a rule that makes the voices take turns. Nothing is filtered afterwards.
Order = my ranking. All four run on one step clock (1/16 by default).

| # | Name | In one line | The rule |
|---|---|---|---|
| 1 | **Terrace** | Four runners climb the same stairs; nobody overtakes | one riser per step, so a canon that never collides |
| 2 | **Lasso** | Throw a loop on a field of lines; each line it crosses moves one voice by one scale note | every closed loop comes back to its first chord |
| 3 | **Riffle** | A block of cards grows up or down, you choose which | every 4 notes contain all 4 voices, whatever you do |
| 4 | **Cradle** | Strings between pins; a pin plays when it holds all its strings | the two ends of a string always alternate |

Checks: `UV_CACHE_DIR=.uv-cache uv run --project tools python build/hocket/ideas-structure/check.py`
(33 s) and `lasso2.py` in the same folder (8 s). "[measured]" below means these two scripts.
"Nobody before" rests on one quick web search per idea. It is not a full prior-art check.

---

## 1. Terrace

**Mechanism.** Four voices climb the same staircase of eight levels, and each level is one note of a tune.
On every step exactly one voice goes up exactly one level and plays that level's note.
A voice may never pass the one ahead of it, and after 32 steps all voices are at the top and a new lap begins.

**Why it interlocks.** One riser per step, so two voices never start together. Nobody overtakes, so every voice
plays the same tune in the same order, each behind the last: a **canon whose voices never collide**. Pitch is
one of 8 tune notes on the scale. Time is the step number. (Mathematics: a *standard Young tableau*.)

- There are 24 024 patterns for 4 voices × 4 notes (16 steps) and about 1.5 · 10^12 for 4 × 8 (32 steps). [measured]
- **The slide** (*jeu de taquin*, the 15-puzzle): take out the first note, let the gap run through, put a new
  last note in. Each slide changes **exactly 11 of 32 notes** (7 of 16 in 4 × 4). All notes keep their time.
  One note jumps from first to last. Each other changed note moves one place: either the same voice plays the
  previous tune note, or the same tune note goes to the next voice ahead. After 32 slides the **first pattern
  is back, exactly**. No failure in 200 random patterns for each of 6 sizes. [measured]

**Sound from the same structure: a stair organ.** A note has two facts: how many tune notes its voice still has
ahead, and how many voices still have to reach this level. The first sets its odd harmonics, the second its even
ones. Early notes are rich; the last note of a lap is a pure sine. A note **lasts until its voice moves on or the
next voice reaches its level**. So a held pitch is passed from voice to voice, changing colour. It is a plain sum
of harmonics, with no feedback.

**Face (169 px).** Time goes right, level goes up. Four stair lines, with the bands between them filled black and
white in turn, like terraced hills. Band width = how late the answer comes. One thin playhead. The note names at
the left edge are the tune. A real pattern (digit = the voice that rises there):

```
 A |                1######2   3###4      <- drag a name: that level's note
 G |              1#######2   3###4
 F |             1#######2   3###4
 E |          1#########2   3###4
 D |         1##2     34                  <- a thin band: a quick answer
 C |    1######2   3#4
 B |   1##234
 A |123##4
    ---------------|----------------      <- 32 steps
```

**Three gestures.**
1. *Drag a level's note name.* The tune changes, and all four voices sing the new note, one after another.
2. *Drag a riser left or right.* That answer comes earlier or later. A riser it may not pass is pushed along, so
   the result is always legal.
3. *Slide* (button, or every 1, 2 or 4 bars). The pattern evolves by 11 small hand-overs and later comes home.

**Pure MIDI.** One note per step, one channel per voice, length = until followed or answered. Four synths play a
tight canon. A muted voice leaves real holes; a voice set to "rest" makes the rhythm breathe.

**Worst risk.** A canon of eight notes may sound busy and even: all 32 steps are full. Rest voice, long notes and
a tune with repeated notes must fix that. After each slide the lap starts one step later in the bar, which needs a
clear start mark. [hypothesis]

**New.** Young tableaux are well known in mathematics. I found no instrument, sequencer or piece that plays one.
A canon generator that *cannot* collide and that returns home after N slides is new as far as I can see.

---

## 2. Lasso

**Mechanism.** The face is a field crossed by five families of parallel lines, one family per voice, each turned by
72°. You lay a closed loop on it, and a point walks round the loop. Whenever the point crosses a line, that
line's voice moves up or down by one scale note.

**Why it interlocks.** A point crosses one line at a time, so one voice plays at a time. (At an exact crossing of two
lines, the voice number decides and the other waits one step.) Where you stand decides the pitch of all five voices:
**each place is a chord, each line is one voice moving one scale note**. A closed loop crosses each line as often
forwards as backwards, so it always ends on its first chord.

- 180 random loops (ring, bean, figure eight): 0 failed to return home, 0 had an odd number of notes; the same voice
  played twice running in 0.9 % of notes; each voice used 3 to 6 neighbouring scale notes. [measured]
- The size can snap to a bar: a loop with exactly 16 and exactly 32 notes was found in 75 of 75 cases, with a nudge
  of at most 0.4 line spacings. [measured]
- Rhythm from the walk itself: 16 notes on a 32-step grid are moved 0.32 steps on average to reach a free step. Gaps
  of 1 to 6 steps appear, so there are real rests. [measured]

**Sound from the same structure: the field is the waveform.** The ground is a landscape: the sum of five waves whose
crests are the lines. A voice swings back and forth across the ground at its own pitch, along its own direction,
around the walker. The heights it passes over are its sound. *Reach* (a circle drawn round the walker) sets how many
lines it sweeps: more lines, brighter tone. The place sets the colour, so the tone changes as you walk. Only harmonics
of the note can appear, so pitch stays exact. Five cosines per voice, no feedback.

**Face (169 px).** White field, 1-px black lines in five directions (the line drawing behind Penrose tilings), one
thick loop, one point. Only the line being crossed thickens for a moment: the only cue.

```
 +--\----/-----|-----\----/----|------/--+   5 line families = 5 voices
 |   \  /   .--+--.   \  /     |     /   |
 |----\/---/---|---\---\/------|----/----|   loop = the pattern
 |    /\  |    |    |  /\      |   /     |   o    = the walker
 |   /  \ |    |    o /  \     |  /      |
 |--/----\-\---|---/-/----\----|-/-------|   ring round o = Reach (brightness)
 | /      \ '--+--' /      \   |/        |
 +/--------\---|---/--------\--/---------+
```

**Three gestures.**
1. *Drag the loop* to another place: new harmony, similar rhythm. Bring it back: the old harmony, exactly.
2. *Pull the rope*: larger = more notes (snaps to 16 or 32); a bent loop = more turns in the melody.
3. *Turn or spread one line family* at its handle on the edge: that voice plays more or less often, and at other
   moments. The other four keep their lines.

**Pure MIDI.** Every crossing is one note on the voice's channel. Loop X, Y, size and turn are Live parameters, so a
clip can fly the loop across the field. Five synths play one moving chord, one voice at a time.

**Worst risk.** A plain round loop lets each voice just rise and fall once. Bent loops must be the default. Also, five
line families can turn into grey mush at 169 px: few lines, wide spacing. [hypothesis]

**New.** Known neighbours: walks on the Tonnetz, IanniX (curves with triggers), and a preset in Tunesmithy that reads
[long and short beats from a Penrose tiling](https://robertinventor.com/software/tunesmithy/help/Penrose_tilings.htm)
[sourced]. Lozenge tilings (on the table) are its cousin. New here: crossing = one voice, one scale step; the proof
that any loop comes home; and the same field being the sound.

---

## 3. Riffle

**Mechanism.** The notes lie in a row like a stack of cards, numbered 1 2 3 4 1 2 3 4 … for the four voices. A phrase
starts with one card (the cut), and each note adds the next card **above or below** the block so far. You, or a
drawn curve, choose above or below each time.

**Why it interlocks.** The block never has a gap. So each 4 new cards complete a run of 4 neighbours, and **every 4
notes contain each voice exactly once** (counted from the start of the phrase), whatever you choose. The same holds for every other group size: with a
7-note scale, every 7 notes contain every scale note once. This is a card trick, the Gilbreath principle.

- 20 000 random phrases, group sizes 2 to 12, 1.26 million groups: 0 broken. [measured]
- Rests are free: the rule counts notes, not steps.
- Card number = scale degree, so pitch is always on the scale. One card per step, so time is always on the grid.

**Sound from the same structure: the harmonics are dealt out too.** All voices have harmonic 1, so the pitch stays
clear. The higher harmonics are dealt like the cards: voice 1 gets 5, 9, 13 …, voice 2 gets 2, 6, 10 …, voice 3 gets
3, 7, 11 …, voice 4 gets 4, 8, 12 … On one pitch, the four would add up to
a full sawtooth (with harmonic 1 counted four times). So each beat deals out four different colours of one sound. Each
voice is an exact formula, with no feedback. Cards from above ring, cards from below are muted: two hands.

**Face (169 px).** Time goes right, card number up. The block is a growing white funnel with a 1-px edge. The new card
is a black cell. The left edge shows the repeating 1 2 3 4. A real phrase:

```
 4 |                             4 - -
 3 |                         3 - - - -
 2 |                   2 - - - - - - -
 1 |                 1 - - - - - - - -
 4 |               4 - - - - - - - - -      upper edge = right hand
 3 |           3 - - - - - - - - - - -
 2 |       2 - - - - - - - - - - - - -
 1 |     1 - - - - - - - - - - - - - -      the cut = first card
 4 |         4 - - - - - - - - - - - -
 3 |             3 - - - - - - - - - -      lower edge = left hand
 2 |                     2 - - - - - -
 1 |                       1 - - - - -
```

**Three gestures.**
1. *Draw the lean.* Up = a rising line, down = a falling line, middle = a wedge that opens both ways.
2. *Clump.* 1 = strict up/down zigzag, 4 = runs of four from one hand. This is how neatly you shuffle.
3. *Cut.* Drag the first card: the phrase moves to another pitch and another voice begins.
Live: **two keys**, one per hand. Each tap adds one card on that side, on the next step. You cannot play it wrong.

**Pure MIDI.** Four channels, one note per step. Two pads or two notes in a clip drive it. Every beat sends each
synth one note, always in a different order.

**Worst risk.** Without a good lean curve it can sound like an arpeggiator that goes up and down. Phrase length, rests
and the two-hand sound have to carry it. [hypothesis]

**New.** The [Gilbreath principle](https://en.wikipedia.org/wiki/Gilbreath_shuffle) is famous in card magic [sourced].
I found no music use. New: a rule that stays true under **free live playing**.

---

## 4. Cradle

**Mechanism.** Eight pins (voices) are joined by strings, like a cat's cradle between two hands. Each string has one
bead, resting at one of its two ends. A pin that holds the beads of all its strings plays them, then throws each
bead to the other end.

**Why it interlocks.** A bead is at one end only, so two joined pins never play together. Between two plays of one pin,
each pin joined to it plays exactly once: **each string is a little hocket for two**. Pins that are not joined may play
together, so this idea has chords. String length, rounded to the scale, is pitch. One throw per step is time.

- 3000 random figures with 8 pins, disturbed by random grabs: 0 silent steps, 0 clashes, all pins play equally often in
  the loop. On average 2.4 pins play per step. [measured]
- Loops are short: 2 to 7 steps, mostly 3 or 4. [measured]

**Sound from the same structure: the strings you see.** Longer string = lower note. Upper pins pluck near the end
(bright), lower pins further in (hollow). Left and right on the face = left and right in the ear. Each string is
a sum of a few fading sines, with no delay loop.

**Face (169 px).** Two rows of four pins, 1-px strings between them, one black bead per string. A pin with all its
beads is about to play. You see the bead fly, and you hear it land: one cue.

```
   (1)        (2)         (3)        (4)
    |\*       /| \         *|        /|
    | \      / |  \         |       / *
    *  \    /  *   \        |      /  |
    |   \  /   |    \      /|     /   |     *  = bead, at the end that plays next
    |    \/    |     \    / |   */    |     line = string, long = low
    |   */\    |     *\  /  |   /     |
   (5)        (6)         (7)        (8)
```

**Three gestures.**
1. *Grab a pin* (click, or a MIDI note): it takes all its beads and plays on the next step. The pattern falls into a new
   order. This can never jam it.
2. *Pull a string from pin to pin*, or lift one off: a new note, and these two now take turns.
3. *Move a pin*: its strings get longer or shorter, so its whole chord changes.

**Pure MIDI.** Pin = channel, string = note. Held keys grab pins. Good for two to eight synths that answer each other
in pairs.

**Worst risk.** Short loops may become a machine-like tick-tock. A 16-step lane of recorded grabs would make longer
patterns. Rings with an odd number of pins help. [hypothesis]

**New.** Not fully: edge-reversal scheduling (from computing) has been used to
[order musical phrases](https://cemarciano.github.io/static/documents/inoc-2019-paper.pdf) in a composition paper from
2019 [sourced, search summary only]. New: playing it by grabbing, and the string being conflict, note and picture
at once.

---

## Killed

- **Ruler.** Two copies of a special ruler (a perfect difference set, e.g. 8 marks on a ring of 57) slide past each
  other. At every shift exactly one mark of each meets, so there is exactly one note per step and one big tutti when they
  align. *Killed because:* a perfect theorem with nothing to steer. Move one mark and the rule breaks. Golomb rulers and
  Costas arrays have been used in music.
- **Sow.** Mancala: pick up a pit's seeds, drop one per pit, and go on from the last pit. Pitch = number of seeds.
  *Killed because:* on a ring the pits are always visited in the order 1 2 3 … 8, so the voices enter in plain
  round-robin. That is on the banal list.

## Advice to the coordinator

- **Terrace** has the strongest rule and a picture that explains it. **Lasso** is the most beautiful to look at and the
  easiest to steer. **Riffle** is the best to play live. **Cradle** is the only one with chords, and the least new.
- Terrace and Riffle share one display type (steps × scale degrees), so one prototype frame can serve both.
- Pure sequencer first: **Terrace** (one clear canon line per external synth).
