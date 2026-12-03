# automaton — evaluation with the user, 2026-12-02

The user's reactions to the overnight run (`overnight-2026-12-01.md`, `research-report.md`), what
they answer among the questions Q1–Q14, and what follows. Paraphrased from the chat (German);
evidence markers as in `AGENTS.md`.

## First impression (user, 2026-12-02)

| # | The user said | What it means |
|---|---|---|
| U1 | Many example pictures show the automaton with its seed border in view; not attractive, at least at the coarse resolution | The square must never show an edge or seed structure. Options under test: simulate a larger field than shown, torus, another seeding, a warm-up (round 3, T1) |
| U2 | Wanted to see a variant at full resolution, 1 px per cell, the square large and filling the device. Worry: it ends in noise, or the readout window must be very small in proportion; hope: more room to move the window | A 160×160 field in the 160-px square. Single cells can no longer be hit with the mouse; the window (8–64 cells) can. Raw pitch depends on the window, not on the field size [hypothesis until round 3, T3]. Cost and rule pool at this size: round 3, T1–T2 |
| U3 | Some renders sound interesting; the resonator-bank ones surprised positively. Still: start with the **raw** variant as the first sketch | Answers Q1 differently from the recommendation: the first sketch is raw only (the concept "Bit" / "Pickup"); Struck comes later |
| U4 | For a 2-D automaton, the user's own rule first | Answers Q2 (yes) and Q3 for now (no foreign rule families) |
| U5 | A 1-D variant as in Tonemata is conceivable, perhaps derived from the 2-D automaton: pull a 1-px-wide, x-px-long cut-out and stretch it in width | Round 3, T4: a slit through the 2-D field over time; the rule reduced to 1-D; the literal stretched cut-out |
| U6 | Likes the radicality of Tonemata's interface, and its minimal view (<https://media.kentaro.tools/tonemata/9c012fd6ff3c7467.webm>). Not necessarily to be done the same way; as a variant | A deliberately radical / minimal face variant in the next mock-up round. The overnight run had read stills of the manual videos only, not this clip; being studied now |
| U7 | Likes that Tonemata's modulators are switched on one by one and are optional by default. Could become a concept across this workbench's devices. The other way round too: the automaton could work as a modulator with a mapping function for other devices | Two ideas for the workbench, not only this device: optional modulator slots; the automaton as a mapping modulator. Prior art: most cellular-automaton devices for Live are modulation or MIDI sources already (prior-art note) |
| U8 | Colours: the artwork's blue / black / white is fine; drop the other colour treatments; a pure black / white variant should be sketched | Answers Q13: treatments (b) and (c) of face r0 are out. Next mock-ups: blue/black/white and black/white only |
| U9 | An open thought on the algorithm: break it up — zones in which different rules apply, for more variance; or areas that need a "lifetime exposure" before they affect the sound. More experiments in this direction | Round 3, T5 (zones) and T6 (age and exposure) |

Later the same day, on round 3's border-free picture (`prototypes-round3.md` T1):

| # | The user said | What it means |
|---|---|---|
| U10 | At the larger size the automaton's own border is not so bad any more. Nicer: the start sequence has a border all the way round, and perhaps keeps it — which depends on the rule | Corrects U1: a border is welcome when it is deliberate and on all four sides. Round 3b audits framed fields (all edges clamped or mirrored, a fixed frame) for which rules keep a symmetric border |
| U11 | If the picture is a cut-out, the square in the device needs a clearly recognisable frame, not laid on thick | A thin device frame around any viewport; drawn in face round r1 |
| U12 | Visual quality is important for this device | A requirement of its own: choices are judged by the picture too |

## Decisions (user, 2026-12-02)

Stated by the user after face round r1 and model rounds 3 and 3b, "to be put on record". They
override the recommendations of the overnight run and of the rounds where they differ.

| # | Decision | Consequence |
|---|---|---|
| V1 | **The picture is always square**, whether it shows a cut-out or the whole automaton | The wide fields (faces D1, D2; 320×160, 480×160) are out. The field or its viewport is 160×160 in the device |
| V2 | **No grey averaging** — the user does not like it visually | No grey levels in the picture: the palette "grey by age" is out, cells are never smoothed or averaged when scaled, and the slit view "stretched to bars" (E2) must not blend. Claude's reading: this is about the picture; weighting a cell's *loudness* by its age (round 3, T6a) changes nothing on screen and stays possible |
| V3 | **Palettes:** blue/black/white and black/white are the two the user likes best; **blue/white** is a possible alternative to blue/black/white (not seen yet) | Three palettes to choose from, none following Live's theme. "Frontier only" and the inverted black/white are not chosen so far |
| V4 | **The radical face (picture + text only) is not decided.** If that direction is taken, it needs a good grid, good typography and one consistent design system. Not discarded, but as drawn in r1 it needs work | The conventional face (A) carries the first sketch. The radical face continues only as a design study with its own system (grid, type scale, spacing, states) |
| V5 | **A limiter / compressor always sits at the output** — perhaps one with colour | Part of the engine from the first sketch on, before the workbench's safety stage (`fixnan` / `clip`). Open: plain or with character (Claude's reading of "color": like Ableton's Color Limiter), fixed or with one control |
| V6 | **Mapping to other Ableton devices follows Ableton's mapping standard, in the UI too** — ideally hidden behind a mapping menu, as in the original devices | The modulator face follows Live's own devices (a Map button per target with range, the targets behind a toggle or menu). The Tonemata-style flow of r1's G1 (arm, then click a target) is out on every conventional face. **Exception (user, same day):** on the radical text face such a mapping is conceivable and could work there; on the more classical variants never |
| V7 | **Name: "Automata Ten"** (answers Q11) | The instrument's name in documents and releases. Not checked for collisions; the prior-art note lists "Automata" (a VCV Rack module by Ouroboros) as a near miss of the old working name. Folder and file names: asked in the question round |
| V8 | **Licence: as the other devices** — MIT, the repo's licence (answers Q12) | The rule of the user's web artwork (CC BY-NC-SA 4.0 there) is published here under MIT by its author |

## Question round 1 (user, 2026-12-02): the first raw sketch

| # | Settled |
|---|---|
| G1 | The square shows the whole automaton: **160×160 cells, 1 px per cell**, no cut-out of a larger field |
| G2 | **Blue/black/white is the default palette, with the ring** of held alive cells as a black border all round (round 3b). Black/white and blue/white can be switched to; they get a 1-px line in the device instead, because the ring is invisible there |
| G3 | **Raw pitch is tuned by default** (independent of the window's size; the size changes the timbre); "size is pitch" as in the web version is a switch |
| G4 | **MIDI in the first sketch:** without notes the device sounds continuously at the dial's pitch; a played note only sets the pitch (last note wins, no on/off). "Sounds only while a note is held" comes later |
| G5 | **The automaton's clock follows Live's transport by default, with an adjustable divider**; a free mode in Hz as a switch. The user's further idea: one independent clock that drives the automaton and one clock tied to Live that **samples** it (taken up in round 2) |
| G6 | **Rule controls:** direction (8 steps), survival as a whole number 5–8, Reseed. Continuous survival later, if at all |
| G7 | **Age and exposure are in the first sketch**, one control each; the picture stays strictly two- or three-coloured, only the window's frame shows the exposure. This confirms Claude's reading of V2 |
| G8 | **The read/write race stays out** of the first sketch; decided after listening to `e1_race_*` |
| G9 | **The slot grid comes in the second step**; the engine is built so that recall inside gen~ can be added |
| G10 | **Folder `devices/automata/`**, file `Automata Ten.amxd`, runtime prefix `automata_`. "Ten" stands for the tenth (Processing) sketch, on which the automaton's algorithm is based. The rename is carried out when the question round is closed |
| G11 | The radical text face: the user asks whether its design study could run in parallel, without insisting. Claude's proposal is in round 2 |

## Question round 2 (user, 2026-12-02): clocks, face, gesture, output, state

| # | Settled |
|---|---|
| G12 | **Two clocks, built in from the start.** *Rate* drives the automaton: either fully independent (free, in Hz) or on Live's clock with an adjustable divider. *Sample* decides when the sound takes a new snapshot of the window: a switch couples it to Rate (every generation) or lets it run on its own divider of Live's clock. The picture always shows the running automaton. Model round 4 checks the idea before the build |
| G13 | **The first sketch's face is the conventional face A** (square left, one panel, output right, about 420 px), redrawn with the ring field, both clocks, the limiter and the settings entry. The fold-out minimal view C comes later |
| G14 | **The window gesture:** dragging inside moves; the four corners resize at any aspect ratio; dragging outside draws a new window; Shift keeps the ratio; the window stays inside the field (no wrap) and may lie over the ring; sides 1–64 cells, default 16×16; X, Y, W, H are automatable number boxes as well |
| G15 | **Orange is the only accent**, for the window only, the same in all three palettes. Exposure shows as the frame's sides growing in from the corners. Frame thickness (1 or 2 px) is decided on the running device in Live |
| G16 | **A plain limiter at the output with one control, Drive**; its character is tuned by ear (the user confirmed the reading of "color") |
| G17 | **The raw path is mono at its core, with a Width control**: a second, offset read head on the other channel (the web PoC's stereo offset) |
| G18 | **No filter of its own** in the first sketch: Smooth, Age, Expo and Drive only |
| G19 | **The Set should keep the automaton's current state too**, not only the settings and the seed. The user proposes a **settings menu** (the workbench's devices have none so far) to switch such things on and off. How the state can be kept without flooding Live's undo history, and what form a settings menu takes, is being researched; the questions that hang on it come in a later round |
| G20 | **Hold and Step** as in the web version, as long as they do not become feature creep |
| G21 | **The radical design study runs in parallel**, as one bounded job: a design system (grid, type, spacing, states, the Tonemata-like mapping) and the text face redrawn with the settled control list |

Running on these answers: the research on state persistence and settings menus
(`docs/research/notes/m4l-state-persistence-and-settings-menu-2026-12-02.md`), model round 4 (two
clocks, Width, the limiter; `prototypes-round4.md`), the radical design study
(`design-system-radical.md`, `build/automata/design/r2-radical/`).

## Question round 3 (user, 2026-12-02): settings, seed, order, process

| # | Settled |
|---|---|
| G22 | **The settings menu holds only what is rarely changed and not automated**: to begin with the palette and "keep the state in the Set" on/off. Everything playable stays on the face. The user asks to check how such menus look in Max for Live and Ableton devices; as they remember it, they sat on a black background, at least in the light theme (added to the running research) |
| G23 | **Seed is a number** that determines the start pattern; **Reseed** restarts the automaton from exactly that seed, the same every time. No dice for random seeds in the first sketch |
| G24 | **Order after the raw sketch:** (1) the slot grid with recall by notes, (2) the resonator bank ("Struck"), (3) the strip window with its scrolling history, (4) zones, (5) the automaton as a modulator for other devices. Which Tonemata functions the slot grid gets (morph, index, dice) is settled at the slot step |
| G25 | **Process:** after the question round a design document for the first sketch; Gemini checks the DSP and face directions (`.claude/rules/counterparts.md`); then engine, shell and display are built; then the user tests in Live |
| G26 | **A display probe may run before the full build**: the 160×160 picture first in standalone Max without sound (after asking whether a Max with unsaved work is open), and in Live as well if the user switches the Live harness on |
| G27 | **After the question round: rename the folder to `devices/automata/`, update the paths in the documents, and commit the state on the branch `automaton`, without a push** (the user's approval of 2026-12-02 for exactly this). In the commit: research notes, documents, model scripts, the GenExpr sketch. Not in it: WAVs, mock-up pictures, third-party material (all in ignored folders) |

## Question round 4 (user, 2026-12-02): state, settings, the radical face

| # | Settled |
|---|---|
| G28 | **When the state is captured: open.** The user doubts that one always stops the transport before saving; on the other hand the kept state need not be exact to the frame — "roughly would probably do". The automaton itself need not be part of Live's undo. The user asks how other devices with randomness (a Turing Machine, say) handle it: being researched (`docs/research/notes/generative-state-in-live-devices-2026-12-02.md`) |
| G29 | **"Keep the state" is on by default**, but stays switched off in the first sketch until the checks in Live have passed (undo, Set reload, no click on restore); until then the picture is rebuilt from the seed on load |
| G30 | A preset the user saves carries the captured picture when "keep the state" is on. Accepted |
| G31 | **The settings view replaces the control panel** on a word toggle "Settings" (as Meld's and Echo's tabs do); the picture stays visible, the device keeps its width |
| G32 | **The settings view follows Ableton's convention**: a near-black surface in Live's display colour, flat text-led entries (word + value or check mark), no dials |
| G33 | **The settings view is a workbench convention from now on**, first used in Automata 10; the other devices get it only when the user asks |
| G34 | **Two devices, not two faces in one device**: a classical one and a radical text one on the same engine, to feel which suits the automaton better — or to keep both. The design system of the study is "already better"; it may become a little more **playful**, with icons or a few small graphic elements |
| G35 | **The display probe also tests a number box drawn by a painter script**, to learn early whether the text face can be built as drawn |

| G36 | **File names:** the classical device is `Automata Ten.amxd`, the radical text device for now `Automata Ten T.amxd`. The classical one is built first |
| G37 | **Playfulness on the radical face: not from the automaton's own pixel language** — rather a counterpoint: sharp vectors as symbols, no pixel graphics; possibly from a free icon library, which must meet high design standards (no bread-and-butter icon pack). The user is not sure the face needs icons at all, and asks how Tonemata does it. A drawing round compares no icons, two libraries and an own set (`design-radical-icons.md`) |
| G38 | **"Restart on Play" in the settings view, off by default**: switched on, the automaton restarts from its seed at every transport start, so that a loop sounds the same each time |
| G39 | **Radical face: version V5 of the icon study** (no icon library; an own arrow for the direction, the window bracket in grey, the Sample ruler static) **plus the settings symbol of V3** (the small sliders glyph instead of "…"). The user's further idea for playfulness: behind the dB value a minimal **level dot** that shows the deflection and passes through green, yellow and red (clipping) in its brightness — "or is that a bad idea?". Claude's view: a good idea if the dot replaces the two meter bars (one cue per signal) and yellow means "the limiter is working"; drawn as variants in the next radical round |
| G40 | **No level dot** (user, same day): the meter bars stay, monochrome; they may turn red when the output clips, nothing else is coloured |
| G41 | **The user asks whether the displays of all three devices** (the table in `aliasing`, the scope in `tg`, the automaton here) **should be drawn in a Jitter GL context**, with a fallback for Push — where, as the user understands it, the displays are not drawn anyway, only the parameters. Open; Claude proposes a probe before deciding |
| G42 | **G41 settled (user, same day):** the first sketch keeps gen~ as the single source of truth and the measured CPU display. A **GL probe** follows as its own step, with two variants: (1) the display only through a GL context, the field staying in gen~; (2) the automaton in a shader with a read-back of the window only, measured for latency and jitter against Live's grid. The user decides on the numbers. The user also asked about WebGL without Jitter (only through `jweb`, unverified) and about taking the shader from the web version (the audio branch computes on the CPU per `source-analysis.md`; other branches unchecked) |
| G43 | **Face of the classical device (user, same day, on drawings): variant H1 without a meter.** Face A was crowded in its three bottom rows; redrawn. Beside the picture stands a text column without boxes (X, Y, W, H, Seed, and the words Reseed, Hold, Step), then three panels (automaton, sound, output) with two dial rows and at most one switch per column on the bottom line. The small sliders glyph of the radical study (G39) is the settings entry. **588 px wide; replaces the "about 420 px" of G13.** Drawing: `build/automata/design/r5-classic/png/H1c-*.png` (local) |
| G44 | **No output meter on the classical device** (the user's question; Live shows the level beside every device, and its own instruments, Operator for one, have none). **On the text device the meter stays** (G40 unchanged there) |
| G45 | Other devices, from the same round: the meters of tg and Hocket become monochrome, or go (their TODO files); for Aliasing Rungler, a research topic: the value drawn inside the dial, as Operator does (its TODO file) |
| G46 | **Restart on Play also restarts at every loop pass** (a backwards jump of the song position), not only at transport start: otherwise a loop would not sound the same each time (amends G38) |
| G47 | **After Gemini's check (`automata-design.md` §11), confirmed by the user:** Expo is off at first; Dir is a dial drawn as the 3 × 3 glyph, clockwise; the base level is 6 dB higher and Drive starts at 0 (same loudness at first, the limiter works earlier) |

## Question round 5 (user, 2026-12-02, after the second test in Live)

The user's list is in the test log (t2) and in the handoff `2026-12-02-automata-ten-after-first-live-tests.md`. "The web
version is more fun" was, in the user's words, undifferentiated: **nothing is taken over from it that the user did not
name.**

| # | Settled |
|---|---|
| G48 | **A new Seed restarts the automaton: a setting** in the settings view. One setting for Seed, Gap and Pattern, on by default; off = they wait for the next Reseed (amends G23) |
| G49 | **Start picture:** Gap (distance of the lines), grid or lines, **and equal or unequal gaps** |
| G50 | **Drawing into the automaton:** a Draw mode and a brush of 1–48 cells. A stroke that begins on a living cell erases, any other draws. The user: the number of controls grows, so the face needs a good order |
| G51 | **Window:** up to the whole field. Shift = square, Cmd = only horizontal or vertical, the sides can be dragged; "keep the ratio" goes (amends G14) |
| G52 | **The Sample clock goes; Rate Mode gets Notes:** each note makes one step and sets the pitch. The sound follows every step, only a very fast clock is thinned out (replaces G12) |
| G53 | **Sync stays the default**, with the start picture in view (not Free). The white picture is a fault to be found |
| G54 | **Palettes:** Black (living cells black on white) is the default, White (living cells white on black) and Blue in the settings; blue / black / white goes (replaces G2 and the default of V3). The user first chose White as the default and turned it round after seeing it drawn |
| G55 | **Settings are remembered through Live's "Save as Default Preset"**, no preference file |
| G56 | **Surv, Age, Expo stay for now**, perhaps they go later |
| G57 | **Face F4** (`build/automata/design/r6-controls/`, local): a switch Win / Draw at the top of the text column swaps X Y W H for Brush; Seed, Pattern, Reseed, Hold, Step stay in view; Gap is a dial in the place of Sample; still 588 px. Gemini's idea |
| G58 | **Hold stops only the picture:** in Rate Mode Notes a note still sets the pitch, so a melody can be played on a standing sound |

After the third test in Live (t3, Max 9.2.1; "sounds much better"; the device did not compile on 9.1.5):

| # | Settled |
|---|---|
| G59 | **Stereo models in the settings, at least three.** Built: Shift, Mirror, Drift, Columns (later called Cross) (the one heard in t3: better image, the right side much higher, "perhaps too drastic"). Default Shift: Claude's choice, not heard yet |
| G60 | **Schmitt triggers on Reseed, Hold and Step** for Live's LFO, rising edge. Built as three small inputs beside the words (on from 0.6, off from 0.4); Hold In is a gate, not a toggle (Claude's reading; Gemini agrees) |

| G61 | **Win / Draw** as a chip broke the column's grid: now two words on its edges, the chosen one in the full tone |
| G62 | **The window tie of the radical study** (a bracket around X Y W H and a line to the window that moves with it) is on the classical face too; not in Draw |
| G63 | **Survival is continuous, with holds at the whole numbers.** Between them each generation takes the lower or the upper number by a chance that Seed decides. From 5 to 6 the chance is bent, because the picture wakes up only close to 6 [measured: model, 160², flips per generation 0.06 at a chance of 0.5, 0.11 at 0.8, 0.20 at 0.9, 0.29 at 6] |
| G64 | After t4: **the brush size is also set with the mouse**, Cmd in Draw (right or up = larger). After trying it: the brush must follow the pointer and draw at the same time; moving with Cmd but without a button changes only the size |
| G65 | **Stereo: Drift is the default** (the user's favourite), and one more model reacts to the window's place in the picture (Place: built as Drift led by the window, shown to the user after Gemini's check; after t5 the user said "all fine so far") |
| G66 | **Rate starts at 1/2T** (before: 1/16) |
| G67 | After t5: **in Size the Pitch dial transposes** (and so do MIDI notes); C1 = the speed until now |
| G68 | **New name: "Automata 10"** (replaces V7 and the file names of G36): device file, documents, README. The text device accordingly `Automata 10 T.amxd` |
| G69 | **An image dropped on the device is the start picture** and restarts the automaton. It is scaled to the whole field. Dark = living, light = dead. It stays the start picture (Reseed too) until Seed, Gap or Pattern changes. The Set remembers the file; if it is missing, the Seed counts |
| G70 | **Presets:** Init, then the user's screenshot of t5 (below). Names are binary codes with eight digits; the first is `10010110`. Values: Rate 1/2T, Sync, Dir NW, Gap 2, Surv 8, Size, **Pitch C1** (F#0 on the screenshot, where it had no effect), Age 2, Smooth 3.9 %, Expo 0, Width 50 %, Drive 0, Out 0, X 41, Y 51, W 87, H 48, Seed 49, Pattern Grid, Palette Black, Stereo Drift |
| G71 | **No release yet:** later, from `main`. No commit and no push before that without a new word from the user |
| G72 | **More dynamics** (user): the sound has hardly any. Something like a transient shaper before the limiter that makes it pump, and that can add sub-bass, roughly like Ableton's Drum Buss, **with one or two dials at most** |
| G73 | After t6 ("passt alles"): **Pump and Boom only when something is heard and the sound changes** (user). Nothing in the window, or cells that Age, Expo or Smooth keep silent: no Boom and no Pump. A standing tone gets no Pump either ("ist die Frage, was ein stehender Ton ist"). Built by Claude: stands = the wave differs from the one of the last hit by less than a quarter, same window size, same pitch (design §5b) |
| G74 | During t7: **Rate starts at 1/16 again** (replaces G66; the user had probably been in Notes mode). The preset `10010110` keeps its 1/2T |
| G75 | After t8: **a setting for the size of a cell: 1, 2, 4, 8 pixels, 1 stays the default**. Claude's proposal, confirmed by the user: window, Gap and Brush stay in pixels, so nothing collides; the border is one cell thick from 2 pixels on |
| G76 | 2026-12-03, after listening: **of Claude's 20 presets the user drops eight; twelve stay** (`11101000`, `10101010`, `01100110`, `11110000`, `01111110`, `10000001`, `11111111`, `01011010`, `11010010`, `01000001`, `00111100`, `10100011`), with new rates: `10101010` 1/32, `01100110` 1/8. **The preset `10010110` gets 1/4T** (replaces the 1/2T of G70 and G74) |

Display probe, runs r3–r7 (standalone Max 9.2.1, 2026-12-02) [measured:
`build/automata/display-probe/r3/summary.md`, `…/r7/summary.md`; `display-probe.md`]: drawing the
160×160 picture as an image built from a matrix costs about 4 % of a core at 8 generations per
second and 7–14 % at 32–64 (rectangles: 12–33 %); every candidate shows 0 wrong cells and exactly
three colours; the automaton kernel in gen~ is bit-exact against the Python model at generations 0,
1, 2, 60 and 64, one whole generation per sample. The runs in between failed on a gen~ compile
behaviour, now a rule in `.claude/rules/gen.md`: a bare `if (x)` on a variable first set to a
constant is compiled as that constant and the block is dropped without a message. The engine sketch
had it in four places (corrected).

**G28 settled (user, 2026-12-02, on Claude's adjusted proposal):** the seed is always the base; the
picture is captured only at rare moments (Hold, transport stop, "Keep now" in the settings view); no
timer; the two checks in Live (undo on a blob write, a pull at save time) come first. Background:
`docs/research/notes/generative-state-in-live-devices-2026-12-02.md` — none of the devices read
stores a continuously evolving state; Ableton's guideline and a Cycling '74 staff post say that a
stored parameter written by the patch enters Live's undo history.

Display probe, second run (standalone Max 9.2.1, 2026-12-02) [measured:
`build/automata/display-probe/r2/summary.md`]: a `live.numbox` and a `live.text` drawn by a painter
script work (label left, value right-aligned, values follow); the precomputed frames did not load,
so again no display was timed; gen~ ran 64 generations without a console error but **its field
differs from the Python model in 11,535–16,100 of 25,600 cells** at generations 60–64. Cause open
(seed not loaded, a generation offset, or a real difference in the kernel); being diagnosed.

Model round 4 (`prototypes-round4.md`; model only, nobody listened): with a separate Sample clock at
1/16 or slower the raw sound stays pitched at every automaton rate from 8 to 250 generations per
second (pitched fraction 0.92–1.00), while the coupled readout loses its pitch from 32 generations
per second up. A faster automaton does not make bigger jumps between snapshots; the window's content
is unrelated after about 30 generations at most. Rules with a period can act like a stroboscope
against the Sample clock. Width is best an offset of the second read head in cells (0 to about 6);
the limiter needs no oversampling and acts mainly as a leveller.

Display probe, first run (standalone Max 9.2.1, 2026-12-02): Max started and the scripting calls the
image candidates rely on exist (`Image`, `setpixel`, `JitterMatrix`, `copyarraytomatrix`,
`fromnamedmatrix`) [measured: `build/automata/display-probe/r1/summary.md`]; **no display was
measured** — the render phase did not report and Max quit on the probe's own 210-s safety. Being
diagnosed.

## What this changes in the recommendation

- The first sketch is **raw only**, on the user's rule, at **full resolution** if round 3 supports it.
  The lean Weaver of the overnight recommendation (R1) becomes the second step.
- The 32×32 grid (R3) was chosen so that single cells stay hittable with the mouse. With raw first
  and no cell drawing in the brief, that reason weakens; the web version has no cell drawing either
  [code: `source-analysis.md`].
- The face rounds use two palettes only (U8) and views without borders (U1).

## Done on this feedback

| What | Output |
|---|---|
| Tonemata's interface language, its minimal view and its modulator system (Sonnet) | a section appended to `docs/research/notes/tonemata-and-preset-grids-2026-12-01.md` |
| Can a device be taller than 169 px; pop-outs; zoom and Retina for 1-px cells (Sonnet) | `docs/research/notes/m4l-device-view-size-and-popouts-2026-12-02.md` |
| Model round 3 (Opus): the 160² field without borders, cost, raw readout at full resolution, 1-D variants, zones, exposure | `prototypes-round3.md`, renders in `build/automata/proto/round3/` (local) |
| Model round 3b (Sonnet): framed fields | section "Round 3b" in `prototypes-round3.md`, pictures in `build/automata/proto/round3b/` (local) |
| Face round r1 (Opus): full-resolution square, the two palettes, a raw-first face, three radical takes, the minimal view, wide fields, the slit view, optional modulators, zones, frames | `face-r1-2026-12-02.md`, `build/automata/design/r1/` (local) |

Findings in short (all from the model or drawn; nothing in Max or Live, nobody listened):

- **Full resolution is not noisier.** The same window gives the same numbers on 160² as on 32²; the
  hiss comes from reading a large window at a low pitch [measured: round 3, T3]. A window finds 7–19
  clearly different places on 160², against 1–4 on 32².
- **Height is fixed at 169 px** [sourced: the device-view note]; the options for a larger picture
  are a wide field or a floating window.
- **A border on all four sides** comes only from a ring of cells that is held and never updated.
  With a ring of two alive cells (black in the artwork's colours) 23 of 64 rules stay active, as on
  the borderless field, and 17 of them keep the border to generation 3000 [measured: round 3b]. No
  rule keeps a four-sided border by itself; the face round's own trials say the same. In pure
  black/white an alive ring is invisible.
- **The two rounds recommend different defaults:** round 3b the framed field, the face round the
  borderless field in a 1-px device line. Which looks better is the user's call.
- **Age weighting** halves the hiss of large windows and gives a multi-level wave; **exposure**
  quietens dragging and removes most window-change clicks [measured: round 3, T6].
- **The rule in 1-D** is the elementary rule 195 (the complement of rule 60) or 203; a 1-D automaton
  of its own freezes almost everywhere, the user's 1-px cut-out from the 2-D field keeps the
  character [measured: round 3, T4].

## Still open from Q1–Q14

Q4 (the race as a noise option), Q5 (raw: size is pitch, or tuned), Q7 (rests, behaviour without
notes), Q8–Q10 (slots and MIDI), Q11 (name), Q12 (licence), Q14 (which Tonemata features matter).
Q6 falls away while the first sketch is raw only.
