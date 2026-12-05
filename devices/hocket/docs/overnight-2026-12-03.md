# Hocket — overnight run 2026-12-03: decisions for the morning

Task (user, 2026-12-03): several concepts and designs that make Hocket a device of its own, independent of Tangled
Geometry: stable, quantised voices, no feedback drone synthesizer; as a bonus a variant that is a pure sequencer for external
synthesizers; only new ideas; most effort on the design. Everything here was decided by Claude, unattended. **Nothing is decided by
the user yet.** Markers as in `AGENTS.md`.

## 1. How the ideas were found

- Three inventors (Opus) worked independently with one lens each: structure, craft, sound. Gemini judged the first list and added five
  ideas. A prior-art search (short: one or two searches per mechanism) and a MIDI research note ran in parallel:
  `docs/research/notes/hocket-prior-art-2026-12-03.md`, `m4l-multi-out-midi-sequencer-2026-12-03.md`.
- About 30 mechanisms were on the table. The full idea lists, with everything that was dropped, are in `docs/concepts/ideas/`.

## 2. Selection (O = overnight decision)

| # | Decision | Reason |
|---|---|---|
| O1 | Criteria, in this order: (a) interlocking is guaranteed by the rule, not by a filter; (b) a player can steer it and foresee the result; (c) the picture is the score; (d) the sound follows from the same rule; (e) new | (a)–(d) are what "hocket" and "design" ask for; novelty alone makes screensavers |
| O2 | Seven concepts go into a playable prototype, in two waves: Baseline, Lasso, Mobile, Riffle (sequencer) — then Stringline, Terrace, Interlace | enough variety to choose by looking and playing; each stands on another rule, another picture and another way to play |
| O3 | Prototypes are HTML pages with sound, not Max devices, until one is chosen | the user can judge look, gestures and sound in minutes; a Max build of a concept that is dropped is wasted (two of the four tg variants were dropped) |
| O4 | The old Hocket (tg's engine) stays untouched | it is the user's decision when it is replaced |
| O5 | Name: "Hocket" is already a free Max for Live device (ricoL: Hocket, Hocket II, a note splitter) [sourced: prior-art note §14]; each concept has a name of its own | collision in search and library; the user decides |
| O6 | Sequencer: no MIDI channel tricks. Voices reach external synths through small receiver devices ("ports") on the synth tracks, or through key zones | Live collapses channels between devices [sourced: MIDI note §1.1]; a port per synth lets every voice use its full pitch range; timing must be tested in Live [open] |
| O7 | Gemini's critique of the selection (2026-12-03): **taken over** — no concept may be a full 16th grid (aim 7–12 attacks per 16 steps, long notes, real silences); Baseline: signed distances; Lasso: each line family its own interval and role; Mobile: no undertone coupling as the core, counterweight leaves, tie until tip, wire length = pitch; Riffle: deck order is a free motif, not a sorted scale; Stringline: **driving is silent, waiting sounds**; Bond promoted into wave 2 in place of Terrace | the points are musical and follow from each rule |
| O8 | Gemini's critique **not taken over**: "Riffle and Interlace are certain failures, drop them" | Riffle: with a free motif the reason falls away, and it is the only concept that can be played freely without breaking; the builder must prove it with statistics. Interlace: over/under follows from the position, so an edit changes notes only locally; downstream only *who* sings changes. Both stay, under observation |
| O9 | Reserve, not built: Terrace (canon that never collides; needs rest rungs and bar-locked slides), Branch cuts / "Slit" (cuts your own melody among voices; good second MIDI device), Flap (typographic chord board), Carry | tokens and focus; each has a full description in the idea files |
| O10 | Bond goes to the reserve after round 2; its prototype stays playable | it still looks like tracks in a music program, the weight rule is easy to miss, and about three voices sound at once, so it is no longer a strict hocket |
| O11 | Jury of three (design, music, Gemini), each alone. Results below in section 3 | one opinion is not enough, and they disagreed |
| O12 | **Instrument to build in Max first: Stringline.** Second: Lasso | Stringline is first or second in three of four rankings (Gemini first in both, music second, design third). Its edits stay local, and "hold a train, the delay spreads and heals" is a gesture nobody has. Lasso is the most beautiful picture (design first), but moving the loop changes 63 % of the rhythm [measured: jury-music] and its notes overlap (94 %), so it needs the fixes first |
| O13 | **Sequencer to build in Max first: Riffle + Port.** Second: Interlace | music first, Gemini first. The design jury put it last because of its face and one dangerous gesture: both get fixed in round 3. Interlace is the design jury's choice as sequencer, and one thread = one synth is a good idea: it is the second choice |
| O14 | One last round for all six prototypes with shared rules (`docs/concepts/family.md`) and the jury's top fixes | the user should see six faces of one family |
| O15 | Baseline changed its face in round 3: notes are bars from mark to mark, time runs left to right | the jury could not read the full-field stripes. The cost: the wild stripe picture is gone (still in `build/hocket/_jury/family.png`). The user decides which one is better |
| O16 | Riffle changed its rule and its face in round 3: every bar starts again at a chosen tune note; thin brackets replace the black blocks | before, one added note changed 37–40 % of the others; now 3.6 % in the typical case, and never outside its bar [measured: builder's report]. The cost: less graphic force, and more repetition (3–8 of 16 bars differ) |
| O17 | The Max builds go into their own folders: `devices/riffle/`, `devices/stringline/`. `package.json` got their build scripts | the check chain works per folder, and the old Hocket stays untouched (O4). Names and folders are easy to change later |
| O18 | Interlace round 3 is accepted. Still open: the handover is exact at 46–79 % of the knots, not at all of them; a search program wrote the patterns, chosen by numbers | an unbroken chain of knots has only two notes, so 100 % is impossible [builder's report]. Nobody has listened, so the patterns are unproven |
| O19 | Stringline round 3 is accepted and goes into the Max build. "One voice" is on in three scenes and off in the default | strict hocket and ringing notes both have their place; the user decides by ear which one is the default |
| O20 | Each Max device got a fresh review before the user loads it. Findings were fixed by its builder, then the check chain ran again | nobody could load the devices in the night, so a second pair of eyes is the only test that is left |
| O21 | Stringline starts in D Dorian, not in the scale of the Live Set. "Live" stays a choice in the Scale menu | the first line was written for D Dorian. Before, a fresh device played C major, and clicking the line that was already chosen changed the notes |
| O22 | Stringline's line "Signal" repeats its written holds every 16 bars | before, they came once per song. A 4-bar loop never played them |
| O23 | Stringline has no output level control yet | the lines lie at -14 to -18 dBFS and nothing clips. A level control needs a place on the face: the user decides |
| O24 | Riffle: the small triangles beside the form letters go | the user dislikes triangles |

## 3. What the jury found

| | Gemini: picture / score / instrument | Design jury: points of 40 | Music jury |
|---|---|---|---|
| Stringline | 1 / 1 / 1 | 30 (3rd) | 2 |
| Riffle | 5 / 3 / 4 (best MIDI engine) | 24 (6th) | 1 |
| Mobile | 2 / 4 / 2 | 29 (4th) | 3 |
| Lasso | 4 / 5 / 5 | 34 (1st) | 4 |
| Interlace | 3 / 2 / 3 | 32 (2nd) | 5 |
| Baseline | 6 / 6 / 6 (but very original) | 27 (5th) | 6 |

- **Is it a hocket?** Mobile and Baseline are the strictest (about three quarters of their notes start exactly when another ends).
  Lasso is the loosest (94 % of its notes start while others still ring). [measured: `jury-music.md`]
- **The problem all six share:** neighbouring notes are often far apart (jumps over an octave: 32 % in Riffle up to 75 % in Baseline), so it
  does not sound like one line. Round 3 fixes this.
- **Stable and quantised:** yes. All 52 scenes pass the frame's checks: every note on the scale, every start on the grid, no drone, no click.
- Full reports: `docs/handoffs/hocket-overnight/jury-*.md` (local).

## 4. The user's answers (2026-12-04)

| # | Decision (user) | Consequence |
|---|---|---|
| U1 | Riffle + Riffle Port is the most likely choice. The user likes how it looks, but the controls do not explain themselves, and it is not clear when you edit and when it plays. The thick note bars are sometimes drawn unclean | Riffle gets a round for clarity: no hidden modes, explained on the face, clean bars |
| U2 | Lasso looks interesting but is hard to play | its picture may live on; its way of playing must change |
| U3 | **No sound engine of our own: only sequencer work (MIDI)** | Stringline, Mobile and Baseline are out as instruments. Their rules may come back as MIDI. Stringline's Max build stays in the backup and in its folder until the user decides |
| U4 | A device must make sense with one synth too. Hocketing is welcome but not required (also for Riffle) | each concept says what it does with one synth |
| U5 | New concept from the Tonnetz, perhaps merged with Lasso | research: `docs/research/notes/tonnetz-sequencer-prior-art-2026-12-04.md` |
| U6 | Back up everything from the night, local is enough | done: `dist/backup/hocket-night-2026-12-03/` (857 MB, with a README and SHA-256) |
| U7 | (user, 2026-12-04) Corral gets a switch "In turn / Together"; default In turn. Together plays all rings at once as layers of their own length (polymeter) | asked after the user's question about polymeter; round 5 builds it |
| U8 | (user, 2026-12-04) Incoming MIDI in Corral: a switch "Keys: Fence / Move / Step", default Fence. Fence: held notes are the fenced notes; Move: the lowest key transposes the ring; Step: each key flips one chord. Played notes do not pass through | MIDI input did nothing before; the user asked what it could do |
| U9 | (user, 2026-12-04) Corral's face: variant A of the design round (`docs/concepts/corral-face.md`). Lanes: window or tape still open; both get built so the user can compare by playing. The form row 1–4 needs a border or a background | the user's choice after the design round and Gemini's judgment |

## 5. Round 4 (2026-12-04, after the user's answers)

| # | Decision (Claude) | Reason |
|---|---|---|
| O25 | Riffle gets a clarity round in the prototype only; the Max build in `devices/riffle/` waits | the way of playing changes; porting it twice would waste work |
| O26 | Riffle: each step shows the note that plays (filled) and the note it could play instead (outline); a click swaps them; hovering shows the bar after the click; one synth is the default (Out = Track, players become loudness ranks) | first reader: 4 of 6 quiz answers right, the gestures did not read; second reader after the change: 6 of 6 (two as guesses). Left open: the reader took the rule for chance and did not see "forwards/backwards". Details: `docs/concepts/riffle.md` §14 |
| O27 | New concept **Corral** on the Tonnetz (with Lasso's loop idea): you fence in notes on the Tonnetz; the loop is the ring of chords around them; each step flips one triangle, so exactly one of three voices moves by 1–2 semitones; every round comes home | free ground in the prior-art note (§5, points 1–3); one synth gets chords that change one note at a time, several synths get three lines. `docs/concepts/corral.md` |
| O28 | Corral round 2 takes over all six points of Gemini's critique: One Voice off by default, octave per voice, free moves of a ring, a Scale mode for 7-note scales, fewer marks, one "next" cue | the points are musical and fix what the first reader could not read. Gemini's "every flip moves 1–2 scale steps" is impossible on one edge in Scale mode (the chord repeats there); noted in `corral.md` §16 |
| O29 | Quiz for Corral: first reader 4 of 6 (could not see what comes next), second reader about 4.5 of 6 (next note now right; where a loop starts and what the lower rows mean are still weak) | the start mark and the lanes need one more look, after the user has played it |
| O30 | Corral's settings menu (as in automata and fsm: rarely changed, not automated): Notes, Round, Keys, Accent amount, Clear all, and (user) Output: Track / Ports / Both with the group letter, as in Riffle; one Port device for both sequencers is the aim. Everything playable stays on the face: Turn, One Voice, Swing, Speed, In turn / Together, Hold, Rate, Length, voice on/off, octave, mute and remove per ring | the rule of the other devices (`docs/handoffs/hocket-round4/settings-menu.md`); the menu frees the rows that Speed, Together and Hold need |

## 6. Corral's face (2026-12-04 and 05)

U10–U24 were decided by the user on 2026-12-04 and 05 and recorded first in `docs/concepts/corral.md` and
`docs/concepts/corral-face.md`; U25–U32 come from the user's five points of 2026-12-05 (`corral-face.md` section 9).
Where each is implemented and checked: the decision register, `corral-face.md` section 0.

| # | Decision (user) | Where |
|---|---|---|
| U10 | Follow Live's scale and root by default; Chromatic only by choice | `corral.md` §19 |
| U11 | Rate and Length as two words; a note's length by dragging its right end; a light lane grid | `corral.md` §19 |
| U12 | Step functions: click = ratchet 2/3/4, drag up = accent, Alt-click = plain | `corral.md` §20 |
| U13 | Accent audible: plain notes 0.6, accent 1.0; Accent amount in the settings | `corral.md` §21.9 |
| U14 | Drag a note sideways = 1/16, Shift-drag = 1/32 (nudges stored in 1/32) | `corral.md` §22 |
| U15 | Rate and Length 1/32T … 1/2 with dotted and triplet values; Length also Full | `corral.md` §22 |
| U16 | Mute a loop: Shift-click its Form cell; remove it: Alt-click | `corral.md` §21.1 |
| U17 | Speed ×¼ … ×4 (×1½ = triplets) on the face | `corral.md` §21.2 |
| U18 | Round (Bar, Beat, Free) in the settings | `corral.md` §21.3 |
| U19 | Form cells with an outline | `corral-face.md` §8.2 |
| U20 | The overview quiet: two 1-px lines; a handle only on hover or drag | `corral-face.md` §8.5, §8.6 |
| U21 | The Tonnetz 96 px high, full width, flush with the lanes, whole rows of notes | `corral-face.md` §8.5 |
| U22 | The settings sheet as tall as the Tonnetz | `corral-face.md` §8.6 |
| U23 | Ruler texts at least 2 px below the overview line | `corral-face.md` §8.5 |
| U24 | The lanes at one constant scale (a 1/16 = 12 px) | `corral-face.md` §2.3 |
| U25 | No scale toggle on the face; the key stays a readout, Notes in the settings (a device gets no title-bar scale in Live) | `corral-face.md` §9 |
| U26 | The settings close by "Close" in their top right corner and by any click outside them; the glyph toggles, icon only | `corral-face.md` §2.6 |
| U27 | The start of a round: hover shows it on a chord; the start line can be dragged along the loop | `corral-face.md` §7, §9 |
| U28 | Twin: past the lattice's top or bottom a loop lands on its twin that fits | `corral-face.md` §9 |
| U29 | The column 12 px beside the paper; the face 716 px wide (style guide `tokens.json` exception) | `corral-face.md` §7 |
| U30 | The lanes are a window; the tape is gone | `corral-face.md` §3.2 |
| U31 | One Voice back on the face, in the Play row, without a chip; Swing and Turn stay in the settings | `corral-face.md` §2.6, §7 |
| U32 | The voice table shows each voice's note as text, dragged for its octave | `corral-face.md` §2.4 |
