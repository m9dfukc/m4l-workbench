# automaton — overnight research run 2026-12-01 → 2026-12-02 (autonomous)

The user asked for a deep research on the next device (a cellular automaton as sound source, with a
grid of jumpable presets) and went to bed; Claude ran the research through subagents (Opus and
Sonnet) and Gemini, without asking questions. Every decision that would normally have been asked is
in "Decisions" with its reason and how to undo it. Evidence markers as in `AGENTS.md`.

Nothing here is committed. Nothing was loaded in Max or Live. **Nobody has heard anything.**

*Note, 2026-12-02:* the device was named "Automata Ten" and its folder renamed from
`devices/automaton/` to `devices/automata/` the next day; the paths in this log were updated, the
text describes the state of the night. What followed is in `evaluation-2026-12-02.md`.

## Morning summary

**Read first:** [`research-report.md`](research-report.md), the consolidated report. This file is the
log: what was decided without you, and what is yours to decide.

**What exists now**

- Four research notes (prior art, Tonemata and preset grids, the M4L architecture, engines after the
  cells) and an analysis of the web project.
- Twelve device concepts: seven from Claude's side (Opus), five from Gemini, written without sight
  of each other; then Gemini's critique of both against the measurements.
- Offline models of nine sound engines in Python: 106 renders (WAV, local) with metrics, in two
  rounds; the second round tested Gemini's objections.
- Eight face mock-ups at 1× in light and dark, with real generations of your rule in the square, and
  two detail sheets (the square, the slot grids).
- A first engine sketch in GenExpr (automaton kernel, readout window, resonator bank, raw path):
  gencheck clean for Max 9.1.5 and 9.2.0, and equal to its sample-by-sample Python copy. It has not
  been compiled or run in Max.

**The recommendation (yours to accept or change)**

A lean **Weaver** as the first version: one readout window on a 32×32 grid running your rule
family; its cells are read **raw** at audio rate (Pickup) and its **births strike a tuned resonator
bank** (Struck); a **Gate** makes rests; a **4×4 slot grid** jumps between settings, by click or by
the notes C1–D#2. Dragging and resizing the window is the main gesture: in the model, moving it
transposes the struck notes and changes the raw material, resizing changes the chord span, the
number of notes and the raw timbre (or the raw pitch, as in the web version) [measured: model,
`prototypes.md`, `prototypes-round2.md` R7].

**What the measurements changed**

- The read/write race at speed ratios near 1 gives unpitched noise in the model (0 % pitched
  frames). Raw readout is pitched only when the table changes slowly [measured: `prototypes.md` E1].
- All births in a 16×16 window are a wash (hundreds of strikes per second). A cap of four strikes
  per generation, picked at even spacing, gives the clearest onsets [measured: round 2, R3].
- Your rule makes no rests by itself. A causal gate that tracks a quantile of the window's activity
  does: 35–53 % closed at its mid setting [measured: round 2, R4].
- Which rules are usable depends on the grid size, the edges and the seed spacing: on 32×32 with
  spacing 5, seven of the 64 rules [measured: round 2, R1]. The eight rules curated for 600×600 do
  not carry over.
- A continuous Survival dial by dither is repeatable but a staircase, not a smooth sweep; its useful
  range is about 4–7.5 [measured: round 2, R2].
- An automaton with a periodic rule stepped at audio rate hits its predicted pitch within 2 %, but at
  a fixed rate it is a static wave after 3–51 ms [measured: round 2, R5]. Round 1 had ranked it
  first; Gemini objected; round 2 agreed with Gemini.
- Hard slot jumps click in the model; a 20 ms glide removes it. A slot that restarts its seed
  repeats exactly [measured: round 2, R8].

**To do together**

1. Listen to the ten renders in `prototypes-round2.md` ("Hear first"), files under
   `build/automata/proto/`. **A limiter after the player and the monitor turned down:** the raw
   renders are bright and sit at −11 to −14 dBFS RMS.
2. Look at the mock-ups: `build/automata/design/r0/index.html` (all faces, 1×).
3. Go through "Questions for the morning" below.

## The brief (user, 2026-12-01, paraphrased)

- Source of the idea: the user's web artwork `cellular-automaton-generator` and its experimental
  audio engine on the branch `poc-audio-synthesis` — a proof of concept, not a specification.
- Main inspiration then and now: "Tonemata by Kentaro".
- The device is to be an original design. Hero element: a **square window** with the CA simulation.
- Sound is derived from a **region-of-interest (ROI) slice or the whole window**: either **raw**
  (translated directly into audio) or as **impulse/trigger source** for something else (resonator,
  delay network, pinged filter …).
- What works well in Tonemata: the **grid of presets / parameter locks** that can be jumped between
  quickly, for fast cuts.
- Limits of an M4L device apply, above all the space.
- Wanted by the morning: a solid research with several ideas, approaches and mock-ups, possibly first
  sound-engine and device sketches; decisions written down; evaluation together the next day.

Answers the user gave before leaving (2026-12-01):

- **Device type:** an instrument that also runs without MIDI. The user's idea: MIDI notes could
  trigger the presets of the grid.
- **Tonemata:** <https://kentaro.tools/tonemata>.
- **Width:** the device may be wide but need not be; it depends on what is built and on the sound
  engine.

A note the user added later that evening:

- **Performance:** in the web version the most fun is dragging the readout window with the mouse —
  moving it, resizing it, non-square cut-outs too — because the sound changes drastically. The M4L
  device should keep that performative character.

## Decisions

Decisions about how the run was done:

| # | Decision | Reason | Undo |
|---|---|---|---|
| D1 | Working name `automaton`, folder `devices/automata/` | The branch the user created is called `automaton` | Rename the folder; the name is the user's call (Q11) |
| D2 | Web and Max research goes into `docs/research/notes/*-2026-12-01.md`; everything specific to this device into `devices/automata/docs/` | The repo's convention (`AGENTS.md` "Files") | Move files |
| D3 | Subagents ran on Opus (analysis, architecture, concepts, models, mock-ups, sketch, report) and Sonnet (web surveys); none on Fable | The user's request in this session and the standing quota preference | — |
| D4 | The audio branch was read from a plain export (`git archive poc-audio-synthesis`, commit `34806a0` = `origin/poc-audio-synthesis`) in `_tmp/cellular-automaton-generator-poc-audio/`; the user's checkout was not touched | The checkout is on another branch (`artwork-fabrication`) | Delete the export (the user's scratch space — left in place) |
| D5 | No questions to the user during the run beyond the three asked while they were still there | The user's instruction ("first on your own, only if necessary") | — |
| D6 | Gemini was consulted twice: for its own concepts before ours existed, then to judge both sets against the measurements | `.claude/rules/counterparts.md`; the user asked for it | — |
| D7 | Nothing is committed; no `.amxd` exists; no Max run | A research run; a commit needs the user's approval | — |
| D8 | Tonemata's screenshots and video stills were downloaded into the session's scratchpad to read its UI; none is in the repo | The page's text does not describe the preset grid; third-party images never go into git | The scratchpad is temporary |
| D9 | Mock-ups and their generator live in `build/automata/design/r0/` (local, gitignored) | Where `tg` kept its mock-up rounds | Copy what should be kept |
| D10 | A second model round was run on Gemini's critique instead of arguing it on paper | Its objections were cheap to test; three of them held | — |
| D11 | The engine sketch sits in `devices/automata/gen/automata_sketch.genexpr`, with the generated `automata_sketch.gendsp` flat in `devices/automata/` | So that `tools/check.sh automata` covers it | Delete both files; nothing depends on them |
| D12 | The open checks of this run keep local ids (C1–C10 in the architecture note, S1–S11 in `engine-sketch.md`) and get no numbers in the TODO files yet | They become checks only when a build is decided | Number them when the build starts |

Recommendations on the design (nothing is fixed; each is a question below):

| # | Recommendation | Evidence | Against it |
|---|---|---|---|
| R1 | First version: lean Weaver (raw Pickup + Struck on one window, Gate, 4×4 slots) | Both concept sets arrived at this pair independently; round 2 ranks Weaver with the Gate first; strongest response to the window gesture [measured: model] | Gemini: the convergence is partly "the obvious reading of the brief"; the full Weaver of `concepts.md` has 14–16 controls and two pitch models |
| R2 | Only the user's rule family; rule pool per grid size from round 2, R1; Survival dial over about 4–7.5 | Identity of the artwork; pitch comes from the readout and the tuned bank, not from the rule | The only rules that give pitch for free are foreign and periodic (`prototypes.md` E2) |
| R3 | 32×32 grid in a 160-px square (5-px cells), seed spacing 5 | Cells stay hittable; 7 usable rules [measured: round 2, R1] | The artwork is 600×600; its fine checkerboards do not exist at this size |
| R4 | Struck: at most 4 strikes per generation, level scaled so resizing does not jump | [measured: round 2, R3; `prototypes.md` E3 gesture] | Nobody has heard whether 4 is right |
| R5 | A Gate (target share of open steps, tracked causally) shared by both paths | The rule makes no rests; the gate does [measured: round 2, R4]; Gemini's demand | Constants untuned; 160 generations per condition only |
| R6 | Slots: 4×4, recall inside gen~, a short declick glide by default, Seed Keep / Restart, notes C1–D#2, pitch from C3 | Undo stays clean [hypothesis: architecture note]; hard cuts click, 20 ms does not [measured: round 2, R8] | `concepts.md` wanted Glide 0; recall tightness by MIDI note is unmeasured (about one signal vector expected) |
| R7 | Not built: the race near ratio 1 as a pitched source, the CA-routed delay network, cells as spectrum, the scanned ring, the 2-D membrane, a 7×7 grid | [measured: model] for the first four; the membrane's pitch limit in the resonator note; 7×7 is Tonemata's count | The race was "essential" in the user's own PoC research — kept as Q4 |
| R8 | Later candidates: Ghost (two copies, sound where they differ), Deck's capture of a start pattern, Scan and Dice for the slots, the event layer | `concepts.md`, Gemini's evaluation | None modelled except the event layer |

What Claude takes over from Gemini, and what not (`gemini-evaluation-2026-12-01.md`):

- **Taken over:** the Gate; that round 1 over-ranked "CA as oscillator" and the orbit pickup
  (confirmed by round 2, R5 and R7); the corrections to the window gesture (the interior only moves,
  resize by corner handles, no wrap while resizing); "Scan" and "Dice" as later additions; dropping
  its own delay network, grains and three-cursor face.
- **Refuted by round 2:** its worry that real silence would be lost without the offline quantiles
  (a causal tracker works, R4).
- **Not taken over, left to the user:** "foreign rule families out for good" (Q3); one Decay and one
  Tone control each driving both engines (a listening question, Q6); the recall mask reduced to one
  toggle (Q9).
- **Unverified [hypothesis]:** all its CPU percentages; that Alt-click resets a parameter in Live.

## Run log

| Phase | What | Output |
|---|---|---|
| 1 | Source analysis of the web project (Opus) | `source-analysis.md`, `../scripts/ca_stats.mjs` |
| 1 | Tonemata and preset grids (Sonnet); its UI from screenshots and video stills (Sonnet) | `docs/research/notes/tonemata-and-preset-grids-2026-12-01.md` |
| 1 | Prior art: cellular automata as sound (Opus) | `docs/research/notes/cellular-automata-sound-prior-art-2026-12-01.md` |
| 1 | Where the CA lives in M4L, the square display (Opus) | `docs/research/notes/m4l-cellular-automaton-engine-and-display-2026-12-01.md`, snippets in `build/automata/feasibility/` |
| 1 | Impulse-excited resonators and raw bit audio in gen~ (Sonnet) | `docs/research/notes/impulse-excited-resonators-and-raw-bit-audio-2026-12-01.md`, sketches in `build/automata/dsp-sketches/` |
| 2 | Gemini's own five concepts | `gemini-concepts-2026-12-01.md` |
| 2 | Seven concepts, written without sight of Gemini's (Opus) | `concepts.md` |
| 2 | Offline models of the engines, round 1 (Opus) | `prototypes.md`, `../scripts/proto/`, renders in `build/automata/proto/` |
| 3 | Face mock-ups (Opus) | `face-r0-2026-12-01.md`, `build/automata/design/r0/` |
| 3 | Gemini's evaluation of both concept sets against the measurements | `gemini-evaluation-2026-12-01.md` |
| 3 | First engine sketch in GenExpr with a Python copy (Opus) | `engine-sketch.md`, `../gen/automata_sketch.genexpr`, `../scripts/proto/gen_sketch_ref.py` |
| 4 | Offline models, round 2: eight experiments on Gemini's critique (Opus) | `prototypes-round2.md`, renders in `build/automata/proto/round2/` |
| 4 | Consolidated report (Opus) | `research-report.md` |

Not done: no fresh-review of these documents; no Gemini check of the engine sketch's design choices
(the counterparts rule asks for one before they become decisions in a design document); no listening;
no Max or Live.

## Questions for the morning

Each with Claude's recommended answer. More detail: `concepts.md` §6, `face-r0-2026-12-01.md` F1–F8,
`research-report.md` §10.

**Identity**

- **Q1. Is the first version the lean Weaver (R1)?** Recommended: yes, after listening to the
  Weaver renders. Alternative: Struck alone first (narrower, 572 px), raw path as the second step.
- **Q2. Only your rule family, on 32×32?** Recommended: yes (R2, R3).
- **Q3. Periodic foreign rules (cyclic, Greenberg–Hastings, Brian's Brain) — never, a later mode, or
  a small device of its own?** Recommended: not in this device; decide after hearing
  `e2_sweep_cyclic16_probe` whether it deserves its own.
- **Q4. The race.** Your PoC research called the read/write race essential; in the model it is noise
  near ratio 1. Keep it as a deliberate noise option on the raw path, or drop it? Recommended: hear
  `e1_race_*` first; keep it only if the noise is the kind you want (`aliasing` already covers
  careless speeds).

**Engine**

- **Q5. In the raw path, is the window's size the pitch (as in the web version) or is the pitch
  tuned and the size the timbre?** Recommended: tuned by default, "Size" as a switch
  (`e1_gesture_tuned` against `e1_gesture_poc`).
- **Q6. Separate controls per path, or Gemini's shared Decay and Tone?** Recommended: decide by ear
  on the mock-ups Weaver 688 (separate) and Weaver 572 (tabbed).
- **Q7. Rests: is the Gate the right idea, and should the device be silent with no notes held?**
  Recommended: Gate yes; free-running by default with a "Held" switch (sound only while a note is
  held).

**Slots and MIDI**

- **Q8. 4×4 slots, notes C1–D#2 recall, pitch from C3 up?** Recommended: yes.
- **Q9. What does a jump change?** Recommended: sound, rule and window always; the start pattern by
  one Keep / Restart switch; the four-way mask later.
- **Q10. During a recall by note, do the dials stay where they are or follow?** Recommended: they
  stay, with the active slot marked; they follow on a mouse recall. Needs a check in Live (undo).

**Name, licence, face**

- **Q11. The name.** "Automaton" is the name of Audio Damage's CA effect. Candidates in
  `concepts.md` §7; none is checked for collisions.
- **Q12. Licence.** The web project is CC BY-NC-SA 4.0, this repo is MIT. You are the author; the
  rule would be published here under MIT.
- **Q13. Colours.** Recommended: treatment (c) of the mock-ups, the theme's surface with the
  artwork's blue as the only strong colour; lift the blue in the dark theme.
- **Q14. Which Tonemata features matter to you that the recommendation leaves out?** Its grid also
  has a manual morph between the last two presets and an index that scans the slots; both are "later"
  here.
