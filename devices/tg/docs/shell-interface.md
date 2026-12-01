# tg — shell interface of the scripts (displays and painters)

What the shell generator needs to wire tg's JavaScript into `tg A.amxd`: every runtime file, the
boxes that load it, its inlets and outlets, the messages in and out, and the attributes the painters
read. Written with the scripts (2026-12-01); the sources are `devices/tg/js/src/` (headers there
repeat each script's interface). The face itself (rects, names, ranges) is `gui.md` §3; the engine's
Params and buffers are `engine-interface.md`.

Evidence: everything here is **[code]**: built (`tools/js-build.mjs`), unit-tested in Node
(`js/test/models.test.ts`, `js/test/entries.test.ts`, `js/test/net.test.ts`) and drawn in the offline
preview (`test/preview/render_preview.py`). The v0.1 interface ran in standalone Max 9.2.1 (smoke test)
and in Live on its bundled Max 9.1.5 (`live-test-2026-12-01.md`); the face-r2c additions ran in
standalone Max 9.2.1 [measured: smoke 2026-12-01 10:32, `build/tg/smoke/summary.txt`; §4's paths:
`build/tg/net/summary.txt`] and in Live 12.4.16 on the standalone Max 9.2.1, with real clicks on the
dice, the NET view and a bar [measured: Live harness 2026-12-01, `live-test-2026-12-01.md` "Round 6"
§6.4, §6.5, `build/tg/live/16-r2/`]. Items marked **[hypothesis]** are Max/Live behaviour the scripts rely on.

## 1. Runtime files

All flat in `devices/tg/`, generated from `js/src/` (never edit them). List every one in the device
project (`patcher.project.contents.code`, `{"kind": "javascript", "local": 1}`), or Freeze misses it
(`.claude/rules/max-patch.md`).

| File | Kind | Loaded by |
|---|---|---|
| `tg_voices.js` | `v8ui` script | the voices display, `v8ui` `@filename tg_voices.js`, presentation 48 7 288 94 |
| `tg_scope.js` | `v8ui` script | the scope / network display, `v8ui` `@filename tg_scope.js`, presentation 368 6 160 157 (face r2c; v0.1 380) |
| `tg_paint_dial.js` | `jspainterfile` | every `live.dial`: X, Y, FM, Read, Size, Decay, Mod, Mix, Damping, Output (48-px boxes) and the eight Level dials (Tiny, 25 × 23) |
| `tg_paint_tab.js` | `jspainterfile` | the two vertical `live.tab`s: Edit Channel (FM · Freq · Amp · Band) and Edit Mode (Draw · Morph · Rand, drawn as icons: pencil, fold, up / down arrows; tg A's tab 18 × 49, tg B's 30 × 45) |
| `tg_paint_number.js` | `jspainterfile` | every LCD `live.numbox`: the 32 Value twins, Sync Length, Sync Phase, Reverb Lo Cut, Reverb Hi Cut |
| `tg_paint_sync.js` | `jspainterfile` | the eight Sync `live.menu`s |
| `tg_paint_toggle.js` | `jspainterfile` | the `live.text`s Run, DC Block and Reverb On (toggles) and the three dice (buttons without a parameter, labels `Dice2` / `Dice3` / `Dice4`: drawn as die glyphs). v0.1 (tg B): Trig (button), Run, DC Block |

`Display View` (hidden-box `live.tab`, off the face) needs no painter. tg B and tg D load the same scripts
and painters (B also `tg_voices.js` / `tg_scope.js`; D its own `tg_d_*.js` displays): the r2c-only features are
switched on by messages only tg A's shell sends (`xyinside 1`, `rewire 1`, `dice <n>`, `sync<k>`; decision R2 of
`face-r2-2026-12-01.md`).

## 2. Shared conventions

- **Parameter messages.** Both displays take the same `<name> <value>` messages gen~ gets
  (`engine-interface.md` §4): connect the output of each parameter's `prepend <name>` to gen~ **and**
  to the display(s) listed below. Names: `fm1..8`, `fr1..8`, `ar1..8`, `bd1..8`, `lvl1..8`, `power`,
  `alt`, `macx`, `macy`, and (r2, tg A, voices display only) `sync1..8`. Unknown names are ignored, so
  feeding a display more than it needs is safe. The scripts read them through their `anything` handler
  and `messagename`.
- **Face revision r2 and tg B (R2).** tg B's shell (`tg B.amxd`, never regenerated) loads the same
  `tg_voices.js` and painters. Everything r2 added to the scripts is switched on by messages only tg A's
  shell sends (`xyinside 1`, `dice <n>`, `sync<k>`); without them the voices display behaves as in v0.1
  (it sends `xy` on outlet 3 and never writes a Level or Sync), and the painters draw tg B's Trig, its
  30 × 45 Edit Mode tab and its 16-item Sync menus as before (with r2's one table band and tab icons).
- **Buffer names by message**, never `---` inside JS: a message box `buffers ---tgstate` (voices)
  and `buffers ---tgstate ---tgscope` (scope); the patch substitutes `---`. Send them from
  `live.thisdevice` (left outlet, bang) after the `buffer~`s exist. `buffers` starts each display's
  timer. A display redraws only when what it shows changed (engine state compared per tick, quantised
  to the pixel) or a message / the mouse changed it; parameter messages are coalesced into the next
  tick. Rates (displays round 3, `display-cost.md`): the voices display ticks 20 times per second (reads,
  sync flash) and redraws engine-driven frames at most 10 per second; the scope runs at 15 fps. Both take
  `fps <n>` (1 … 60) to change that; the shell need not send it. Both also take `profile <0|1>` (off by
  default; `profile 0` posts "tg_prof <display> <json>" to the Max console), used only by
  `test/paintprof/`.
- **Initial state.** The displays start with the engine defaults (every channel value 0.5, Level 1,
  curves 0.504, X/Y at the centre, channel 0, mode 0, view 0) and must then receive the recalled
  values. Each `live.*` object's output already feeds its `prepend`; on `live.thisdevice` (after the
  `buffers` messages) send `bang` to each `live.*` object once so its current value reaches gen~
  and the displays, including
  `channel`, `editmode` and `view` from the three stored tabs and (r2) the eight Sync menus' `sync<k>`
  [hypothesis: a `live.*` object outputs its value on `bang`]. Never bang a `live.text` (it would fire
  or toggle it): Run, DC Block, Reverb On and the dice stay out of the init chain. **r2:** tg A's shell
  sends `xyinside 1` to the voices display in the same init step as `buffers`, before the bangs.
- **Indices.** Voices in messages are 1-based (1 … 8), 0 = none; channels and modes are 0-based (the
  `live.tab` values).
- **Theme.** The scripts read Live's theme themselves (`max.getcolor("live_control_fg")` for dark /
  light, `max.getcolor("live_control_selection")` for the accent). Optional overrides (not needed for
  v0.1): `rolecolor <role> r g b [a]` with role `disp text label freq amp accent track field`, and
  `dark <0|1>`.
- **Handlers avoid box messages** (`size`, `color`, …; `tools/js-build.mjs` RESERVED): hence
  `rolecolor`, not `color`.

## 3. `tg_voices.js` — `v8ui`, 1 inlet, 4 outlets

Presentation 48 7 288 94; `presentation 1`; **`border 0`** (the `v8ui` default is 1, a black 1-px
frame drawn by the box, not the script: seen in Live 2026-12-01, `live-test-2026-12-01.md` §2.5);
the script paints its own rounded `disp` surface. `ignoreclick 0`.

### Inlet 0, messages in

| Message | From | Effect |
|---|---|---|
| `buffers <state>` | message box `buffers ---tgstate` on `live.thisdevice` | binds `buffer~ ---tgstate`, starts the timer |
| `channel <0..3>` | Edit Channel `live.tab` → `prepend channel` | page shown: 0 FM, 1 Freq, 2 Amp, 3 Band |
| `editmode <0..2>` | Edit Mode `live.tab` → `prepend editmode` | 0 Draw, 1 Morph, 2 Rand |
| `fm1..8 fr1..8 ar1..8 bd1..8 <v>` | the 32 Value twins' `prepend <name>` | bar values |
| `lvl1..8 <v>` | the Level dials' `prepend lvl<k>` | not drawn; the Level die (r2) rolls from them |
| `sync1..8 <v>` | **r2, tg A:** the Sync menus' `prepend sync<k>` (index 0 … 21) | not drawn; the Sync die skips voices on Off (20) or Man (21) (**r4:** only Man; `dicesync` follows them). Until a voice's `sync<k>` has arrived it counts as Off (tg B never sends `dice`) |
| `reset <0..2> [all]` | **r3, tg A:** the three row-reset `live.text`s (**r5:** the Value reset as the Value die: `reset 0 $1`, 1 = all four channels to 0.5) (button mode, `parameter_enable 0`, label "Reset"), each → a message box `reset 0` / `reset 1` / `reset 2` | the row to its defaults through the dice's path: 0 = the selected channel's eight values to 0.5, 1 = the eight levels to 1, 2 = every voice's sync to Off (20; Man included). Output as after `dice` (each changed value once on outlet 0, then once on outlet 1) |
| `dice <0..2> [all]` | **r2, tg A:** the three dice `live.text`s (button mode, `parameter_enable 0`), each → a message box `dice 0` / `dice 1` / `dice 2`. **r5:** the Value die → `t b b` → right: `modifiers` (its Shift outlet into the cold inlet of an `i`), left: the `i` → `dice 0 $1`; `dice 0 1` rolls all four channels (32 values, each once on outlet 0, then once on outlet 1) | rolls a row once (gui.md §5): 0 = the selected channel's eight values, uniform 0 … 1; 1 = the eight levels, uniform 0 … 1; 2 = a uniform note value 0 … 19 for each voice on a note value. **r4:** 2 = every voice not on Man gets one of 26 faces: the note values 0 … 19 (1 / 26 each) or Off (20; 6 / 26); a roll that would change nothing is rolled again (up to 16 times). Output: below |
| `xyinside <0\|1>` | **r2, tg A:** a message box `xyinside 1` in the `live.thisdevice` init step (with `buffers`, before the bangs) | 1 = the selected channel's X/Y factor is drawn at the top right of the bars (gui.md §4.1) and `xy` is no longer sent; the zone line's label then keeps out of the readout (below its line near the top, left of the readout, on a plate over a tall bar; V10); 0 (default) = v0.1: not drawn, `xy` sent, the label as in v0.1 |
| `power <v>`, `alt <v>` | FM Curve, Read Curve `prepend` | zone-line positions |
| `fps <n>` | optional | engine-driven redraws per second, default 10 (edits and hover repaint at once) |
| `hover <0..8>`, `select <0..8>` | `tg_scope.js` outlet 2 (directly) | the scope's hovered / selected voice |
| `bang` | optional | read the buffer and redraw once |

### Outlets, messages out

| Outlet | Message | Route in the shell |
|---|---|---|
| 0 | `<name> <value>` (e.g. `ar3 0.4213`) during a drag, each changed bar per mouse event | **directly to gen~'s left inlet** (no `live.*` in between: the sound follows, no undo entries) |
| 0 | **r2:** after `dice <n>`, `<name> <value>` once per parameter the roll changed (`fm*`/`fr*`/`ar*`/`bd*` of the selected channel, `lvl1..8` or `sync1..8`, the Sync values as integers), all of them before outlet 1's | the same cord to gen~ |
| 1 | `<name> <value>` at mouse-up, once per bar whose value changed in the gesture; also on double-click | `route fm1 … bd8` (32 outlets) → each to its Value twin `live.numbox` (left inlet, a plain float: the twin sets, outputs, its `prepend` re-sends to gen~ and both displays). Check 13 counts the undo steps |
| 1 | **r2:** after `dice <n>`, the same names and values as on outlet 0, once each | **tg A:** `route fm1 … bd8 lvl1 … lvl8 sync1 … sync8` (48 outlets + reject): `fm*`…`bd*` → the Value twins as above, `lvl<k>` → Level dial k (left inlet, float 0 … 1), `sync<k>` → Sync menu k (left inlet, int 0 … 19; **r4:** 0 … 20); each object outputs and its `prepend` re-sends to gen~ and the displays. A roll is up to eight undo steps (check 13) |
| 2 | `hover <0..8>`, `select <0..8>` | **directly to `tg_scope.js` inlet 0** |
| 3 | `flash <k 1..8> <1\|0>` | `route flash xy` (tg B; tg A, r2: `route flash`) → left: `route 1 2 3 4 5 6 7 8` → per menu k: a message box `tricolor 1. 0. 1. $1` → Sync menu k (§7) |
| 3 | **r4, tg A:** `dicesync <0\|1>` when the Sync die's state changes (0 = every voice on Man: nothing to roll; it starts at 1, so it is sent only on a change) | `route flash`'s reject → `route dicesync` → `active $1` → the Sync die (`dice_sync`) |
| 3 | `xy <text>` (e.g. `xy ×1.12`) when the selected channel's X/Y factor text changes, **only while `xyinside` is 0** | tg B: `route flash xy` → middle: `prepend set` → the factor `live.comment` at 340 68 30 13. **tg A (r2): not sent** (the comment and its route are gone) |

Gestures (gui.md §5), for reference: Draw = freehand across bars; Shift = straight line from the press
point; Cmd (Ctrl on Windows) = the pressed bar only, fine (× 0.1); double-click a bar = 0.5. Morph =
all bars by the same vertical delta, folded at 0 / 1. Rand = every bar k by w_k · delta, w_k drawn in
[−1, 1] at the press (the pressed bar w = 1), folded. A press above the bars (oscillator strip, the
table band) only selects the voice. Hover (`onidle`) sends `hover`; a press sends `select`. The dice
send nothing on outlet 2 and change no selection.

The flash timing: the script compares the eight sync-reset counters (`tgstate` frames 36–43) on every
timer tick; a change sends `flash k 1`, and the first tick ≥ 80 ms later sends `flash k 0` (about
99 ms at a 33-ms tick).

## 4. `tg_scope.js` — `v8ui`, 1 inlet, 3 outlets

Presentation 368 6 160 157 in face r2 (was 380 6); `presentation 1`; **`border 0`** (as the voices
display); `ignoreclick 0`. Patching size = presentation size (the `v8ui` refpage: mouse positions are
only reported correctly when both sizes agree).

The interface of `tg B` is unchanged: B's shell (built with the scripts of `dfebe5d`) sends none of the
messages added in r2 and wires outlets 0–2 as before. The network view's rewiring (gui.md §4.2, G14)
stays off until `rewire 1` arrives, so in B the script never sends the `fr<k>` / `ar<k>` messages below.

### Inlet 0, messages in

| Message | From | Effect |
|---|---|---|
| `buffers <state> <scope>` | message box `buffers ---tgstate ---tgscope` on `live.thisdevice` | binds both `buffer~`s, starts the timer |
| `view <0\|1\|2>` | Display View hidden `live.tab` → `prepend view` | 0 Scope, 1 Net, **r3:** 2 Scope L/R (recall and echo; no output back). Order-safe at load: before or after `buffers` |
| `contrast <0\|1>`, `trail <0\|1>`, `lrswitch <0\|1>` | **r3, tg A only:** message boxes `contrast 1`, `trail 1`, `lrswitch 1` on `live.thisdevice` | brighter dots and network; the scope as 1-px lines over 20 ms per voice instead of dots; the L/R switch at the scope view's bottom right (its view reads `tgscope` channels 2, 3 and `tgstate` frame 48, so it needs the r3 buffer sizes). Default 0 each: tg B and tg D keep v0.1's look |
| `rewire <0\|1>` | **r2, tg A only:** message box `rewire 1` on `live.thisdevice` (with the `buffers` boxes) | 1 = the network view is an editor (drag a tail to rewire); 0 (default) = view and select only, as in B |
| `persist <frames>` | optional | ring frames read per redraw, 8 … 2048 (rounded to a multiple of 8), default 640 (80 points per voice ≈ 27 ms, `engine-interface.md` §5.2); every other row of 8 is drawn (320 squares) |
| `fps <n>` | optional | frame rate, default 15 |
| `fm1..8 fr1..8 ar1..8 bd1..8 lvl1..8 <v>` | the twins' and Level dials' `prepend`s | footer units, network fallback when the DSP is off; `fr<k>` / `ar<k>` are also the values a rewiring drag starts from (a drag ignores its own parameter's echo until mouse-up) |
| `power <v>`, `alt <v>` | FM Curve, Read Curve | footer units; Read Curve is the curve the rewiring inverts |
| `macx <v>`, `macy <v>` | Macro X, Macro Y dials' `prepend` | the crosshair (ignored while the pad is being dragged) |
| `hover <0..8>`, `select <0..8>` | `tg_voices.js` outlet 2 (directly) | focus voice |
| `bang` | optional | read the buffers and redraw once |

### Outlets, messages out

| Outlet | Message | Route in the shell |
|---|---|---|
| 0 | `macx <v>`, `macy <v>` (0 … 0.7, 5 decimals) on pad drag, double-click (centre) and Center | `route macx macy` → the Macro X / Macro Y `live.dial`s (left inlet, float): the dials output and their `prepend`s reach gen~ and the display. Each drag event writes the parameters (as dragging the dial would) |
| 0 | **rewiring (r2, A only):** `fr<k> <v>` / `ar<k> <v>` (0 … 1, 7 decimals) during a tail drag, once per new value | the **reject (right) outlet of the same `route macx macy` → gen~'s left inlet** (as `tg_voices.js` outlet 0: no `live.*` in between, no undo entries) |
| 1 | `view <0\|1\|2>` when SCOPE / NET or (r3) the L/R switch is clicked; SCOPE returns to the scope mode last shown | `route view` → the plain int into the hidden Display View `live.tab` (not `set`: the tab must store the value, aliasing D45 pattern); its output comes back as `view <n>`, which the script takes without re-sending |
| 1 | **rewiring (r2, A only):** `fr<k> <v>` / `ar<k> <v>` at mouse-up, once, only if the value changed | the **reject outlet of the same `route view` → the twins' `route fm1 … bd8`** (the router `tg_voices.js` outlet 1 feeds): the twin `live.numbox` sets, outputs, its `prepend` re-sends to gen~ and both displays. One undo step (check 13 as for the bars) |
| 2 | `hover <0..8>`, `select <0..8>` (node hover / click in the network view; with rewiring also a tail hover / press, and `select 0` on a press on empty space) | **directly to `tg_voices.js` inlet 0** |
| 2 | **rewiring (r2, A only):** `fr<k> <v>` / `ar<k> <v>` during a tail drag (the same values as outlet 0) | the same cord to `tg_voices.js`: its bars on the Freq / Amp page follow the drag (the voices display takes these names as parameter values, §3) |

The two displays' outlet 2 → other's inlet 0 is a loop-free pair: a received `hover` / `select` (or a
parameter value) is never sent on.

Evidence: [code] `js/test/net.test.ts`; the message paths above (header click → `route view` → tab →
`prepend view`, the stored value 1 at load, `rewire 1`, a tail drag through both reject outlets, the
twin once at mouse-up) ran in standalone Max 9.2.1 with the mouse handlers called by message
[measured: `test/net/run_net.sh`, `build/tg/net/summary.txt`, 2026-12-01]. Real clicks in Live: the
header switches the view both ways, a node click selects, a freq-dot drag to node 7 and an amp-dot drag
to ∅ change only that voice's Freq Read / Amp Read (0.855, 1.00), the twin updates once at mouse-up,
one undo step, a click on empty space deselects [measured: Live harness 2026-12-01, `live-test-2026-12-01.md`
"Round 6" §6.5 (a), (b), `build/tg/live/16-r2/clicks-net/`]. Open: Display View across a Set reload
(check 20), Cmd-drag, tg B.

## 5. Buffers

Created by the shell exactly as `engine-interface.md` §1: `buffer~ ---tgstate @samps 48 1`,
`buffer~ ---tgscope @samps 2048 2`, and `gen~ @gen tg @tgstate ---tgstate @tgscope ---tgscope`. **r3 (tg A):**
`@samps 49 1` and `@samps 2048 4` (the L/R ring, `engine-interface.md` §5).
The scripts read with `Buffer.peek` only (never write). Layout used: `tgstate` frames 0–7 oscillator,
8–15 table slots, 16–23 `frx`, 24–31 `arx`, 32–35 X/Y factors in the engine order Freq, Amp, FM, Band
(the scripts reorder them to the face's FM, Freq, Amp, Band), 36–43 reset counters, 44 ring write
index, 45 D, 46 BPM, 47 playing; `tgscope` channel 1 = f, channel 2 = a, frame n = voice n mod 8 + 1.
With the DSP off (all factors 0) the scripts use factor 1 and the parameter values. Unchanged in face r2c
(the engine's new `rvon` and the 22 Sync choices need no buffer change; `engine-interface.md`).

## 6. Painters: what each box must carry

All painters: `jspainterfile <file>`; Live's parameter attributes are read through `box.getattr`
(`_parameter_range`, `_parameter_type`, `_parameter_shortname`, `_parameter_unitstyle`,
`_parameter_units`, `_parameter_exponent`) and `box.getvalueof()`; `active` greys a box.
`jspainterautomation 1` is set by the painters themselves (Live's automation dots).

| Painter | Boxes | Required attributes / conventions |
|---|---|---|
| `tg_paint_dial.js` | `live.dial` | 48-px layout needs `showname 1`, `shownumber 1` (name from the Short Name, value from the unit style); the Level dials `appearance 1` (Tiny), `showname 0`, `shownumber 0` → ring only (any box below 32 px). **Damping's scripting name (`varname`) must be `damping`**: that dial alone draws its arc and needle in the theme accent (gui.md G15); all others use the dial accent |
| `tg_paint_tab.js` | `live.tab` | vertical: `multiline 1`, `num_lines_presentation` = item count (4 for Edit Channel, 3 for Edit Mode); Edit Mode's enum items must be exactly `Draw`, `Morph`, `Rand` (they select the pencil, fold and, r2, up/down-arrow icons, 10 × 11 px on whole pixels); other labels are drawn as text. **r2:** tg A's Edit Mode tab is 18 × 49 (three 16-px rows, so the cells are 15 whole rows); the icons need at least 18 px of width and draw centred in tg B's 30 × 45 tab too |
| `tg_paint_number.js` | `live.numbox` | value text from type / unit style / enum (Value twins: Float, 2 decimals → unit style Float; Sync Length: enum `×8 ×4 ×2 ×1 ×½ ×¼ ×⅛`) |
| `tg_paint_toggle.js` | `live.text` | `text` / `texton` give the label (`Run`, `DC`, r2 `Reverb` for Reverb On; tg B's `Trig`); on = filled pill. **r2, the dice:** `text` = `texton` = exactly `Dice2` (Value row), `Dice3` (Level row) or `Dice4` (Sync row) draws a frameless 12 × 12 die with 2 / 3 / 4 square pips (no pill, no text), centred on the box's pixel centre; boxes 18 × 15 at 340 104 / 125 / 147, `mode 0` (button), `parameter_enable 0`. At rest outline and pips are 0.8 of the way from the panel tone to the text tone, pressed (value 1) the text tone; `active 0` dims it as every painter |
| `tg_paint_sync.js` | `live.menu` | **r2 (tg A): enum of 22 items** in the order of `engine-interface.md` §4: `1/32T 1/16T 1/8T 1/4T 1/2T 1/1T 1/32 1/16 1/8 1/4 1/2 1/1 2/1 4/1 1/32D 1/16D 1/8D 1/4D 1/2D 1/1D Off` and item 21 **`Man <note>`** with the voice's note (`Man C`, `Man C♯`, `Man D`, `Man D♯`, `Man E`, `Man F`, `Man F♯`, `Man G` for voices 1 … 8); tg B keeps its 16 items (item 15 `Man <note>`). The painter finds Man by the item's text (`Man ` + note), not by its index, so both work: the closed menu shows only the note, in the accent, without an outline (the outline is the flash alone). **`tricolor` saved as `[1, 0, 1, 0]`** (magenta, alpha 0 = no flash); the flash sets alpha 1 and back (§3 outlet 3) |

### 6.1 The sync flash (gui.md §4.3, check 14)

The painter lights the menu's outline in the theme accent while `tricolor` is `1 0 1 a` with a > 0,
with strength a; any other `tricolor` (a theme colour) never lights it. Setting the attribute from the
patch is expected to repaint the box [hypothesis, check 14]; no parameter changes, so no undo entries.
Fallback if it does not repaint: flash the native `bordercolor` (no painter change needed for that
path; the painter then needs a one-line change to read `bordercolor` instead).

## 7. Wiring summary (per display)

tg A, face r2c (`scripts/bootstrap_shell.py`, checked by `scripts/check_shell.py`):

```
live.thisdevice ─► t b b ─(right)─► [buffers ---tgstate(          ─► tg_voices
                                 ├► [xyinside 1(                  ─► tg_voices
                                 ├► [buffers ---tgstate ---tgscope( ─► tg_scope
                                 └► [rewire 1(                    ─► tg_scope
                         └(left)──► bang into every live.* object a display draws (never a live.text)

<each parameter> ─► prepend <name> ─┬─► gen~ (left inlet)
                                    ├─► tg_voices   (fm*, fr*, ar*, bd*, lvl*, power, alt, sync*)
                                    └─► tg_scope    (fm*, fr*, ar*, bd*, lvl*, power, alt, macx, macy)
Reverb On toggle ─► prepend rvon ─► gen~

Edit Channel tab ─► prepend channel ─► tg_voices
Edit Mode tab    ─► prepend editmode ─► tg_voices
Display View tab ─► prepend view    ─► tg_scope
Value die ─► [dice 0( ─► tg_voices      Level die ─► [dice 1( ─► tg_voices      Sync die ─► [dice 2( ─► tg_voices

tg_voices out0 ─► gen~ (left inlet)
tg_voices out1 ─► route fm1 … bd8 lvl1 … lvl8 sync1 … sync8 ─► the 32 Value twins, the 8 Level dials, the 8 Sync menus
tg_voices out2 ─► tg_scope
tg_voices out3 ─► route flash ─► route 1 … 8 ─► per k: [tricolor 1. 0. 1. $1( ─► Sync menu k
tg_scope out0 ─► route macx macy ─► Macro X dial, Macro Y dial
                                └► (reject: fr<k> / ar<k> during a NET drag) gen~ (left inlet)
tg_scope out1 ─► route view ─► Display View live.tab (plain int)
                           └► (reject: fr<k> / ar<k> at the NET drag's mouse-up) the route after tg_voices out1
tg_scope out2 ─► tg_voices
```

(`route view` on outlet 1 strips the selector, so the hidden tab gets a plain int. The Sync menus are banged
at load like the other drawn values: the Sync die needs each voice's choice.)

tg B and tg D keep the v0.1 wiring as built (`scripts/bootstrap_shell_v01.py`): `route flash xy` with the `xy`
text into a factor `live.comment`, `route fm1 … bd8` after outlet 1, no `xyinside`, `rewire`, dice or `sync<k>`
into the display.

## 8. Not covered here

MIDI note → `trg1..8` counters (A fires every voice; tg A has no Trig button since face r2c, tg B keeps
it), Reverb On → `rvon`, the Push banks and the info texts are shell logic without scripts (gui.md §7, §8,
§11; `shell.md`). Face r2c removed the "XY" label and the factor `live.comment` (the factor is drawn inside
the voices display).
