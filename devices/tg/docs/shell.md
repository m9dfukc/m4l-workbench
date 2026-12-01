# tg — the shell `tg A.amxd` (v0.1)

How the patch is organised, what is untested, and what to look at on the first load. The shell is
written by `scripts/bootstrap_shell.py` (from Live's `Max Instrument.amxd`) and checked by
`scripts/check_shell.py` (step 5 of `tools/check.sh`). The specs: `gui.md` (face), `engine-interface.md`
(gen~), `shell-interface.md` (scripts). Once the user edits the shell in Max, the `.amxd` is the source of
truth and the generator runs only with `--force`.

Evidence: the organisation and the choices are **[code]** (generated and checked offline). The shell
has since run in standalone Max 9.2.1 (smoke test, [measured: smoke]) and in Live 12.4.16 with its
bundled Max 9.1.5 (automatic loads, no clicks, track muted: [measured: Live harness 2026-12-01,
`live-test-2026-12-01.md`]); the list below marks what each answered. Nothing has been listened to.
After the Live test, shell round 3 (`a3e14ff`) set Size and Decay to whole numbers and `border 0` on the
two `v8ui` boxes.

## Organisation

| Part | What | Patching area |
|---|---|---|
| Face | 5 panels (background layer), 68 `live.*` parameters (65 automatable + Edit Channel, Edit Mode, Display View stored-only), 2 `v8ui` displays, 2 `live.meter~`, 12 labels each with an invisible `ubutton` hover zone in front | presentation rects of `gui.md` §3; patching rects = the same rects 1200 px lower |
| Engine | `gen~ @gen tg @tgstate ---tgstate @tgscope ---tgscope` (4 inlets, 4 outlets), `buffer~ ---tgstate @samps 48 1`, `buffer~ ---tgscope @samps 2048 2`; outs 1/2 → `plugout~` and the meters; out3 (sum tap) and out4 (sync-pulse mask) are test taps and stay unconnected | y 820–1000 |
| Tempo | `plugphasor~` → in1; `plugsync~` outlets 6 / 0 / 5 → `sig~` → in2 / in3 / in4 | y 820–870 |
| Parameters | every control → (`* 0.01` for Reverb Mix) → `prepend <Param>` → gen~ left inlet, and → the displays for `fm* fr* ar* bd* lvl* power alt` (+ `macx macy` to the scope) | y 1500+ |
| MIDI | `notein` → `stripnote` → `% 12` → `sel 0 1 2 3 4 5 6 7 9`: C … G bang `counter 1 65535` of voice 1 … 8 → `prepend trg<k>`; A and Trig (`t b`) bang all eight through `t b b b b b b b b` | y 560–750 |
| Value rows | Edit Channel → `sel 0 1 2 3` → one message per channel (`script show` its 8 twins, `script hide` the 24 others) → `thispatcher` | x 1400 |
| Display glue | as `shell-interface.md` §7: drags → gen~; mouse-up → `route fm1 … bd8` → twins; hover/select both ways; `route flash xy` → `route 1 … 8` → `tricolor 1. 0. 1. $1` → Sync menu k, and `prepend set` → the "×1.00" label; scope → `route macx macy` → X / Y dials, `route view` → Display View | x 900–1300 |
| Init | `live.thisdevice` → `t b b`: first the two `buffers …` messages, then a bang into every control whose value a display draws. **Never a `live.text`:** a bang fires Trig and toggles Run and DC Block [measured: `build/tg/smoke/summary.txt` bang.run, bang.dc]; the generator asserts it, `check_shell.py` checks it | |
| Development switches | patching view only, no parameters: per switch a comment, `loadmess <name> <default>` and one clickable message box per value, all into gen~: `boost` 0 / 1 (default 1, the original's +9 dB shelves before the reverb), `xsyncfm` 0 / 1 / 2 (default 2) — for A/B in the Max editor | x 40–900, y 1100 |
| Push | `patcher.parameters.parameterbanks`: 8 banks of `gui.md` §8, Main with the buttons Run, DC Block, Trig | |
| Project | `tg.gendsp`, `tg_voices.js`, `tg_scope.js`, the five `tg_paint_*.js` in `project.contents.code` | |

## Choices the specs left open (made by the generator, change there)

- **Damping:** Live has no exponential scale; exponent 6 on 2.302585 … 23025.85 ms (unit style ms, Live
  shows seconds from 1000 ms) puts 23 ms / 230 ms / 2.3 s at about 31 / 46 / 68 % of the dial.
- **Reverb** (`REVERB` table, one line each): ranges of `gui.md` §3.4; defaults (decision N13, `reverb.md`
  RV14) Size 12, Decay 36, Mod 0.5, Mix 30 %, Lo Cut 0 dB, Hi Cut 6 dB; Size, Decay and Mod as plain
  numbers, Mix in %, the cuts in dB. Mix is sent as 0 … 1 (`rvmix`), the others as shown.
- **Meter:** two mono `live.meter~` (838 and 846, 6 × 153) in `gui.md`'s 14-px stereo meter rect.
- **Panels:** a static 7 % black veil (no script recolours them from the theme yet).
- **Value rows:** shown / hidden by `thispatcher` scripting, not by a v8 helper.

## Untested — check at the first load (Max console, then Live)

Struck items were answered by the standalone smoke test (shell round 1, Max 9.2.1, no Live)
[measured: `build/tg/smoke/summary.txt`] or by the Live harness (Live 12.4.16, bundled Max 9.1.5, light
theme, no clicks) [measured: Live harness 2026-12-01, `live-test-2026-12-01.md` §2, "Round 2"].

1. ~~No "no such object" or port warnings; every cord survives the load~~ [measured: console.errors 0,
   cords 775 of 775]. ~~In Live: it loads as an instrument, 864 px wide, in presentation~~, console clean
   in ten loads, 65 of 65 visible parameters as defined [measured: Live harness, §2.1, §2.2, §2.5].
2. ~~Console messages for `rvsize … rvhicut`~~ [measured: 0 lines]; the reverb Params are in the engine now.
3. ~~Edit Channel switches the Value row~~ [measured: rows.channel0–3, thispatcher show / hide].
4. ~~The init bangs reach gen~ and the displays; buffers bound, timers run~~ [measured: init.bang 47 of
   47, buffers.size, display.voices.xy]. ~~That the displays draw right~~ in the light theme at 1×
   [measured: Live harness §2.5, captures `08-face/`, `11-recheck/`]; the dark theme and the NET view are
   still open (check 17).
5. Bar drag: sound follows during the drag, twins update at mouse-up (check 13: undo steps). Open: needs
   a real mouse drag.
6. ~~Sync flash: does setting `tricolor` repaint the menu (check 14)?~~ Yes: the outline shows on 1/4,
   1/8, 1/16 while playing [measured: Live harness §2.5, `zoom-sync-rows.png`]; the flash of a voice on
   Man was not caught. ~~Trig fires once~~ for `bang` and `1`, nothing for `0` [measured:
   trig.trig_bang / trig_1 / trig_0]; a real mouse click is still open.
7. ~~MIDI C … G / A on a voice on Man restart it; other notes and note-offs do nothing~~ [measured:
   midi.trg, midi.pulses, fed into `stripnote`]; ~~`notein` from Live~~ restarts a voice on Man about
   3 ms after the note [measured: Live harness §2.4].
8. Scope X/Y drag moves the X / Y dials; SCOPE · NET persists through a Set reload (Display View). Open:
   needs clicks.
9. Push banks appear in the Parameter Banks window and on Push; names and buttons as `gui.md` §8. Open:
   the LOM does not show banks.
10. Labels: ~~glyph rows, the 1-px overlap of "Osc" and "Table", the "C♯" glyph in the Sync menus~~:
    legible on their rows, no visible overlap at 1×, ♯ renders [measured: Live harness §2.5]; dark theme
    open (check 17).
11. Damping shows ms / s in Live's status bar and Info View; the dial's spread feels right. Partly: its
    default reads "2.30 s" in Live [measured: Live harness §2.2]; the status bar, the Info View and the
    feel need hands.
