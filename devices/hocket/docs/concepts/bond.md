# Bond — a wall of bricks is the score (2026-12-03)

Markers: [measured] [hypothesis] [open] as in `AGENTS.md`. Prototype: `devices/hocket/proto/bond/index.html`.
Local pictures, renders and the report: `build/hocket/bond/`. Sections 1 to 12 describe the state after round 2; section 13 says what round 2 changed.

Words used below. *Joint*: the vertical gap between two bricks; a note starts there. *Mortar*: any gap between bricks. *Skyline*: the top
edge of the wall. *Bond*: a textbook pattern of brick lengths. *Crest*: how far the loudest peak is above the average level, in dB.

## 1. The idea in three sentences

Each row of bricks is a voice, time runs to the right, and every joint between two bricks starts a note.
The oldest rule of bricklaying, "break the joint", says that no joint may sit above another joint: so no two voices start
together. A brick that would break the rule is cut shorter or longer, and because a shorter brick is a higher note, the
melody is the trace of the voices avoiding each other.

## 2. The rule and why it holds

- The wall is a cylinder: 64 steps (4 bars of 1/16), 7 rows. The piece is 4 turns = 16 bars.
- The device stores the joints you *wished*. It then lays the wall from the ground up. A joint that is legal stays.
  A joint that stands above a joint of a checked row moves to the nearest legal step (left first).
  If there is no legal step within 6, the joint is left out and two bricks become one.
- So every wall is legal, always. Low rows are firm, high rows give way. The bottom row is never cut.
- **Avoid** sets how many rows below are checked: 1, 2, 3 or all rows. With all rows, every step has at most one note start. With 1 row, only
  neighbours avoid each other, and other rows may meet in chords.
- [measured: `bond.test.ts`] 600 random walls and settings, and 3,000 random edits of every kind: the rule, the scale and the
  grid held every time.
- [measured: `bond.test.ts`] The textbook bonds really are generators of this rule: with Avoid 1 row, seven of the eight lay without one cut brick.
  The eighth (Raking with 12-step bricks) has 6 cuts out of 42. With all rows, 40 to 71 % of the bricks are cut (none for Raking with 8-step bricks). That cutting is the music.

## 3. How a player steers it

| Gesture | What changes in the music |
|---|---|
| Drag a joint | the rhythm of that voice. The brick on one side gets shorter (higher), the other longer (lower). Joints in the way move aside and open as a 3-px crack |
| Click a brick | a rest. Its weight moves to the neighbours, so they get louder. Click the hole: it is back |
| Drag a brick sideways | the whole row moves round the tower and is cut anew against the rows below |
| Drag a brick up or down, or drag in the open air | draw the skyline: which voices play when, from bass alone to full |
| Drag up from the foot of the wall | an arch: the low voices drop out |
| Drag on the thin line under the wall | the harmony of that bar. Drag sideways to copy it. Click to see that half of the piece |
| Left column: the note | drag up or down = another note, sideways = another brick length, click = another pattern (bond) for this row |
| Right column: Pattern | lays the whole wall in a textbook bond |

Edits stay near: dragging one joint by 1 to 3 steps moves 1.00 other joint on average, and none in 42 % of 960 edits
[measured: `bond.test.ts`]. Dragging it back restores the wall, because wishes are never thrown away [measured].

## 4. Time, pitch, loudness, rests, form

- **Time.** A brick is 3 to 64 steps. Only a share of it sounds (`Length`); the rest is silent. 2.7 to 3.4 voices sound on average at any
  moment, depending on the scene [measured: `measure.py`]. That is more than in round 1 (0.7 to 2.7): the music is fuller, and a little less of a strict hocket.
- **Pitch.** A whole brick plays the row's note. Half the length is an octave higher, and the result is put on the nearest scale note,
  like a string that you stop (`Leaps`). `Steps` gives one scale step per grid step instead. `Off` plays only the row's note (drums).
- **Rests.** Pulled bricks. Two bonds are made of holes: Honeycomb (whole bricks, half-brick holes) and Rat-trap
  (half bricks, whole-brick holes; in a real rat-trap the hole is a hollow inside the wall, so this is a small liberty).
- **Loudness.** The weight of wall that rests on a brick, in a 5 dB range at full `Weight`. It changes when the skyline changes.
  A brick stands when its middle is under the skyline and above the opening.
- **Form.** Two curves over 16 bars: the skyline (from above) and the opening (from below), plus the ground note per bar. The wall
  itself repeats every 4 bars, so a listener recognises it. The curves change which part of it stands, and with it loudness and tone.

## 5. The sound, and why it belongs to the rule

**What rests on a brick makes it ring: how much = loudness, where = tone.**
Each joint of the row above presses on the brick. If it touches at the share `lap` of the brick's length, partial n gets the level
sin(n·π·lap) with its sign, and several joints add up; the sum can cancel. One joint in the middle leaves only odd partials (hollow), at a third no third partial,
near the end it is bright. A brick with no joint above it is almost a pure tone. Tearing down the row above makes the one below darker.
[measured: `bond.test.ts`, `lapAmps`]

The voice: 16 exact harmonics (one sine and its multiples, no feedback), decay longer for long bricks, higher partials die faster, 2.2 ms attack,
a short high knock, 14 dB of decay over the note, then a 22 ms damping. A soft limit on the sum replaces the hard peaks. `Soft` turns the strike into a swell. Rows are spread left and right. Largest
pitch error 0.008 cents over 98 notes, all seven rows [measured: `build/hocket/bond/verify.mjs`]. Nobody has heard it yet [open].

## 6. The face (780 x 169, 60 px wider than wished, see D16)

| Element | Place (x, y, w, h) | Meaning and states |
|---|---|---|
| Wall | 28, 3, 640, 154 | solid brick = it stands, gap = mortar, hole = rest or not standing. 5 px per step, 8 bars (two turns) at once |
| Rows | heights 28, 26, 24, 22, 20, 18, 16 from the bottom | each row has its own fixed height: the lower, the taller. A joint is grabbed within 11 px |
| Sounding brick | in the wall | inverted (background colour inside a 1-px frame), drains from the left while it sounds |
| Left of the play position | in the wall | already the next 8 bars: the wall builds behind the player. No page jump |
| Bed joint under load | between rows | the gap above a brick is 1 px when much wall rests on it, 2 px with some, 3 px with little. Only above bricks that something stands on |
| Ground line | 28, 163, 640, 12 | one thin line for all 16 bars: its steps are the root notes. Ink = the half shown, grey = the other half. Hover names the bar's note |
| Left column | x 0 to 24 | the row's note. The bond name appears on click or hover |
| Right column | 680 to 776 | 8 text rows on the wall's own lines: Pattern, Avoid, Pitch, Length, Soft, Tone, Weight, Rate. Drag or click |
| While a joint is held | in the wall | a dotted plumb line shows that no other joint may be on this step; moved joints open as cracks; the row's notes are shown |

The picture inverts with the theme (black bricks on grey in light, white bricks on dark grey in dark). No outlines, no colour, no texture.

## 7. Parameters

| Id | Name | Range | Default | Live parameter |
|---|---|---|---|---|
| break | Avoid | 1, 2, 3, all rows | all rows | yes, on the face |
| pitch | Pitch | Off, Steps, Leaps | Leaps | yes, on the face |
| ring | Length | 10–100 % | 55 % | yes, on the face |
| bow / tone / weight | Soft / Tone / Weight | 0–100 % | 0 / 60 / 80 % | yes, on the face |
| rate | Rate | 1/8, 1/8T, 1/16 | 1/16 | yes, on the face |
| height | Rows | 0–7 | 7 | yes, not on the face: caps the skyline, a performance control |
| ground | Transpose | −7..7 | 0 | yes, not on the face: moves everything by scale steps |

Stored in the Set (blob, 1.6 to 1.9 KB of JSON in the scenes [measured: `verify.mjs`]): per row bond, length, shift, note, wished joints and pulled flags; skyline (64 numbers),
opening (64), ground (16). Not stored: the laid wall, it is computed.

## 8. MIDI sequencer

The pure sequencer needs no sound: voice = row, start = joint, note length = `Length` share of the brick, velocity = weight. The tone
(lap) can go out as a control change (74) just before the note.
- Live merges channels inside a Set (MIDI note §1.1), so voices must be told apart by *pitch range* (one key zone per row in an Instrument
  Rack, §1.5) or by small receiver devices per synth (§1.4). The seven rows already sit in different registers, but Leaps can jump
  an octave, so registers overlap. For key zones use `Pitch: Off`, or give each zone an octave of its own [open].
- **Drums:** `Pitch: Off`, one drum per row: the scene `drums` is made for this. Drums do not care about length, only joints, so bonds become
  drum patterns (a 4-step Stretcher = hi-hat, an 8-step Stretcher started on step 4 = backbeat), and no two drums ever hit together.
- The MIDI Tool (§3) is a natural second form: one press writes the 16 bars into a clip, with Live's own timing.
- Timing and stuck notes follow the MIDI note §5. All of this is [hypothesis] until tested in Live.

## 9. CPU and GenExpr

The wall is computed in v8 (low priority, only on a change): 44 to 61 bricks, four turns each. Its time in Max is not measured [open]. The result goes to gen~ as a table (256 steps,
up to 7 notes: pitch, length, level, 16 partial levels). gen~ reads the table with the sample-accurate grid.
7 voices x 16 partials use one sine and one cosine per voice and a multiply per partial (sin(nx) by recursion). This is a fixed loop, no feedback. Offline the
prototype renders about 35 times faster than real time [measured: `render.mjs`, JavaScript in one process, whole engine included].

## 10. Report (16 bars each, `report.txt`)

| Scene | BPM | Notes per bar | Steps without start | Voices sounding | Pitches | Different bars of 16 | Crest dB | Row spread dB | Top row plays in 2-bar windows |
|---|---|---|---|---|---|---|---|---|---|
| default | 112 | 8.9 (5–13) | 44 % | 2.8 | 27 | 15 | 13.0 | 4.1 | 7 of 8 |
| headers | 124 | 9.8 (7–14) | 39 % | 2.7 | 19 | 13 | 13.6 | 2.8 | 8 of 8 |
| cross | 96 | 9.1 (5–12) | 60 % | 3.1 | 28 | 16 | 13.1 | 2.4 | 8 of 8 |
| rattrap | 128 | 8.0 (5–10) | 56 % | 3.1 | 18 | 12 | 13.9 | 2.0 | 6 of 8 |
| kolumba | 116 | 4.4 (3–6) | 45 % | 2.9 | 18 | 16 | 11.7 | 2.5 | 7 of 8 |
| raking | 104 | 8.9 (6–11) | 45 % | 2.7 | 27 | 16 | 12.6 | 2.6 | 6 of 8 |
| arcade | 116 | 8.5 (3–13) | 47 % | 2.7 | 26 | 16 | 13.6 | 3.1 | 8 of 8 |
| drums | 122 | 9.6 (7–12) | 40 % | 3.4 | 7 | 10 | 13.5 | 2.1 | 6 of 8 |

Kolumba uses 1/8 steps. Silence is 0 to 3 % in every scene, the limiter did nothing, the raw peak is −1.6 to −2.9 dB, and every `render.mjs` check passes in all eight scenes (scale, grid, rule, engine = logic, loop). Onset error is 0 samples
in the two scenes looked at. Row spread = loudest minus quietest row (K-weighted); every row is within ±2.1 dB of the mean, inside the ±3 dB asked for.
Bass at 60–200 Hz is −3 to −8 dB against the total; whether that is right needs ears [open].

## 11. Decisions

- **D1 Wished and laid joints are separate.** The player's wishes are stored, the laid wall is computed. Reason: nothing is lost when a joint gives way,
  dragging back restores everything, and Avoid can be changed while playing. The first sketch re-laid everything upward and changed far-away notes.
- **D2 Low rows are firm, high rows give way.** Reason: that is how a wall is built, and it needs no question to the player. A setting for
  the row order was dropped: it would be a second rule to learn.
- **D3 The wall is 64 steps, not 32.** Reason: the 4-bar phrase is long enough and there is room for seven rows. Round 2 shows two turns (8 bars) at 5 px per step.
- **D4 Two form curves: skyline and opening.** Reason: from above alone, the bass can never rest. Both are drawn, so both are seen.
- **D5 What rests on a brick makes it ring.** Reason: one sentence for loudness and tone. The idea text used the joint *below*; the joint above is better
  because weight and joint then come from the same thing.
- **D6 `Length` is a share of the brick and also the note length.** Reason: keeps a hocket. Since round 2 the whole brick is solid; only the sounding part drains.
- **D7 Left of the play position shows the next turn.** Reason: no page jump, and the picture never shows the past.
- **D8 (reversed by D14) Equal 16-px rows.** In round 1 the wall was too small to show weight, so equal rows were enough. Now rows are graded.
- **D9 (reversed by D13) Outline = stands, solid = sounds.** Round 1 drew outlines. That read as clips in a DAW.
- **D10 Text rows instead of dials.** Reason: eight rows on the wall's own lines; nothing moves when the wall changes.
- **D11 No cylinders of different length per row.** Example: rings of 32 and 24 steps. Two joints clash sooner or later unless they differ
  after division by 8, so only 8 places would be left for all joints. The form comes from the curves instead.
- **D12 Dropped:** a tower turning in perspective (it moves, so it cannot be edited); note names in every brick (clutter, studies `names-*.png`);
  chords by scale-degree tables; a contour generator (it would hide the one thing that makes the melody, the cutting).
- **D13 Solid bricks, 1-px mortar lines, no outlines, sounding = inverted.** Reason: study S9 below. It reads as a wall at once.
- **D14 Rows get taller towards the foot (16 to 28 px).** Reason: the foot of a real wall looks heavier. The height is fixed per row. It is not the load of one brick; the mortar shows that (D15).
- **D15 Weight is shown by the mortar above the brick**, 1 px (much) to 3 px (little). Reason: thin mortar looks like pressure, adds no grey, and needs no extra object.
- **D16 The face is 780 px wide, not 720.** Reason: 5 px per step with 128 steps (studies `S2-4px`, `6px`, `8px`) gives bricks the right shape and shows two turns. The price is 60 px more width. A narrower face would have to show only one turn [open].
- **D17 Form is shown by the wall itself, not by an overview** (section 13).
- **D18 The old `Lay`, `Break` and `Pitch String` are now Pattern, Avoid and Leaps.** Reason: a person who has not read this can guess them.

## 12. Open

- [open] Nothing was heard. Judge first: bass level, `Length`, the difference between the laps, the knock.
- [open] Rows with long repeats of one note: in a hocket that is right (one voice, one note, as in pygmy horn music), but listen.
- [open] Is the top row useful when the wall is full? (It plays at least once per 2 bars in 6 to 8 of 8 windows, section 10.) With all rows and short bricks a row can run out of room; its long bricks show it.
- [open] Click targets: a joint is grabbed within 11 px, but the shortest bricks (3 steps) are only 15 px wide, so little is left to click on them. Test with a trackpad.
- [open] Rows and Transpose are not on the face, and 780 px is wider than wished. Is that acceptable?
- [open] Live: MIDI registers, tempo change, stuck notes (section 8).

## 13. Round 2: the wall is now the picture

**Why.** In round 1 the picture looked like clips on the tracks of a music program (a DAW): boxes with outlines, plus an overview and a row of note names.

**Verdict: is it clearly different from a DAW arrangement?** In how it works, yes. At first sight, mostly, but not in every scene.

- *How it works: yes.* Two voices cannot start together (with Avoid on all rows). Moving one joint can push joints in other rows aside. A brick is louder when more wall
  rests on it. A DAW does none of this by itself.
- *Looks: yes in five of eight scenes.* default, headers, kolumba, raking and arcade look like a solid, ruined wall. cross is in between. rattrap and drums have so many holes that
  the bricks look like separate clips again.
- *Basic layout: no.* Time runs to the right and each row is one voice, exactly as in a DAW. The idea needs this.
- *Nobody neutral has judged it yet* [open]. Test: show someone only the default picture and ask what it is.

**What changed in the picture**
- The wall fills the whole height: 154 px, seven rows of 16 to 28 px.
- Bricks are solid, without outlines. The gaps between them are the mortar. Above the skyline there is only background. A rest is a real hole.
- A brick that sounds is inverted. This shows in the dark and in the light theme.
- The overview and the row of note names are gone. One thin line under the wall is left.
- Text: eight rows on the right, with plain names. On the left only the note of each row; its bond shows on hover (Info View) or on click.

**How you see the form without the overview**
1. The wall shows 8 bars at once. The skyline is the outline of the wall.
2. Left of the play position you already see the next 8 bars.
3. The thin line shows the root notes of all 16 bars. Its dark part is the half you see. Click the other part to go there while the device is stopped.
The price: you no longer see the skyline of all 16 bars in one picture.

**How you see the weight**
The mortar above a brick is 1 px when much wall rests on it, 2 px with some, 3 px with little. Loudness comes from the same number. The taller rows at the foot only
help the eye. The difference of 1 to 3 px is small: you see it when you look for it, not at first sight [open].

**Studies** (`build/hocket/bond/round2/sheet*.png`, seen at 1x in both themes)

| Study | Idea | Result |
|---|---|---|
| S1 | solid bricks, all rows equally tall | reads as a wall, but looks flat |
| S2, S6 | thick mortar under little weight, on every brick (S2 equal rows, S6 taller foot) | rejected: free brick tops look like steps made by mistake |
| S3 | rows taller towards the foot | good, but does not show the weight on one brick |
| S4 | negative: only lines, no solid bricks | rejected: outlines again, looks like clips |
| S5 | short bricks (headers) drawn differently | rejected: they look like holes |
| S9 | S3, plus mortar by weight, only where a brick stands on top | **chosen**: weight is visible, no grey, every brick stays a plain rectangle |

**What changed in the sound** [measured: `report.txt`]

- Balance: every row is within 2.1 dB of the mean of all rows (asked for: 3 dB).
- Crest: 11.7 to 13.9 dB in all scenes (asked for: 11 to 14).
- Top row: it plays in 6 to 8 of the 8 two-bar sections, in every scene.
- Most skylines are higher now, the lows are softer, and a soft limiter rounds the peaks.
- The price: about three voices sound at once, so it is less of a strict hocket than in round 1.
