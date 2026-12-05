# Stringline: how notes get from v8 to gen~

Markers: **[code]** = follows from our code and is proven by an offline test that is named. **[measured]** = measured
offline. **[open]** = only Max or Live can show it. Tests are in `js/test/`. They run the real engine text
(`gen/stringline.genexpr`) in Node, through a small translator (`gen_interp.ts`), with a model of Live around it (`rig.ts`).
That proves the logic of the text. It does not prove what Max, Live and their threads do.

## In short

- **gen~ owns time.** It counts steps from the song position and decides at every step which hold is on.
- **v8 only looks ahead.** It writes tables for the next 4 steps and for **every possible value of Hold**. So a hold
  needs no answer from v8: gen~ picks the right column.
- **There is always a plan B.** The whole timetable without holds lies in its own table. When v8 is late, gen~ plays that.
- **There are no note-offs.** Each step says which trains sound. A train that is not in the list stops.

## Three buffers

| Buffer | Samples | Written by | Content |
|---|---|---|---|
| `slplan` | 1056 | v8 | 0: bank in use. 1 + 2b: steps of the cycle. 2 + 2b: beats per step. 8..15: MIDI note of each station. 32 + 512b + 2q: step q of the timetable (mask, note code). Two banks: v8 writes the silent one, then flips. |
| `slpages` | 5632 | v8 | 8 pages x 11 branches x 16 steps x 4 values |
| `slhead` | 144 | gen~ | 0 line, 1 log count, 2 step, 3 playing, 4 position in beats, 5 hold that is on, 6 source, 7 hold wanted, then a log of the last 32 steps: step, line after it, source, hold + 16 x hold length |

- **Mask**: 8 bits, one per train: this train sounds in this step.
- **Note code**: 0 = nobody arrives, else 1 + train + 8 x row + 64 x loudness + 256 x (pace - 1) + 1024 x (cars - 1).
  Never more than one train arrives in a step: the rule of the line.
- **Page**: belongs to one step f. Branch h (0..10) = "Hold takes the value h at step f", then 16 steps of what follows. Each
  entry is mask + 256 x hold length, note code, line, step.
- **Line**: a number that goes up whenever pages that are already written stop being true (hold changed, jump, stop, new
  grid, timetable played). A page counts only when its line and its step are both right.
- **Source**: 0 = page, 1 = a page that goes on (the next page was not there), 2 = timetable.

The buffer names are attributes of the gen~ box: `@slplan ---slplan ...`, so two devices never share them. [code]

## One step in gen~

At the first sample of a step, gen~ takes the first of these that exists:

1. the page of this step, branch = the hold that is wanted now;
2. the page that was used last, one step further on (up to 15 steps);
3. the timetable.

Then it sets the gates: a train sounds when its bit is set **and** (it sounded before **or** it arrives now). So a train
can never start without an attack. At most one new note per step. gen~ writes the step into its log. [code]

## What v8 does

It looks at `slhead` every 10 ms. It plays the new log entries in its own copy of the railway (the prototype's dispatcher,
unchanged: rank rule, waits, holds). Then it writes pages until 4 steps ahead are ready. A page is made invalid first and
filled then, value pairs before their tags, so gen~ never takes half a page. [code], order of writes as another thread
sees them [open]

- 4 steps are 500 ms at 120 BPM and 1/16, 250 ms at 1/32, 150 ms at 200 BPM and 1/32.
- One page takes about 0.13 ms in Node once it is warm, 4 pages at first use up to 3 ms. A new timetable takes up to
  1.3 ms. [measured: Node v24; v8 inside Max not measured]
- Together with the 16 steps inside each page, v8 may be late by 4 + 15 steps before the timetable takes over.

## What happens when ...

| Event | What gen~ does | Proof |
|---|---|---|
| **Live hold** (pad, key, parameter) | The next step takes the branch of that hold. No waiting for v8. You hear it when that train wants to leave: at once, or some steps later (table below). | `notes.test.ts` "models play the prototype's notes": 83 runs, the same notes at the same steps as the prototype; also with v8 looking only every 60 ms |
| **Short tap** inside one step | It is kept and holds for one step. | `protocol.test.ts` "a tap shorter than a step holds for one step" |
| **Let go** | The next step takes branch 0: trains leave, the waits heal. | the same 83 runs, 1200 random actions |
| **Loop jump, whole cycles** | The step at the new place sounds at once. What sounds goes on. | "a loop of one whole cycle ..." |
| **Loop jump, part of a cycle** | The step at the new place sounds at once from the timetable. Old notes end. One step too many may come first (next section). A hold that is still pressed is set again at the next step. | "a loop of one part ...", "the step after the loop end ...", "a hold that is still pressed at a loop jump ..." |
| **Click into the song beside the grid** | Silence until the next arrival. | "start at once after a stop, and start between two steps" |
| **Tempo change** | Steps follow the beats. Notes are gates per step, so nothing has to be corrected. | "tempo changes move the steps, not the notes" |
| **Stop** | All trains go silent within about 80 ms (16 ms release time constant). Holds are forgotten. | "stop silences every train ..." |
| **Start** | The first step plays from the page or the timetable, always on plan. | "start at once after a stop ..." |
| **v8 is late** | The pages go on, then the timetable. A hold still catches and ends by itself. Nothing hangs. When v8 is back, it follows the log, or starts again if more than 30 steps are missing. | "v8 stands still ..." (two tests) |
| **Edit while playing** | New timetable in the silent bank, then flip; new pages. Heard at the next step. | "an edit while playing ...", "an edit keeps a pressed hold" |
| **New Steps or Grid** | Steps follow the new length from the flip on, then on plan. | "a new grid while playing ..." |
| **New chord, scale, root** | Eight numbers. Heard at the next arrival; sounding notes keep their pitch. | "a new chord is heard at the next arrival ..." |
| **No timetable yet** | Silence, no steps. | "no timetable yet ..." |
| **Song position one vector late** | The same notes. Whole beats come from `plugsync~` (a message), the fraction from `plugphasor~` (a signal). | `notes.test.ts`, the late runs |

1200 random actions (holds, jumps, stops, tempo, edits, stalls) on four lines: always one step after the other, always back on
plan, no note hangs. [code: `protocol.test.ts`]

## When is a hold heard?

gen~ takes a hold at the next step. You hear it when the train that is held wants to leave. Steps from the press to the first
note that differs, Hold on Next, all places of the cycle [measured: our own models, 2026-12-03]:

| Line | half of the presses | 9 of 10 | slowest | back on plan after a hold of 16 steps, at most |
|---|---|---|---|---|
| Main Line | 1 step | 6 steps | 12 steps (3 beats) | 31 steps |
| Express | 2 | 5 | 8 | 36 |
| Freight (steps of 1/8) | 1 | 4 | 8 | 31 |
| One Loop | 2 | 9 | 14 | 24 |
| Call | 2 | 7 | 13 | 17 |
| Shuttles | 2 | 5 | 8 | 17 |
| Sunday | 3 | 14 | 22 | 16 |
| Rush | 1 | 4 | 8 | 43 |
| Signal | 1 | 3 | 5 | 30 |

A tap on All that is one step long can change nothing, when no train wants to leave in that step: Express 11 of 256 places,
Shuttles 8 of 128, Rush 1 of 256.

## One step too many at the loop point

Live jumps back somewhere inside a signal vector. gen~ hears of it with the next vector. Until then it runs on and plays the
step *after* the loop end. Up to 63 samples later (up to 127 when the song position is one vector late) it lands on the
right step. [code: the rig; Live itself is open: check 40]

- The right step plays, and the old notes end.
- The train of the wrong step is cut off: its gate closes within about 4 ms, its strike stops, no further strikes come.
- What stays is what was played before gen~ knew: 1 to 3 ms of the attack. It lies directly before the right attack.
- When the wrong step has the same note as the right one, the note simply goes on. When it is the same train with another
  note, the train is struck again with the right one.

A hold of gen~'s own clock for one vector would avoid it, but every note would come one vector later. Not done.

## What the tests do not cover

- How late `plugsync~` and the v8 poll really are, and what Live sends at a loop jump. [open: check 40]
- Whether Max compiles the text as the translator reads it. gencheck passes for 9.1.5 and 9.2.0, strict. [open: check 38]
- Two devices in one Set. [open: check 46]
