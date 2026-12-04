# Face style guide

How the faces of this workbench's devices should look, why, and how good they have to be.

**This guide sets the target, not the status quo.** Every device here is before 1.0, and every face
can still get better. The built devices are references where they are good and candidates for
improvement where they fall short; where a device and this guide disagree, the device changes in its
next face review, unless it shows a better way, in which case the guide changes. Section 13 lists the
gap per device.

It was compiled on 2026-12-04 from Tangled Geometry, Hocket, aliasing and Automata 10 on `main`, from
FSM (branch `fsm`), from the Hocket concepts (branch `hocket-2`,
`devices/hocket/docs/concepts/family.md`) and from the face decisions in their docs.

| File | Holds |
|---|---|
| `docs/style/style-guide.md` | this guide: the bar, the rules, the reasons, the sources |
| `docs/style/tokens.json` | the measurable half: frame, registers, type, palette, roles, glyph constants, the faces and their deliberate deviations |
| `tools/check_face.py` | checks every `.amxd` face against the tokens (step 5b of `tools/check.sh`); its warnings are the gap to the target |
| `tools/style_page.py` | builds the visual guide `build/style/style-guide.html`: this text with every face drawn by its own painters, the grid, the palette and the components at 1x to 8x |

**Markers** as in `AGENTS.md`, plus **[proposal]**: a target rule proposed while compiling this guide
(2026-12-04). It is the target unless the user rejects it; the devices it touches are listed in
section 13. Questions that need the user first are in section 14.

## 1. The bar

Every device of this workbench is designed, not assembled. Its face is judged as a piece of design,
by a designer, before anyone listens to it.

- **An idea you can see.** Each face makes its device's idea visible at the first glance: the
  picture is the score, what sounds next is on screen, the hero control is obvious. A face that
  only lists parameters has not been designed yet.
- **Clarity over cleverness.** Someone new names what each element does within a minute. An
  experiment that cannot be read is not finished (the Hocket jury: several concepts were striking
  and not understandable).
- **Craft at the pixel.** Edges on the grid, text on whole-pixel baselines, glyphs sharp at 1x,
  tones chosen and measured, every state drawn.
- **One house, many characters.** All devices share one vocabulary (frame, type, palette, rows,
  dials, glyphs), so they sit together in a Live set; each has its own idea and may look like
  nothing else in the picture it draws.
- **Live's citizen.** Parameters stay automatable and mappable, Push banks are set, info texts are
  written, the theme is honoured. Design never costs the user Live's own tools.

## 2. Principles

1. **Live first.** Live's font (Ableton Sans Medium 9.5), Live's theme in dark and light, Live's
   4-px margins, the parameter conventions of the Production Guidelines
   (`reference/m4l-production-guidelines.md`).
2. **Hierarchy by place and tone.** One size, one weight; what matters stands where the eye starts
   and in the value tone, the rest is quiet (Automata design system §2.2, §2.6). Sections are named
   by place and by a word in the label tone, never by bold titles [proposal].
3. **One cue per signal.** A state is shown once: a sync flash is an outline, not an outline and a
   dot; a read head is never taller than its band (tg face round, 2026-11-30).
4. **One meaning per colour.** Faces are graphite; a colour is earned by a role and keeps it on the
   whole face (section 7). Voices are monochrome.
5. **No decoration.** No ornaments, no triangles, no frames that carry nothing, no title where a
   control can name itself (tg r2: the "Reverb" title became the Reverb On toggle).
6. **Everything on the grid.** Large "hero" controls are welcome, but they sit on the shared lines,
   never floating (tg G15, Damping).
7. **Words over icons, short over long.** A word says more than a glyph the font lacks; face words
   are short ("FM", "Surv"), the Long Name and the info text say the rest.
8. **Crisp at 1x.** Whole-pixel rects and baselines, 1-px strokes on pixel centres, glyph sizes that
   stay sharp (the 12-px die, the 10 x 11 icons, the 18-px cells).
9. **Every face text is painted.** Labels and captions are drawn by the device's painter on whole
   pixels, so they sit exactly on their row and dim with their group; Live's `live.comment` places
   its glyphs a pixel or two off and cannot dim [proposal; check 17].
10. **Draw before you specify.** Every face change is drawn at 1x, light and dark, with 2x crops for
    details, and judged as a picture before it goes into a decision list.
11. **Pictures are a requirement of their own.** No seed or edge artefacts; borders are deliberate
    (Automata 10, 2026-12-02).
12. **No meter where Live shows the level.** Live's title bar shows the output level (tg G42,
    Hocket); aliasing drops its meters in its face review.

## 3. One system, two registers

A face is built from one vocabulary on one quantum (4 px). It speaks in two registers and may
combine them; Automata 10 and FSM show that the combination is the house's strongest look.

| Register | What it is | Reference |
|---|---|---|
| **Instrument** | Panels on Live's surface, 48-px dials with name and value inside, 15-px boxed controls: LCD fields, pills, tabs | Tangled Geometry; the dial panels of Automata 10 |
| **Type** | Borderless rows on a 16-px module: label left, value right on the value edge, words instead of boxes, an inverted chip for "on", a 1-px line for hover | Automata 10's text column, FSM, Automata 10 T (`devices/automata/docs/design-system-radical.md`) |
| **Field** (what both stand beside) | A picture, a cell grid or a display: the device's own drawing, where experiment lives | Automata 10's picture, FSM's cells, tg's voices and scope, the Hocket concepts' paper |

The type register came from the radical design study of Automata 10 T and has moved into the
conventional faces (Automata 10's window and seed rows and its settings glyph, FSM's whole text
column). It is the better choice wherever a control is a value to read rather than a gesture to make:
settings, modes, numbers, verbs. Dials stay for what the player turns while listening. New faces use
either register or both, and their design doc states which (`tokens.json` `faces`).

<!-- figure: faces -->

## 4. Frame

| Item | Value | Source |
|---|---|---|
| Height | **169 px**, `openinpresentation 1`; everything inside 0 … 169 | Live's device height; `.claude/rules/max-patch.md` |
| Margin | **4 px** on all four sides; the right margin is `devicewidth` minus the rightmost edge. A field's 1-px frame may stand in the margin (Automata 10's picture at 3 3) | tg G42 |
| Gutter | 4 px between panels; a type column stands one module (16 px) beside its field, or 4 px when it shares the field's panel (FSM) | tg §1; family rule 1 |
| Panel | `panel_*`, 161 px high at y 4, rounded 4, no border, background layer, `bgcolor 0 0 0 0.07` (black at 7 % over Live's surface, so it follows the theme) | every instrument face [measured: `check_face.py`] |
| Width | the sum of the parts; a face grows to the right in signal order and the base face never moves (Automata design system §1.5) | |
| Pixels | every presentation rect on whole pixels | [measured: no face breaks it] |

## 5. Grid

### 5.1 Instrument register: two panel layouts

<!-- figure: grid-classical -->

A panel of 48-px dials takes one of two layouts. Both share the panel top 4, the **bottom line 147**
and the panel bottom 165.

| Line | Compact (Tangled Geometry) | Open (Automata 10) |
|---|---|---|
| dial row 1 | 6 | 10 |
| dial row 2 | 58 | 70 |
| glyph row | 112 (power glyphs) | — |
| label line | 128 (13-px captions, 15-px pills) | — |
| bottom line | 147 (15-px fields, menus, tabs) | 147 |

Compact suits panels with switches under the dials; open gives two dial rows air when only a bottom
line follows. A face uses one layout for all its dial panels [proposal].

- **Columns:** a tall dial is **52 px wide on a 54-px pitch**; a 112-px panel holds two dial columns
  (panel x + 4 and x + 58), a 58-px panel one (inset 4 left, 2 right) [proposal for every face; tg,
  Hocket and Automata 10 hold it].
- **Displays** sit 2 px inside their panel.
- **Rows of eight** (tg and Hocket): columns x = 48 + 36·k, 34 px wide.
- A deliberate offset is recorded with its reason (tokens `exceptions`): the dice 1 px lower on
  the rows' axis (G28).

### 5.2 Type register: the 16-px module

<!-- figure: grid-text -->

| Measure | Value | Source |
|---|---|---|
| Module | **16 px** = one row = a tenth of a 160-px picture | design system §1.1 |
| Quantum | 4 px = a quarter module = margin and gutter | design system §1.1 |
| Row | a **15-px control on the 16-px pitch** (1 px of air between hit zones), baseline 11, rows from y 4. Hocket's 16-px row boxes take 15 too [proposal] | Automata 10, FSM [measured: their `.amxd`]; design system §1.1 |
| Column | 7 modules (112 px) for a full column; narrower columns in whole quanta (FSM 85, Automata 10's window column 52) | design system §1.3 |
| Column edges | label left at 0, value right at the value edge (80 in a 112-px column), extra word left at value edge + 8, a pair of numbers right at 48 and 80 | design system §1.3 |
| Bigger type | only in multiples of the module, and only for a device's central word (Hocket's 32-px Form letters) | family rule 2, 11 |
| Groups | hang from the field's top edge or stand on its bottom edge; a gap of one quantum sets a group apart (FSM's Dice) | design system §0; FSM §2 |

### 5.3 Fields

| Field | Measure |
|---|---|
| Automata 10 picture | 160 x 160 cells at 4 4 with a 1-px frame outside (162 x 162 at 3 3) |
| FSM cells | 4 columns x 8 rows of **18-px squares, 2 px apart**, two 4 x 4 blocks with a 4-px block gap, on a black field in both themes |
| tg / Hocket displays | `v8ui` 2 px inside their panel, on the `disp` surface |
| Hocket concepts | a picture 160 px high at 4 4, or a surface as large as the face with painted rows on it |

A field's colours: a field whose colours are the subject keeps them in every theme (Automata 10's
picture, FSM's black field); a display of data follows the theme (`disp`, the Hocket paper).

## 6. Type

<!-- figure: type -->

- **Ableton Sans Medium 9.5 pt, everywhere. One size, one weight.** No bold [proposal; aliasing
  drops its bold titles]. The font files are in `/Applications/Max.app/Contents/Resources/C74/fonts/`.
- **Baselines on whole pixels:** `(h + 8) >> 1`: a 15-px box at 11, a 13-px box at 10.
- **Smaller sizes only inside painters and fields:** 9 pt in a 14-px box, 8 pt for quiet readouts
  inside a display (tg's "×1.12").
- **Words:** Title Case, one word where possible; up to 6 letters in full, longer words cut to 3–4
  letters at a syllable (Dir, Surv, Expo); verbs for actions (Store, Reseed), nouns for values.
- **Values:** Live's unit formats (`formatValue` in each kit), compacted when they do not fit,
  right-aligned on a value edge so they never jitter (tabular figures, 590/1000 em). Negative values
  take the **true minus "−"** in every register [proposal; the instrument kits print ASCII "-" today].
- **Glyphs the font lacks:** every arrow, ▶ ■ ● ✕, ∅ (drawn as a slashed circle), ≥. Present: × − ♯ ♭
  · … ‹ › ½ –. Directions are words (N NE E …).

## 7. Colour

### 7.1 The graphite palette

<!-- figure: palette -->

Every painter draws from one palette, dark or light, chosen from Live's `live_control_fg` at paint
time (`themePalette` in each kit), with the values of Live 12's Neutral Medium themes. Panels are
not in the palette (black at 7 %), so they follow any theme. Each device keeps its own kit
(`kit.ts`, `paint_kit.ts`, `paint_model.ts`); `check_face.py` compares every kit with the tokens
[measured: the four kits on `main` match, 2026-12-04].

**Rest tones are alpha, not mixes** [proposal]: a glyph at rest (die, reset, power off) is the text
tone at an alpha (0.8, 0.62, 0.45), as `dim()` already draws inactive controls. Mixing from the
palette's `panel` (`#424242`) misses the real dark panel (`#323232`, black at 7 % over the surface):
the off power glyph is 9 levels too light, and on other themes further off.

### 7.2 Roles

<!-- figure: roles -->

| Role | Dark / light | Meaning | Where |
|---|---|---|---|
| **steel blue** (`dialArc`) | `#8fb0c4` / `#2f5873` | **the value**: a dial's arc, the chosen cell, the selected direction | every dial; FSM's "chosen, waits"; Automata 10's Dir |
| **accent** | Live's `live_control_selection` (fallback `#ffad56` / `#c47800`) | **the player's hand**: what the player holds, selects or plays by hand right now, and at most one hero control per face | tg: the X/Y crosshair, a Man note, the focused voice, Damping's arc; Hocket concepts: "held by hand" |
| **orange** `#ff5a00` | the same in both themes | the accent on a field with fixed colours, where the theme's accent may not read | Automata 10's readout window |
| **modulation** | Live's `live_modulation` (fallback `#009aac` / `#008cad`) | the stretch of a ring under Live's modulation | every painted dial, number and slider (mod ring) |
| freq / amp | `#3cc6f0` / `#ff5c8a` (light `#1f78a0` / `#c43060`) | the two read heads | tg, Hocket displays |
| write | graphite `#e4e4e4` / `#1c1c1c` | aliasing's write side | aliasing |

**One warm colour, one meaning** [proposal]: warm (the accent, or orange on a fixed field) always
means the player's hand. A clock event is not the player's hand: tg's sync flash moves from the
accent to the text tone (section 14, Q1). "Late" or "out of plan" (Hocket concepts) is shown by
place or outline, not by orange.

### 7.3 States without colour

| State | How | Why |
|---|---|---|
| on, active | an **inverted chip**: the selection tone filled, text in `selFg` | Live's toggle idiom; FSM's active cell; "on or playing now, nothing else" (family rule 8) |
| inactive | the painter draws at 40 % / 45 % alpha; the shell sets `tricolor 0 1 1 1` | `active 0` would block the mouse; the cyan signature never comes from a theme (tg r3) |
| hover | a 1-px line under the value (type register); the accent at 12 % behind a column (fields) | design system §4.1; tg G18 |
| flash | `tricolor 1 0 1 <a>` on a painted menu | magenta signature, repaints the box (check 14) |
| modulation base | `bordercolor <travel> 0.25 0.75 1`, written by `<device>_modbase.js` | a painter only sees the modulated value (G126) |
| empty, stored, changed | FSM's cells: 1-px outline, grey, inverted with a hole | FSM §2 |

**Contrast minimums** against Live's surface, both themes: value ≥ 7 : 1, label ≥ 4.5 : 1,
inactive about 2.5 : 1 (readable, clearly off) [measured for Automata 10 T, design system §2.7; a
house rule since 2026-12-04, proposal].

## 8. Vocabulary

Every `live.*` control on a face is drawn by a `jspainterfile` of its device (ES5, built from
`js/src/<device>_paint_*.ts`) and calls `enableAutomationDots()`; none is left to Live's own drawing
[measured: `check_face.py`, rule `painter`]. Painters are per device: same-named runtime files in two
devices collide (`docs/research/notes/m4l-presets-names-steps-2026-11-29.md` §2).

<!-- figure: components -->

### 8.1 Instrument register

| Component | Object, size | Look | Source |
|---|---|---|---|
| Dial, tall | `live.dial` 52 x 48, `showname 1`, `shownumber 1` | short name (baseline 10), 270° ring r 12.5 at y 26, arc 2.5 px from 0 or from the centre (bipolar), needle 1.5 px to 0.71 r, value (baseline 47) | `tg_paint_dial.ts` |
| Dial, tiny | 25 x 23, no name, no value | 2-px arc and needle | tg Level |
| Number field | `live.numbox` 15 px | LCD field, radius 3, value centred | `tg_paint_number.ts` |
| Menu | `live.menu` 15 px | a field without arrow; flash = 1.5-px outline | `tg_paint_sync.ts` |
| Toggle | `live.text` 15 px | pill; off = outline, on = inverted chip | `tg_paint_toggle.ts` |
| Tab | `live.tab` 15 px per row | frame radius 4, the selected cell radius 3 one pixel inside; words or icons | `tg_paint_tab.ts` |
| Caption | `live.text` "~Text", `ignoreclick`, 13 or 15 px, with an `ubutton` of its size behind for the info text | label tone, dims with its group | tg r3 |
| Power, reset, die | `live.text` 15 x 15 / 13 x 15 / 18 x 15 | 9-px power ring, 7-px reset ring, 12-px die with 2 x 2-px pips | G24, G28, G29 |
| Icons | in a tab cell | pencil, fold, scatter (10 x 11) | G22, G24 |

### 8.2 Type register

| Component | Look | Where |
|---|---|---|
| Value row | label left (label tone), value right on the value edge (value tone); the whole row is one control | Automata 10, FSM |
| Two-state word | only the current state; a click flips it | Automata 10 T |
| Verb | a word in the value tone (Store, Reseed); flashes while pressed | FSM, Automata 10 |
| Latch | a word; on = inverted chip | Automata 10 Hold |
| Jack | a square beside a verb: a trigger input; its hit zone at least 13 px wide | Automata 10 |
| Settings glyph + surface | a sliders glyph (18 x 18 to 24 x 18 click area) opens a near-black surface in Live's display colours over the middle of the face; inverted while open | Automata 10, FSM |
| Name | the target's name in the label tone, beside the settings glyph | FSM |
| Form letters | capitals 32 px high, top right | Hocket concepts |

### 8.3 Shared

| Component | Look |
|---|---|
| Mod ring | under Live's modulation the pointer stays at the base; the stretch to the modulated value in Live's modulation colour |
| Cells | squares with states (empty outline, stored grey, active inverted, changed with a hole, chosen in steel blue) |
| Displays | `v8ui`, borderless, their own drawing at 10–15 fps from the engine (`devices/tg/docs/display-cost.md`) |
| Hit targets | **at least 13 px** in both directions for everything clickable; a small glyph gets a larger hit zone, never a larger glyph (family rule 12) [proposal for every face] |

<!-- figure: glyphs -->

## 9. Experiment

The house wants faces that go further than Live's own devices. Experiments are welcome where they
carry the device's idea, and they stay inside the frame.

- **Where:** the field (its graphic language: Lasso's lines, Riffle's brackets, FSM's cells), the
  hero gesture (drag a tail to rewire, hold a train), the layout around the device's idea, and one
  radical variant among the options of every new face.
- **Guardrails:** the one-minute test (someone new says what each element does; an empty state says
  in one sentence what to draw); what sounds next is visible; the contrast minimums; Live's parameter
  conventions; every gesture undoable in one step and with a way back to the default; the frame
  (169 px, the 4-px quantum, Ableton Sans) holds.
- **From experiment to vocabulary:** a component that works in one device is drawn once more in
  neutral form, named, and added to section 8 and `tokens.json`, as the type rows went from the
  Automata 10 T study into Automata 10 and FSM.

## 10. Layers and gestures

- **Box order is z-order:** the first box of a patcher is the frontmost. An overlay is listed right
  before the box it covers, or the box behind takes its clicks (tg G34; `max-patch.md`).
- **Info texts** on everything a user can point at; labels and captions get an `ubutton` of their
  size.
- **Parameterless controls** (dice, resets, the settings glyph) are `live.text` buttons with
  `parameter_enable 0`.
- **Gestures in fields** (`v8ui`): plain drag edits; Shift = a straight line or "all channels"; Cmd
  (Ctrl) = fine or continuous; double-click or Delete = default. `live.*` controls keep Live's own
  gestures; a `live.text` reports no double-click.
- **Writes:** during a drag a display sends to gen~ directly; at mouse-up each changed parameter is
  written once, so a gesture is one undo step [measured: tg check 13].
- **Shell rules that shape a face** stay in `max-patch.md`: info texts in all four attributes, every
  painter and display script in the device project (Freeze), `live.text` on mouse-up and `live.tab`
  `livemode 1` (Production Guidelines).

## 11. Making a face

1. Read this guide and the device's design doc; state the face's registers.
2. Draw at 1x, light and dark (2x crops for glyphs), with one radical variant for a new face. Show
   it before writing it down.
3. Ask Gemini before a face direction is fixed in a design doc (`.claude/rules/counterparts.md`).
4. Build through the device's shell generator or careful JSON edits (`max-patch.md`).
5. Run `tools/check.sh <device>`: step 5b runs `tools/check_face.py`. Errors fail; its warnings are
   the gap to this guide. A deliberate deviation goes into `tokens.json` `exceptions` with its
   reason; every other warning is fixed or raised with the user.
6. Review the face against the checklist below, then rebuild the visual guide
   (`python3 tools/style_page.py`).
7. When a device shows a better way than this guide, change the guide and `tokens.json` in the same
   commit.

**Review checklist** (every item drawn or measured, not assumed):

| # | Check |
|---|---|
| 1 | The idea is visible at the first glance; the hero is obvious, the rest is quiet |
| 2 | One-minute test passed; empty states say what to do |
| 3 | Every edge on the quantum, rows on shared lines; deliberate offsets recorded |
| 4 | One cue per signal, one meaning per colour, no ornament |
| 5 | Every state drawn: idle, hover, pressed, on, inactive, modulated, automated, empty |
| 6 | Contrast minimums in light and dark |
| 7 | Targets at least 13 px; hit zones do not overlap; overlays listed in front |
| 8 | Crisp at 1x; every face text painted |
| 9 | Words: Title Case, short face words, full Long Names, info texts |
| 10 | Live's citizen: automatable, mappable, Push banks, no meter |
| 11 | Uses the house vocabulary; a new component is added to section 8 |

## 12. Findings

<!-- figure: findings -->

`check_face.py --all` on 2026-12-04: **0 errors**; the warnings are the gap listed in section 13.

## 13. Gap to the target, by device

Proposals for each device's next face review; they move into the device's `TODO.md` once the user
has taken them.

| Device | To improve |
|---|---|
| **aliasing** (both faces) | tall dials to 52 px on the 54-px pitch (now 34, 42, 48, 51); no bold titles, sections named in the label tone; every label painted with an info `ubutton`; Rungler's lower panels 49 px high (they reach 1 px into the margin); one dial layout for all panels; drop the meters; the page area's settings as type rows; write and read told apart by place rather than colour (Q2); the matrix cells' hit zones to 13 px |
| **Tangled Geometry** | row labels (Osc, Table, Value, Level, Sync) painted instead of `live.comment`; the resets' hit zones 13 px wide; the sync flash in the text tone (Q1); the true minus; regenerate the README images (they show the 852-px face of before G42) |
| **Hocket** (`main`) | Run's bottom edge onto the bottom line; otherwise as tg (its face is replaced by the concepts, O4) |
| **Automata 10** | the jacks' hit zones to 13 px; the true minus; otherwise the reference of the combined face |
| **FSM** (branch `fsm`) | the black field inside the margin (now from 2 1) and a 4-px right margin (now 10), unless the bleed is intended (Q5) |
| **Hocket concepts** (branch `hocket-2`) | the one-minute test for each concept before it is built; rows as 15-px controls on the 16-px pitch; Riffle's right margin 4 (now 8); orange only for "held by hand" |
| **All kits** | rest tones as alpha (section 7.1); the true minus in `formatValue` |

## 14. Questions for the user

The proposals above stand unless rejected; these need a decision first.

- **Q1 Warm colour.** Warm = the player's hand (and one hero per face). That moves tg's sync flash
  (G6) from the accent to the text tone. Agreed?
- **Q2 aliasing's write side.** Write graphite and read steel blue (D39) tell the sides apart by
  colour; the guide's steel blue means "the value". Tell them apart by place and keep steel blue
  for every arc?
- **Q3 One kit.** Keep four hand-kept copies of the palette and glyph code (checked by
  `check_face.py`), or generate a tokens module from `tokens.json` into each device?
- **Q4 First face review.** aliasing (its review is already in its TODO) or tg (smaller, the
  reference of the instrument register)?
- **Q5 FSM's field.** Is the black field's bleed to 2 1 and the 10-px right margin intended?
