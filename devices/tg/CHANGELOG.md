# tg — changelog

SemVer per device; tags `tg-v<version>` (monorepo). Nothing has been released yet.

## Unreleased — v0.1 (in development)

The first version of **tg A** (`tg A.amxd`), built and checked offline and in standalone Max 9.2.1
(host test of the C++ export, smoke test of the shell). It has not been loaded in Live (Live test
pending) or listened to yet. Decisions and open questions: `docs/overnight-2026-12-01.md`,
`docs/port-decisions.md`, `docs/reverb.md`.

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
  the Sync menus are meant to flash on every restart (repaint in Live not yet checked).
- **Reverb:** a stereo reverb with **Size**, **Decay**, **Mod**, **Mix**, **Lo Cut** and **Hi Cut**,
  re-derived from the R60L Reverb macro that the original embeds (three allpasses and a delay per side,
  one loop through both channels), with the original's fixed +9 dB shelves before it. Defaults: Size 12,
  Decay 36 (about 2.5 s), Mod 0.5, Mix 30 %, Lo Cut 0 dB, Hi Cut 6 dB.
- **Shell:** one face, 864 px wide, 65 automatable parameters, 8 Push banks; the reverb library is
  written into `tg.gendsp`, so the device needs one DSP file.
- **Tests:** host test of the engine's C++ export (105 checks, including tempo sync within ±1 sample,
  the X/Y law and the reverb), smoke test of the shell in standalone Max (console clean, init, MIDI,
  Trig, default render), 27 Node tests of the displays, a numerical reference of the reverb.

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
