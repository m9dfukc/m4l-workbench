# Mobile — pulses drop through a hanging tree of tipping beams

Concept and playable prototype, 2026-12-03 (overnight run; nothing is decided by the user yet). State: **round 3**.
Open `devices/hocket/proto/mobile/index.html` in a browser and press Play. Markers as in `AGENTS.md`.

## 1. The idea in three sentences

On every step one pulse drops into the top hook of a mobile. Each beam sends the first `a` pulses down its left side, then it tips and
sends `b` down its right side; a branch that gets no pulse keeps its count, so each pulse reaches exactly one plate.
The mobile really balances: the side that gets fewer pulses is heavier, and heavy means loud and long. So rare notes are
accents, frequent notes are softer, and one drag on a hook changes rhythm and loudness together.

## 2. Words used here

| Word | Meaning |
|---|---|
| Beam | one tipping rod. It has 2 to 8 **units**; one pulse uses one unit |
| Hook | where the beam hangs. It splits the units into left and right, for example 5 : 3 |
| Tick | a short line across the beam: one pulse. Tall = still to come in this round, short = gone |
| Round | all units of a beam once. After a round the beam starts again |
| Plate | one voice. At most 8, on at most 4 levels |
| Lead | a silent weight. Pulses that reach it are rests |

## 3. The rule and why it holds

- A pulse at a beam goes left or right: never both, never neither. So it always ends at exactly one plate or lead. No edit can break this.
- Nothing is simulated. A short formula gives every beam's count from the step number alone, so the mobile is right after every jump in
  the Set. The tests compare the formula with beams that really count. [measured: `core.test.ts`, 400 random mobiles]
- Balance: `a × left weight = b × right weight`. A beam with 3 : 1 carries three times more weight on the side with one pulse.
- Why that is musical: pulses × weight is equal on both sides. One plate works often and softly, the other rarely and loudly.

## 4. How to play it

| Gesture | What you hear |
|---|---|
| Drag a **hook** sideways | other split, e.g. 4 : 4 → 5 : 3. The plates change weight at once. Other branches keep their steps |
| Drag a hook **up or down** | more or fewer units: longer or shorter rounds |
| Drag a **plate up or down** | its pitch. Pulled **up into its beam** it becomes a lead (rest); pull the lead down and it is a plate again |
| Drag a plate **sideways** | its shape: wide = long and soft, tall = short and hard. The weight stays |
| **Double-click a plate** | one long note ↔ a strike on every pulse (drawn as a plate cut into pieces). A single click does nothing |
| **Double-click a wire** / a hook | hang a beam in: one voice becomes two that take turns / take the beam off |
| Click or drag **on a beam** | the beam is at that pulse now: the phrase moves against the bar |
| **Shift-drag** plate or hook, **Alt-click** hook | swap two branches; turn a branch over |
| Click a **letter** | look at the mobile as it hangs at the start of that part; click again: follow the song |
| Hold **MIDI notes** | every plate moves to the nearest note of the chord, the rhythm stays |

## 5. Time, pitch, loudness, form

- **Time:** one pulse per Grid step, 1/8 to 1/32 and triplets. The ratios make the groups: 6 : 2 with 3 : 3 below is 3-3-2.
- **Long notes:** on a solid plate, pulses in a row become one note of 2 to 7 steps. Only a tip ends it.
- **Rests:** a lead keeps its place in the count, but strikes nothing. In the scenes 0–29 % of all pulses are rests. [measured]
- **One Voice:** each note ends when the next one starts (strict hocket). On by default; off in Cloud and Tubes, where the bells ring on.
  During a rest the last plate rings on.
- **Pitch:** 16 degrees of Live's scale. Longer wire = lower.
- **Move:** *Plates*: each time its beam has finished a round, a plate takes the next of 0, +1, +2, +1 scale steps. The heaviest plate
  stays, so the root stays. *Bars*: all plates move together, 0, +3, +2, +1, one per bar. *Off*: every plate keeps its note.
  The plate on the screen climbs with its note. It is a formula too, so jumps stay exact.
- **Loudness:** plate height, on a scale of 9 dB, plus Swell. Swell above zero: the steeper the beam, the louder the strike.
- **Form:** after 1–16 bars every beam goes back to its first unit. *Free* turns on against the bar, up to 64 bars.

## 6. Scenes (16 bars each) [measured: `node build/hocket/mobile/report.mjs` → `report.txt`]

| Scene | Music | Notes/bar | Long notes | Note names | Close steps* | Crest (dB) | Form |
|---|---|---|---|---|---|---|---|
| Breath | 5 against 3, call and answer, root heavy | 10.7 | 45 % | 7 | 65 % | 13.6 | A B C A |
| Cascade | falls from the heavy root to a whisper | 11.7 | 33 % | 6 | 92 % | 13.5 | A B C D |
| Twin | left sings, right answers; harmony per bar | 8.4 | 49 % | 7 | 69 % | 13.8 | A B A B |
| Cloud | light cloud over two big weights, all rings | 12.1 | 7 % | 5 | 77 % | 14.0 | A B C D |
| Trio | three slabs, held notes only | 6.0 | 83 % | 6 | 68 % | 11.7 | A B C D |
| Root | a melody that turns over a steady root | 12.1 | 27 % | 6 | 51 % | 13.1 | A B C D |
| Tubes | triplet bells, 9 bars, all rings | 16.9 of 24 | 0 % | 5 | 92 % | 11.9 | A B C D |
| Drift | runs free against the bar | 10.9 | 33 % | 7 | 67 % | 12.8 | A B C D |
| Tresillo | 3-3-2 in long notes; harmony per bar | 7.8 | 77 % | 7 | 71 % | 13.7 | A B A A |
| Toms | low cut plates, accents | 11.3 | 33 % | 5 | 66 % | 13.7 | A B A B |

\* Share of steps from one note to the next of at most 7 semitones. Crest = peak above average; the family asks for 11–14 dB.

All ten: pitch error at most 0.01 cent, every onset on its exact sample, limiter never active, raw peak −3.1 to −1.7 dB (round 2:
−6.3 to −3.3), no bad samples, 0–8 % of the energy below 150 Hz (the jury measured 65 %). Plates are 2.5–6.3 dB apart by
their size, 4–8 dB with Swell.
Nobody has listened yet.

## 7. Sound: struck bars, no feedback

- Each strike is three sines at 1, n and n(n+1)/2 times the note, n = units of the beam above. Whole numbers keep the pitch exact.
  n = 3 gives 1 : 3 : 6, n = 4 gives 1 : 4 : 10, as I remember the tuning of xylophone and marimba bars. [hypothesis: source to add]
- The strike place is the hook's place on the beam: a 1 : 1 beam sounds hollow, a hook near the end sounds bright.
- Plate height = loudness, width = ring time: (width + 8 px) ÷ 40 px of the Ring value. Small plates are brighter. Place on screen = place in stereo.
- A long note is kept alive by its pulses. When the pulse leaves, One Voice damps the plate in 35 ms; without it the plate fades in about a third of its ring time.
- A mallet click of a few ms; attack 1.5–4.5 ms, so no clicks from hard starts.

## 8. Face: 720 × 169 px

| Element | Place (px) | Meaning |
|---|---|---|
| Picture | 4, 4, 584 × 160 | pure black in the dark theme, pure white in the light theme |
| **Thick line** | beam 5 px, wire 3 px | the only mark for "sounds now": follow it from the top to the plate |
| **Dashed line** | 1 px wide, 5 on, 3 off | the way to the next plate. Visible during the whole note before it |
| **Tick** on the beam | 2 × 10, gone 1 × 4 | one pulse. Tall = to come. **No tall tick left on the side in use: the beam tips at the next step** |
| **Pulses to come** | top edge, 7 px high | they run from the right to the top hook. Block = strike (tall = loud), line = the note goes on, gap = rest |
| Beam | thin wedge, 1.4–4 px | thickness at the hook = leverage. One unit has the same length on every beam, if there is room |
| Tilt | up to 14° | grows with every pulse, then the beam tips |
| Plate | up to 30 px high, 96 px wide | height = loudness, width = ring time. Cut into pieces = one strike per pulse |
| Lead | ring, 9 px | rest |
| Dotted lines | 3–5 px per degree | the root of every octave, with its name at the right. Drag the names: octave |
| Form | 604, 4: word; below: 4 letters 28 × 32 | 4 bars per letter, same letter = the same bars. Chip = playing, frame = looked at |
| Words | 604, 52, seven lines of 16 | Grid, Move, One Voice, Ring, Mallet, Weight, Level |

- Plates stay on their pitch line; the beams above them swing and the wires change length. So pitch can always be read.
- Beams that change fall during the second half of the step and arrive exactly on the next step.
- The steepness of each beam is computed so that nothing can collide, whatever the beams do. Top beam first, the rest shares what is left.
- While a hand holds a hook or a plate, nothing moves sideways except that hook.
- The note name stands **left** of the plate while it is dragged; 24 px at the right belong to the octave names.
- Hit areas: hook 17 × 17, beam at least 13 × 14, plate and lead at least 15 × 15, wire 15 × 13 or more, letters 28 × 32, words 16 high.
  Exception: the pulses to come are 8 px high. They only show Info, nothing can be dragged there.
- Hover = a 1-px line and Info, nothing else. Only leads in the picture: one sentence says what to do.
- Exceptions from the family rules: *Swell* has no word on the face (no row left). It is a Live parameter and part of the scenes.
  Plates are up to 6 dB apart, not ±2: the balance is the idea. Orange is not used.

## 9. Parameters, storage, MIDI, CPU

- Live parameters (10): Grid (1/8 … 1/32, default 1/16), Form (0 = Free … 16 bars, 16), Move (Off, Plates, Bars; Off), One Voice (On),
  Octave (±1, 0), Ring (60 ms–4 s, 900 ms), Mallet (0–100 %, 45 %), Weight (0–100 %, 50 %), Swell (±100 %, +35 %), Level (−30…+6 dB, 0).
- Stored in the Set as one blob: the tree, below 1 KB. Written when the mouse is released.
- MIDI version (not built): one plate = one voice = one receiver device. Height → velocity, long notes → gate time, leads → gaps. The
  core knows every note in advance, so note lengths are known at the start. Voice numbers move when a beam is added [open].
- gen~: walking the tree is at most four table reads per step, so it can run sample-exact in gen~. Sound: 16 slots × 3 sines + 1 noise.
  The JavaScript version renders about 130 to 200 times faster than real time on one core. [measured: render.mjs]

## 10. Round 2: what changed after the coordinator's critique

| Critique | Answer |
|---|---|
| Org chart beside a piano roll | Piano roll gone. The mobile has 560 of 688 px. No look-ahead strip: tilt and bead say when a beam tips |
| Plates too light, beams too still | Plates up to 36 × 96 px. Beams tilt with every pulse; ends move up to 32 px, largest angle 2.8–14° [measured: `angles.mjs`] |
| Stairs at 1x | Beams are smooth wedges at least 1.6 px thick; wires stay vertical, 1 px and crisp |
| Scenes look alike | One common unit length, so ratios shape the silhouette; ten scenes rewritten for shape and music |
| Ten rows of text | Six words; octave and restart moved into the picture and the letters |
| Tick overview is noise | Replaced by 16 form letters. A musician reads "a b c d" at once, and they set the restart |
| Click cycle is slip-prone | A single click on a plate does nothing. Rest = pull up into the beam; hollow = double-click |

Six stills were drawn (`build/hocket/mobile/studies/r2-A…G.png`): slabs with line beams, slabs with wedges, discs, squares, a red pulse, an outline
round the plate. Chosen: **slabs with wedges and the thick path**. Discs and squares can show weight but not ring time. The red pulse
was the clearest of all, but it breaks strict black and white; it stays an option for the user. Round 1: `build/hocket/mobile/round1/`.

## 11. Round 3: what changed after the jury

| Point | Answer |
|---|---|
| Family rules | 720 px, 16-px rows, text column 112 px, letters 32 px high for four bars each, click = look, 13-px targets, hover line |
| What tips next? | the ticks say it, no extra sign: no tall tick left on the side in use. Test: exactly these beams change sides at the next step. Arrows were tried and removed (a second cue) |
| Where next? | a 1-px dashed line to the next plate, all the time. 3 px looked like a second "now" at 1x |
| Ticks | 2 × 10 px across the beam: tall = to come, short = gone. The beads are gone |
| More tilt | the far end of a top beam moves ±14 to ±26 px (before ±11 to ±20). Angles: 5.1–9.6° at the top (before 2.9–10°). Twin gains least (±14) |
| Label collision | the note name stands left of the plate; 24 px free at the right |
| No rhythm | the pulses to come hang on the ceiling and run to the top hook |
| Too few notes | Move, and new pitches: 5 to 7 note names in every scene, root on a heavy plate in every scene. Close steps 51–92 % (jury: 49 %) |
| Bass too strong | default octave raised by one, loudness scale 9 dB instead of plate height as a factor. Energy below 150 Hz: 0–8 % (jury: 65 %) |
| Too soft, too spiky | raw peak −3.1 to −1.7 dB; crest 11.7–14.0 dB (jury: 14.8) |
| Form letters | four letters instead of 16; "no repeat" is written only when all 16 bars differ |

Round 2 picture and sources: `build/hocket/mobile/round2/`.

## 12. Decisions

| D1 | Balance sets the loudness | accents need no extra control, and the picture shows them truthfully |
| D2 | Fewer pulses = **shorter** arm = heavier | the only way to balance when arm length = pulses (the task text had it the other way round) |
| D3 | Plate: height = loudness, width = ring time, area = weight | one shape shows three things, and the balance fixes only the area. The player chooses the shape |
| D4 | Tilt grows with every pulse; ticks count what is left | the rhythm is read from the beam, not from a separate score |
| D5 | Plates stay on their pitch line while beams swing | big motion and readable pitch at the same time |
| D6 | One thick path for "now" | one cue per signal; no flash, no colour |
| D7 | No piano roll. Two look-aheads: dashed way to the next plate, pulses on the ceiling | the next note and the rhythm are visible without covering the mobile |
| D8 | Form as four letters of 4 bars; the form length is its own word | shortest true picture of 16 bars; clicking only looks |
| D9 | Solid plates join pulses, cut plates repeat; cut pieces = strikes in a row | long notes without a length control; sound is filled, so both stay filled |
| D10 | Rest = lead with weight, not an empty hook | an empty side could not balance |
| D11 | Everything from a formula in the step number | exact after jumps and loops, testable, fits gen~ |
| D12 | Hook sideways keeps the units, up/down changes them | the phrase keeps its place in the bar while you play the split |
| D13 | Single click does nothing on plates | no slips during playing |
| D14 | Strict black and white, inverted with the theme | a drawn instrument; in light like ink on paper |
| D15 | Pitch from the ratios ("Arms") removed | it fits 1 : 1 beams only and made the plates' height ambiguous |
| D17 | Move keeps the heaviest plate | the melody climbs, the root stays |
| D18 | One Voice on by default | strict hocket; notes do not mask each other |
| D16 | Overtones 1, n, n(n+1)/2 | the ratio is also heard as tone colour, and pitch stays exact |

## 13. Rejected

- Score on the same pitch lines, four rows of rhythm ticks, square waves of the beams (all round 1): either conventional or noise at 1x.
- Plates that swing with the beams: more motion, but pitch became unreadable. Discs: look like toys and have no second dimension.
- A bead on every beam (round 2): several moving dots, and "now" must be one shape. An arrow at the hook that tips next: a second sign for what the ticks and the dashed line already show.
- Beams as dashes with a box: looked like an electric circuit. Equal columns: every mobile looked the same.

## 14. Open

- [open] Listening: Move on the plates, One Voice with long Ring, loudness of the plates, mallet.
- [open] Long top beams still turn only 5–10° because the strip is 169 px high. Enough while it plays?
- [open] Trio is thin: three plates and very long held notes. Needs an ear.
- [open] In six of the ten scenes no four-bar part returns, so their letters read A B C D. Is that a form or a blur?
- [open] The pulses to come have little room when the top hook is far right (Root: 8 pulses, 12 px apart).
- [open] Small plates with a high pitch deep in the tree make the beams flat, because they must stay above the plate.
- [open] Thin wedges, dashes and the fall motion in a `v8ui` at 1x and at 125 % zoom; drawing cost.
- [open] Plates stop growing at 30 px height; a very heavy plate of a three-plate mobile is drawn smaller than its weight.
