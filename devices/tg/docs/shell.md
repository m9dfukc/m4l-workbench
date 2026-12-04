# Tangled Geometry — the shell `tg.amxd` (face revision 5)

How the patch is organised, what is untested, and what to look at on a load. The shell is written by
`scripts/bootstrap_shell.py` (from Live's `Max Instrument.amxd`) and checked by `scripts/check_shell.py`
(a step of `tools/check.sh`), whose expectations are the built truth. The specs: `gui.md` (the face, its
rects, names and ranges, and the revision table), `engine-interface.md` (gen~), `shell-interface.md`
(scripts). Once the user edits the shell in Max, the `.amxd` is the source of truth and the generator
runs only with `--force`.

History (one line each; the decisions are in the documents named): v0.1, the overnight shell, then called
`tg A.amxd` (`overnight-2026-12-01.md`); r2c (`face-r2-2026-12-01.md` R1–R8); r3 (`face-r3-2026-12-01.md`);
r4 and r5 (`face-r4-2026-12-01.md` F1–F10). Renamed `tg.amxd` on 2026-12-01; the variants `tg B` / `tg D`
rest frozen in `_legacy/` with their own frozen generators and copies of the scripts (`_legacy/README.md`).

Evidence: the organisation and the choices are **[code]** (generated and checked offline). The v0.1 shell
ran in Live 12.4.16 on its bundled Max 9.1.5 [measured: Live harness 2026-12-01, `live-test-2026-12-01.md`],
the r2c shell in Live on the standalone Max 9.2.1 with real clicks (`shell-interface.md` §4), and the user
loaded r3 in Live (findings F1–F7, `face-r4-2026-12-01.md`). The r5 shell has run in standalone Max 9.2.1
only [measured: smoke 2026-12-01, `build/tg/log/smoke-r5.log`, `smoke-r5b.log`, `build/tg/smoke/summary.txt`];
r4 / r5 in Live: open (`face-r4-2026-12-01.md` "Open").

## Organisation

| Part | What | Patching area |
|---|---|---|
| Face | 828 × 169 (gui.md G42: no meter); 5 panels (background layer); 70 `live.*` parameters (67 automatable + Edit Channel, Edit Mode, Display View stored-only); 3 dice and 3 row resets (`live.text` buttons, no parameter); 2 `v8ui` displays; 5 labels (`live.comment`: Osc, Table, Value, Level, Sync) and 3 captions (painter `live.text`s, no parameter, ignoreclick: Sync Len, Lo Cut, Hi Cut), each with an invisible `ubutton` hover zone right before it | presentation rects of `gui.md` §3; patching rects = the same rects 1200 px lower |
| Box order | z-order, first box frontmost (`.claude/rules/max-patch.md`): panels first (background layer); Reverb On listed right before Size (F1); each row reset right before its label's hover zone (F2); each hover zone right before its label or caption | |
| Engine | `gen~ @gen tg @tgstate ---tgstate @tgscope ---tgscope` (4 inlets, 4 outlets), `buffer~ ---tgstate @samps 49 1`, `buffer~ ---tgscope @samps 2048 4` (r3: room for the L/R ring); outs 1/2 → `plugout~`; out3 (sum tap) and out4 (sync-pulse mask) are test taps and stay unconnected | y 820–1000 |
| Tempo | `plugphasor~` → in1; `plugsync~` outlets 6 / 0 / 5 → `sig~` → in2 / in3 / in4 | y 820–870 |
| Parameters | every control → (`* 0.01` for Reverb Mix; `+ 1.0` for Hard Sync, so off / on = `xsyncfm` 1 / 2) → `prepend <Param>` → gen~ left inlet, and → the displays for `fm* fr* ar* bd* lvl* power alt` (+ `sync*` to the voices display, `macx macy` to the scope) | y 1500+ |
| Dimming | Reverb On → `!- 1.` → `tricolor 0. 1. 1. $1` → the six reverb controls (they stay editable) and → `active $1` → the Lo Cut / Hi Cut captions; Sync On the same way → Sync Length and the Sync Len caption | x 1700–1900, y 1460–1600 |
| MIDI | `notein` → `stripnote` → `% 12` → `sel 0 1 2 3 4 5 6 7 9`: C … G bang `counter 1 65535` of voice 1 … 8 → `prepend trg<k>`; A bangs all eight through `t b b b b b b b b` (no Trig button since r2c) | y 560–750 |
| Value rows | Edit Channel → `sel 0 1 2 3` → one message per channel (`script show` its 8 twins, `script hide` the 24 others) → `thispatcher` | x 1400 |
| Display glue | as `shell-interface.md` §7: drags and die / reset writes → gen~; mouse-up and die / reset writes → `route fm1 … bd8 lvl1 … lvl8 sync1 … sync8` → twins, Level dials, Sync menus; hover / select both ways; `route flash` → `route 1 … 8` → `tricolor 1. 0. 1. $1` → Sync menu k, its reject → `route dicesync` → `active $1` → the Sync die; scope → `route macx macy` → X / Y dials (reject → gen~), `route view` → Display View (reject → the write router) | x 900–1600 |
| Dice and resets | Level / Sync die → `[dice 1(` / `[dice 2(`, Level / Sync reset → `[reset 1(` / `[reset 2(` → voices display. The Value die and the Value reset read Shift at the click (r5, F9): `t b b` → right: `modifiers` (Shift outlet → the cold inlet of an `i`), left: the `i` → `[dice 0 $1(` / `[reset 0 $1(` (1 = all four channels) | x 1400–1700, y 300–460 |
| Init | `live.thisdevice` → `t b b`: first (right) `buffers ---tgstate` (voices), `buffers ---tgstate ---tgscope`, `xyinside 1` (voices), `rewire 1`, `contrast 1`, `trail 1`, `lrswitch 1` (scope), `ready` (`v8 tg_modbase.js`, the modulation ring, `shell-interface.md` §6.2); then (left) a bang into every control whose value a display draws (twins, Level dials, Sync menus, X / Y, the curves, the three tabs: 55 objects). **Never a `live.text`:** a bang fires a button and toggles DC Block, Reverb On and Sync On [measured: `build/tg/smoke/summary.txt` bang.dc, bang.reverb_on, bang.sync_on]; the generator asserts it, `check_shell.py` checks it | x 900–1500, y 300–390 |
| Development switches | patching view only, no parameters: a comment, `loadmess boost 1` and the message boxes `boost 0` / `boost 1` into gen~ (the original's +9 dB shelves before the reverb; A/B in the Max editor). r5: `xsyncfm` left them (Hard Sync drives it). The engine's other development Params (`xorder`, `xfclip`, `syncsoft`, and Run's `on`, off the face since r3) have no path in the shell and stay at their defaults | x 40–440, y 1100 |
| Push | `patcher.parameters.parameterbanks`: 8 banks of `gui.md` §8; Main with the buttons Sync On, Hard Sync, Anti-Aliasing, DC Block; Reverb with Reverb On | |
| Project | `tg.gendsp`, `tg_voices.js`, `tg_scope.js`, the five `tg_paint_*.js` in `project.contents.code` | |

## Choices the specs left open (made by the generator, change there)

- **Damping:** Live has no exponential scale; exponent 6 on 2.302585 … 23025.85 ms (unit style ms, Live
  shows seconds from 1000 ms) puts 23 ms / 230 ms / 2.3 s at about 31 / 46 / 68 % of the dial.
- **Reverb** (`REVERB` table, one line each): ranges of `gui.md` §3.4; defaults (decision N13, `reverb.md`
  RV14) Size 12, Decay 36, Mod 0.5, Mix 30 %, Lo Cut 0 dB, Hi Cut 6 dB; Size and Decay as whole numbers
  (custom unit `%0.0f`), Mod as a plain number, Mix in %, the cuts in dB. Mix is sent as 0 … 1 (`rvmix`),
  the others as shown.
- **Reverb On:** its info text says what the reverb is (the former "Reverb" label's hover zone) plus what
  Off does (a short fade, the tail cut, an empty restart) and that its controls are drawn dimmed.
- **Dice and resets:** a click reaches the voices display as a message (`dice <n>` / `reset <n>`, the Value
  pair through the Shift path above); a button-mode `live.text` outputs on a click [sourced: aliasing v0.4
  D74], and the smoke test fed `bang`. Info titles "Roll Values", "Roll Levels", "Roll Syncs", "Reset
  Values", "Reset Levels", "Reset Syncs". Not parameters: nothing to store, automate or put on Push.
- **Meter:** none since `gui.md` G42 (Live's device title bar shows the output level); until then two mono
  `live.meter~` at 826 and 834.
- **Panels:** a static 7 % black veil (no script recolours them from the theme yet).
- **Value rows:** shown / hidden by `thispatcher` scripting, not by a v8 helper.

## Untested — check at the first load (Max console, then Live)

A record since r2c. Struck items were answered by the standalone smoke test (Max 9.2.1, no Live); its
latest run is r5's, which repeats every check named here [measured: `build/tg/log/smoke-r5b.log`,
`build/tg/smoke/summary.txt`], or, for what later revisions did not change, by the Live harness on v0.1
(Live 12.4.16, bundled Max 9.1.5, light theme, no clicks) [measured: Live harness 2026-12-01,
`live-test-2026-12-01.md` §2]. What r3–r5 added and still needs Live is item 13.

1. ~~No "no such object" or port warnings; every cord survives the load~~ [measured: console.errors 0,
   cords 886 of 886 (device + smoke), r5]. In Live: it loads as an instrument, **852 px** wide (828 since G42, open), console
   clean, 67 of 67 visible parameters as defined (v0.1 shown; r5 open).
2. ~~Reverb On reaches gen~~~: 0 then 1 out of the glyph into `prepend rvon` [measured: reverb_on.path];
   the fade and the cut tail are the host test's [measured: `build/tg/log/host-run.log`]. By ear: open.
3. ~~Edit Channel switches the Value row~~ [measured: rows.channel0–3].
4. ~~The init bangs reach gen~ and the displays (Sync menus included), buffers bound, timers run~~
   [measured: init.bang 55 of 55, buffers.size 49 × 1 / 2048 × 4, display.voices.flash]; ~~no `xy` text
   after `xyinside 1`~~ [measured: display.voices.xyinside]. That the factor draws right inside the bars:
   open (Live, 1×).
5. ~~Each die rolls its row once: the voices display writes each value once to gen~ and once into its
   `live.*` object, which outputs it; the Sync die leaves voices on Man alone~~ [measured: dice.value
   (through the r5 Shift path, Shift up), dice.level, dice.sync, fed `bang`]. Open: a real click, Shift
   held, the undo steps (check 13: eight per die, 32 for Shift-click?).
6. ~~A dotted value: Sync takes 17 (1/4D)~~ [measured: sync.dotted]; its pulse grid on Live's transport
   is the host test's [measured: host-run.log]; in Live: open.
7. Bar drag and NET rewiring drag: sound follows during the drag, twins update at mouse-up (check 13: undo
   steps). Open: needs a real mouse drag (r2c's ran in Live: `shell-interface.md` §4).
8. ~~Sync flash repaints the menu (check 14)~~ (v0.1, Live); ~~MIDI C … G / A on a voice on Man restart
   it; other notes and note-offs do nothing~~ [measured: midi.trg, midi.pulses, fed into `stripnote`].
9. ~~The painted boxes have the r5 sizes as loaded~~ (dice 18 × 15, Edit Mode 18 × 49, resets 11 × 15, the
   power glyphs 15 × 15 at 536 112 and 652 112, Hard and DC 52 × 15, AA a number box at 770 147)
   [measured: painters.sizes]; how they look: open (Live, both themes, check 17). Superseded: r2c's Reverb
   On pill (52 × 15).
10. Scope X/Y drag moves the X / Y dials; the view (Scope · Net · L/R) persists through a Set reload
    (Display View). Open: needs clicks.
11. Push banks appear in the Parameter Banks window and on Push; names and buttons as `gui.md` §8. Open:
    the LOM does not show banks; what a button does with the three-step AA (F7).
12. Damping shows ms / s in Live's status bar and Info View; the dial's spread feels right. Partly: its
    default reads "2.30 s" in Live (v0.1).
13. r3–r5 in Live: the list in `face-r4-2026-12-01.md` "Open" (Reverb On and the resets clickable, the
    Sync die greyed with every voice on Man, Sync On and the dimming, AA's number box, Hard Sync, Shift-click).
