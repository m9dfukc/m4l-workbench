# Tangled Geometry — shell interface of the scripts (displays and painters)

What the shell generator needs to wire tg's JavaScript into `tg.amxd` (face revision 5): every runtime
file, the boxes that load it, its inlets and outlets, the messages in and out, and the attributes the
painters read. The sources are `devices/tg/js/src/` (headers there repeat each script's interface); the
shell is `scripts/bootstrap_shell.py`, checked by `scripts/check_shell.py`. The face itself (rects, names,
ranges) is `gui.md` §3; the engine's Params and buffers are `engine-interface.md`. A short **rN:** note
says in which face revision a message came (`gui.md`'s revision table).

Evidence: everything here is **[code]**: built (`tools/js-build.mjs`), unit-tested in Node
(`js/test/models.test.ts`, `js/test/entries.test.ts`, `js/test/net.test.ts`) and wired as
`check_shell.py` checks. The v0.1 interface ran in Live on its bundled Max 9.1.5
(`live-test-2026-12-01.md`); the r2c additions ran in Live 12.4.16 on the standalone Max 9.2.1, with
real clicks on the dice, the NET view and a bar [measured: Live harness 2026-12-01, `live-test-2026-12-01.md`
"Round 6" §6.4, §6.5, `build/tg/live/16-r2/`]; the r5 shell's message paths (init, dice and the Value
die's Shift path with Shift up, Reverb On, the flash) ran in standalone Max 9.2.1 [measured: smoke
2026-12-01, `build/tg/log/smoke-r5b.log`, `build/tg/smoke/summary.txt`; §4's paths:
`build/tg/net/summary.txt`]. Items marked **[hypothesis]** are Max/Live behaviour the scripts rely on.

## 1. Runtime files

All flat in `devices/tg/`, generated from `js/src/` (never edit them). Every one is listed in the device
project (`patcher.project.contents.code`, `{"kind": "javascript", "local": 1}`), or Freeze misses it
(`.claude/rules/max-patch.md`).

| File | Kind | Loaded by |
|---|---|---|
| `tg_voices.js` | `v8ui` script | the voices display, `v8ui` `@filename tg_voices.js`, presentation 48 7 288 94 |
| `tg_scope.js` | `v8ui` script | the scope / network display, `v8ui` `@filename tg_scope.js`, presentation 368 6 160 157 |
| `tg_modbase.js` | `v8` script | `v8 tg_modbase.js` in the patching view: at load `ready` (init, right outlet); carries each painted parameter's base value to its painter (§6.2) |
| `tg_paint_dial.js` | `jspainterfile` | every `live.dial`: X, Y, FM Curve, Read Curve, Size, Decay, Mod, Mix, Damping, Output (48-px boxes) and the eight Level dials (Tiny, 25 × 23) |
| `tg_paint_tab.js` | `jspainterfile` | the two vertical `live.tab`s: Edit Channel (FM · Freq · Amp · Band) and Edit Mode (Draw · Morph · Rand, drawn as icons: pencil, fold, up / down arrows; 18 × 49) |
| `tg_paint_number.js` | `jspainterfile` | every LCD `live.numbox`: the 32 Value twins, Sync Length, Sync Phase, Reverb Lo Cut, Reverb Hi Cut, Anti-Aliasing (enum `AA Off · AA 2× · AA 4×`) |
| `tg_paint_sync.js` | `jspainterfile` | the eight Sync `live.menu`s |
| `tg_paint_toggle.js` | `jspainterfile` | every `live.text`: the pills Hard Sync and DC Block; the power glyphs Sync On and Reverb On (label `Power`); the three dice (labels `Dice2` / `Dice3` / `Dice4`) and the three row resets (label `Reset`), buttons without a parameter; the captions Sync Len, Lo Cut, Hi Cut (label `~<text>`, no parameter, ignoreclick) |

`Display View` (hidden-box `live.tab`, off the face) needs no painter. The legacy shells `tg B` / `tg D`
load frozen copies of the scripts in `_legacy/` (`_legacy/README.md`), not these files. The switches
`xyinside`, `rewire`, `contrast`, `trail`, `lrswitch` still default to 0 (v0.1's behaviour, which those
copies rely on); `tg.amxd` sends 1 for each at load (§2).

## 2. Shared conventions

- **Parameter messages.** Both displays take the same `<name> <value>` messages gen~ gets
  (`engine-interface.md` §4): the output of each parameter's `prepend <name>` goes to gen~ **and** to the
  display(s) listed below. Names: `fm1..8`, `fr1..8`, `ar1..8`, `bd1..8`, `lvl1..8`, `power`, `alt`,
  `macx`, `macy` (scope only) and `sync1..8` (voices only). Unknown names are ignored, so feeding a display
  more than it needs is safe. The scripts read them through their `anything` handler and `messagename`.
- **Buffer names by message**, never `---` inside JS: a message box `buffers ---tgstate` (voices) and
  `buffers ---tgstate ---tgscope` (scope); the patch substitutes `---`. Sent from `live.thisdevice`'s
  init step after the `buffer~`s exist; `buffers` starts each display's timer. A display redraws only
  when what it shows changed (engine state compared per tick, quantised to the pixel) or a message / the
  mouse changed it; parameter messages are coalesced into the next tick. Rates (`display-cost.md`): the
  voices display ticks 20 times per second (reads, sync flash) and redraws engine-driven frames at most
  10 per second; the scope runs at 15 fps. Both take `fps <n>` (1 … 60) to change that; the shell does not
  send it. Both also take `profile <0|1>` (off by default; `profile 0` posts "tg_prof <display> <json>" to
  the Max console), used only by `test/paintprof/`.
- **Initial state.** The displays start with the engine defaults (every channel value 0.5, Level 1,
  curves 0.504, X/Y at the centre, channel 0, mode 0, view 0, every Sync Off) and then receive the recalled
  values. The init step (`live.thisdevice` → `t b b`) sends first (right outlet) `buffers` to both
  displays, `xyinside 1` to the voices display and `rewire 1`, `contrast 1`, `trail 1`, `lrswitch 1` to the
  scope; then (left) `bang` to each `live.*` object a display draws, so its current value reaches gen~ and
  the displays: the twins, Level dials, Sync menus (`sync<k>`), X / Y, the curves, and `channel`,
  `editmode`, `view` from the three stored tabs [measured: standalone Max 9.2.1, `build/tg/smoke/summary.txt`
  init.bang 55 of 55; that a `live.*` object outputs its value on `bang` in Live: hypothesis]. Never bang a
  `live.text` (it would fire or toggle it): the toggles, the dice and the resets stay out of the init chain.
- **Indices.** Voices in messages are 1-based (1 … 8), 0 = none; channels and modes are 0-based (the
  `live.tab` values).
- **Theme.** The scripts read Live's theme themselves (`max.getcolor("live_control_fg")` for dark /
  light, `max.getcolor("live_control_selection")` for the accent). Optional overrides (the shell sends
  none): `rolecolor <role> r g b [a]` with role `disp text label freq amp accent track field`, and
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
| `buffers <state>` | message box `buffers ---tgstate` in the init step | binds `buffer~ ---tgstate`, starts the timer |
| `channel <0..3>` | Edit Channel `live.tab` → `prepend channel` | page shown: 0 FM, 1 Freq, 2 Amp, 3 Band |
| `editmode <0..2>` | Edit Mode `live.tab` → `prepend editmode` | 0 Draw, 1 Morph, 2 Rand |
| `fm1..8 fr1..8 ar1..8 bd1..8 <v>` | the 32 Value twins' `prepend <name>` | bar values |
| `lvl1..8 <v>` | the Level dials' `prepend lvl<k>` | not drawn; the Level die and reset write only the levels that change |
| `sync1..8 <v>` | the Sync menus' `prepend sync<k>` (index 0 … 21: 0 … 19 note values, 20 Off, 21 Man) | not drawn; the Sync die rolls every voice not on Man, and `dicesync` (outlet 3) follows them. Until a voice's `sync<k>` has arrived it counts as Off |
| `dice <0..2> [all]` | Level die → `[dice 1(`, Sync die → `[dice 2(`; the Value die → `t b b` → right: `modifiers` (Shift outlet → the cold inlet of an `i`), left: the `i` → `[dice 0 $1(` (r5) | rolls a row once (`gui.md` §5): 0 = the selected channel's eight values, uniform 0 … 1 (`dice 0 1`, Shift-click: all four channels, 32 values); 1 = the eight levels, uniform 0 … 1; 2 = every voice not on Man gets one of 26 faces: a note value 0 … 19 (1 / 26 each) or Off (20; 6 / 26), and a roll that would change nothing is rolled again (up to 16 times; r4). Output: below |
| `reset <0..2> [all]` | Level reset → `[reset 1(`, Sync reset → `[reset 2(`; the Value reset through the same Shift path → `[reset 0 $1(` (r3; Shift r5) | the row to its defaults through the dice's path: 0 = the selected channel's eight values to 0.5 (`reset 0 1`: all four channels), 1 = the eight levels to 1, 2 = every voice's sync to Off (20; Man included). Output as after `dice` |
| `xyinside <0\|1>` | message box `xyinside 1` in the init step (r2c) | 1 = the selected channel's X/Y factor is drawn at the top right of the bars (`gui.md` §4.1) and `xy` is no longer sent; the zone line's label then keeps out of the readout. 0 (default) = v0.1: not drawn, `xy` sent |
| `power <v>`, `alt <v>` | FM Curve, Read Curve `prepend` | zone-line positions |
| `fps <n>` | optional | engine-driven redraws per second, default 10 (edits and hover repaint at once) |
| `hover <0..8>`, `select <0..8>` | `tg_scope.js` outlet 2 (directly) | the scope's hovered / selected voice |
| `rolecolor …`, `dark <0\|1>`, `profile <0\|1>` | optional | §2 |
| `bang` | optional | read the buffer and redraw once |

### Outlets, messages out

| Outlet | Message | Route in the shell |
|---|---|---|
| 0 | `<name> <value>` (e.g. `ar3 0.4213`) during a drag, each changed bar per mouse event | **directly to gen~'s left inlet** (no `live.*` in between: the sound follows, no undo entries) |
| 0 | after `dice` or `reset`, `<name> <value>` once per parameter that changed (`fm*`/`fr*`/`ar*`/`bd*`, `lvl1..8` or `sync1..8`, the Sync values as integers), all of them before outlet 1's | the same cord to gen~ |
| 1 | `<name> <value>` at mouse-up, once per bar whose value changed in the gesture; also on double-click; after `dice` or `reset`, the same names and values as on outlet 0, once each | `route fm1 … bd8 lvl1 … lvl8 sync1 … sync8` (48 outlets + reject): `fm*`…`bd*` → the Value twin `live.numbox`, `lvl<k>` → Level dial k (float 0 … 1), `sync<k>` → Sync menu k (int 0 … 20), each into the left inlet; the object outputs and its `prepend` re-sends to gen~ and the displays. A roll is up to eight undo steps (32 with Shift; check 13) |
| 2 | `hover <0..8>`, `select <0..8>` | **directly to `tg_scope.js` inlet 0** |
| 3 | `flash <k 1..8> <1\|0>` | `route flash` → left: `route 1 2 3 4 5 6 7 8` → per menu k: a message box `tricolor 1. 0. 1. $1` → Sync menu k (§6.1) |
| 3 | `dicesync <0\|1>` (r4) when the Sync die's state changes (0 = every voice on Man: nothing to roll; it starts at 1, so it is sent only on a change) | `route flash`'s reject → `route dicesync` → `active $1` → the Sync die (`dice_sync`) |
| 3 | `xy <text>` (e.g. `xy ×1.12`) when the selected channel's X/Y factor text changes, **only while `xyinside` is 0** | not sent by `tg.amxd` (it sends `xyinside 1`); `route flash`'s reject passes it to `route dicesync`, which drops it |

Gestures (`gui.md` §5), for reference: Draw = freehand across bars; Shift = straight line from the press
point; Cmd (Ctrl on Windows) = the pressed bar only, fine (× 0.1); double-click a bar = 0.5. Morph =
all bars by the same vertical delta, folded at 0 / 1. Rand = every bar k by w_k · delta, w_k drawn in
[−1, 1] at the press (the pressed bar w = 1), folded. A press above the bars (oscillator strip, the
table band) only selects the voice. Hover (`onidle`) sends `hover`; a press sends `select`. The dice and
resets send nothing on outlet 2 and change no selection.

The flash timing: the script compares the eight sync-reset counters (`tgstate` frames 36–43) on every
timer tick (50 ms); a change sends `flash k 1`, and the first tick ≥ 80 ms later sends `flash k 0`
(about 100 ms; a new reset meanwhile extends it).

## 4. `tg_scope.js` — `v8ui`, 1 inlet, 3 outlets

Presentation 368 6 160 157 (v0.1: 380 6); `presentation 1`; **`border 0`** (as the voices display);
`ignoreclick 0`. Patching size = presentation size (the `v8ui` refpage: mouse positions are only
reported correctly when both sizes agree).

### Inlet 0, messages in

| Message | From | Effect |
|---|---|---|
| `buffers <state> <scope>` | message box `buffers ---tgstate ---tgscope` in the init step | binds both `buffer~`s, starts the timer |
| `view <0\|1\|2>` | Display View hidden `live.tab` → `prepend view` | 0 Scope, 1 Net, 2 Scope L/R (r3) (recall and echo; no output back). Order-safe at load: before or after `buffers` |
| `rewire <0\|1>` | message box `rewire 1` in the init step (r2c) | 1 = the network view is an editor (drag a tail to rewire); 0 (default) = view and select only |
| `contrast <0\|1>`, `trail <0\|1>`, `lrswitch <0\|1>` | message boxes `contrast 1`, `trail 1`, `lrswitch 1` in the init step (r3) | brighter dots and network; the scope as fading 1-px lines over 20 ms per voice instead of dots; the L/R switch at the scope view's bottom right (its view reads the L/R ring, so it needs the r3 buffer sizes, §5; `lrswitch 0` while L/R shows returns to the scope). Default 0 each: v0.1's look |
| `persist <frames>` | optional | ring frames read per redraw without `trail`, 8 … 2048 (rounded to a multiple of 8), default 640 (80 points per voice ≈ 27 ms, `engine-interface.md` §5.2); every other row of 8 is drawn (320 squares) |
| `fps <n>` | optional | frame rate, default 15 |
| `fm1..8 fr1..8 ar1..8 bd1..8 lvl1..8 <v>` | the twins' and Level dials' `prepend`s | footer units, network fallback when the DSP is off; `fr<k>` / `ar<k>` are also the values a rewiring drag starts from (a drag ignores its own parameter's echo until mouse-up) |
| `power <v>`, `alt <v>` | FM Curve, Read Curve | footer units; Read Curve is the curve the rewiring inverts |
| `macx <v>`, `macy <v>` | Macro X, Macro Y dials' `prepend` | the crosshair (ignored while the pad is being dragged) |
| `hover <0..8>`, `select <0..8>` | `tg_voices.js` outlet 2 (directly) | focus voice |
| `rolecolor …`, `dark <0\|1>`, `profile <0\|1>` | optional | §2 |
| `bang` | optional | read the buffers and redraw once |

### Outlets, messages out

| Outlet | Message | Route in the shell |
|---|---|---|
| 0 | `macx <v>`, `macy <v>` (0 … 0.7, 5 decimals) on pad drag, double-click (centre) and Center | `route macx macy` → the Macro X / Macro Y `live.dial`s (left inlet, float): the dials output and their `prepend`s reach gen~ and the display. Each drag event writes the parameters (as dragging the dial would) |
| 0 | rewiring: `fr<k> <v>` / `ar<k> <v>` (0 … 1, 7 decimals) during a tail drag, once per new value | the **reject (right) outlet of the same `route macx macy` → gen~'s left inlet** (as `tg_voices.js` outlet 0: no `live.*` in between, no undo entries) |
| 1 | `view <0\|1\|2>` when SCOPE / NET or the L/R switch is clicked; SCOPE returns to the scope mode last shown | `route view` → the plain int into the hidden Display View `live.tab` (not `set`: the tab must store the value, aliasing D45 pattern); its output comes back as `view <n>`, which the script takes without re-sending |
| 1 | rewiring: `fr<k> <v>` / `ar<k> <v>` at mouse-up, once, only if the value changed | the **reject outlet of the same `route view` → the write router after `tg_voices.js` outlet 1** (`route fm1 … sync8`): the twin `live.numbox` sets, outputs, its `prepend` re-sends to gen~ and both displays. One undo step (check 13 as for the bars) |
| 2 | `hover <0..8>`, `select <0..8>` (node hover / click in the network view; with rewiring also a tail hover / press, and `select 0` on a press on empty space) | **directly to `tg_voices.js` inlet 0** |
| 2 | rewiring: `fr<k> <v>` / `ar<k> <v>` during a tail drag (the same values as outlet 0) | the same cord to `tg_voices.js`: its bars on the Freq / Amp page follow the drag (the voices display takes these names as parameter values, §3) |

The two displays' outlet 2 → other's inlet 0 is a loop-free pair: a received `hover` / `select` (or a
parameter value) is never sent on.

Evidence: [code] `js/test/net.test.ts`; the message paths above (header click → `route view` → tab →
`prepend view`, the stored value 1 at load, `rewire 1`, a tail drag through both reject outlets, the
twin once at mouse-up) ran in standalone Max 9.2.1 with the mouse handlers called by message
[measured: `test/net/run_net.sh`, `build/tg/net/summary.txt`, 2026-12-01]. Real clicks in Live (r2c): the
header switches the view both ways, a node click selects, a freq-dot drag to node 7 and an amp-dot drag
to ∅ change only that voice's Freq Read / Amp Read (0.855, 1.00), the twin updates once at mouse-up,
one undo step, a click on empty space deselects [measured: Live harness 2026-12-01, `live-test-2026-12-01.md`
"Round 6" §6.5 (a), (b), `build/tg/live/16-r2/clicks-net/`]. Open: Display View across a Set reload
(check 20), Cmd-drag, the L/R switch in Live.

## 5. Buffers

Created by the shell: `buffer~ ---tgstate @samps 49 1`, `buffer~ ---tgscope @samps 2048 4` and
`gen~ @gen tg @tgstate ---tgstate @tgscope ---tgscope` (r3: 49 frames and 4 channels for the L/R ring;
`engine-interface.md` §1, §5). The scripts read with `Buffer.peek` only (never write). `tgstate` frames
0–7 oscillator, 8–15 table slots, 16–23 `frx`, 24–31 `arx`, 32–35 X/Y factors in the engine order Freq,
Amp, FM, Band (the scripts reorder them to the face's FM, Freq, Amp, Band), 36–43 reset counters, 44 ring
write index, 45 D, 46 BPM, 47 playing, 48 the L/R ring's write index (read by the scope only while L/R
shows). `tgscope` channels 0, 1 (gen~ indices; `peek` channels 1, 2) = f, a, frame n = voice n mod 8 + 1;
channels 2, 3 (`peek` 3, 4) = the output's L, R. With the DSP off (all factors 0) the scripts use factor 1
and the parameter values.

## 6. Painters: what each box must carry

All painters: `jspainterfile <file>`; Live's parameter attributes are read through `box.getattr`
(`_parameter_range`, `_parameter_type`, `_parameter_shortname`, `_parameter_unitstyle`,
`_parameter_units`, `_parameter_exponent`) and `box.getvalueof()`. A box is drawn inactive by `active 0`
or (r3) by `tricolor 0 1 1 1` (cyan, alpha 1; saved as `0 1 1 0`), which keeps it editable: the shell's
Reverb On and Sync On dimming (`shell.md`). `jspainterautomation 1` is set by the painters themselves
(Live's automation dots).

| Painter | Boxes | Required attributes / conventions |
|---|---|---|
| `tg_paint_dial.js` | `live.dial` | 48-px layout needs `showname 1`, `shownumber 1` (name from the Short Name, value from the unit style); the Level dials `appearance 1` (Tiny), `showname 0`, `shownumber 0` → ring only (any box below 32 px). **Damping's scripting name (`varname`) must be `damping`**: that dial alone draws its arc and needle in the theme accent (`gui.md` G15); all others use the dial accent |
| `tg_paint_tab.js` | `live.tab` | vertical: `multiline 1`, `num_lines_presentation` = item count (4 for Edit Channel, 3 for Edit Mode); Edit Mode's enum items must be exactly `Draw`, `Morph`, `Rand` (they select the pencil, fold and up/down-arrow icons, 10 × 11 px on whole pixels); other labels are drawn as text. The Edit Mode tab is 18 × 49 (three 16-px rows); the icons need at least 18 px of width |
| `tg_paint_number.js` | `live.numbox` | value text from type / unit style / enum (Value twins: Float, 2 decimals → unit style Float; Sync Length: enum `×8 ×4 ×2 ×1 ×½ ×¼ ×⅛`; AA: enum `AA Off`, `AA 2×`, `AA 4×`) |
| `tg_paint_toggle.js` | `live.text` | `text` / `texton` choose the drawing: a plain label (`Hard`, `DC`) = a pill, filled when on; `Power` = the power glyph (Sync On, Reverb On; on = the text tone, off = dimmer), 15 × 15; `Dice2` (Value row), `Dice3` (Level row), `Dice4` (Sync row) = a frameless 12 × 12 die with 2 / 3 / 4 square pips, boxes 18 × 15 at 340 105 / 126 / 148; `Reset` = the row reset glyph, 11 × 15 at 36 104 / 125 / 147; `~<text>` = a caption, the text alone in the label tone (with `ignoreclick 1`). Dice and resets are `mode 0` (button), `parameter_enable 0`; at rest 0.8 of the way from the panel tone to the text tone, pressed the text tone |
| `tg_paint_sync.js` | `live.menu` | enum of 22 items in the order of `engine-interface.md` §4: `1/32T 1/16T 1/8T 1/4T 1/2T 1/1T 1/32 1/16 1/8 1/4 1/2 1/1 2/1 4/1 1/32D 1/16D 1/8D 1/4D 1/2D 1/1D Off` and item 21 **`Man <note>`** with the voice's note (`Man C`, `Man C♯`, `Man D`, `Man D♯`, `Man E`, `Man F`, `Man F♯`, `Man G` for voices 1 … 8). The painter finds Man by the item's text (`Man ` + note), not by its index: the closed menu shows only the note, in the accent, without an outline (the outline is the flash alone). **`tricolor` saved as `[1, 0, 1, 0]`** (magenta, alpha 0 = no flash); the flash sets alpha 1 and back (§3 outlet 3) |

### 6.1 The sync flash (`gui.md` §4.3, check 14)

The painter lights the menu's outline in the theme accent while `tricolor` is `1 0 1 a` with a > 0,
with strength a; any other `tricolor` (a theme colour) never lights it. Setting the attribute from the
patch repaints the box [measured: Live harness 2026-12-01, `live-test-2026-12-01.md` §2.5 (v0.1, check 14)];
no parameter changes, so no undo entries.

### 6.2 The modulation ring (G126 in `../../automata/docs/evaluation-2026-12-02.md`)

While Live's LFO modulates a control in Modulate mode, the box's value (`box.getvalueof()`) is the modulated value
and a painter cannot ask Live for the base [measured: `testlog/fsm/2026-12-04.md` t24, local]. `tg_modbase.js`
observes the `value` of every painted `live.dial`, `live.numbox` (and `live.slider`) parameter through Live's API
and writes it, at most every 33 ms and only when it moved, into the box's **`bordercolor`** (`tricolor` on a
`live.slider`, which has no `bordercolor`) as `travel, 0.25, 0.75, 1` (`kit.ts` `carrierOf`; the travel 0 … 1 is
linear in Live's value, an exponent shapes only the shown value). Live's list (`this_device parameters`) names each
parameter by its **short** name, Device On first, then the visible parameters in code-unit order of the long name;
the script maps the list to the boxes by that order (`modbase_model.ts` `matchParameters`; a first build matched
`original_name` against the long name and missed every control whose short name differs, e.g. "1 AmpRd"
[measured: Live harness 2026-12-04, Hocket: 29 of 56 found]). Only that signature counts
(`travelOfCarrier`), so a theme or saved colour never moves a pointer. The painters draw pointer, arc and number
at that base; while `ismodulated` is not 0 (32 measured on Max 9.2.1), the dial draws the stretch of the ring
between the base and the box's value in Live's theme colour `live_modulation`. Under a Remote LFO Live's value
follows, so the whole control moves, as Live's own controls do. Before the script has carried a value the
painters draw the box's value as before. [measured offline: the preview scenes `tg-<theme>-mod`; in Live 12.4.16
on Max 9.2.1 under Live's LFO, Modulate and Remote: as described (user, 2026-12-04); Live's bundled Max 9.1.5: open]

## 7. Wiring summary (per display)

`tg.amxd`, face r5 (`scripts/bootstrap_shell.py`, checked by `scripts/check_shell.py`):

```
live.thisdevice ─► t b b ─(right)─► [buffers ---tgstate(            ─► tg_voices
                                 ├► [xyinside 1(                    ─► tg_voices
                                 ├► [buffers ---tgstate ---tgscope( ─► tg_scope
                                 └► [rewire 1( [contrast 1( [trail 1( [lrswitch 1( ─► tg_scope
                         └(left)──► bang into every live.* object a display draws (never a live.text)

<each parameter> ─► (* 0.01 | + 1.0) ─► prepend <name> ─┬─► gen~ (left inlet)
                                                       ├─► tg_voices   (fm*, fr*, ar*, bd*, lvl*, power, alt, sync*)
                                                       └─► tg_scope    (fm*, fr*, ar*, bd*, lvl*, power, alt, macx, macy)

Edit Channel tab ─► prepend channel ─► tg_voices
Edit Mode tab    ─► prepend editmode ─► tg_voices
Display View tab ─► prepend view    ─► tg_scope
Value die   ─► t b b ─(right)─► modifiers ─(Shift)─► i (cold) ;  ─(left)─► i ─► [dice 0 $1(  ─► tg_voices
Value reset ─► t b b ─(right)─► modifiers ─(Shift)─► i (cold) ;  ─(left)─► i ─► [reset 0 $1( ─► tg_voices
Level die ─► [dice 1(   Sync die ─► [dice 2(   Level reset ─► [reset 1(   Sync reset ─► [reset 2(   ─► tg_voices

tg_voices out0 ─► gen~ (left inlet)
tg_voices out1 ─► route fm1 … bd8 lvl1 … lvl8 sync1 … sync8 ─► the 32 Value twins, the 8 Level dials, the 8 Sync menus
tg_voices out2 ─► tg_scope
tg_voices out3 ─► route flash ─► route 1 … 8 ─► per k: [tricolor 1. 0. 1. $1( ─► Sync menu k
                            └► (reject) route dicesync ─► [active $1( ─► Sync die
tg_scope out0 ─► route macx macy ─► Macro X dial, Macro Y dial
                                └► (reject: fr<k> / ar<k> during a NET drag) gen~ (left inlet)
tg_scope out1 ─► route view ─► Display View live.tab (plain int)
                           └► (reject: fr<k> / ar<k> at the NET drag's mouse-up) the route after tg_voices out1
tg_scope out2 ─► tg_voices
```

(`* 0.01` scales Reverb Mix, `+ 1.0` maps Hard Sync to `xsyncfm` 1 / 2. `route view` on outlet 1 strips the
selector, so the hidden tab gets a plain int. The Sync menus are banged at load like the other drawn
values: the Sync die needs each voice's choice.)

## 8. Not covered here

MIDI note → `trg1..8` counters (A fires every voice; no Trig button since r2c), Reverb On → `rvon`, Sync
On → `syncon`, the dimming of the reverb and Sync Length, the Push banks and the info texts are shell logic
without scripts (`gui.md` §7, §8, §11; `shell.md`).
