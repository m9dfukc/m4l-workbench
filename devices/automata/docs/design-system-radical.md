# Automata Ten — a design system for the radical face (design study r2, 2026-12-02)

The user on r1's radical faces B1–B3 (`evaluation-2026-12-02.md`, V4): the picture + text face is not
discarded, but it "needs a good grid, good typography and one consistent design system". So this study
does not add variants. It **defines the system** (grid, type, colour, components, interaction, rules) and
then draws **one face** of the first sketch with it.

**Status: everything here is [code]** (drawn by a generator, not built, not loaded in Max or Live), unless
marked otherwise. Markers as in `AGENTS.md`. The conventional face A stays the first sketch's face (V4);
this is a parallel study (G11).

Binding inputs: V1 (the picture is square), V2 (no grey levels in the picture), V3 and G2 (three palettes;
blue/black/white is the default with a ring of held alive cells; black/white and blue/white get a 1-px
device line instead), V6 (a Tonemata-like mapping is allowed on this face only), G1 (160 × 160 cells at
1 px), G7 (exposure shows only on the window's frame), U12 (visual quality is a requirement).

## Files (local, gitignored)

All under `build/automata/design/r2-radical/`:

| File | What |
|---|---|
| `make_r2.py` | the generator; from the repo root: `UV_CACHE_DIR=.uv-cache uv run --project tools python build/automata/design/r2-radical/make_r2.py` (about 5 s). It holds every token of this document as a constant and **asserts the grid** (§10.1) |
| `field_fixA2_jit27_NW6_g600.npy` | the picture's field, cached: round 3b's framed field (`scripts/proto/round3b.py`, imported read-only): a ring of 2 held alive cells (`fixA2`), jittered lattice 27, rule NW6, generation 600, 160 × 160 |
| `png/sheet-*-{1x,2x}-{light,dark}.png` | the specimen sheets: grid, type, colour, components (two sheets), widths |
| `png/face-{bbw,bw,blue}-{light,dark}.png` | the face at 1×, three palettes × two themes; `face-bbw-crop-2x-*` a true 2× render |
| `png/state-*-{light,dark}.png` | the face in other states (value dragged, window dragged, exposure growing, Hold + Free + Size, settings open), with 2× crops |
| `png/alt-hinge-*.png` | the one alternative layout (§9.2) |
| `manifest.json` | the ordered list for the chat (German titles and captions) |

"2×" files are **true 2× renders** (the font at 19 px, every coordinate doubled), as a Retina screen at
100 % zoom would show them, not 1× images scaled up.

## 0. The system in short

- **Module 16 px** = one text line = one tenth of the picture. **Quantum 4 px** = a quarter module = Live's
  own margin and gutter step. Every edge sits on the quantum, every line on the module.
- **Height:** 169 = 4 (margin) + 10 × 16 (the picture and ten text bands) + 5 (margin + the odd pixel).
- **Width:** 424 = 4 + 160 (picture) + 16 + 112 (text column) + 16 + 112 (text column) + 4.
- **Text column = 7 modules**, with fixed edges: label left at 0, value right at 80, extra word left at 88.
- **Type:** Ableton Sans Medium, **one size (9.5) and one weight**, Title Case. Figures are tabular in the
  font, so right-aligned numbers never jitter. No arrows in the font: directions are words.
- **Colour:** four text tones (value, label, inactive, mapped) on Live's own background; **orange only for the
  readout window**; "on" is an inverted chip. The picture's colours never follow the theme.
- **Components:** value row, two-state word, multi-state word, verb, latch, window block (X Y / W H), meter
  row, settings entry, mapping slot. Each state is drawn (sheets "components").
- **Meaning by place:** left column = what you see (automaton, window), right column = what you hear
  (readout, output). Groups hang from the picture's top edge or stand on its bottom edge.

## 1. Grid

### 1.1 The module, and why 16

Three facts point at the same number:

1. **The picture.** It is fixed at 160 × 160 px (G1). 160 = 10 × 16, so ten text lines fill exactly the
   picture's height. The picture *is* the measure; the text is cut from it.
2. **A text line.** Live's single-line controls are 15 px tall and put the baseline 11 px down
   (house measure, `devices/tg/docs/gui.md` §1). A face without boxes needs no gap between controls, but
   one pixel of air between two lines' hit zones: 15 + 1 = 16. Ableton Sans at 9.5 has caps 7 px, x-height
   5 px, descenders 2 px (measured from the font file): 16 gives each line 4 px above the caps and 3 px
   under the descenders.
3. **Live's 4-px habit.** Margins and gutters in Live's devices and in this workbench are 4 px (tg's panels
   sit at 4 with 4-px gutters). 16 = 4 × 4, so the quantum divides the module.

So: **module M = 16, quantum q = 4**. Squares are cut from the picture's 160 (ten lines; later four slots).

### 1.2 Vertical

| y | What |
|---|---|
| 0–3 | top margin (one quantum) |
| 4 + 16k … 19 + 16k, k = 0 … 9 | **band k**: one text line; the picture spans bands 0–9 exactly |
| band + 11 | **baseline** (as in Live's 15-px controls) |
| band + 2 … band + 12 | chips and edit boxes (11 px; caps centred inside, descenders touch the bottom row) |
| band + 13 | hover underline |
| band + 14 | modulation range line |
| 164–168 | bottom margin: one quantum + the odd pixel (169 is odd; the slack goes to the bottom so tops line up with every other device's panels at y 4) |

The text is not aligned glyph-to-edge but **band-to-edge**: band 0 starts on the picture's top edge,
band 9 ends on its bottom edge. Inside its band each line is optically centred, so the first caps sit 4 px
under the picture's top and the last baseline 5 px over its bottom: the text block is inset from the
picture's edges by one quantum, the same as the device margin.

### 1.3 Horizontal

| x | What |
|---|---|
| 0–3 | margin |
| 4–163 | the picture (10 modules) |
| 164–179 | gutter (1 module); the 1-px device line, when the palette needs one, sits at 3 and 164, inside margin and gutter |
| 180–291 | **column A** (7 modules): the picture column |
| 292–307 | gutter |
| 308–419 | **column B** (7 modules): the sound column |
| 420–423 | margin |

Slot edges inside a column (offsets from its left edge):

| Offset | Edge | Holds |
|---|---|---|
| 0 | left | labels; the first verb |
| 32, 64 | left | the second and third verb (verbs on a 2-module pitch) |
| 48 | right | the first number of a pair (X, W) |
| 80 | right | **the value edge**: every value, the second number (Y, H), the meter's 0 dB end |
| 88 | left | the extra word of a row (Sync/Free, Key/Size) and the settings entry |
| 112 | — | column end; nothing crosses it |

A value may grow leftwards towards its label; the generator asserts at least 4 px (one quantum) between a
label's ink and its value's ink in every row (§10.1). The longest pair on the face is "Out −6.0 dB"
(16 + 40 px, 24 px apart).

### 1.4 How the picture locks to the grid

- The picture is 10 × 10 modules at (4, 4); its four edges lie on band 0's top, band 9's bottom, and the
  module lines x 4 and x 164.
- The blue/black/white palette shows the ring of held alive cells as the picture's own black border (G2);
  black/white and blue/white draw a 1-px line in the label tone one pixel outside the picture (on the
  quantum lines 3 and 164). The line is part of the picture, not of the text grid.
- The readout window's frame sits one pixel outside the window's cells, so it never covers a cell.

### 1.5 Other widths

**Rule: the base face never moves. Later parts are added to the right, in signal order.** Each new part is
one module of gutter plus whole modules. Drawn in `sheet-widths-1x-*` (the 2× sheet shows the widest case).

| Face | Width | Made of |
|---|---|---|
| first sketch | **424** | picture + A + B |
| + slot grid (later) | 600 | + gutter + **a 4 × 4 slot grid as tall as the picture**: 28-px squares with 16-px gaps (4 × 28 + 3 × 16 = 160; every edge on the quantum) |
| + one modulator column (later) | 552 | + gutter + column C (7 modules), only once a modulator is added |
| + both | 728 | picture + A + B + C + slots |
| hinge layout (§9.2) | 424 | A + picture + B |

The slot grid closes the face with a second square, so the text sits between two squares. Slot states in
text tones only: empty = outline in the inactive tone, stored = outline in the value tone, current = filled
value tone. No orange. (An option for later: each stored slot shows a 28 × 28 cut-out of its stored field at
1 px per cell, never averaged.)

A minimal view (r1's C) fits the same arithmetic: 4 + 160 + 4 plus one module for the unfold entry. Not
drawn again here.

## 2. Typography

### 2.1 The typeface: Ableton Sans Medium

| Font file in `/Applications/Max.app/Contents/Resources/C74/fonts/` | Family name | Note |
|---|---|---|
| `AbletonSans-Medium.otf` | Ableton Sans Medium | **the house face**: 85 of the 86 font settings in `tg.amxd` are this face at 9.5 pt [measured: grep of `devices/tg/tg.amxd`] |
| `AbletonSans-{Light,Regular,Bold}…` | Ableton Sans | other weights |
| `AbletonSansSmall-{Regular,Bold}` | Ableton Sans Small | an optical size for small text: wider letters, larger x-height (517 vs 502), figures 600 vs 590. Whether Live's own UI uses it, and whether Max offers it under that name in a device, is [open] |

Ableton's Production Guidelines ask for "Live's font" on every UI object (`reference/m4l-production-guidelines.md`,
"Fonts"). The system uses Ableton Sans Medium because it is the default of every `live.*` object, it is what the
conventional face A uses, and a text face that sits beside Live's own devices should read like them.

**Glyphs** [measured: the font's character map, all Ableton Sans files alike]:
- **missing:** every arrow (U+2190 … U+2199, so no ↖ for the artwork's rule names), ▶ ▲ ■ □ ● ○ ✕, ≥ ≈.
  Rule: use words. Directions are N NE E SE S SW W NW.
- **present:** × − (true minus) ♯ ♭ · … ‹ › ½ % – (en dash). ♯ is drawn very like #.

### 2.2 One size, one weight

**9.5 pt, Medium, everything.** Reasons:
- Live's own controls use 9.5; a second size would look foreign next to them.
- At 9.5 the face fits ten lines in the picture's height (§1.1); 10.5 or 11 would not.
- Hierarchy comes from **place** (labels on the left edge, values on the value edge) and **tone**, not from
  size or weight. A second weight (Regular for labels) differs too little at 9.5 to carry meaning.
- Tonemata also uses one size, but a different face and lower case (§7).

### 2.3 Figures and jitter

- **All ten figures are 590/1000 em wide** in Ableton Sans Medium (600 in Small) [measured: `hmtx` table].
  So figures are tabular without any OpenType feature (Max is not known to apply features such as `tnum`
  [hypothesis]). The true minus (U+2212) and the plus are 590 too.
- **Values are right-aligned on the value edge.** A changing value then keeps its last figure and its unit
  still; only a new leading figure appears on the left. Left-aligned values (B1) moved their unit every time
  the figure count changed.
- Fixed decimals per parameter (below), so "4.00 Hz" never becomes "4 Hz".
- Note names have different widths (C2, C♯2); they are right-aligned too, so only their left edge moves.

### 2.4 Case and vocabulary

- **Title Case, one word per label**, as Live: Rate, Dir, Surv, Seed. Never lower case (Tonemata), never all caps.
- **Labels are nouns** (label tone). **Verbs are actions** (value tone: Hold, Step, Reseed). **Switch words name a
  state** (Sync, Free, Key, Size).
- **Abbreviation rule:** a word of up to 6 letters is written in full (Smooth, Sample, Width, Pitch, Drive). A longer
  word is cut to its first 3 or 4 letters, at a syllable or consonant boundary, so that it still starts like the
  word: Dir(ection), Surv(ival), Expo(sure). The **Long Name** (automation, MIDI map, Info View) is always the full
  word; the face word is the Short Name. Push bank names ≤ 11 characters (tg §8).
- **Symbols** only where they are shorter and clearer than a word: "=" for "coupled to" (Sample "= Rate"), "…" for
  "more" (the settings entry), "–" between a mapping's min and max.

| Face word | Long Name | Values on the face |
|---|---|---|
| Rate | Rate (+ Rate Mode for Sync/Free) | 1/64 … 4/1, 1/16T, 1/8D; Free: 0.10 … 40.0 Hz |
| Dir | Direction | N NE E SE S SW W NW |
| Surv | Survival | 5 6 7 8 |
| Seed | Seed | 0 … 9999 |
| Hold, Step, Reseed | Hold, Step, Reseed | verbs |
| Expo | Exposure | 0 … 64 gen |
| X Y, W H | Window X, Window Y, Window Width, Window Height | 0 … 159, 1 … 160 cells |
| Pitch (+ Key/Size) | Pitch, Pitch Mode | C−2 … G8 |
| Sample | Sample | = Rate, 1/64 … 1/1 |
| Smooth, Age, Width | Smooth, Age, Width | 0 … 100 %, 0 … 64 gen, 0 … 200 % |
| Drive, Out | Drive, Output | dB |
| Color, Recall (settings) | Picture Colors, Recall | Blue Black, Black, Blue; Field, Seed |

The value ranges and the Long Names of the mode switches are working values for the drawing, not decisions.

### 2.5 Units and numbers

- Unit after one space: `30 %`, `8 gen`, `−6.0 dB`, `4.00 Hz` (as Live's own devices do, as far as I recall [hypothesis]).
- Decimals fixed per parameter: dB one decimal; Hz three significant figures (0.25, 4.00, 12.0); % and cells none.
- Negative with the true minus "−"; positive gain with "+" (both figure-wide).
- Notes: letter + ♯ + octave (C♯2, A−1), as tg. Dividers: 1/16, triplets 1/8T, dotted 1/4D, as tg.
- Coupled values say what they follow: Sample "= Rate".

### 2.6 Alignment

Labels **left** on the column edge; values **right** on the value edge; extra words **left** at +88; verbs **left** on
a 32-px pitch; pairs of numbers **right** on +48 and +80. Three vertical lines per column, always the same.
This is the user's own HUD convention (label left, value flush right, tabular figures: `src/style.css`,
`.field-head`, `.field-value`).

### 2.7 Contrast

Against Live's device background (WCAG ratio; the backgrounds are the graphite values of this workbench's
earlier faces, `build/automata/design/r1/kit.py`) [measured: `make_r2.py`]:

| Tone | Light theme | Ratio | Dark theme | Ratio |
|---|---|---|---|---|
| background | `#a5a5a5` | — | `#363636` | — |
| value | `#111111` | 7.7 | `#d2d2d2` | 8.0 |
| label | `#3a3a3a` | 4.6 | `#a0a0a0` | 4.6 |
| inactive | `#606060` | 2.6 | `#707070` | 2.4 |
| mapped (later) | `#17384f` | 5.0 | `#8fb0c4` | 5.3 |

Minimums: value ≥ 7, label ≥ 4.5 (small text), inactive about 2.5 (readable, clearly "off"). **Value against label
is only 1.7 : 1 in both themes**, and Live's mid-grey light theme leaves no room for more. That is why place, not
tone, carries "this is a name / this is a value" (§2.6).

## 3. Colour

| Token | Job | Nothing else |
|---|---|---|
| background | Live's device background (follows the theme) | no panels, no boxes |
| value | everything you can change: values, switch words, verbs | |
| label | names; the picture's 1-px device line; the meter's 0 dB mark | |
| inactive | what has no effect right now (Step while running; Pitch in Size mode) | |
| mapped | a value under modulation, its range line, a mapping slot (later, §4.9) | |
| **orange `#ff5a00`** | **the readout window only**: its frame and its exposure; the same in both themes | never text, never a control |
| inverted chip | "on" and "pressed": value-tone block, text in the background tone (Live's own toggle idiom) | |

- **Pictures:** blue/black/white (`#0000ff`, `#000000`, `#ffffff`, the artwork's), black/white, blue/white. Never grey,
  never averaged, never following the theme (V2, V3). The text beside them stays in theme tones; the picture is
  the only saturated area apart from the orange (sheet "colour", with a corner crop showing the ring or the line).
- **Live's dynamic colours** the tokens would map to, to follow every theme: value → `live_control_fg` or
  `live_lcd_control_fg`, label → `live_control_text` at lower contrast, inactive → `live_control_fg_zombie`,
  mapped → Live's modulation colour. All [hypothesis]: which dynamic colour has which tone in each Live theme must be
  read with `live.colors` in Live (check 1 in §8.3).

## 4. Components

Every component sits on the bands; every state is drawn on `sheet-components-a-*` and `sheet-components-b-*`.

### 4.1 Value row (label + value)

| State | Look | When |
|---|---|---|
| idle | label tone left, value tone right | |
| hover | + 1-px underline under the value (row +13) | a hint only; nothing needs it (§5) |
| dragging | 1-px box around the value (rows +2 … +12, 3 px around the ink); the value follows | mouse down until up |
| typing | the same box, the typed figures, a 1-px caret | after a click, until Enter or Escape |
| default | no mark | Delete returns it there (§5) |
| inactive | label and value in the inactive tone | the row has no effect now |
| mapped | value in the mapped tone + a 1-px range line under its slot (row +14) from min to max, a 3-px tick at the current value | later (§4.9) |

The whole row is one control: its hit zone runs from the label's left edge to the value edge, as a Live dial's
name is part of the dial.

### 4.2 Two-state word (Sync/Free, Key/Size)

Shows **only the current state**, in the value tone, at +88. **A click flips it.** The row's value changes with it:
Free turns Rate into Hz; Size turns Pitch inactive (the window size sets the pitch). Showing both words
("Sync Free") was tried and dropped: it doubles the words for no new information, and the Info View names the
other state.

### 4.3 Multi-state word (Dir)

The value is a word: N NE E SE S SW W NW. **Drag** steps through them clockwise; it is not clicked. No glyph,
no 3 × 3 picker, no arrow: the font has none, and a drawn picker would be the only graphic among the words.

### 4.4 Verb (Reseed, Step) and latch (Hold)

- Verbs sit on their own row (row 4 of column A), starting at 0, 32, 64.
- **Pressed:** inverted chip for the click (about 100 ms).
- **Latch on (Hold):** inverted chip for as long as it holds. Step is **inactive while the automaton runs** and active
  while Hold is on, which tells the user what Step is for without a word.

### 4.5 The window block (X Y, W H)

Two rows, the axis letters as labels, four numbers on the edges +48 and +80: X over W, Y over H. Each number is its
own control. Moving the window on the picture puts X and Y in edit boxes; resizing puts W and H in edit boxes. So
r1's size tag on the picture is gone: **the numbers are the read-out** (one cue per signal).

### 4.6 The window on the picture, and exposure

- A 1-px orange frame, 1 px outside the window's cells.
- **Exposure = the frame itself** (G7): when the window is new, only its corner brackets show (an eighth of each side,
  at least 4 px); the sides grow in from the corners; a closed frame = fully exposed.
- **Held** (the mouse has it): brackets 2 px thick, exposure 0. Thickness says "in your hand"; the closed frame keeps
  its single meaning.
- Gestures on the picture: drag inside the window moves it; drag outside draws a new window from the press point.
  [hypothesis: to be tried; r1 did not define them]

### 4.7 Meter row

The output level **as a line of text**: two 2-px bars (left, right) exactly on the x-height of the row, from the
column's left edge (−60 dB) to the value edge (0 dB), in the value tone; a 1-px end mark in the label tone at 0 dB
so silence is still visible. No grey gradient, no colour, no peak tick (dropped in this round: two thin ticks side
by side read as "| |"). Its 0 dB end lines up with every value above it. The limiter (V5) keeps the bars under the
end mark; a gain-reduction display is not drawn [open: wanted?].

### 4.8 Settings entry

"…" in the extra-word slot of the meter row, bottom right, the last thing one reads. A click latches it (inverted)
and **swaps both columns for the settings page**: Color (Blue Black / Black / Blue) and Recall (Field / Seed: what the
Set restores). The picture stays. Another click returns.

### 4.9 Mapping slot (later; this face only, V6)

Our version of "arm, then click a target":

| Step | Source (the modulator's column) | Target (the value) |
|---|---|---|
| empty | the word "Map" in the inactive tone: one line, no box | — |
| armed | "Map" inverted in the **mapped** tone | every mappable value gets a 1-px underline in the mapped tone, so the targets are visible without hovering |
| mapped | the slot row shows the target's label ("X") and **min – max** as two numbers ("40 – 120"), dragged like any number | the value turns to the mapped tone; a range line under its slot shows min–max and a tick the current value |
| removed | a double-click on the slot's target word (a slot's default is empty) [hypothesis: needs a painted control; `live.text` reports no double-click] | back to idle |

What is *not* taken from Tonemata: no wires across the face, no "15.MAP" numbering, no blinking, no hollow-circle range
handles, no modifier map; the range is set by two numbers on the source and shown as a line on the target.

### 4.10 Focus, keyboard, Info View

- A click on a number gives it the keyboard: type figures, Enter sets, Escape cancels; up/down arrow keys step
  [hypothesis: Live's behaviour for a focused `live.numbox`, check in Live].
- **Info View text** for every control, per the device-readme rule: title = Long Name; body = what it does, its range,
  and the gesture. Example: "Rate. How often the automaton steps: a division of Live's tempo (Sync) or a speed in Hz
  (Free). Drag up or down; click Sync to switch." Labels have no Info View of their own: the row is one control.

## 5. Interaction rules

1. **Drag vertically on a value** (up = more), anywhere on its row. Horizontal movement is ignored. Speed is Live's.
2. **Fine:** hold Shift while dragging [hypothesis: Live's own fine modifier for its controls; tg's painted bars use Cmd].
3. **Default:** select and press Delete (Live's own gesture) [hypothesis]. No double-click in v1: `live.*` buttons report none
   (tg §5).
4. **Typing:** click, type, Enter.
5. **Two-state words flip on click. Multi-state words are dragged.** Verbs fire on click. Latches stay on until clicked again.
6. **A label is part of its row**: clicking or dragging on "Smooth" acts on Smooth. It never does something else (r1's
   "click Seed = reseed" is gone: a hidden action on a name).
7. **Cursor:** Live's own; a painted control may not set one [open].
8. **Nothing depends on hover.** Hover adds an underline and the Info View; every state that matters (on, inactive, mapped,
   armed targets, exposure) is drawn without it.

## 6. Rules for any face in this system

1. One module per face, derived from its main display (here 160 / 10 = 16); a quantum of a quarter module (4 = Live's step).
2. Every edge on the quantum, every text line on a band, every baseline at band + 11.
3. The main display is a whole number of modules high and its edges are band edges.
4. One typeface (Ableton Sans Medium), one size (9.5), one weight; Title Case.
5. Labels are nouns, left on the column edge. Values are right on the value edge. Extra words left after the value edge.
6. Figures are tabular; decimals are fixed per parameter; units follow after one space.
7. Words, never glyphs the font does not have; no icons.
8. Four text tones (value, label, inactive, mapped) and one accent; each colour has one job. The display's colours never follow
   the theme; the text always does.
9. "On" and "pressed" are an inverted chip. "In your hand" is a 1-px box (values) or a 2-px frame (the display's window).
10. The whole row is the control; a label never has an action of its own.
11. Nothing depends on hover.
12. Groups hang from the display's top edge or stand on its bottom edge; space (empty bands) is the only divider. No panels,
    boxes or rules.
13. Columns are 7 modules; later parts are added to the right; the base face never moves.
14. Squares are cut from the display's height (the slot grid = 4 × 4 within 160).
15. Every control is a real Live parameter with Long Name, Short Name and Info View text (§8).

**What another device of the workbench would have to decide** to use it: its display and so its module (aliasing's and tg's
displays are not square: tg's voices display is 288 × 94; a module would come from its row count, not from 160); its row count
(tg has 67 parameters: the text face then needs pages or a channel switch, as tg's Edit Channel tab); whether a second size is
needed for something like tg's per-voice rows of 8 numbers; and its own accent (aliasing's and tg's read colours already have
jobs).

## 7. Distance from Tonemata

| Tonemata's recognisable trait (research note §I, §M) | Ours |
|---|---|
| near-black panel of its own | Live's device background, both themes |
| Ubuntu-like humanist sans, lower case (`rule`, `n-clk`) | Ableton Sans Medium, Title Case (Rate, Dir) |
| labels and values left-aligned in columns | values right-aligned on a value edge (the user's own HUD) |
| colour code: white value, green second value, orange "mapped", cyan "generative" | four greys by job; orange only for the window; mapped = Live's blue-grey |
| 7 × 7 preset grid **left** of the parameter column | 4 × 4 slot grid at the **right end**, as tall as the picture |
| display in the middle of the lower row; bars, soft gradients | the 2-D field itself, square, hard pixels, never averaged |
| hairline wires from slots to targets | none; mapping shown on the target as tone + range line |
| `15.MAP` placeholders, blinking map button, hollow-circle range handles, Alt/Cmd modifier map | one word "Map", an inverted chip, underlined targets, min/max as numbers |
| round trigger disc, square toggle | verbs and an inverted chip |
| minimal view: tall window, hamburger top-left, chevron bottom-left | (not redrawn here) r1's square with a column on the right |
| paired values like `mem 36.4 %  15` | pairs only where they are one thing: X Y, W H |

What we take, as principles only: values are the controls; one size; a colour is a job; space divides; state on the thing;
optional things start absent (§L of the note).

## 8. Feasibility in Max/Live

### 8.1 Three ways to build it

| | (a) plain `live.*` objects, restyled | (b) one `v8ui` paints the whole text area, hidden `live.*` parameters behind | (c) **one `live.*` object per control, each with a `jspainterfile` painter** |
|---|---|---|---|
| Automation, Live's MIDI/key map | native | the hidden objects cannot be clicked in map mode; only their own boxes can be mapped | native: the painted object is the parameter |
| Push (`live.banks`) | yes | yes | yes |
| Info View | per object | one text for the whole `v8ui` | per object |
| Keyboard typing | native (`live.numbox`) | must be written | native, if Live draws its entry over the painter [open] |
| Our alignment (label left, value right in one box) | **no**: `live.numbox` draws one centred text; the label would be a separate `live.comment` with its own hit zone | full | full |
| States (hover underline, chips, inactive tone) | Live's look only | full | what the painter can see: value, active, focus [hypothesis]; hover probably not [open] |
| Screen readers (Live 12) | Long Names | the text area is one opaque box | Long Names |
| Workbench experience | — | tg's displays write twin parameters (one undo step, check 13) | tg's painters on `live.menu` and `live.text` work in Live (checks 14, 22) |

**Recommendation: (c).** Each row is one `live.numbox` (value rows), `live.text` (two-state words, verbs, Hold, "…") with
a painter that draws label and value on the grid. The picture is one display (`jit.pwindow` or `v8ui` with an image, round 3
T2), with the window and its exposure drawn by a `v8ui` on top that also takes the window's mouse gestures. The meter is a
`live.meter~` (horizontal, all colours set to the value tone, `coldcolor` = `warmcolor` = `hotcolor`) or a painter on a
hidden-value object [hypothesis]. The settings page swaps visibility of two sets of boxes (`hidden` via `thispatcher`
scripting or `presentation` toggling) [hypothesis].

Mapping (§4.9) is later: the "click a target" step needs Live's selected parameter through the Live API (`live.object` on
`live_set view selected_parameter`), as the research note suspects for Tonemata's M4L devices [hypothesis].

### 8.2 The biggest risk

**Whether `live.numbox` takes a `jspainterfile` and lets the painter draw everything.** This workbench has painted
`live.menu` and `live.text` in Live (tg), but never `live.numbox`. If Live draws its own typed entry or its
own focus box over the painter, the "typing" state is Live's, which is acceptable. If `live.numbox` ignores painters,
the fallback is (a) with labels in separate `live.comment` boxes: the grid holds, but the row is no longer one control and
hover/inactive states fall back to Live's.

### 8.3 Checks needed in Live (none run; new numbers to be assigned in the TODO files when this goes ahead)

1. The dynamic colours of §3 in every Live theme (`live.colors`).
2. `live.numbox` + `jspainterfile`: the painter draws label left / value right; drag, Shift-fine, Delete-to-default and
   typing still work; Live's map mode highlights the box.
3. Ableton Sans Medium 9.5 in a painter vs. in a `live.comment`: the same baseline? (tg's check 17 found glyph rows may
   move by a pixel.)
4. 1 px per cell and 1-px lines at 100 %, 125 %, 150 % zoom and on Retina (`m4l-device-view-size-and-popouts-2026-12-02.md` §5.4).
5. Whether Live's light theme is the graphite `#a5a5a5` assumed here (the label/value step is tight there).
6. The meter as `live.meter~` without gradients.

## 9. The system carrying the device

### 9.1 The face (424 × 169)

`png/face-{bbw,bw,blue}-{light,dark}.png`, 1×; `face-bbw-crop-2x-*` true 2×.

```
 ┌──────────────┐  Rate      1/16  Sync      Pitch        C2  Key
 │              │  Dir         NW            Sample    = Rate
 │   picture    │  Surv         6            Smooth      30 %
 │  160 × 160   │  Seed        17            Age        8 gen
 │  (window in  │  Hold  Step  Reseed        Width      100 %
 │   orange)    │
 │              │
 │              │  Expo      8 gen           Drive     0.0 dB
 │              │  X Y    72    72           Out      −6.0 dB
 └──────────────┘  W H    16    16           ═══════════|  …
```

- **Column A, "what you see":** the automaton hangs from the picture's top (Rate, Dir, Surv, Seed, the verbs); the window
  stands on its bottom (Expo, X Y, W H), next to the picture where the window is.
- **Column B, "what you hear":** the readout hangs from the top (Pitch, Sample, Smooth, Age, Width); the output stands on
  the bottom (Drive, Out, the meter), Live's place for output: bottom right.
- Two empty bands (5 and 6) divide top and bottom in both columns.
- States drawn: a value dragged (`state-drag-value-*`), the window dragged (`state-drag-window-*`), the window released and
  exposing (`state-expose-*`), Hold latched with Rate on Free and Pitch on Size (`state-hold-free-*`), the settings page
  (`state-settings-*`).

### 9.2 One alternative: the picture as a hinge (`alt-hinge-*`)

Same width, same columns, same rules: column A on the left, the picture in the middle, column B on the right. It is a
**genuine second answer** because it reads in signal order (rules → picture → sound) and puts both columns next to the
picture. What it costs: the picture no longer starts at the device's left edge, where Live's eye starts, and a fold to a
minimal view would have to close both sides instead of one. "Text below the picture" is not possible at all: 169 − 160 leaves
9 px. A mirrored layout (text left, picture right) is the same answer reversed and not drawn.

## 10. Self-critique

### 10.1 What the generator checks

`assert_grid` runs on every face drawing (28 renders: 9 faces × 2 themes, and the width faces: 4 × 2 themes at 1×, the widest one × 2 themes at 2×):
every face text sits on a baseline 4 + 16k + 11 with k in 0 … 9; every left-aligned text starts on a slot edge (0, 32, 64,
88) and every right-aligned one ends on one (48, 80) of a declared column; no text leaves its column; every chip or edit box
spans rows +2 … +12 of a band; every meter mark stays inside the bands; every column starts on the quantum. `row()` asserts
the 4-px gap between label and value. All pass [measured: the generator's log, 6 to 49 items per render]. The face uses
**three vertical text lines per column and ten baselines**, nothing in between.

### 10.2 What still does not hold

- **Light theme hierarchy.** Value against label is 1.7 : 1. At 1× in the light theme the face reads as one grey text block
  more than the dark one does. Position carries it, but this is the weakest point of the system. [observed: `face-bbw-light`]
- **The 16 × 16 window at 1×** is still small in a 160² noise field (r1's F2). Orange on blue holds; orange on the black
  palette's black areas is weaker. The held state's 2-px brackets help while dragging.
- **The meter row and "…"** share the bottom-right corner; the 0 dB mark and the ellipsis sit close. It reads, but it is the
  one crowded spot.
- **Empty space in column A rows 5–6 and B rows 5–6** is deliberate, but the face is 424 px wide (B1 was 312) for the same
  controls. The system trades width for one column per meaning.
- **Learnability:** nothing says a number can be dragged until one tries or hovers. Live users drag numbers everywhere, so this
  is a convention, not a sign.
- **The verbs row** has its own sub-grid (0, 32, 64), so "Reseed" starts on a line no other row uses.
- **Pitch in Size mode** shows a computed note in the inactive tone: is a value one cannot change still a "value"? (It reads
  as "follows the window", which is right, but it is the only computed value on the face.)
- Nothing was rendered by Live: baselines and glyph shapes may move by a pixel (§8.3, check 3).

### 10.3 What I would test with the user

1. The face in Live's own light and dark theme at 100 % zoom (a screenshot laid into a device, or the device itself once
   check 2 passes): does the light theme still read?
2. Drag on a value row without being told: does the user find it?
3. The exposure brackets: does the growing frame read as "developing" without explanation?
4. The hinge against the picture-first layout.

### 10.4 Against the conventional face A

| | Radical (this) | Conventional A |
|---|---|---|
| Legibility at a glance | exact values everywhere, no need to read a knob angle; but all rows look alike, so finding one control takes a read | dials show ranges and positions at a glance; values are smaller under the dials |
| Visual quality | calm, one typeface, the picture is the only image | panels, dial rings and boxes compete with the picture |
| Automation / MIDI map affordance | the same `live.*` objects (option c), so the same; but no visual hint that a number is mappable | Live's familiar dials and boxes |
| Push | identical: `live.banks` does not care about the face | identical |
| Learnability | needs drag-on-number knowledge; no Live user lacks it, but nothing invites it | dials invite turning |
| Width | 424 | 420 |
| Build risk | painters on `live.numbox` untested (§8.2) | house parts, all tested in tg |

## 11. What changed against r1's B1

| B1 (r1) | Now |
|---|---|
| one column of 11 lines at a 15-px pitch, first baseline 14 | two columns of 10 lines on the picture's own 16-px bands |
| labels on a 46-px tab, values **left**-aligned: units jumped with the figure count | values **right**-aligned on one edge, figures tabular |
| pairs set with ad-hoc gaps ("72, 72   16 × 16", "17  Hold  Step") | fixed slot edges; X Y / W H as a 2 × 2 block; verbs on their own row |
| a 3 × 3 glyph for the direction | the words N … NW |
| labels that act ("click Seed = reseed") | a label never acts; Reseed is a verb |
| no states drawn; Hold/Step as dim words | every state drawn; inverted chip for on/pressed, box for "in hand", inactive tone for "no effect" |
| groups divided by single blank lines, one long list | meaning by column (see / hear) and by edge (top / bottom) |
| a size tag on the picture while dragging (A-drag) | the X Y W H numbers are the read-out |
| no meter, no settings, no mapping design | meter as a text row; settings page; mapping slot in our own form |
| drawn in black/white only | three palettes × two themes; the default with the ring |

## 12. Questions for the user

| # | Question | Recommendation |
|---|---|---|
| D1 | Does this system (module 16, two columns "see / hear", right-aligned values, one size) fix what "needs work" meant? | yes; judge `face-bbw-dark` and `face-bbw-light` at 1× first |
| D2 | Picture first (picture left) or the hinge (picture in the middle)? | **picture first**: it folds to the minimal view by cutting the right side, and the window numbers sit next to the picture |
| D3 | Two-state switches: only the current word ("Sync"), or both words with the current one bright ("Sync Free")? | **only the current word** (calmer; the Info View names the other) |
| D4 | The light theme's weak label/value step: accept (place carries it), or allow a second weight (labels Regular, values Medium)? | **accept** and judge it in Live first; a second weight at 9.5 differs too little to help |
| D5 | Go ahead with the feasibility check §8.3/2 (a painted `live.numbox` in a test device) before any more drawing? | **yes**: it decides whether the radical face can be built as drawn |
