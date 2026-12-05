# Face style guide

How the faces of this workbench's devices should look, why, and how good they have to be.

**This guide sets the target, not the status quo.** Every device here is before 1.0, and every face
can still get better. The built devices are references where they are good and candidates for
improvement where they fall short; where a device and this guide disagree, the device changes in its
next face review, unless it shows a better way, in which case the guide changes. Section 13 lists the
gap per device.

It was compiled on 2026-12-04 from Tangled Geometry, Hocket, aliasing and Automata 10 on `main`, from
FSM (branch `fsm`), from the Hocket concepts (branch `hocket-2`,
`devices/hocket/docs/concepts/family.md`) and from the face decisions in their docs. Its open rules
were decided with the user on 2026-12-05 (section 14); the biggest change: faces are monochrome. A
fresh review the same day (`docs/reviews/`, local) tightened its claims and markers.

| File | Holds |
|---|---|
| `docs/style/style-guide.md` | this guide: the bar, the rules, the reasons, the sources |
| `docs/style/tokens.json` | the measurable half: frame, registers, type, palette, roles, contrast minimums, glyph constants, the faces and their deliberate deviations |
| `tools/check_face.py` | checks every `.amxd` face and the palette against the tokens (step 5b of `tools/check.sh`); its warnings are the gap to the target; `--contrast` prints the palette's ratios |
| `tools/style_page.py` | builds the visual guide `build/style/style-guide.html`: this text with every face drawn by its own painters, the grid, the palette and the components (Fit or 1× to 4×, pixel figures larger) |

**Markers** as in `AGENTS.md`, plus **[proposal]**: a target rule proposed while working on a face and
not yet decided by the user. It is the target unless the user rejects it; the devices it touches are
listed in section 13. Section 14 records the user's decisions. The bare ids in this file (Q1–Q14,
R1–R7, E1, F1, F19, F32, V1) are its own; other documents cite them as "style guide Q1" (tg and aliasing use
Q- and R-ids of their own).

**Sources on other branches:** the Hocket concepts (`devices/hocket/docs/concepts/family.md`, cited as
"family rule N") live on branch `hocket-2`, uncommitted; FSM's design (`devices/fsm/docs/fsm-design.md`,
cited as "FSM §N") on branch `fsm`. A reader of `main` cannot open them; the rules taken from them are
stated here in full.

## 1. The bar

Every device of this workbench is designed, not assembled. Its face is judged as a piece of design,
by a designer, before anyone listens to it.

- **An idea you can see.** Each face makes its device's idea visible at the first glance: the
  picture is the score, what sounds next is on screen, the hero control is obvious. A face that
  only lists parameters has not been designed yet.
- **Clarity over cleverness.** Someone new names what each element does within a minute. An
  experiment that cannot be read is not finished (the user's jury of the Hocket concepts, branch
  `hocket-2`: several were striking and not understandable).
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
2. **Hierarchy by place and tone.** One weight; what matters stands where the eye starts and in the
   value tone, the rest is quiet (Automata design system §2.2, §2.6). Sections are named by place and
   by a word in the label tone, never by bold titles (Q7).
3. **One cue per signal.** A state is shown once: a sync flash is an outline, not an outline and a
   dot; a read head is never taller than its band (tg face round, 2026-11-30).
4. **Monochrome; colour is a signal.** Faces are graphite: values, arcs and needles stand in the
   value tone. A colour appears only for the player's hand or the one hero of a face (the warm
   accent) and for Live's modulation, and keeps that one meaning on every face (section 7; Q1, Q2′,
   F32). Voices are monochrome.
5. **No decoration.** No ornaments, no decorative triangles (tg face round, 2026-11-30; arrowheads
   that show a direction are not decoration), no frames that carry nothing, no title where a control
   can name itself (tg r2: the "Reverb" title became the Reverb On toggle).
6. **On the grid, and off it on purpose.** Everything stands on the 4-px quantum and the shared
   lines, and every text shares an edge with its group (section 5.5); large "hero" controls are welcome, but they sit on the shared lines, never floating (tg G15,
   Damping). The grid serves the face: where a face reads better with a closer or wider distance, it
   may break a convention, deliberately and recorded (section 5.4; F19).
7. **Words over icons, short over long.** A word says more than a glyph the font lacks; face words
   are short ("FM", "Surv"), the Long Name and the info text say the rest.
8. **Crisp at 1x.** Whole-pixel rects and baselines, 1-px strokes on pixel centres, glyph sizes that
   stay sharp (the 12-px die, the 10 x 11 icons, the 18-px cells).
9. **Every face text is painted.** Labels and captions are drawn by the device's painter on whole
   pixels, so they sit exactly on their row and dim with their group (Q6). [hypothesis: Live's
   `live.comment` may place its glyphs a pixel off its box and cannot dim with a group; tg's check 17
   found its glyph rows legible but did not measure an offset.]
10. **Draw before you specify.** Every face change is drawn at 1x, light and dark, with 2x crops for
    details, and judged as a picture before it goes into a decision list.
11. **Pictures are a requirement of their own.** No seed or edge artefacts; borders are deliberate
    (Automata 10, 2026-12-02).
12. **No meter where Live shows the level.** Live's title bar shows the output level (tg G42,
    Hocket); aliasing drops its meters in its face review.

## 3. One system, two registers

A face is built from one vocabulary on one quantum (4 px). It speaks in two registers and may
combine them; Automata 10 combines them, and the user likes that combination (2026-12-04: the type
rows of the Automata 10 T study taken into the classical faces).

| Register | What it is | Reference |
|---|---|---|
| **Instrument** | Panels on Live's surface, 48-px dials with name and value inside, 15-px boxed controls: LCD fields, pills, tabs | Tangled Geometry; the dial panels of Automata 10 |
| **Type** | Borderless rows on a 16-px module: label left, value right on the value edge, words instead of boxes, an inverted chip for "on", a 1-px line under the row that has focus | Automata 10's text column, FSM, Automata 10 T (`devices/automata/docs/design-system-radical.md`) |
| **Field** (what both stand beside) | A picture, a cell grid or a display: the device's own drawing, where experiment lives | Automata 10's picture, FSM's cells, tg's voices and scope, the Hocket concepts' paper |

The type register came from the radical design study of Automata 10 T and has moved into the
conventional faces (Automata 10's window and seed rows and its settings glyph; FSM, a type column
beside its cell field). It is the better choice wherever a control is a value to read rather than a
gesture to make: settings, modes, numbers, verbs. Dials stay for what the player turns while
listening. New faces use either register or both, and their design doc states which (`tokens.json`
`faces`).

<!-- figure: faces -->

## 4. Frame

| Item | Value | Source |
|---|---|---|
| Height | **169 px**, `openinpresentation 1`; everything inside 0 … 169 | Live's device height; `.claude/rules/max-patch.md` |
| Margin | **4 px** on all four sides; the right margin is `devicewidth` minus the rightmost edge. A field's 1-px frame may stand in the margin (Automata 10's picture at 3 3) | tg G42 |
| Gutter | 4 px between panels. A type column stands one module (16 px) beside its field; a column that describes the field itself stands closer, in whole quanta (Automata 10: 12 px, its window rows; F19); 4 px when it shares the field's panel (FSM) | tg §1; family rule 1 (branch `hocket-2`); F19 |
| Panel | `panel_*`, rounded 4, no border, background layer, `bgcolor 0 0 0 0.07` (black at 7 % over Live's surface, so it follows the theme) [measured: `check_face.py` rule `panel`, every face on `main`]; target height 161 px at y 4 (aliasing's Rungler has lower panels 50 px high, section 13) | every instrument face |
| Width | the sum of the parts; a face grows to the right in signal order and the base face never moves (Automata design system §1.5) | |
| Pixels | every presentation rect on whole pixels | [measured: `check_face.py` rule `whole-pixel`, 0 errors in section 12's run] |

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
line follows. A face uses one layout for all its dial panels (Q11).

- **Columns:** a tall dial is **52 px wide on a 54-px pitch**; a 112-px panel holds two dial columns
  (panel x + 4 and x + 58), a 58-px panel one (inset 4 left, 2 right) (Q12, every face; tg, Hocket
  and Automata 10 hold the width [measured: `check_face.py` rule `dial-width`]; the pitch is not
  checked).
- **Displays** sit 2 px inside their panel.
- **Rows of eight** (tg and Hocket): columns x = 48 + 36·k, 34 px wide.

### 5.2 Type register: the 16-px module

<!-- figure: grid-text -->

| Measure | Value | Source |
|---|---|---|
| Module | **16 px** = one row = a tenth of a 160-px picture | design system §1.1 |
| Quantum | 4 px = a quarter module = margin and gutter | design system §1.1 |
| Row | a **15-px control on the 16-px pitch** (1 px of air between hit zones), baseline 11, rows from y 4. Hocket's 16-px row boxes take 15 too (Q13) | Automata 10 [measured: `check_face.py` rule `height`], FSM (branch `fsm`); design system §1.1 |
| Column | 7 modules (112 px) for a full column (design system §1.3); narrower columns in whole quanta (Automata 10's window column 52; FSM's 85 is a gap, section 13) | |
| Column edges | label left at 0, value right at the value edge (80 in a 112-px column), extra word left at value edge + 8, a pair of numbers right at 48 and 80 | design system §1.3 |
| Bigger type | only in multiples of the module, and only for a device's central word (Hocket's 32-px Form letters) | family rules 2, 11 (branch `hocket-2`) |
| Groups | hang from the field's top edge or stand on its bottom edge; a gap of one quantum sets a group apart (FSM's Dice) | design system §0; FSM §2 (branch `fsm`) |

### 5.3 Fields

| Field | Measure |
|---|---|
| Automata 10 picture | 160 x 160 cells at 4 4 with a 1-px frame outside (162 x 162 at 3 3) |
| FSM cells | 4 columns x 8 rows of **18-px squares, 2 px apart**, two 4 x 4 blocks with a 4-px block gap, on a black field in both themes |
| tg / Hocket displays | `v8ui` 2 px inside their panel, on the `disp` surface |
| Hocket concepts | a picture 160 px high at 4 4, or a surface as large as the face with painted rows on it |

A field's colours: a field whose colours are the subject keeps them in every theme (Automata 10's
picture, FSM's black field, Automata 10's settings LCD with its slate ground and amber values; R4,
R6); a display of data follows the theme (`disp`, the Hocket paper). Marks inside a display are
monochrome like the controls (R4″, which narrows R4 for them): tg's and Hocket's read heads stand in
the table band as full-height marks, freq light and amp dark, the same in both themes; in NET freq is
a solid and amp a dashed arrow, in the value tone.

### 5.4 Breaking the grid

The grid is a tool, not the goal; it does not have to be the same everywhere (user, 2026-12-05, F19).
A face may break a convention where the picture reads better for it, deliberately and recorded:

- **Closeness that shows belonging:** a distance between groups may differ from the convention in
  whole quanta when it tells what belongs together (Automata 10's text column stands 12 px beside
  the picture, not 16, because it describes the picture's read window).
- **Optical correction:** a glyph may sit 1–2 px off a line where it would look off on it (tg's dice
  1 px lower on the rows' axis, G28; a power glyph 2 px from its panel's edge, G37, G39).
- **The hero:** a large control may break the size of its neighbours, but stands on the shared lines.

What does not break: whole pixels, the frame (169 px, the 4-px margin), the shared lines and
baselines; the shared edges (section 5.5) and the 4-px quantum hold outside optical corrections. They are what lets the faces sit together
in a set and stay crisp at 1x. Every break goes into `tokens.json` `exceptions` with its reason and the
decision it comes from; `check_face.py` then reports it as excepted instead of as a warning.

### 5.5 Shared edges

Every text on a face shares its alignment edge with at least one other element of its group; a text
whose edge lines up with nothing floats, even when it sits on the 4-px grid (user, 2026-12-05, E1;
found in Corral, branch `hocket-2`).

- **The alignment edge:** the left edge of a left-aligned text, the right edge of a right-aligned one
  (a value on its value edge; the other edge moves with the value and its unit), the centre axis of a
  centred one (a dial's caption shares its centre with its dial). A text of several lines counts by
  its alignment edge.
- **Partners:** another text of the group (a title, a value column, a verb above or below it) or the
  structure: a column edge, a value edge, a panel's content edge (its inset, section 5.1), the box of a
  control or a field. A chain of texts reaches the structure somewhere: two texts that line up only
  with each other still float. The group is the panel or the column the text stands in; an edge in
  another group does not count.
- **Text in a box:** a framed control (a number field, a menu, a pill, a tab segment) holds the edge
  with its box, and its text is centred or padded inside. A word with an inverted chip (a verb, a
  latch) counts by its word; the chip's 4-px pad stays inside the column.
- **Not covered:** text that a field places by its data (a note on a lattice, a readout that follows
  a head) belongs to the field's drawing (section 5.3).
- **When an edge goes:** when a column loses the element that gave it its edge, its remaining words
  move to an edge that still holds (Corral, 2026-12-05: with the column title "Loops" gone, "Clear
  all loops" moved from x 508 to the sheet's right content edge, under "Close").
- **Checked:** not yet (root `TODO.md`, the checker's backlog). Box edges are compared exactly, since
  boxes stand on whole pixels; ink edges within 1 px once the painters are rendered, since a glyph's
  ink may hang up to 1 px over the advance by which Max and the painters align text.

## 6. Type

<!-- figure: type -->

- **Ableton Sans Medium, one weight.** No bold (Q7; aliasing drops its bold titles in its face
  review). Every word on a face is **9.5 pt**; the exceptions are named: 9 pt in a box under 15 px
  (number fields, toggles), 8 pt in a tab row under 13 px and for quiet readouts inside a display
  (tg's "×1.12"), and a device's central word in multiples of the module (section 5.2). The font files
  are in `/Applications/Max.app/Contents/Resources/C74/fonts/`; in Live the painters ask for the font
  by name [measured: tg's painted face text and the ♯ render legibly on the bundled Max 9.1.5, check
  17; that the font resolves by name there: [open], check 35].
- **Baselines on whole pixels:** `(h + 8) >> 1`: a 15-px box at 11, a 13-px box at 10.
- **Words:** Title Case, one word where possible; up to 6 letters in full, longer words cut to 3–4
  letters at a syllable (Dir, Surv, Expo) unless they fit their control (tg's "Damping" fits its
  dial); verbs for actions (Store, Reseed), nouns for values.
- **Values:** Live's unit formats (`formatValue` in each kit), compacted when they do not fit. In the
  type register they stand right-aligned on a value edge so they never jitter (tabular figures,
  590/1000 em); instrument fields centre them. Negative values take the **true minus "−"** in every
  register; a value that rounds to zero prints without a sign, and minus infinity is "−inf" (Q9; the
  instrument kits print ASCII "-" until their face review; "−" on the bundled Max: [open], check 35).
- **Glyphs the font lacks:** every arrow, ▶ ▲ ■ □ ● ○ ✕, ≥ ≈ [measured: the font's character map,
  Automata design system §2.1]; ∅ is drawn as a slashed circle [code: tg's displays]. Present: × − ♯ ♭
  · … ‹ › ½ % – [same source; ♯ also in Live, check 17]. Directions are words (N NE E …).

## 7. Colour

### 7.1 The graphite palette

<!-- figure: palette -->

Every painter draws from one palette, dark or light, chosen from Live's `live_control_fg` at paint
time (`themePalette` in tg's, Hocket's and Automata 10's kits, `themeIsDark` in aliasing's). Its
values are **mock-up values** for Live 12's Neutral Medium themes [hypothesis: Live's real surfaces
are `#363636` / `#a5a5a5`; other themes, Live's brightness setting and a theme switch while a device
is open: [open], check 36]. Panels are not in the palette (black at 7 %), so they follow any theme.
Each device keeps its own kit (`kit.ts`, `paint_kit.ts`, `paint_model.ts`); `check_face.py` compares
every kit with the tokens and lists the gap as `kit` warnings until each device's face review.

The palette is **monochrome** (Q2′): the value tone (`text`, dark `#d2d2d2`, light `#080808`) draws
values and a dial's arc and needle (`dialArc` = `text`); the dial's ring (`dialTrack`, `#5c5c5c` /
`#747474`) is quiet, so the arc stands at least 3 : 1 against it (R1). There is no hue in a control.

**Tones are dimmed by alpha, never mixed** (Q8): a glyph at rest (die, reset, power off) is the text
tone at an alpha (0.8, 0.62, 0.45), as `dim()` (`paint_max.ts`) already draws inactive controls; a
label is the label tone, not a mix toward the surface. Mixing from the palette's `panel` (`#424242`)
misses the dark panel (`#323232`, black at 7 % over the mock-up surface): the off power glyph comes out
`#838383` instead of `#7a7a7a` [code: computed from the tokens]. Automata 10's text column mixes its
label 30 % toward the surface, 3.6 : 1 instead of the label's 5.6 : 1 (section 13).

### 7.2 Roles

<!-- figure: roles -->

| Role | Dark / light | Meaning | Where |
|---|---|---|---|
| **value tone** (`text`, `dialArc`) | `#d2d2d2` / `#080808` | **the value**: numbers, a dial's arc and needle | every face |
| **accent** | Live's `live_control_selection` (fallback `#ffad56` / `#c47800`) | **the player's hand or the hero**: what the player holds, selects or plays by hand right now, and the one hero of a face, the thing that matters most | tg: the X/Y crosshair, a Man note, the focused voice, Damping's arc (the hero); FSM: the chosen cell that waits, a 2-px outline (R2); Hocket concepts: "held by hand" |
| **orange** `#ff5a00` | the same in both themes | the accent on a field with fixed colours, where the theme's accent may not read | Automata 10's read window on the picture, permanently: its hero, what sounds (F32) |
| **modulation** | Live's `live_modulation` (fallback `#009aac` / `#008cad`) | the stretch of a ring under Live's modulation | painted dials and sliders (mod ring) |
| read heads | freq `#f2f2f2`, amp `#0e0e0e`, the same in both themes | the two read heads in the table band, each the band's full height (R4″) | tg, Hocket displays |

**Monochrome** (Q2′): a colour appears only for the player's hand, the hero and Live's modulation;
that scarcity is what makes them readable at a glance. Steel blue is gone (it was "the value" on
every arc, aliasing's read side, Automata 10's chosen direction and FSM's chosen cell). Automata 10's
chosen direction takes `sel`, the inverted chip's tone (R3); aliasing tells write and read apart by
place only, its arcs, pills and matrix markers lose their role colours (D39 replaced). Data in a field
keeps its own colours (section 5.3).

**One warm colour, one meaning** (Q1, F32): outside fields with colours of their own (Automata 10's
amber LCD), warm (the accent, or orange on a fixed field) always means the player's hand or the one
hero of a face. A clock event is neither: tg's sync flash moves from the accent to the text tone (G6
changed). "Late" or "out of plan" (Hocket concepts) is shown by place or outline, not by orange. The
accent and the modulation colour are Live's theme colours; their fallbacks here are mock-up values.
With those fallbacks they stand under the 3 : 1 for marks in the light theme (accent 1.3 : 1 and
modulation 1.2 : 1 on the quiet ring; `check_face.py` warns): tg's face review draws the hero and a
modulated dial in light and decides (F1).

### 7.3 States without colour

| State | How | Why |
|---|---|---|
| on, active | an **inverted chip**: the selection tone filled, text in `selFg` | Live's toggle idiom; FSM's active cell; "on or playing now, nothing else" (family rule 8, branch `hocket-2`) |
| inactive | the painter draws at 40 % / 45 % alpha; the shell sets `tricolor 0 1 1 1` | `active 0` would block the mouse; the cyan signature never comes from a theme (tg r3). [open, check 35: `tricolor` is not in the refpages of `live.text` and `live.tab`; whether their inactive look works on Max 9.1.5 and 9.2.1] |
| selected (focus) | a 1-px line under the value while the row has focus (type register; the painter API reports no hover); the accent at 12 % behind a column (fields: hover, drawn by the `v8ui`) | Automata 10 (`automata_paint_row.ts`); tg G18 |
| flash | `tricolor 1 0 1 <a>` on a painted menu | magenta signature, repaints the box (check 14) |
| modulation base | `bordercolor <travel> 0.25 0.75 1`, on a `live.slider` `tricolor` (`kit.ts` `carrierAttr`), written by `<device>_modbase.js` | a painter only sees the modulated value (G126, `devices/automata/docs/evaluation-2026-12-02.md`) |
| empty, stored, changed | FSM's cells: 1-px outline, grey, inverted with a hole | FSM §2 (branch `fsm`) |

**One signal per attribute and box.** `tricolor` carries the inactive signature, the menu flash and
a slider's modulation base. A box takes one of them at a time: no painted menu that can flash is
drawn inactive, and no modulated slider is dimmed; a face that needs both moves one to another
attribute, decided in its face review [hypothesis: no face meets both today; tg's review checks its
Sync row].

**Contrast minimums** (Q14) against the surface and the panel, both themes: value ≥ 7 : 1, label
≥ 4.5 : 1, marks (a dial's arc, against the panel and against its ring) ≥ 3 : 1, inactive about
2.5 : 1 (readable, clearly off). `tokens.json` `contrast` holds them; `check_face.py` checks the
palette against them: a broken minimum for value, label or mark is an error, an inactive tone outside
2.0–3.0 a warning, and the theme colours' fallbacks are warned about. [measured: `check_face.py
--contrast`, 2026-12-05, against the mock-up surfaces: value 8.0 / 8.5 dark, 8.1 / 7.1 light
(surface / panel); label 5.6 / 5.9 dark, 6.1 / 5.3 light; arc on its ring 4.4 dark, 4.3 light;
inactive 2.5 to 2.7.]

## 8. Vocabulary

Every `live.*` control on a face is drawn by a `jspainterfile` of its device, none is left to Live's
own drawing [measured: `check_face.py` rule `painter`, for `live.dial`, `live.numbox`, `live.menu`,
`live.tab`, `live.text`, `live.slider`]. The painters are built as ES5 from
`js/src/<device>_paint_*.ts` and call `enableAutomationDots()` [code: the build's ES5 target; every
painter but `automata_paint_settings.ts`, a gap in section 13]. On the bundled Max 9.1.5 the
automation dot and the mod ring rest on Max 9.2 attributes (`jspainterautomation`, `ismodulated`):
[open], check 35. Painters are per device: same-named runtime files in two devices can collide while
the devices are unfrozen [hypothesis: the search path finds one copy first; the settling test is
open, `docs/research/notes/m4l-presets-names-steps-2026-11-29.md` §2, O5].

<!-- figure: components -->

### 8.1 Instrument register

| Component | Object, size | Look | Source |
|---|---|---|---|
| Dial, tall | `live.dial` 52 x 48, `showname 1`, `shownumber 1` | short name (baseline 10), 270° ring r 12.5 at y 26 in `dialTrack`, arc 2.5 px in the value tone from the minimum or, bipolar, from the value 0, needle 1.5 px to 0.71 r, value (baseline 47); the hero dial draws its arc in the accent | `tg_paint_dial.ts` |
| Dial, tiny | 25 x 23, no name, no value | 2-px arc, 1.3-px needle | tg Level |
| Number field | `live.numbox` 15 px | LCD field, radius 3, value centred | `tg_paint_number.ts` |
| Menu | `live.menu` 15 px | a field without arrow; flash = 1.5-px outline | `tg_paint_sync.ts` |
| Toggle | `live.text` 15 px | pill; off = outline, on = inverted chip | `tg_paint_toggle.ts` |
| Tab | `live.tab` 15 px per row | frame radius 4, the selected cell radius 3 one pixel inside; words or icons | `tg_paint_tab.ts` |
| Caption | `live.text` "~Text", `ignoreclick`, 13 or 15 px, with an `ubutton` of its size in front of it for the info text | label tone, dims with its group, baseline by its height | tg r3; `.claude/rules/max-patch.md` |
| Power, reset, die | `live.text` 15 x 15 / 13 x 15 (target, Q10; tg today 11 x 15) / 18 x 15 | 9-px power ring, 7-px reset ring, 12-px die with 2 x 2-px pips | G24, G28, G29 |
| Icons | in a tab cell | pencil, fold, scatter (10 x 11) | G22, G24 |

### 8.2 Type register

| Component | Look | Where |
|---|---|---|
| Value row | label left (label tone), value right on the value edge (value tone); the whole row is one control | Automata 10, FSM |
| Two-state word | only the current state; a click flips it | Automata 10 T |
| Verb | a word in the value tone (Store, Reseed); flashes while pressed; clickable only on its chip (below) | FSM, Automata 10 |
| Latch | a word; on = inverted chip; clickable only on its chip | Automata 10 Hold |

**A word is clickable only on its chip** (V1): the hit zone of a verb or a latch is the chip it inverts
into, the word plus 4 px on each side and at least 13 px wide, never the whole row; a click beside the
word does nothing, so a word like Clear is not hit by accident. A value row stays one control over the
whole row, since a drag is less easily set off than a click.
| Jack | a square beside a verb: a trigger input; its hit zone at least 13 px wide | Automata 10 |
| Settings glyph + surface | a sliders glyph (18 x 18 to 24 x 18 click area) opens a near-black surface in fixed LCD colours (slate ground, amber values; R6) over the middle of the face; inverted while open | Automata 10, FSM |
| Name | the target's name in the label tone, beside the settings glyph | FSM |
| Form letters | capitals 32 px high, top right | Hocket concepts |

### 8.3 Shared

| Component | Look |
|---|---|
| Mod ring | under Live's modulation a dial's or slider's pointer stays at the base, the stretch to the modulated value in Live's modulation colour; a number field shows the base value, no stretch. Until the base has arrived (first load, a control the modbase script does not match) the pointer follows the modulated value and no ring shows [code: `tg_paint_dial.ts`, `tg_modbase.ts`; first load: [open], check 37] |
| Cells | squares with states (empty outline, stored grey, active inverted, changed with a hole, chosen: a 2-px outline in the accent, R2) |
| Displays | `v8ui`, borderless, their own drawing at 10–15 fps from the engine (`devices/tg/docs/display-cost.md`, measured in standalone Max; the cost in Live and with several instances is open there); aliasing's display at 30 fps is a gap (section 13) |
| Hit targets | **at least 13 px** in both directions for everything clickable; a small glyph gets a larger hit zone, never a larger glyph (family rule 12, branch `hocket-2`; Q10, every face) |

<!-- figure: glyphs -->

## 9. Experiment

The house wants faces that go further than Live's own devices. Experiments are welcome where they
carry the device's idea, and they stay inside the frame.

- **Where:** the field (its graphic language: Lasso's lines, Riffle's brackets, FSM's cells), the
  hero gesture (drag a tail to rewire, hold a train), the layout around the device's idea, and one
  radical variant among the options of every new face (user, 2026-12-02; `.claude/rules/face.md`).
- **Guardrails:** the one-minute test (someone new says what each element does) and what sounds next
  is visible (section 1); the contrast minimums; Live's parameter conventions; the frame (169 px, the
  4-px quantum, Ableton Sans) holds. [proposal: an empty state says in one sentence what to draw;
  every gesture is undoable in one step and has a way back to the default.]
- **From experiment to vocabulary:** a component that works in one device is drawn once more in
  neutral form, named, and added to section 8 and `tokens.json`, as the type rows went from the
  Automata 10 T study into Automata 10 and FSM.

## 10. Layers and gestures

- **Box order is z-order:** the first box of a patcher is the frontmost. An overlay is listed right
  before the box it covers, or the box behind takes its clicks (tg G34; `max-patch.md`).
- **Info texts** on everything a user can point at; labels and captions get an `ubutton` of their
  size in front of them (`max-patch.md`).
- **Parameterless controls** (dice, resets, the settings glyph) are `live.text` buttons with
  `parameter_enable 0`.
- **Gestures in fields** (`v8ui`): plain drag edits; Cmd (Ctrl) = fine; double-click = default; Shift
  = all channels where a field has several (tg G40) [proposal: Shift-drag = a straight line, as tg's
  bar editor]. No Delete gesture [hypothesis: Live takes the key for itself and may delete the
  device]. `live.*` controls keep Live's own gestures; a `live.text` reports no double-click
  (`devices/tg/docs/gui.md` §5).
- **Writes:** during a drag a display sends to gen~ directly; at mouse-up each changed parameter is
  written once, so a gesture is one undo step [measured: check 13, root `TODO.md`, for a one-bar
  drag, a NET rewiring drag and a dice roll, on the standalone Max 9.2.1; drags that change many
  parameters, drags over automation, aborted drags and the bundled Max: [open], checks 13 and 37].
- **Shell rules that shape a face:** info texts in all four attributes and every painter and display
  script in the device project (Freeze) are in `max-patch.md`; `live.text` toggles on mouse-up and
  `live.tab` in Live mode are in the Production Guidelines (`reference/m4l-production-guidelines.md`
  checklist).

## 11. Making a face

1. Read this guide and the device's design doc; state the face's registers.
2. Draw at 1x, light and dark (2x crops for glyphs), with one radical variant for a new face. Show
   it before writing it down.
3. Ask Gemini before a face direction is fixed in a design doc (`.claude/rules/counterparts.md`).
4. Build through the device's shell generator or careful JSON edits (`max-patch.md`).
5. Run `tools/check.sh <device>`: step 5b runs `tools/check_face.py`. Errors fail; its warnings are
   the gap to this guide. A deliberate deviation (section 5.4) goes into `tokens.json` `exceptions`
   with its reason and the decision it comes from; every other warning is fixed or raised with the
   user.
6. Review the face against the checklist below, then rebuild the visual guide
   (`python3 tools/style_page.py`; local only: it embeds Ableton's fonts, `--no-font` for a copy that
   leaves the machine).
7. When a device shows a better way than this guide, change the guide and `tokens.json` in the same
   commit.

**Review checklist** (every item drawn or measured, not assumed):

| # | Check |
|---|---|
| 1 | The idea is visible at the first glance; the hero is obvious, the rest is quiet |
| 2 | One-minute test passed; empty states say what to do |
| 3 | Every edge on the quantum, rows on shared lines, every text on a shared edge (section 5.5); deliberate breaks recorded (section 5.4) |
| 4 | One cue per signal; monochrome: warm only for the hand and the one hero, Live's modulation colour for the mod ring, fields with colours of their own; no ornament |
| 5 | Every state drawn: idle, hover (fields), focus, pressed, on, inactive, modulated, automated, empty |
| 6 | Contrast minimums in light and dark |
| 7 | Targets at least 13 px; hit zones do not overlap; overlays listed in front |
| 8 | Crisp at 1x; every face text painted |
| 9 | Words: Title Case, short face words, full Long Names, info texts |
| 10 | Live's citizen: automatable, mappable, Push banks, no meter |
| 11 | Uses the house vocabulary; a new component is added to section 8 |

## 12. Findings

<!-- figure: findings -->

`check_face.py --all` on 2026-12-05: **0 errors**; its warnings are the faces' gap listed in section 13,
the `kit` warnings (the kits still hold the palette of 2026-12-04: steel blue arcs, the old ring and
light value tone, the coloured read heads, aliasing's write and read keys) and the theme colours'
fallbacks under 3 : 1 (F1). The palette meets the contrast minimums.

## 13. Gap to the target, by device

The work for each device's next face review (tg first, Q4). The devices on `main` carry these items in
their `TODO.md` since 2026-12-05 (R5); FSM and the Hocket concepts take theirs into their branches
when that work resumes.

| Device | To improve |
|---|---|
| **All kits** | the monochrome palette: `dialArc` = the value tone, the quiet ring, light value tone `#080808` (section 7.1); tones dimmed by alpha, never mixed; the true minus in `formatValue` with the zero and "−inf" cases (Q9); from the first review on, the palette comes from a module generated from `tokens.json` (Q3) |
| **Tangled Geometry** (first) | the monochrome kit; the sync flash in the text tone (Q1, G6 changed); the hero arc and a modulated dial drawn in light against the quiet ring, and decided (F1); the read heads light and dark at full band height, and in the review: the band's brightness range (a dark mark vanishes on an empty cell, a light one on a full cell; about 30–60 % keeps both at 2 : 1, about 37–55 % at Q14's 3 : 1) and how a parked head looks, now that tone no longer dims the heads (the focused voice: 2 px wide, as today) (R4″); whether a Sync menu can flash while inactive (section 7.3); row labels (Osc, Table, Value, Level, Sync) painted instead of `live.comment`; captions at the baseline of their height (13 px: 10, today 11); the resets' hit zones 13 px wide; the true minus; regenerate the README images (they show the 852-px face of before G42) |
| **aliasing** (both faces) | the monochrome kit: write and read told apart by place only, arcs, pills and the matrix's role markers without role colours (D39 replaced, Q2′); tall dials to 52 px on the 54-px pitch (now 34, 42, 48, 51); no bold titles, sections named in the label tone; every label painted with an info `ubutton`; Rungler's lower panels 49 px high (now 50, they reach 1 px into the margin); one dial layout for all panels; drop the meters; the page area's settings as type rows; the matrix cells' hit zones to 13 px; the display at 10–15 fps (now 30) |
| **Hocket** (`main`) | as tg (kit, read heads, painted labels, captions' baseline); Run's bottom edge onto the bottom line (its face is replaced by the concepts, O4) |
| **Automata 10** | the monochrome kit; the text column's label and "off" tones by alpha, not mixed (now 3.6 : 1 and 2.1 : 1 dark, 3.5 : 1 and 1.9 : 1 light; section 7.1); Dir's chosen direction in `sel` (R3); `automata_paint_settings.ts` calls `enableAutomationDots()`; the jacks' hit zones to 13 px; Hold and Step clickable only on their chip (now 38-px boxes, V1); the true minus; the 12-px gutter of the text column stays (F19, recorded as an exception) |
| **FSM** (branch `fsm`) | Store, Clear and Dice clickable only on their chip, the width computed from the word by the shell generator (now the whole 89-px row, V1); the chosen cell as a 2-px outline in the accent (R2); the black field stays as the cells' mat in the margin, made symmetric (now 2 left, 1 top and bottom) and recorded as an exception (Q5); a 4-px right margin, devicewidth 183 (now 10, 189); the text column in whole quanta (now 85: 84 or 88) |
| **Hocket concepts** (branch `hocket-2`) | the one-minute test for each concept before it is built; rows as 15-px controls on the 16-px pitch (Q13); Riffle's right margin 4 (now 8); orange only for "held by hand"; monochrome read heads |

## 14. Decisions

Grilling round with the user on 2026-12-04 and 2026-12-05, and the user's answers to the fresh review
of 2026-12-05 (F-ids, `docs/reviews/2026-12-05-style-guide.md`, local). The numbers are cited by the
rules above. Where the user's own words shaped a decision, they are quoted; the others were accepted
as recommended ("alle ja").

| # | Decision | Basis |
|---|---|---|
| Q1 | Warm = the player's hand, plus at most one hero per face. tg's sync flash is a clock event: it moves from the accent to the text tone (tg G6 changed) | accepted as recommended |
| Q2′ | Faces are monochrome: steel blue goes; arcs and needles in the value tone; colour only for the hand and the hero (accent) and Live's modulation (mod ring). aliasing tells write and read apart by place only (D39 replaced). Replaces Q2 (steel blue = the value), which was drawn and dropped | user: "monochromatisch (und damit graphit) [sollte] eher das default sein … das stahlblau würde ich eher raus nehmen" |
| R1 | The dial's ring is quiet: `dialTrack` `#5c5c5c` / `#747474`, 2.5 px like the arc (variant B of four drawn) | accepted as recommended |
| R2 | FSM's chosen cell that waits: a 2-px outline in the accent (the choice comes from the hand) | accepted as recommended |
| R3 | Automata 10's chosen direction (Dir): `sel`, the inverted chip's tone | accepted as recommended |
| R4, R6 | Data in a field keeps its colours: Automata 10's picture palettes and its settings LCD (slate ground, amber values) | accepted as recommended |
| R4″ | tg's and Hocket's read heads are monochrome (narrows R4): full-height marks in the table band, freq light `#f2f2f2`, amp dark `#0e0e0e`, the same in both themes; in NET freq solid, amp dashed. R4′ (a band split into 3 + 2 px, both in the value tone) was drawn and dropped. The band's brightness range and the parked head are drawn in tg's face review | user, on the coloured heads: "das stahlblau … sieht zu andersartig aus und ist zu aufdringlich"; on R4′: "mache beide durchgezogen aber einen von beiden hell und den andern dunkel" |
| Q3 | One kit: a tokens module generated from `tokens.json` into each device, built when the first face review starts | accepted as recommended |
| Q4 | tg's face review comes first, aliasing's after it | accepted as recommended |
| Q5 | FSM's black field in the margin is intended, as the cells' mat (like Automata 10's frame); it is made symmetric and recorded as an exception; the right margin becomes 4 px | accepted as recommended |
| Q6 | Every face text is painted; no `live.comment` on a face | accepted as recommended |
| Q7 | One weight: no bold; sections are named by place and a word in the label tone | accepted as recommended |
| Q8 | Rest tones of glyphs are the text tone at an alpha, not mixes | accepted as recommended |
| Q9 | The true minus "−" in every register | accepted as recommended |
| Q10 | Hit targets at least 13 px in both directions, every face | accepted as recommended |
| Q11 | Two dial layouts (compact 6 / 58, open 10 / 70); one per face | accepted as recommended |
| Q12 | Tall dials 52 px wide on the 54-px pitch, every face | accepted as recommended |
| Q13 | Type rows: 15-px controls on the 16-px pitch | accepted as recommended |
| Q14 | Contrast minimums as a house rule: value ≥ 7 : 1, label ≥ 4.5 : 1, marks ≥ 3 : 1, inactive about 2.5 : 1; the light value tone becomes `#080808` for it | accepted as recommended |
| R5 | Section 13 goes into the devices' `TODO.md` as their face-review items; the kit generator and the checker backlog into the root `TODO.md` | accepted as recommended |
| R7 | The guide, the tokens and the checker set the target now; the devices' kits, painters and displays follow in their face reviews, and `check_face.py` reports the gap as warnings until then | accepted as recommended |
| E1 | Shared edges: every text shares its alignment edge (left, right or centre) with another element of its group, and its chain reaches the face's structure; a framed control holds the edge with its box; text a field places by its data is not covered; checked on boxes exactly, on ink within 1 px (section 5.5) | user: "ja, trag es ein" on the rule found in Corral (branch `hocket-2`), with Claude's amendments and Gemini's cross-check |
| F1 | The accent and the modulation colour under 3 : 1 against the quiet ring in light: drawn and decided in tg's face review | user: "im tg-review" |
| F19 | Automata 10's text column keeps its 12-px distance to the picture; the gutter rule allows a column that describes its field to stand closer, in whole quanta; the grid may break where the face reads better (section 5.4) | user: "rein visuell gefällt mir das etwas enger anliegend besser"; "das nicht immer gleich sein muss und auch mal brechen darf" |
| F32 | Warm means the hand or the one hero; Automata 10's read window stays permanently orange, as its hero | user: "f32 bleibt dauerhaft orange" |
| V1 | A verb or latch is clickable only on its chip (the word plus 4 px each side, at least 13 px), never the whole row; value rows stay draggable over the row. FSM's Store, Clear and Dice change when the work on branch `fsm-tg` resumes | user, on FSM's full-width words: "so klickt man zu schnell ausversehen, was besonders bei clear natürlich doof ist"; accepted as drawn |
