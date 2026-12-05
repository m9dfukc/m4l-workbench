# Corral: the face (v0.1)

The face of Corral (`corral.amxd`) as built in version 0.1 (2026-12-05). It is layout A of the prototype, decided with the user in
`devices/hocket/docs/concepts/corral-face.md` (decision register U3 to U32, O30, C7 to C22); this file records how the device
carries it and where it departs from the style guide (`docs/style/style-guide.md`). `scripts/check_shell.py` holds every rect
below as its expectations; where this file and the checker disagree, the checker is the built truth. Once the user edits the shell
in Max, the unfrozen `.amxd` is the source of truth and this file is updated from it.

Evidence: everything here is **[code]** (built by the generator, checked by `check_shell.py`, `tools/check_face.py` and the Node
tests) unless marked; **[open]** items are checks in `../TODO.md`.

## 1. Frame and register

| Item | Value |
|---|---|
| Size | 716 x 169 (U29: the column 12 px beside the paper, right margin 4) |
| Register | type (style guide): borderless rows on the 16-px module, one type size, Ableton Sans Medium 9.5 (C21) |
| Surface | one `v8ui` (`corral_face.js`) over the whole device; Live draws the device background |
| Palette | `js/src/theme_model.ts` `palette(dark)`, the tokens' values (checked by `check_face.py`); accent = Live's `live_control_selection` at runtime, for the player's hand only (Hold, a note moved by hand, held keys; C20) |
| Settings sheet | Live's display colours, the same in both themes (tokens `surfaces`, as Automata 10's settings) |
| Form | four places at all times (U33): a loop's number, or an empty place as a quiet block (light `slot`, dark `panel`), 1 px apart |

## 2. What is drawn, what is a box

The v8ui draws everything (the prototype's `sheet_model.ts`). Every Live parameter also has a `live.*` box on the cell drawn for it,
see-through (painter `corral_paint_glass.js`: no drawing, only Live's automation dots), so that Live's automation, mapping, Push
and Info View work on it (build notes B7).

| Box | Class | Rect | Clicks |
|---|---|---|---|
| Play | `live.text` (In turn / Together) | 600, 52, 48, 15 | the box |
| One Voice | `live.text` | 664, 52, 48, 15 | the box |
| Hold | `live.numbox` (Off, 1 to 4) | 600, 68, 112, 15 | through to the face (`ignoreclick`) |
| Speed | `live.numbox` | 600, 84, 112, 15 | the box |
| High, Mid, Low Voice | `live.text` | 600, y, 20, 15 | the box |
| High, Mid, Low Octave | `live.numbox` | 620, y, 24, 15 | the box (the face draws the note, U32) |
| High, Mid, Low Rate | `live.numbox` | 648, y, 28, 15 | the box |
| High, Mid, Low Length | `live.numbox` | 680, y, 32, 15 | the box |
| Swing, Turn | `live.numbox`, `live.text` | 408, 20 / 36, 76, 15 | hidden; shown while the settings are open |
| `shut` | `ubutton` | 588, 0, 128, 169 | hidden; shown while the settings are open: a press closes them (U26) |

y = 116 (High), 132 (Mid), 148 (Low). Boxes are 15 px high on the 16-px pitch. The face's own zones are 16 px high and in places a
few px wider than the box (Play 36 vs 48, Voice 24 vs 20); the box decides where a click lands [open: 98].

Notes, Round, Keys, Out, Group and Accent are stored-only `live.numbox` boxes outside the presentation; the face draws and sets
them in the settings sheet.

## 3. Departures from the guide

| What | Why | Where recorded |
|---|---|---|
| The column stands 12 px beside the paper, not one module (gutter) | the voice table's rows are the heads of the lanes beside them (U29) | `tokens.json` exception `corral/*`, rule gutter |
| One v8ui under see-through boxes, instead of the guide's drawn `live.*` controls | the prototype's drawing stays one piece; values, notes and the sheet are drawn by one script (B7; Q3 planned two v8ui) | build notes B7 |
| Empty Form places in the dark theme take the `panel` tone, not `slot` | the dark `slot` value (#393939) is 1.04 : 1 on the device background and does not show (U33) | `corral-face.md` U33; a [proposal] for the guide's `slot` role |
| Hover line and the face's Info text do not appear where a box lies in front | the box takes the mouse [hypothesis] | build notes B8, check 98 |

## 4. Open in Live

Sharpness at 1x and 2x and zoom, the glyphs ×¼, ×1½, ♭ and ♯ in Ableton Sans (97); the boxes' clicks, double-clicks and
automation dots (98); the settings sheet with its two boxes and the overlay (99); the Info View (100); processor load (101).
