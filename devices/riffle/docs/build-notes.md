# Riffle: build notes

Version 0.1.0, 2026-12-03. How Riffle and Riffle Port are built, what was decided and why, and what nobody has tested yet.
The idea and the rule of the music: `devices/hocket/docs/concepts/riffle.md`. The prototype: `devices/hocket/proto/riffle/`.
How Live behaves: `docs/research/notes/m4l-multi-out-midi-sequencer-2026-12-03.md` (called "the note" below).

**Markers.** [code] = read from our code or shown by our Node tests. [sourced] = from the note or Max's manual pages.
[measured] = seen in Max or Live. [open] = only Live can show it. **Nothing here has run in Max or Live yet.**
"Tested" below always means: a Node test on this computer [code]. The tests read the real `.amxd` files and play them in a small
model of Max (`js/test/maxsim.ts`). The model is ours. It can be wrong about Max.

## 1. The idea in one picture

```
Riffle (main device)                                   Riffle Port (one on each synth's track)
  face, parameters                                       voice 1-8, group, octave, gate
      |                                                      |
  riffle_main.js  --- pattern (about 100 numbers) --->  riffle_port.js        slow: may come late
      | writes the notes ahead of time                       | writes the notes of its voice ahead of time
      v                                                      v
  table in a buffer~                                     table in a buffer~
      | read at Live's song position                         | read at Live's song position
      v                                                      v
  player (patch objects only)  --- keys, chord, line -->  player (the same)     fast: high priority
      |                                                      |
  notes on its own track                                 notes of one voice
```

The notes of the line never travel between devices. Every device works them out from the song position.

## 2. Timing

**R1. The clock is Ableton's own.** `metro @interval 10 ticks @quantize 10 ticks` makes a pulse. A very short `delay` lets Live's position
settle. `transport` then gives the position in ticks, which is rounded to 10. `plugsync~` notices the stop. *Reason:* Ableton's Step
Arp uses these objects with 64th notes (`metro 64n @quantize 64n`, `delay 0.00001`, `transport`, `plugsync~`) [sourced: the note, list of
Ableton's devices]. The step of 10 ticks is not new: Ableton uses `metro @interval 10 ticks @quantize 10 ticks` in Max PolyBeat and in the
step sequencer of the M4L Building Tools [sourced: the review, 2026-12-03]. 10 ticks is 1/192 note, so all five grids (1/8 to 1/32, with triplets) fall on it.
Notes do not depend on tempo [code].

**R2. The script never plays a note.** v8 runs at low priority and can come late. So `riffle_main.js` and `riffle_port.js` only write
tables. Patch objects play them, at the priority of the clock. *Tested:* the script may come 40 clock ticks late and the notes of the
line stay exact. `check_shell.py` proves that the way from the clock to `noteout` needs no script.

**R3. The table.** `buffer~ ---rfscore`, 8 channels, 8192 frames. It holds every step of the whole form for five choices of line (Form, A,
B, C, D). There are two banks. The script fills the one not in use, then changes frame 0: one number, so the player never reads half a
pattern. Channels of a note: 1 pitch, 2 velocity, 3 voice, 4 length in ticks, 5 CC 74, 6 CC 1. Channel 7 and 8 mark an overlay
(R8). A second buffer, `---rfmag`, holds how far each chord moves each pitch class (4096 chords x 12).

**R4. When a step plays.** A step plays once, and only when the position is at most 20 ticks behind its start. A jump (backwards, or more
than 60 ticks ahead) ends all notes first and starts counting anew. So loop jumps, starts in the middle and stops are one case.
*Tested:* start in the middle, loop jump, stop.

**R5. No hanging notes.** A voice holds one note at most (`flush` inside `p voice`). It ends its own note, and nobody else does. It ends
when:
- its length is over, or its own next note starts;
- another voice of the same device plays the same pitch (in one MIDI channel they would cut each other off);
- Live stops or jumps;
- the device is switched off or deleted (R21, R26);
- *Out* changes so that this track is silent, or the group letter changes.

*Tested:* all of these, in the model. [open] in Live: delete, undo, duplicate, freeze of a track. Whether `freebang` comes in time when
a device is deleted is [open].

## 3. Playing by hand

**R6. Keys.** Three things press a key: the parameter (Right Key, Left Key), a MIDI note (D-1 = 14 right, C-1 = 12 left) or the mouse on R
and L. A short tap counts until the next step has passed, so no tap is lost. *Tested.* The very first step after a start or a jump with a
key already down is silent, because the table for it cannot be ready yet [code].

**R7. Chord and line.** MIDI notes from C0 (24) up are a chord; the notes of the pattern move to the nearest chord tone. E-1, F-1, G-1 and
A-1 (16, 17, 19, 21) hold line A to D. Otherwise the parameter *Line* decides. Note names are Live's (C3 = 60).
Notes that come in are not passed on. Other MIDI (pitch bend, CC) is passed on. A port passes on everything, so you can still play the
synth by hand.

**R8. Overlays.** Notes played by hand depend on what was played before in this bar. The script writes the next two steps for all four
states of the keys (none, R, L, both) into a second area of the table. While the cards differ from the plain line, it also writes the
rest of the bar. Each entry carries a tag (which step, which line) and the number of the current run, so an old entry is never played.
If no entry is ready, the player takes the plain line. The player reports which one it used, so the script's memory follows
what really sounded. *Tested against the prototype's core.* Known limit: if a clip key changes the line in the middle of a bar and no
overlay is ready, the new line starts from its own place. At the next bar everything is equal again [code].

## 4. Main device and ports

**R9. The bus.** Two global names for each letter: `riffle-A-down` (main to ports) and `riffle-A-up` (ports to main), A to H. All eight pairs
exist in every device and the letter switches between them (`gate 8`, `switch 8`). *Reason:* `send` and `receive` work between devices of
one Set, but a forum post warns that they do "not ensure accurate timing" [sourced: the note, 1.4]. So the notes of the line do not use
them. Only the pattern, and what you play by hand, goes this way. A key that arrives late would sound one step later on a port than on
the main device [hypothesis]. [open]: how late a message from one track arrives in another.

Messages down (from the main device):

| Message | Priority | Meaning |
|---|---|---|
| `pat <rev> <about 100 whole numbers>` | low | the whole pattern with settings, key and scale (`encodeSong` in `score_model.ts`) |
| `mem <k> <u> <d> <hand>` | low | after a step by hand: which cards were really dealt |
| `hb <id> <s> <ms> <rev>` | low | a sign of life, every second; s and ms: since when this device leads |
| `bye` | low or high | the main device goes away, or its letter really changes |
| `keyR`, `keyL <0/1>` | high | a key goes down or up |
| `choice <0-4>` | high | which line is held (0 = Form) |
| `mask <0-4095>` | high | the pitch classes of the held chord |
| `run <0/1>` | high | 0 when the main device is off or *Out* is Track |

Message up (from a port): `ask` = please send the pattern and the present state. A pattern has fewer than 100 numbers [code].

**R10. A port plays its own copy.** It compiles the pattern with the same core, keeps the notes of its *Voice*, then applies *Octave* and
*Gate*. *Tested:* main device and eight ports together play exactly the prototype's notes in all ten patterns.

**R11. Two Riffles with one letter.** The one that was there first leads. The other one stays silent on the bus, and its letter on the face is
struck out. It still plays on its own track. If the leader goes away, the other one takes over after 3.5 seconds. *Tested:* the ports play
the leader's pattern in every case we tried (R22). **Limit:** after a Set is opened, the one that loads first leads. If that is the
copy, the ports play the copy's pattern. The struck-out letter shows it. So the README says: give a second Riffle another letter.

**R12. Who loads first does not matter.** A port asks when it loads, when its letter changes, and when the number `rev` in the heartbeat is
not the one it knows. The main device answers with everything. *Tested both ways.* A port without its Riffle for 3.5 seconds, or after
`bye`, is silent and its figure is grey. A port counts missed heartbeats, not time (R24).

## 5. What is stored

**R13. Parameters and pattern.** Settings are Live parameters: automatable, on Push, with info texts. The pattern (four lines, order, tune,
bar starts) is one hidden parameter *Pattern* (`dict ---rfstate`, "stored only"). It is written when a gesture ends or a recording by hand
stops. What Undo does with it is [open]. The way of storing is copied from aliasing, where it works in Live across
saving and reopening [measured: aliasing's test logs]; in Riffle it is [open]. A broken stored pattern is ignored.
Two exceptions to "set from inside = hidden": a scene sets normal parameters (once, after a click), and the word *Form* sets *Line*.

**R18. Presets.** `presets/R/*.json` hold the settings of the ten patterns in the workbench's form. `presets/patterns.json` holds the patterns
themselves, because that form knows parameters only. `scripts/make_presets.mjs` makes both from the code; a test compares them
with the scenes. Live's own preset files (`.adv`) cannot be made offline: they need a template saved by Live. Until then the *Scene*
list on the face loads the same ten patterns. A scene cannot set tempo or scale; the Set decides. *Drums* wants a Chromatic Set and sets
Octave to -1.

**R19. Send CC is off at the start.** On, each note is preceded by CC 74 (share of the right hand) and CC 1 (how long this synth has
waited). *Reason:* CC 1 is the mod wheel, and many synths would wobble.

## 6. The face

**R14. Two pictures.** The field (596 x 169) and the settings column (124 x 169) are two `v8ui` boxes. The moving line repaints
only the field. *Reason:* the rows on the right should not be painted 30 times a second with it [hypothesis: Max repaints boxes that lie
over a repainted box].

**R15. The rows are Live's own boxes** (`live.numbox`, `live.text`, `live.menu`) with our own painter, so automation, MIDI mapping, Push and
the Info View work as usual. Max does not tell a painter that the mouse is over a box, so a row shows its 1-px line when it is selected,
not on hover. The rows that we draw ourselves (Tune, Steps, Transpose) do have hover.

**R16. Sharp at 1x and 2x.** What stands still is an image with twice the points, made anew only when the pattern changes, drawn at half
size. Without it (no `JitterMatrix`), the same shapes are drawn directly. Every edge lies on a whole pixel [code]. [open]: how sharp it
is in Live at 1x and 2x, and what it costs.

**R17. What differs from the prototype's face.**

| Prototype | Here | Why |
|---|---|---|
| its own pop-up list | `live.menu` | a list needs a Live box |
| R and L squares are pads | drawn by us, with a see-through `live.text` on top that lets the mouse pass | so MIDI and keys can be mapped |
| row 8 One Voice; row 9 By Hand | row 8 holds both; row 9 holds Scene, Out, Group | a real device needs Out and Group |
| a held line shows its letters | one letter and the word *Form* | one way back |
| port: one big figure | figure, then Group, Octave, Gate | the port must be set |
| hover on every row | selected row gets the line | see R15 |
| info text changes with the place | fixed text per box | Live shows fixed texts |
| its own synths, mutes, scale and tempo | not there | the Set has them |
| theme from the page | two fixed sets of colours; `live_control_fg` says which | Live gives colours, not "light" or "dark" |
| browser font | Ableton Sans | it is Live's font |

## 7. Small things

- **R20.** `scripts/bootstrap_shell.py` made both files. It will not overwrite them without `--force`. From the first edit in Max on, the
  `.amxd` is the source.
- Ring 1/4 at grid 1/32 is 15 ticks, which becomes 20, because the clock has steps of 10.
- Pitches below 6 or above 121 are moved by octaves, so that a chord never leaves MIDI's range.
- A settings change rebuilds the tables after 30 ms (port: 10 ms). A note already sounding keeps its length.
- Commas in `expr` need a backslash, and `<<` is in none of Max's own patches. Both were wrong in the first build and are now checked.
- Copied from the prototype without change: the core. A test compares both, scene by scene, also with keys and By Hand.

## 8. After the review (2026-12-03)

A fresh reader found 16 points. Local report: `docs/handoffs/hocket-overnight/review-riffle.md`. The model of Max became stricter first: values
are sent at load in a shuffled order, the slow queue waits until after the next pulse, LiveAPI can fail, a device that is off plays nothing.
Run against the old build, 16 of 23 device tests then failed.

| | Old build | Now |
|---|---|---|
| Moments of 384 that leave a note hanging, main track: switched off (device still playing) | 84 | 0 |
| The same, ports: main device off, Out = Track, ports off | 48 each | 0 |
| The same, Live stops with a pulse on its way: main track / ports | 42 / 24 | 0 / 0 |
| Set opened with two Riffles: ports play another pattern than their leader (of 60) | 34 | 0 |
| A second Riffle is added: ports play the wrong pattern afterwards (of 60) | 56 | 0 |
| The same while Live plays: gap or wrong notes in the ports (of 60) | 60 | 0 |

[code: `js/test/measure.ts`, run on both builds]. One kind of note nobody inside the device can end: the one that sounds on Riffle's own
track when Riffle is switched off, if Live lets a switched-off device play nothing (in the model: 194 of 384 moments). Live has to
end it. Checks 51 and 71 test it.

**R21. A gate closes at off, before the notes end.** The metro is stopped in the slow queue, so a pulse can come after the notes ended. Now a
`gate` in front of the position closes first, directly. Then the notes end, then the metro stops. 30 ms later the notes end a second
time, for a pulse that was already on its way. Starting again cancels that. `Out` works the same way: gates first, then the end.

**R22. A Riffle listens before it leads.** It waits 1.5 seconds without a heartbeat from another Riffle of its letter. Then it leads and sends
everything. Two that lead at the same time compare one number, when they began to lead, and both agree on the smaller one. The pattern
number `rev` starts at random, so a port never mistakes one Riffle's pattern for another's. `bye` is sent only when the letter really
changes. The price: after loading, the ports wait 1.5 seconds.

**R23. Loading is not a click.** Live's boxes send their value when a device loads. The lists below the letters took that for a choice, so a
fresh device got the order A A A and stored it. Now the script ignores clicks before it is loaded, and a list whose value is already
shown. *Tested* with the values in 25 different orders, with fresh and stored patterns.

**R24. Missing heartbeats are counted, not timed.** A port falls silent after seven looks in a row without a heartbeat (3.5 s). When Live
stands still for a while, only one look is missed. The same holds for a Riffle that waits to take over.

**R25. Play first, ask Live afterwards.** The table, the message to the ports and the heartbeat come before the scale is read. Reading is in
`try` / `catch`. If it fails, Riffle plays in the last scale it knows (D Dorian at the start), and a line in the Max console says so.

**R26. Delete.** `freebang` ends the notes, then sends `bye`. The script cannot be relied on to reach its cords while it is deleted.

**R27. The state "off" at load.** The device no longer claims to be on before it has asked. Max's manual says two different things about
`live.thisdevice`: the on/off state comes out of the middle outlet, but the answer to `getstate` out of the rightmost one. The
rightmost one is the preview state elsewhere on the same page. We read the middle one only. If the answer really comes from the right
one, a Set saved with Riffle off lets its ports play (check 72). Reading the right one would be worse: if it is the preview state, Riffle
would never play.

**R28. Small.** The chord table goes into the buffer in pieces of 4096. What is played by hand is stored at every new bar. `sel` has one
inlet more than arguments, as Max saves it. `midiparse` and `midiformat` use `@hires 2`, so pitch bend keeps its fine steps.
The letters open their list through a short line below them.

## 9. What is checked, and how

| What | How | Result |
|---|---|---|
| the notes are the prototype's | `js/test/core.test.ts`, `device.test.ts` | all ten patterns, main device and eight ports |
| start, stop, jump, late script, edits, keys, chord, two Riffles, load order | `js/test/device.test.ts` | pass |
| gestures keep the pattern valid | `js/test/face.test.ts` | pass |
| structure of both files | `scripts/check_shell.py` | about 3400 checks |
| presets | `scripts/check_presets.py`, `js/test/presets.test.ts` | pass |
| the look | `test/preview/render_preview.py` draws with the real scripts; compared by eye with the prototype's picture | nearly the same |

What the model of Max cannot show: real timing and message order across threads, what Live does at load, the LiveAPI, the colours, the
font, the processor load. All of it is in [`../TODO.md`](../TODO.md) (check 48 and on).

## 10. Test for the user

**First:** put a limiter on the master track and turn the monitor down. Use quiet synths.

1. Open an empty Set. Set the scale to D Dorian. Load `devices/riffle/Riffle.amxd` on a MIDI track. Put one quiet synth behind it.
   Look at the Max console. **Report:** any line with "riffle", "v8", "expr" or "gate" in it.
2. **Look first:** the big letters must read A A B A. If not, tell us (R23). Press play. Does the line move, is the figure of the playing synth inverted? **Report:** steady or wobbling, missing notes.
3. Stop, start, start in the middle, make a loop of one bar, change the tempo while it plays. **Report:** any note that hangs.
4. Draw: drag over the field, click in the top and bottom row, change the tune. **Report:** gestures that do not work.
5. Press R and L with the mouse while it plays. Switch *By Hand* on and play. **Report:** late or lost notes.
6. Set *Out* to Ports. Make three MIDI tracks with a synth and `Riffle Port.amxd` each, voices 1, 2, 3. Set Synths to 3.
   **Report:** does every synth play only its notes, together, on time?
7. Put a second Riffle on another track and give it letter B. Then give it A: its letter is struck out, and the ports keep the first pattern.
   While it plays: switch Riffle off, on; stop, then delete a port. **Report:** hanging notes, what the ports play.
8. Save the Set, close it, open it. **Report:** is the pattern there, do the ports play?
9. Choose each scene from the *Scene* list. **Report:** anything odd.
10. Change Live's theme (light, dark) and the zoom. **Report:** blurred lines, unreadable text. A screenshot helps.
