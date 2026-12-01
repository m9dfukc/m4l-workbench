# tg — changelog

SemVer per device; tags `tg-v<version>` (monorepo). Nothing has been released yet.

## Unreleased — v0.1 (in development)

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
