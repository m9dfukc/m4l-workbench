# tg — the shell `tg A.amxd` (face r2c)

How the patch is organised, what is untested, and what to look at on the first load. The shell is
written by `scripts/bootstrap_shell.py` (from Live's `Max Instrument.amxd`) and checked by
`scripts/check_shell.py` (step 5 of `tools/check.sh`). The specs: `gui.md` (face), `engine-interface.md`
(gen~), `shell-interface.md` (scripts); the decisions of face r2c: `face-r2-2026-12-01.md` (R1 engine
contract, R2 variants, R5 rects, R6 dice). Once the user edits the shell in Max, the `.amxd` is the source
of truth and the generator runs only with `--force`.

Evidence: the organisation and the choices are **[code]** (generated and checked offline). The v0.1 shell
ran in standalone Max 9.2.1 (smoke test) and in Live 12.4.16 with its bundled Max 9.1.5 (automatic loads,
no clicks, track muted: [measured: Live harness 2026-12-01, `live-test-2026-12-01.md`]). The r2c shell has
run in standalone Max 9.2.1 only so far [measured: smoke 2026-12-01 10:32, `build/tg/smoke/summary.txt`];
Live is open. Nothing has been listened to.

## Face r2c against v0.1

| Change | Where |
|---|---|
| Face 852 × 169 (v0.1 864): the page column right of the voices display 18 px wide (v0.1 30), everything right of the Voices panel 12 px to the left | `PANELS`, every rect; `r2c-rects.md` §1 |
| Sync menus: 22 items (`1/32T … 1/1T`, `1/32 … 4/1`, `1/32D … 1/1D`, `Off`, `Man <note>`), default 20 (Off), Man = 21 | `SYNC_VALUES`; decision R1 |
| Trig gone (button, parameter, Push button, its `t b` into the counters); MIDI A still fires every voice on Man | MIDI section |
| Reverb On: the "Reverb" label became a `live.text` toggle at 654 109 52 15 (Long Name Reverb On, Short Name Reverb, default on, mouse-up) → `prepend rvon` → gen~; a button of the Reverb bank on Push | `controls()`, `banks()` |
| The "XY" label and the factor comment are gone: the voices display draws the factor inside the bars after `xyinside 1` at load | init chain |
| Edit Mode tab 340 7 18 49 | `controls()` |
| Three dice at 340 104 / 125 / 147, 18 × 15: `live.text` buttons **without a parameter**, labels `Dice2` / `Dice3` / `Dice4` (the toggle painter draws the glyph) → `[dice 0|1|2(` → the voices display, which rolls the row and writes it like a bar edit | `DICE`; decision R6 |
| The voices display's write router after outlet 1 also reaches the 8 Level dials and the 8 Sync menus; the Sync menus feed `sync<k>` to the voices display and are banged at load | display glue |
| NET rewiring: `rewire 1` to the scope at load; the scope's drag values (`route macx macy` reject) → gen~, its mouse-up value (`route view` reject) → the write router | display glue; `net-notes.md` |

## Organisation

| Part | What | Patching area |
|---|---|---|
| Face | 5 panels (background layer), 68 `live.*` parameters (65 automatable + Edit Channel, Edit Mode, Display View stored-only), 3 dice (`live.text`, no parameter), 2 `v8ui` displays, 2 `live.meter~`, 9 labels each with an invisible `ubutton` hover zone in front | presentation rects of `gui.md` §3 / `r2c-rects.md`; patching rects = the same rects 1200 px lower |
| Engine | `gen~ @gen tg @tgstate ---tgstate @tgscope ---tgscope` (4 inlets, 4 outlets), `buffer~ ---tgstate @samps 48 1`, `buffer~ ---tgscope @samps 2048 2`; outs 1/2 → `plugout~` and the meters; out3 (sum tap) and out4 (sync-pulse mask) are test taps and stay unconnected | y 820–1000 |
| Tempo | `plugphasor~` → in1; `plugsync~` outlets 6 / 0 / 5 → `sig~` → in2 / in3 / in4 | y 820–870 |
| Parameters | every control → (`* 0.01` for Reverb Mix) → `prepend <Param>` → gen~ left inlet, and → the displays for `fm* fr* ar* bd* lvl* power alt` (+ `sync*` to the voices display, `macx macy` to the scope) | y 1500+ |
| MIDI | `notein` → `stripnote` → `% 12` → `sel 0 1 2 3 4 5 6 7 9`: C … G bang `counter 1 65535` of voice 1 … 8 → `prepend trg<k>`; A bangs all eight through `t b b b b b b b b` | y 560–750 |
| Value rows | Edit Channel → `sel 0 1 2 3` → one message per channel (`script show` its 8 twins, `script hide` the 24 others) → `thispatcher` | x 1400 |
| Display glue | as `shell-interface.md` §7: drags and die rolls → gen~; mouse-up and die rolls → `route fm1 … bd8 lvl1 … lvl8 sync1 … sync8` → twins, Level dials, Sync menus; hover/select both ways; `route flash` → `route 1 … 8` → `tricolor 1. 0. 1. $1` → Sync menu k; scope → `route macx macy` → X / Y dials (reject → gen~), `route view` → Display View (reject → the write router); dice → `dice <n>` → voices | x 900–1600 |
| Init | `live.thisdevice` → `t b b`: first (right) the `buffers …`, `xyinside 1` and `rewire 1` messages, then (left) a bang into every control whose value a display draws, the Sync menus included. **Never a `live.text`:** a bang fires a button and toggles Run, DC Block and Reverb On [measured: `build/tg/smoke/summary.txt` bang.run, bang.dc, bang.reverb_on]; the generator asserts it, `check_shell.py` checks it | |
| Development switches | patching view only, no parameters: per switch a comment, `loadmess <name> <default>` and one clickable message box per value, all into gen~: `boost` 0 / 1 (default 1, the original's +9 dB shelves before the reverb), `xsyncfm` 0 / 1 / 2 (default 2) — for A/B in the Max editor | x 40–900, y 1100 |
| Push | `patcher.parameters.parameterbanks`: 8 banks of `gui.md` §8; Main with the buttons Run, DC Block; Reverb with Reverb On | |
| Project | `tg.gendsp`, `tg_voices.js`, `tg_scope.js`, the five `tg_paint_*.js` in `project.contents.code` | |

## The variants B and D (decision R2)

`tg B.amxd` (the user's Live Set holds it) and `tg D.amxd` are never regenerated or edited. Their
generators import the **frozen v0.1 generator** `scripts/bootstrap_shell_v01.py` (tg A's of commit `dfebe5d`,
unchanged but for a header and a refusal to run on its own), and `check_shell_b.py` executes the frozen
`scripts/check_shell_v01.py` with B's names; `check_shell_d.py` takes its helpers from the frozen generator.
With them, `bootstrap_shell_b.py` / `_d.py --out <tmp>` still reproduce the committed files byte for byte, and
the B / D checks check the files as built. Their smoke tests run on the frozen v0.1 smoke machinery
(`test/smoke/make_smoke_v01.py`, `check_smoke_v01.py`, chosen automatically for a shell whose engine is not
`tg`) and on the shared scripts as they are now: B shows the one-band layout and the new NET drawing (its
shell sends none of `xyinside`, `rewire`, `dice`, `sync<k>`).

## Choices the specs left open (made by the generator, change there)

- **Damping:** Live has no exponential scale; exponent 6 on 2.302585 … 23025.85 ms (unit style ms, Live
  shows seconds from 1000 ms) puts 23 ms / 230 ms / 2.3 s at about 31 / 46 / 68 % of the dial.
- **Reverb** (`REVERB` table, one line each): ranges of `gui.md` §3.4; defaults (decision N13, `reverb.md`
  RV14) Size 12, Decay 36, Mod 0.5, Mix 30 %, Lo Cut 0 dB, Hi Cut 6 dB; Size, Decay and Mod as plain
  numbers, Mix in %, the cuts in dB. Mix is sent as 0 … 1 (`rvmix`), the others as shown.
- **Reverb On:** its info text carries what the "Reverb" label's hover zone said (the reverb after the
  voices) plus what Off does (a short fade, the tail cut, an empty restart).
- **Dice:** a click goes straight into a message box (`[dice n(`); a button-mode `live.text` outputs on a
  click [sourced: aliasing v0.4 D74], and the smoke test fed `bang`. Info titles "Roll Values", "Roll
  Levels", "Roll Syncs". Not parameters: nothing to store, automate or put on Push.
- **Meter:** two mono `live.meter~` (826 and 834, 6 × 153) in `gui.md`'s 14-px stereo meter rect.
- **Panels:** a static 7 % black veil (no script recolours them from the theme yet).
- **Value rows:** shown / hidden by `thispatcher` scripting, not by a v8 helper.

## Untested — check at the first load (Max console, then Live)

Struck items were answered by the standalone smoke test (Max 9.2.1, no Live) [measured:
`build/tg/smoke/summary.txt`, r2c run 2026-12-01 10:32] or, for what r2c did not change, by the Live harness
on v0.1 (Live 12.4.16, bundled Max 9.1.5, light theme, no clicks) [measured: Live harness 2026-12-01,
`live-test-2026-12-01.md` §2].

1. ~~No "no such object" or port warnings; every cord survives the load~~ [measured: console.errors 0,
   cords 840 of 840 (device + smoke)]. In Live: it loads as an instrument, **852 px** wide, console clean,
   65 of 65 visible parameters as defined (v0.1 shown; r2c open).
2. ~~Reverb On reaches gen~~~: 0 then 1 out of the toggle into `prepend rvon` [measured: reverb_on.path];
   the fade and the cut tail are the host test's [measured: `build/tg/log/host-run.log`]. By ear: open.
3. ~~Edit Channel switches the Value row~~ [measured: rows.channel0–3].
4. ~~The init bangs reach gen~ and the displays (Sync menus included), buffers bound, timers run~~
   [measured: init.bang 55 of 55, buffers.size, display.voices.flash]; ~~no `xy` text after `xyinside 1`~~
   [measured: display.voices.xyinside]. That the factor draws right inside the bars: open (Live, 1×).
5. ~~Each die rolls its row once: the voices display writes each value once to gen~ and once into its
   `live.*` object, which outputs it; the Sync die leaves voices on Man alone~~ [measured: dice.value,
   dice.level, dice.sync, fed `bang`]. Open: a real click, the undo steps (check 13: eight per die?).
6. ~~A dotted value: Sync takes 17 (1/4D)~~ [measured: sync.dotted]; its pulse grid on Live's transport
   is the host test's [measured: host-run.log]; in Live: open.
7. Bar drag and NET rewiring drag: sound follows during the drag, twins update at mouse-up (check 13: undo
   steps). Open: needs a real mouse drag.
8. ~~Sync flash repaints the menu (check 14)~~ (v0.1, Live); ~~MIDI C … G / A on a voice on Man restart
   it; other notes and note-offs do nothing~~ [measured: midi.trg, midi.pulses, fed into `stripnote`].
9. ~~The painted boxes have the r2c sizes as loaded~~ (dice 18 × 15, Edit Mode 18 × 49, Reverb On 52 × 15)
   [measured: painters.sizes]; how they look (die glyphs, the narrow tab's icons, the toggle): open (Live,
   both themes, check 17).
10. Scope X/Y drag moves the X / Y dials; SCOPE · NET persists through a Set reload (Display View). Open:
    needs clicks.
11. Push banks appear in the Parameter Banks window and on Push; names and buttons as `gui.md` §8. Open:
    the LOM does not show banks.
12. Damping shows ms / s in Live's status bar and Info View; the dial's spread feels right. Partly: its
    default reads "2.30 s" in Live (v0.1).
