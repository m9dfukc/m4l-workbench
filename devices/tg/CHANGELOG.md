# tg — changelog

SemVer per device; tags `tg-v<version>` (monorepo).

## Unreleased

- **Modulation ring** (G126): under Live's LFO in Modulate mode a dial's pointer, arc and value stay at the base value,
  and the stretch of the ring between the base and the modulated value is drawn in Live's theme colour Modulation, as
  Live's own controls draw it; number fields show the base value. Before, the whole control turned with the LFO. A new
  script `tg_modbase.js` carries the base values from Live to the painters (`docs/shell-interface.md` §6.2).
- **No meter** (gui.md G42): Live's device title bar already shows the output level. The Out panel is 20 px narrower,
  the face 828 px wide, with 4-px margins all round.

## 0.1.0-beta.1 — 2026-12-01

First public beta (GitHub pre-release, tag `tg-v0.1.0-beta.1`): **Tangled Geometry**, an eight-voice
instrument in which the voices modulate each other through a shared table, with tempo sync per voice, an
X/Y macro, a scope and network view, a reverb and 310 presets (Init and conversions of the original's
snapshot banks, in one folder per bank). Frozen with Live's bundled Max 9.1.5; tested on macOS in Live
12.4.16 with its bundled Max 9.1.5 and with the standalone Max 9.2.1. Not yet verified: Windows (Shift-click
included), Push. Known: with the same snapshot it sounds more metallic than the original (A/B by the user);
the measurements against the original are the next step. The sections below are the development history
up to this release.

## Face revisions 4 and 5 (development, 2026-12-01)

The user's first findings with face revision 3 in Live (2026-12-01), fixed and extended; drawn at 1× before
building, decisions F1–F10 in `docs/face-r4-2026-12-01.md`, the face `docs/gui.md` G34–G41. Checked offline,
by the host test (AA Off and 2× equal the previous engine) and smoke tests in standalone Max; revision 4
ran in Live through the automatic test (four healthy takes), revision 5 not yet. The user heard AA 2× and
4× in Live and chose the softer sync restarts from offline renders.

- **Fixed: Reverb On and the row resets could not be clicked.** The boxes lay behind Size's box and behind
  the labels' hover zones; now they lie in front.
- **The Sync die** now rolls every voice that is not on Man, Off included (about one voice in four goes
  Off), so it always does something; with every voice on Man it is drawn inactive.
- **Scope:** the line of the trail and of the L/R view is quieter again; the network keeps its contrast.
- **Sync On:** a power glyph above Sync Length switches the clock sync off for a moment: the voices on
  note values run free (their FM glides to its own value in half a second), Man still follows MIDI, the
  note values and Sync Length stay. A voice whose menu leaves a note value glides the same way (it jumped).
- **AA** in three steps: **AA Off · AA 2× · AA 4×**, **2× by default**; 4× runs the voices at four times
  the rate (up to 48 kHz) and costs about twice as much CPU as 2×. AA now sits on the bottom line, DC above it.
- **No click at grid restarts by default:** a restart on the grid resets only the slow oscillator, as in the
  original (it reset the fast one too and clicked); MIDI triggers on Man still restart the fast one. **Hard Sync** ("Hard", right above the Phase box, whose caption went; "Sync Length" reads "Sync Len")
  brings the hard reset back; the fast oscillator's restarts (Hard Sync, MIDI triggers on Man) are softened over
  about 1 ms, so they no longer click, and still land exactly on the pulse.
- **Shift-click** on the Value die rolls all four channels at once; Shift-click on the Value row's reset sets all
  four back.
- **Reverb On's glyph** moved down to the height of the Sync On glyph, above Lo Cut.
- Push: Sync On joins the Main bank's buttons.
- **The Levels glide over 20 ms** instead of jumping: automation, the Level die, the row reset and Live's
  reset to default no longer click or jump to full level in one sample.
- **Presets:** two new ones in the bank m9dfukc (syncopating, live is fading); every preset's level
  matched again with this version's defaults (AA 2×, the softer sync restarts).

## Face revision 3 (development, 2026-12-01)

Face revision 3 of **tg A** with the user (2026-12-01), drawn at 1× before it was built; decisions S1–S10
in `docs/face-r3-2026-12-01.md`, the face `docs/gui.md` G28–G33. Checked offline and by the host test
(AA off equals the previous engine in all 118 renders); not yet run in Max or Live, nobody has heard it.

- **Row reset:** a small reset glyph beside the Value, Level and Sync labels sets that row back to its
  defaults (the shown channel's values to 0.5, the levels to full, every sync to Off); written like a
  die roll. Not a parameter.
- **The dice** sit 1 px lower, on the rows' axis.
- **Reverb On** is a power glyph at the reverb panel's top left (no label). While it is off the whole
  panel is drawn dimmed; the controls keep working.
- **AA (Anti-Aliasing)** replaces Run: the voices run at twice the sample rate and are filtered back
  down, as the original with 2× oversampling. They keep playing when you switch (the sum dips for about
  20 ms). Off by default; no effect above 96 kHz. Run's restart is gone from the face.
- **Scope:** more contrast; each voice drawn as a fading 1-px line over the last 20 ms instead of dots;
  a switch at its bottom right shows the output instead (x left, y right), with the label changing to
  match. The network view has a little more contrast too.

## Face revision 2

The face of **tg A** revised after the user's first listening (2026-12-01), and presets from the
original's snapshot banks. Built and checked offline and in standalone Max 9.2.1 (host test, smoke test,
the network view's run), then run by the automatic test in Live 12.4.16 on the standalone Max 9.2.1
(round 6, light theme, silent takes and real clicks on the device, `docs/live-test-2026-12-01.md`
"Round 6 — face r2"); nobody has heard it, and the round on Live's bundled Max 9.1.5 is still to come.
Decisions R1–R8: `docs/face-r2-2026-12-01.md`; the face: `docs/gui.md` G20–G27.

- **Sync:** 22 choices per voice: the dotted note values 1/32D … 1/1D (1.5 × the straight value) join
  the triplets and straight values, ordered by family, then Off and Man (indices 0–21, Off 20, Man 21;
  stored values from v0.1 move: 14 → 20, 15 → 21). Dotted pulses sit on their grid within ±1 sample.
- **Reverb On:** the "Reverb" title became an automatable switch (default on). Off crossfades to the
  dry path in 30 ms, cuts the tail and skips the reverb's processing; on again starts from an empty
  reverb whose input fades in over 50 ms (**fix after the Live test:** without it, switching on at a high
  Mix made a bright burst of about half a second). With it on, the engine is the previous one sample for
  sample. On Push it is the Reverb bank's button.
- **Trig is gone** (button, parameter, Push button). The MIDI note A still restarts every voice on Man.
- **Dice:** a die at the end of the Value, Level and Sync rows rolls that row once (the shown
  channel's eight values, the eight levels, or a note value for each voice on a note value); the values
  are written like a bar drag. The dice are not parameters.
- **Voices display:** one table band (5 px) with both read heads, split blue over pink where they meet;
  the bars 72 px (were 68); the X/Y factor drawn at the top right of the bars, on a small chip when
  something lies under it (the "XY" comments are gone); the Edit Mode tab 18 px wide with new icons
  (Rand: up/down arrows). The face is **852 px** wide (was 864). **Fix after the Live test:** the zone
  line's label (∅, "20 Hz") and the factor no longer overlap (on the Freq and Amp pages "×1.00" sat on
  the ∅ line).
- **Network view, redrawn and editable:** each voice's freq and amp reads as dots on two tracks inside
  the ring, arrows to the reading voice, a loop for a voice reading itself, arrowheads on the selected
  voice. Drag a dot onto another voice or the empty slot ∅ to rewire that voice's Freq Read or Amp Read
  (Cmd-drag: between voices); the value is found through the inverse read curve and written like a bar
  drag.
- **Presets:** 307 conversions of TG-1S's snapshot banks (Mongrel, lAZyfISh, Light Speed Drivers,
  LSD / LF, m9dfukc; one folder per bank, the slot order kept) and Init, as JSON with a check
  (`scripts/check_presets.py`) and offline level matching (−20 dBFS rms, 301 of 307 within ±1 dB); 13
  flagged uncertain and 2 quiet in their info texts; mapping and known deviations in `docs/presets.md`.
  `tools/m4l_presets.py` lists presets in subfolders and keeps them in `make`. Not yet as Live preset
  files; none heard.
- **Variants:** `tg B.amxd` and `tg D.amxd` are untouched; their generators and checks use a frozen copy
  of the v0.1 generator. tg B loads the shared scripts and so shows the one-band layout and the new
  network drawing (without rewiring); tg D keeps its own two-band layout.
- **Tests:** host test 132 checks (was 105; dotted pulses and FM values, Off / Man at 20 / 21, the
  Reverb switch's fade, cut and empty restart, the switch-on without a burst; every earlier render
  unchanged); Node tests 62; smoke test of A (dotted value, Reverb On, the dice fed a message, painted
  sizes, no Trig), B and D; the network view's switch and rewiring in standalone Max (14 of 14); every
  preset checked against the shell. **In Live** (automatic, standalone Max 9.2.1): clean console, 65 of
  65 parameters as defined, a healthy silent take (0.20 dB from v0.1's), dotted values restarting on
  Live's 1.5 × grid, Reverb On cutting the tail without a click, the face at 1× in the light theme, and
  real clicks: each die roll, NET rewiring drag and bar drag is one undo step. tg B alone and beside A
  as before. Both fixes were checked again in Live: no burst after switch-on at Mix 60 and 100, no
  overlap of the factor readout with the zone line on the Freq and Amp pages.

## v0.1 (development, 2026-11-30 – 2026-12-01)

The first version of **tg A** (`tg A.amxd`), built and checked offline and in standalone Max 9.2.1
(host test of the C++ export, smoke test of the shell), then loaded by an automatic test in Live
12.4.16 with its bundled Max 9.1.5 (silent takes, `docs/live-test-2026-12-01.md`). Nobody has listened
to it yet. Decisions and open questions: `docs/overnight-2026-12-01.md`, `docs/port-decisions.md`,
`docs/reverb.md`.

- **Engine:** eight FM voices that modulate each other through a shared table. Each voice writes its
  output into its slot; **Freq Read** and **Amp Read** set where it reads the values that scale its FM
  and its amplitude. Per voice: FM rate, band-pass pitch (**Band**), peak normaliser and **Level**; pan
  from the voice's own table reads. Global **Damping** (the normalisers' release, 2.3 ms … 23 s to
  −20 dB), **FM Curve**, **Read Curve**, **Output**, **Run** (switching on restarts the network from a
  quiet state, the same way every time) and **DC Block**.
- **Sync per voice:** 14 note values (1/32T … 4/1), Off or Man. A note value restarts the voice's
  oscillator on Live's grid while the transport runs and sets its FM rate from the tempo; **Sync
  Length** scales that rate, **Sync Phase** sets where the oscillator restarts. Man: **Trig**, or the
  MIDI pitch classes C … G for voices 1 … 8 and A for all of them.
- **X/Y macro:** **Macro X** and **Macro Y** scale the four channels of every voice by the distance to
  each channel's corner (× 1.5 near a corner, about × 0.5 opposite, exactly 1 at the centre), gliding over
  100 ms; drag in the scope or turn the X and Y dials.
- **Displays:** the bar editor for the four channels (FM · Freq · Amp · Band; Draw, Morph and Rand
  modes) with the oscillator strip and the table's slots with the read heads; the scope of every voice's
  two reads with the X/Y pad, and the network view of who reads whom; hover highlights a voice in both;
  the outline of a voice's Sync menu flashes on every restart (shown in Live).
- **Display cost:** the two displays redraw only when something changed. The voices display redraws
  engine changes at 10 fps, the scope at 15 fps with every other dot of its trail, and the bars are
  plain rectangles. In standalone Max the displays' own drawing time fell from about 11 % to about 5.5 %
  of one core (`docs/display-cost.md`). In Live they had added about 23 % of a core to Live's process,
  about 18 % after the first round and about 9 % after the last (`docs/live-test-2026-12-01.md`, round 5).
- **Reverb:** a stereo reverb with **Size**, **Decay**, **Mod**, **Mix**, **Lo Cut** and **Hi Cut**,
  re-derived from the R60L Reverb macro that the original embeds (three allpasses and a delay per side,
  one loop through both channels), with the original's fixed +9 dB shelves before it. Defaults: Size 12,
  Decay 36 (about 2.5 s), Mod 0.5, Mix 30 %, Lo Cut 0 dB, Hi Cut 6 dB.
- **Shell:** one face, 864 px wide, 65 automatable parameters, 8 Push banks; the reverb library is
  written into `tg.gendsp`, so the device needs one DSP file.
- **Shell fixes after the Live test:** Reverb Size and Decay show whole numbers ("12", "36"), and the
  voices display has no frame.
- **Tests:** host test of the engine's C++ export (105 checks, including tempo sync within ±1 sample,
  the X/Y law and the reverb), smoke test of the shell in standalone Max (console clean, init, MIDI,
  Trig, default render), Node tests of the displays, a numerical reference of the reverb, a paint
  profile of the displays. **In Live** (automatic, bundled Max 9.1.5): clean console, 65 of 65
  parameters as defined, healthy silent takes, a 1/4 voice restarting one sample after every beat (also
  in 6/8 and 3/2), MIDI restarts on Man.
- **Variants (experiments):** `tg B.amxd` "Step" and `tg D.amxd` "Guest" (an audio effect), each with
  its own DSP, host test and smoke test, each loaded in Live by the automatic test; see
  `docs/variant-b.md`, `variant-d.md`. A third, `tg C.amxd` "Chord", was built the same night and
  removed after the user's first listening (2026-12-01); tg B is to become a device of its own
  (`devices/hocket/`).

Where tg departs from the original in ways you may hear:

- Every sync restart resets the voice's oscillator at any FM rate; in the original a restart only
  reaches the slow oscillator (≤ 1 Hz), so most synced settings and triggers there are inaudible.
- The reverb has no 1e-4 DC constant in its loop, so silence in gives silence out.
- An output ceiling after Output rounds peaks above 96 % of full scale, so the output never reaches it.
- Output goes up to 0 dB (the original: +6 dB); a DC blocker after the saturator is on by default (the
  original has none).
- The two shortest sync choices follow their labels: 1/32T and 1/32 (the original's rates there do not
  match them).
- Each voice has its own manual trigger (MIDI pitch classes); the original has one for all voices.
