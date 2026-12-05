# Stringline

Prototype: `devices/hocket/proto/stringline/` (open `index.html`). Built 2026-12-03, unattended, in three rounds.
Sections 1–12 describe the state after round 3. Sections 13 and 14 tell what rounds 2 and 3 changed.
Nobody has listened to it yet. Markers: [measured] [code] [hypothesis] [open], as in `AGENTS.md`.

## 1. The idea

1. The picture is a train graph: time runs to the right, pitch runs up, each line is a train.
2. A train that runs is silent. A train that stands at a station sounds.
3. There is only one track, so trains must wait for each other at stations. The waiting makes the long notes and the syncopation.

## 2. The rule

- A **station** is one pitch. A **section** is the track between two stations. There are 8 stations and 8 trains.
- Only one train at a time may be in a section.
- A station has one track or two. Trains can pass each other only where there are two (drawn as a double line).
- At most one train arrives in each step. So there is at most one attack per step.
- Up trains have even numbers, down trains have odd numbers. There are four of each.

**The dispatcher** makes the timetable (`plan.ts`):

- It places the trains one after another. The order is the row of train numbers under the graph, from left to right.
- Each train takes the earliest way that the trains before it leave free. It runs as soon as it can and waits where it must.
- So a train only gives way to trains before it. An edit never moves a train before it. [measured: test]
- If there is no way to the last station, the train turns back earlier. If there is no way at all, it does not run in that part.

**The handover.** A train that waits for a taken section leaves in the very step in which the other train comes out.
This is exact in 28 of 28 such waits in the scenes. [measured: test "a wait ends when another train is in"]

**Why it is a hocket.** The voices cannot all sound when they like. Each needs the track that another one holds.

## 3. How to play it

| Gesture | What changes in the music |
|---|---|
| **Press "Hold" while it plays** | **the next train that wants to leave stays; the delay spreads; let go and it heals** |
| Press "All" | every train stays at its next station, a chord builds up; let go: they run again |
| Press the box of a train under the graph | this train stays where it stands next |
| Drag a line sideways | the train starts earlier or later |
| Drag a line up or down | it runs faster or slower: its notes move apart or together |
| Click where a line crosses a station | it stops there: one more note |
| Click a thick piece | it runs through: one note less |
| Drag a thick piece sideways | the note gets longer or shorter |
| Drag a thick piece up or down | a thicker train strikes more often |
| Drag the end of a picked train | another first or last station |
| Draw a line on empty paper | a new train; a steep line is fast |
| Double-click a line, or click its number | the train is off in this part; click the number: on again |
| Drag a train number sideways | who waits for whom |
| Drag a station name | another pitch for all trains |
| Click a station name | two tracks, one track or closed: the meetings move |
| Click A, B, C or D | look at that part |
| Hold keys on the keyboard | the stations take the notes of that chord, from low to high |

### The hold, in detail (`ops.ts`)

- A press first waits. It catches its train when the train is about to leave a station or to run through one.
  So a hold always takes hold of something that would move. A hold that finds no train in two loops is dropped.
- The big pad shows the number of the train it would catch. This was right in 252 of 252 cases. [measured: test]
- The hold ends when you let go, but at the earliest 2 steps after the catch. So even a quick tap is heard.
- "Hold for" = press: as you press. "Hold for" = 1–32 steps: one tap holds the train for that many steps after the catch.
- The order of trains in every section stays as planned, also when trains are late. So nothing can lock up.
- A late train cuts each stop to one step and runs up to one row per step, until it is on plan again.
- If trouble lasts more than two loops, runs are cancelled until the line is on plan. So every delay ends.
- After letting go, the scenes are back on plan within 31 to 112 steps (worst of 32 holds per scene; 16 steps = 1 bar on the 1/16 grid). [measured: test]
- 120 random lines with holds up to 150 steps heal too. [measured: test "random lines never lock up"]

## 4. Time, pitch, loudness, rests, form

- **Time:** one part is 16, 32 or 64 steps; one step is 1/8, 1/16 or 1/32. What leaves at the right comes back at the left.
- **Pitch:** 8 stations, each with its own scale degree. Pitch error of the sound: 0.03 cents at worst over 28 notes. [measured]
- **Loudness:** the longer the run before the stop, the harder the arrival: 1 row, 2 rows, 3 or more.
- **Length:** the thick piece is as long as the note. With "One voice" the note ends at the next arrival; the rest of the stop is drawn as an outline.
- **Rests:** open track. 18–28 % of all steps have no train standing, in "Sunday" 40 %. [measured]
- **Form:** four parts, A to D, one loop each. A train is on or off in each part.

## 5. Sound

- A voice is a tuned rail. The axles strike it on arrival; it rings while the train stands; it stops when the train leaves.
- **Strike:** two tones of a free metal bar (2.756 and 5.404 times the pitch) and a short noise tick. One strike per car, 1–4. The first is exactly on the grid.
- **Body:** five harmonics. Their start phases are chosen so that they do not peak together. Up trains: 1 3 5 7 9. Down trains: 1 2 4 6 8. So at a handover the pitch stays and the colour changes side. [measured: `build/hocket/stringline/timbre.mjs`]
- Fast trains are brighter than slow ones. High harmonics die first. A long stand fades out; it does not become a drone.
- When several trains sound, each gets a little softer. The gain only looks at the notes, so nothing feeds back.
- Up trains sound from the left, down trains from the right. No feedback anywhere: oscillators times envelopes.

## 6. Face (720 × 169, family rules)

| Element | Where | Meaning and states |
|---|---|---|
| Paper | x 4–588, y 4–164 | 10 rows of 16 px: bars, 8 stations, trains. Black or white by theme |
| Station names | x 26–56 | grey = closed; filled frame = sounds now; **empty frame = sounds next**, with the train's number beside it |
| Station lines | 12 % ink | double = two tracks, single = one track, none = closed |
| Train | 2 px, full ink | it runs: silent |
| Thick piece | 4–10 px | the train stands: you hear its note; thickness = cars |
| Outlined piece | same | the train stands but is silent (One voice) |
| Orange `#ff5a00` | lines, pieces, a pad | late or held by hand; thin orange = what a press would do |
| Thin grey line | 1 px | where the late train should be, or the old line after an edit |
| Trains | bottom row | number = on or off in this part (18 px); box = hold pad (42 × 14 px) |
| A B C D | x 604–716, 32 px high | the parts |
| Hold, All | 72 × 28 and 36 × 28 px | hold the next train (its number is inside), hold all |
| Rows | below | Steps, One voice, Hold for, Tone, Strike, Decay |

Short messages stand in the picture, next to the mouse: "nothing moves", "a train must stop at both ends", "Hold works while the song runs".
Empty states: "Draw a line from one station to another: a new train", "Click station names: trains need two open stations".

**Exceptions to the family rules, with reasons:**

- The row of train pads lies inside the picture. Reason: the column has no room for 8 pads of 13 px or more, and a pad belongs to the lines above it.
- With the mouse on a hold pad, a thin orange line shows the result before the press. Reason: the task asks for it; it stands for "not the normal plan". The numbers on the pads tell the same without pointing.

## 7. Parameters

| Name | Range | Default | Live parameter? |
|---|---|---|---|
| Steps | 16, 32, 64 | 64 | yes |
| Grid | 1/8, 1/16, 1/32 | 1/16 | yes |
| One voice | off, on | off (on in Express, Shuttles, Rush) | yes |
| Hold for | press, 1–32 steps | press | yes |
| Tone | 0–100 % | 50 % | yes |
| Strike | 0–100 % | 40 % | yes |
| Decay | 0.12–6 s | 1.40 s | yes |
| Hold | Off, Next, 1–8, All | Off | yes: pads, keys, automation; the pads on the face set it |
| Trains, order, stations | – | – | stored in the Set (about 2 KB), not automatable |

A hold is never stored in the trains. The scene "Signal" has two holds written into it, as Live automation would do.

## 8. Scenes (16 bars each, all checks pass) [measured: `report.txt`, `line.txt`, `loud.txt`, `holds.txt` in `build/hocket/stringline/`]

| Scene | Notes per bar | Steps ≤ 7 semitones | One note at a time | Crest | Trains within | Holds that change notes | What is special |
|---|---|---|---|---|---|---|---|
| default | 5–9 | 77 % | 50 % | 12.1 dB | ±0.8 dB | 124 of 136 | the base line |
| express | 5–11 | 73 % | 72 % (One voice) | 13.6 | ±0.7 | 128 of 136 | fast, few stops |
| freight | 3–5 (1/8 grid) | 90 % | 34 % | 11.2 | ±1.0 | 60 of 102 | heavy, low, long |
| oneloop | 7–9 | 89 % | 37 % | 13.1 | ±1.2 | 130 of 136 | few double lines |
| call | 4–7 | 81 % | 60 % | 12.9 | ±0.7 | 130 of 136 | low bars (mean pitch 54) and high bars (65) take turns |
| shuttles | 6–10 | 78 % | 72 % (One voice) | 12.4 | ±1.2 | 122 of 136 | the same in half bars (60 and 69) |
| sunday | 3–5 | 82 % | 45 % | 13.8 | ±0.7 | 93 of 102 | much silence |
| rush | 5–11 | 77 % | 81 % (One voice) | 12.9 | ±0.6 | 122 of 136 | no empty bar any more |
| signal | 7–8 | 86 % | 45 % | 12.6 | ±1.7 | 122 of 136 | two written holds |

"One note at a time" counts the share of time with exactly one train sounding. Crest = peak above average; "Trains within" = the widest distance of a train from the middle.
Raw peaks are −3.1 to −4.9 dB; the limiter never works. Onsets are exact to the sample. Every scene ends each 4-bar phrase on the root, with a half stop after bars 2, 6, 10 and 14.
A search (`comp3.mjs`, local) picked the lines of all nine scenes.

## 9. As a MIDI sequencer

- One train = one voice = one port device on a synth track (decision O6). A station is a pitch, so no key zones are needed.
- Note on = arrival, note off = departure. Velocity = length of the run. Cars can go out as a controller.
- The length is not always known at the attack: a held train stands longer. So note offs must be sent live.
  The prototype marks this with "ties": events with velocity 0 that make the note longer.

## 10. CPU and build

- **Audio:** 8 voices with 7 sines and one noise each. In JavaScript 10 s of sound take about 0.35 s [measured]. In gen~ I expect much less [hypothesis]. Every line of `dsp.ts` maps to GenExpr; each array is one History per voice.
- **Timetable:** about 2 ms for a whole plan in Node [measured once]. It runs only after an edit. Drawing uses only what mgraphics has. [code]
- **Running railway:** one small step per grid step. In the device, v8 computes the next step ahead and writes it to a buffer~; gen~ plays it on the sample. If v8 is late, gen~ can play the plan from the table. [hypothesis]

## 11. Decisions

- **D1** Running is silent, standing sounds. Reason: rests come from the rule, not from a filter.
- **D2** Trains are fitted by order; each gives way only to those before it. Reason: easy to explain, and edits stay small.
- **D3** A train runs as soon as it can and waits at the last possible station. Reason: that makes the handover exact.
- **D4** A train takes the section and the track at its far end together. Reason: without this, delays can lock the line.
- **D5** Late trains keep the planned order in every section. Reason: it cannot lock up. The cost: one held train can hold many.
- **D6** Late trains make up time. Cancelling is the last resort. Reason: every delay must end.
- **D7** Loudness comes from the run before the stop. Reason: the line before the stop shows it.
- **D9** One accent colour, orange, only for late or held by hand. Reason: in peace the sheet is pure black and white.
- **D10** The sounding station is the inverted name, nothing else lights up. Reason: one cue per event.
- **D13** Up trains odd harmonics, down trains even ones. Reason: the handover is audible, the pitch stays the same.
- **D15** The stations follow a held chord. Reason: harmony without touching the line.
- **D17–D21** Round 2, see section 13. **D22–D27** Round 3, see section 14.
- **Rejected:** house panels with dials (the graph gets cut); rolling paper (you cannot edit what moves); two rows per step (trains could cross in no time); shifting trains earlier too (harder to explain); octave per train (a meeting would no longer be one pitch); chasing the plan after an edit (an edit takes effect at once).

## 12. Open

- [open] How it sounds. I only measured it. Most in doubt: the strike may be too soft, and the grooves are machine-made.
- [open] The soft level is only 0.42 of the hard one, and there are three levels. Is that enough to feel an accent?
- [open] Freight: 36 of its 102 test holds lie after its 16 bars and change nothing. Without them 60 of 66 change notes.
- [open] "One voice" is off in the default scene. Switched on, one note sounds 77 % of the time (now 50 %). Decide by listening.
- [open] In 48 % of all note changes one note ends exactly when the next begins (round 2: 23 %). Express reaches 66 %, Rush 84 %.
- [open] mgraphics: 2-px diagonals and 1-px outlines at Live zoom 125 % and 150 %. Timing of live note offs in Max.

## 13. Round 2

| Asked | What I did, and why |
|---|---|
| Trains too faint | One 2-px line in full ink from start to end. |
| Half-filled bars | **D16** One state only: solid. (Round 3 added the outline for One voice.) |
| `=` marks | **D17** Removed. A double station line means two tracks; click the name to change it. |
| Table too full | **D18** Pace and cars moved into the graph (slope, thickness). |
| Form matrix | **D19** The parts as one line. (Round 3: letters A–D.) |
| What sounds next | **D20** A thicker line. (Round 3: replaced, see D25.) |
| Hold | **D21** Two parameters, Hold and Hold For. Face, pads and automation use the same path. |
| Loudness | Peak 12–13.5 dB above average, trains ±1.3 dB. Phases chosen, strike softer, several trains share the level. |

## 14. Round 3

The jury put Stringline first: it will be a real device. Must-fix list and what I did:

| Asked | What I did, and why |
|---|---|
| 1 Family rules | **D22** Rebuilt the face: 720 px, 10 rows of 16 px, column of 112 px, letters, words as in `family.md`. Fewer stations (8, was 12): 16-px rows give 8 rows of pitch, and closer pitches sound like one line. |
| 2 Targets ≥ 13 px, Hold easy to hit | **D23** A big Hold pad (72 × 28 px) for the next train, a big All pad, a pad of 42 × 14 px per train. |
| 3 "Next" collided with stop blocks | **D25** An empty frame around the next station's name, and the train's number beside it. |
| 4 Hold must always act | **D24** A hold now waits for its train and catches it while it wants to move. In the jury's test 368 of 1122 holds changed notes; now 1031 of 1156 (89 %). Without the freight holds that come after the end it is 92 %. Next pad: 360 of 360, tap 360 of 360, "4 steps" 360 of 360, one train's pad 324 of 340, All 359 of 360. [measured: `holds.txt`, test] |
| 5 Music | **D26** Scenes searched again: close steps 81 % on average (was 46 %), no step over an octave in five scenes, a cadence in every phrase, no empty bar in Rush. **D27** "One voice", on in the three dry scenes. |
| 6 Messages in the picture | Old lines stay grey after an edit; holds show as an orange preview; short words appear beside the mouse. |

Numbers: crest 11.2–13.8 dB, trains within ±1.7 dB (Signal), close steps 73–90 % per scene. [measured: `loud.txt`, `line.txt`]
Seven scenes were moved up an octave afterwards: with 8 stations they lay low (default: MIDI 45–59, now 57–71). The low version would probably sound too dark. [hypothesis: not heard]
20 tests pass. New: a hold changes notes in at least 9 of 10 presses; the pad shows the train it catches; a set length counts from the catch; One voice never plays two notes; close steps at least 60 %; 1–12 notes per bar; stations rise and stay in range.
Stills in `build/hocket/stringline/`: `face-<scene>-<theme>@<scale>x.png` (9 scenes), `states-light.png`, `preview-light.png`, `delay-light.png`, `delay-dark.png`, `page.png`.
