# Ideas from crafts, games and machines (2026-12-03)

Six ideas were made. Two were dropped. Four are below, best first.

| | Name | In one sentence | Borrowed from |
|---|---|---|---|
| 1 | **Riffle** | Draw any zigzag; every group of n notes still contains each note exactly once. | a card trick |
| 2 | **Bond** | A wall of bricks is the score; no joint may sit above another joint. | bricklaying |
| 3 | **Flap** | A board flips to the next chord one leaf at a time and lands on the downbeat. | split-flap departure boards |
| 4 | **Tack** | Each voice owns one move (not one note); together they steer along your course. | sailing, relay races |

**My pick:** build Riffle first. It is the easiest to understand and its rule never breaks. Bond is the
most beautiful and has the strongest link between rule and sound.

**What was tested.** Small Python scripts ran the rules on their own, without sound. They are in
`build/hocket/ideas-craft/` (local): `sim.py`, `bond2.py`, `tack.py`, `tack2.py`, `tack3.py`, `flap.py`, `lap.py`, `riffle_check.py`. A number marked
[measured] comes from them. How anything will sound is [hypothesis]. "New" means four short web searches
found nothing closer than what is named, so it is also [hypothesis].

---

## 1. Riffle

**Mechanism.**
1. A ring of n players (3 to 8) each owns one note, and two hands start side by side on the ring.
2. Your line decides which hand moves: line goes up = the right hand cues the next player clockwise; line goes
   down = the left hand cues the next player counter-clockwise; line stays flat = rest.
3. The two hands eat the ring from both ends, so after n notes they meet and everyone has played exactly once.

This is a real card trick, the [Gilbreath principle](https://en.wikipedia.org/wiki/Gilbreath_shuffle) [sourced].

**Why it interlocks.** One step moves one hand, so only one player sounds. No player can return before all
others have had their turn, counted from the start of each group.
Test: 226,912 groups from random lines, ring sizes 3 to 8, zero errors [measured: `sim.py`].

**Why it is stable.** The ring holds scale notes, or the chord you hold. Each line segment is one grid step.
The same line always gives the same notes. Example with 8 players (`.` = rest) [measured: `sim.py`]:

```
////////////////   1234567812345678   straight up: a run
/\/\/\/\/\/\/\/\   1827364554637281   zigzag: a wedge, outside to inside, then back out
///\\-/\/-\\\//\   12387.465.543672   free drawing: still complete in every group of 8
```

**Sound.** The hands also share out the overtones of the note. Take one full recipe of 16 partials (overtones). If the
right hand cues j of the n notes in a group, its notes get the lowest j/n of the partials. The left hand's notes
get the rest. A steep climb gives full notes on one side; a zigzag gives dark notes answered by glassy ones.
Put together, the two hands always make the complete tone. Right hand = right speaker, left hand = left.
Corners (a change of hand) are accented. Plain added sine waves, no feedback.

**Face (169 px high, about 520 wide).** One bold line crosses a field of thin diagonals. Each diagonal belongs to one note. The
picture is the score: no keys, no grid of buttons. The faint vertical marks show where a group is complete.

```
 ╲ ╱ ╲ ╱ ╲ ╱ ╲ ╱ ╲ ╱ ╲ ╱ ╲ ╱┊╲ ╱ ╲ ╱ ╲ ╱ ╲ ╱   1
  ╳   ╳   ╳  ┏╳┓  ╳   ╳   ╳ ┊ ╳   ╳   ╳   ╳    2
 ╱ ╲ ╱ ╲ ╱ ┏━┛ ┗┓╱ ╲ ╱ ╲ ╱ ╲┊╱ ╲ ╱ ╲ ╱┏━━┓ ╲    3     bold = your line
  ╳   ╳  ┏━┛ ╳  ┗━━┓  ╳   ╳ ┊ ╳   ╳┏━━┛╳ ┗┓    4     flat = rest
 ╱ ╲ ╱ ┏━┛ ╱ ╲ ╱ ╲ ┗┓╱┏━┓╱ ╲┊╱ ╲ ╱┏┛╱ ╲ ╱ ┗    5     ┊ = group complete
                    ┗━┛ ┗━━━┊━━━━━┛
```

In the real picture the line is strictly diagonal, 2 px, black on white (white on black in dark mode). The note being
played lights its whole diagonal, edge to edge.

**Three gestures.**
1. *Grab a corner and flip it:* two neighbouring notes swap places. Nothing else changes.
2. *Pull a stretch up, down or flat:* run up, run down, or silence.
3. *Raise or lower the right end of the line:* with a loop made of whole groups, the pattern starts 1, 2, 3 …
   places further round the ring on each repeat. Level end and a half-loop of whole groups = an exact repeat.

A fourth, for free: hold another chord and the ring is refilled. The line keeps its shape.

**MIDI only.** One channel per player, or one per hand. Corners = high velocity. The split j goes out as a CC
for filter cutoff. Every group completes the chord on any synth.

**Worst risk.** It could sound like a clever arpeggiator. The remedies are rests, corner accents, the dark/glassy split, and
players spread over three octaves. If a first sound test with those four is dull, drop it. A note also repeats directly
in about 1 of 10 steps with random lines and 5 players [measured: `sim.py`]. It happens only where two groups meet [measured: `riffle_check.py`].

**New.** The trick is known to mathematicians and magicians. I found no instrument that uses it. Drawing freely
under a promise that the chord always completes is the new part.

---

## 2. Bond

**Mechanism.**
1. A round tower of bricks: each course (row) is a voice, left to right is time, and each joint is a note start.
2. The bricklayer works upward from the bottom, using the brick length you chose for that course.
3. If a joint would land above another joint, the brick is cut shorter or longer until it does not.

**Why it interlocks.** "Break the joint" is the oldest rule in bricklaying. Here it means no two checked voices
start together. A dial sets how many courses below are checked: 0, 1, 3 or all. With *all* and six courses over 32 steps, every step had exactly one note
[measured: `bond2.py`]:

```
____|_______||_____|_____|____|_    top course       lengths 8 1 6 6 5 6
_____|____|_______|____|_____|__
__|___|____|_____|____|_____|__|
_|_____|______|_____|_____|_____
___|_____|_____|_____|_____|____    wanted 6, got 6 6 6 6 8
|_______|_______|_______|_______    bottom course: untouched, 8 8 8 8
```

**Why it is stable.** Joints sit only on grid steps. A brick's length is its duration and also its pitch:
long = low, short = high, read on the scale, like the bars of a xylophone. So when a brick is cut to avoid a clash, its
pitch changes too. *The melody is the trace of the voices avoiding each other.*

**Sound.** Each brick is a struck bar. Where the joint below touches it (its "lap") decides which overtones
ring: partial n gets the level |sin(n·π·lap)|. Half lap leaves only odd partials (hollow). Third
lap removes every third one. Quarter lap removes every fourth [measured: formula, `lap.py`]. So the picture of the
bond is the timbre. Loudness is the weight of wall resting on the brick: bass is loud, top bricks are light.
Decaying sine waves only, no feedback.

**Face.** Only joints and courses, drawn in 1 px lines. The sounding brick fills solid. The wall ends in a ruined skyline.

```
            ┌────┐                          ┌──────┬───┐
 ┌───────┬──┴────┴─┐                   ┌────┴─┬────┴───┤
 ├────┬──┴───┬─────┴──┐          ┌─────┴──┬───┴───┬────┤     skyline: what stands, sounds
 ├──┬─┴────┬─┴─────┬──┴────┬─────┴──┬─────┴──┬────┴─┬──┤
 ├──┴───┬──┴────┬──┴───┬───┴───┬────┴──┬─────┴─┬────┴──┤
 ├──────┴───────┼──────┴───────▓▓▓▓▓▓▓▓┴───────┴───────┤     ▓ = sounding now
 └──────────────┴──────────────▓▓▓▓▓▓▓▓────────────────┘
```

**Three gestures.**
1. *Drag a joint:* that voice's rhythm changes and the courses above adapt. You see the crack run upward.
2. *Pull a brick out:* a rest. Its weight moves to the neighbours, so they get louder.
3. *Draw the skyline:* tear the wall down or build it up. One curve arranges the whole piece, from bass alone to full.

**MIDI only.** One channel per course: length = brick, pitch = length on the scale, velocity = weight, CC = lap.
It makes good drum patterns too: one drum per course.

**Worst risk.** Space runs out. When all courses are checked and the bricks are short, the top three courses got no joints at all
[measured: `sim.py`, depth 7]. The sum of notes cannot exceed the number of steps. So the device must limit brick sizes, or
show plainly that a course has no room. Second risk: long repeats of one pitch in a regular course.

**New.** [LEGO-brick step sequencers](https://sonicstate.Com/news/2021/03/23/lego-brick-modular-sequencer-/) exist, but there a brick is a button [sourced]. Rhythms
that tile time are known in music theory. The joint rule, pitch from brick length and timbre from lap are, as
far as I can tell, new together.

---

## 3. Flap

**Mechanism.**
1. Eight drums show eight note names, as on a departure board. Each drum can only flip *forward* through its leaves.
2. The motors share one power pulse: each grid step flips one leaf, on the next drum that has not arrived yet.
3. The device counts the flips still needed and starts early, so that the last leaf lands on the chord's downbeat.

**Why it interlocks.** One pulse, one leaf, one note. As drums arrive they fall silent, so the hand-over gets
tighter until the last voice runs home alone [measured: `flap.py`]:

```
flips needed 1 0 3 0 1 2 0 1     ........13568363|   8 notes, then the downbeat
flips needed 0 0 5 0 0 0 0 2     .........3838333|   voice 3 runs home alone
```

**Why it is stable.** Leaves are scale notes. Flips are on the grid. The end is always the chord you chose. With good voice
leading, four usual chords needed 2 to 10 flips per change; with the worst leading 36 to 44, over two bars of 16ths
[measured: `sim.py`]. So far-apart chords make long fills, and close chords make short ones. *Harmonic
distance becomes rhythm.*

**Sound.** A leaf has an upper and a lower half, and so does one cycle of the wave. While a drum flips, the first half-wave
comes from the new leaf and the second from the old one. When it has arrived, both halves match, and the wave has only odd
partials (hollow, calm). When they differ, even partials appear (bright, clacking). You hear "moving" and
"arrived". Each half starts and ends at zero, so the pitch stays fixed and the cycle has no jump. No feedback.

**Face.** Huge note names, and almost nothing else. Every letter is split by one hairline. A small list on the
right shows the next chords and how many flips remain.

```
┌──────┬──────┬──────┬──────┬──────┬──────┬──────┬──────┐  now   Cmaj7
│  ██  │ ████ │  ██  │ ███  │  ██  │ ████ │  ██  │ ███  │  next  Fmaj7   8
│ █    │ █    │ █    │ █  █ │ █    │ █    │ █    │ █  █ │        G7      6
├─ ─ ─ ┼─ ─ ─ ┼▀▀▀▀▀▀┼─ ─ ─ ┼─ ─ ─ ┼─ ─ ─ ┼─ ─ ─ ┼─ ─ ─ ┤        Am9    11
│ █    │ ███  │ █ ██ │ ███  │ █    │ ███  │ █ ██ │ ███  │
│  ██  │ ████ │  ██  │ ███  │  ██  │ ████ │  ██  │ ███  │  one leaf is falling (drum 3)
└──────┴──────┴──────┴──────┴──────┴──────┴──────┴──────┘
```

**Three gestures.**
1. *Drag a letter in the next chord:* new harmony, and at once a longer or shorter fill.
2. *Change the leaf order* (scale, thirds, fifths): the same trip passes through other notes.
3. *Power:* leaves per step, 1 to 8. At 1 it is a pure hocket; at 8 it is a full clatter. Too little power: the chord
   arrives late, and the board says by how many steps.

**MIDI only.** Eight channels. It turns any chord list into voice-led fills that resolve on time. It can be a plain
MIDI effect. Arrived notes hold or stop, as you choose.

**Worst risk.** It must know the next chord in advance. Live MIDI does not tell the future, so chords come from the device's own list,
or from a clip it has heard once. Also: between chord changes there may be nothing to hear, and upward-only
runs may tire the ear. At power above 1 the strict one-note rule is given up.

**New.** A student project at Stanford, [Splitflap (2023)](https://ccrma.stanford.edu/~nsariowa/256a/final), lets flaps
start and loop samples [sourced]. Flipping as voice leading, counted back from the downbeat, I have not found.

---

## 4. Tack

**Mechanism.**
1. Each voice owns one *move*, for example "two steps, up one third". It does not own a note.
2. The pitch is the baton: a voice takes it where the last voice left it, makes its move, and hands it on.
3. You place buoys (target pitches in time), and the device picks the order of moves that stays closest to the course between them.

**Why it interlocks.** There is one baton, so one voice moves at a time. No voice may run twice in a row,
except across a buoy.

**Why it is stable.** Moves are whole steps and whole scale degrees, so nothing can leave the grid or the scale. Planning is exact,
not random. One small edit first changed notes far away, sometimes all the way to the loop's end [measured: `tack.py`, `tack2.py`]. Buoys
fixed that: moving one buoy changed only the two legs next to it [measured: `tack3.py`]:

```
buoys 4 9 7 11    ADAH...AC..ADC..B.AF..B.DADG.DAD
third buoy to 3   ADAH...ADC..DC..E.DE.DE.DADG.DAD
                  (first and last leg unchanged)
```

**Sound.** A note contains both ends of its move. The wave at the new pitch is frequency-modulated by the old
pitch, and the modulation fades. Each voice's interval is therefore its colour: a voice that moves a fifth sounds open, a voice that moves
a second sounds rough, a voice that stays sounds plain. Change the move and the colour follows. One modulator per note, no feedback.

**Face.** One path across the panel, made of eight fixed slopes like a transit map. Buoys are small open
circles. The eight moves sit on the left as arrows drawn to the same scale as the path.

```
 A ╱   │            ○━━━                          ○
 B ⟋   │        ╱╲ ╱    ╲                ╱╲    ╱╲╱
 C ⟍   │    ╱╲ ╱  ╲      ╲      ╱━━━╲   ╱  ╲  ╱
 D ╲   │  ━━  ╲          ╲━━━╱       ╲╱    ╲╱
 …     │ ○                  ○
       └────────────────────────────────────────── time
```

**Three gestures.**
1. *Drag a buoy:* the tune goes somewhere else there, and only there.
2. *Bend a voice's arrow:* every place that voice appears changes its rhythm, interval and colour. The course stays.
3. *Send a voice ashore:* it goes silent, but there is no hole. The others take over and cover the same course.

**MIDI only.** One channel per voice. Held notes can set the buoys, so you steer a full hocket with one finger. The size
of the move goes out as a CC.

**Worst risk.** Some sets of moves cannot reach a buoy. Sensible default moves missed on 13 of 225 legs, all possible pairs
counted; random moves missed on 237 of 1,600 [measured: `tack3.py`]. The line must then land as near as it can and
show the gap. Flat courses use few voices (3 of 8 in one test [measured: `tack2.py`]). It also takes the longest to explain.
A "wind" dial was tried and dropped: in this test it changed only one leg.

**New.** The [Polygonal Sequencer](https://elias-jarzombek-itp-notebook.netlify.app/mixd-polygonal-sequencer/)
turns the angles of a drawn shape into intervals [sourced], for one melody. Voices that each own an interval and together follow a course: not found.

---

## Dropped

- **Cue** (theatre: each actor knows only his own lines and the last words before them; a voice enters when it hears its cue).
  *Why dropped:* the player cannot foresee what one changed note will do, and it is close to a Markov chain, which the brief rules out.
- **Brigade** (assembly line: each worker carries on until the next one takes over; the hand-over points settle
  by themselves). *Why dropped:* all voices work at once, so it is a canon and not a hocket. Its natural picture is the train graph already on the table.
