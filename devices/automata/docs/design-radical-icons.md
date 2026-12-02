# Automata Ten, radical face: icons or not? (design study r3, 2026-12-02)

The user on r2 (`design-system-radical.md`): "already better. Perhaps a little more **playfulness**, e.g. through
icons or a few smaller graphic elements." Asked whether these should come from the automaton's own pixel look:
"**No, rather a counterpoint: sharp vectors as symbols, no pixel graphics.** Possibly from a free icon library (but
it must meet high design standards) … I'm also not quite sure whether it needs these icons at all. How does
Tonemata do it?"

This study answers in four steps: what Tonemata does (§1), which icon libraries could serve (§2), where a symbol
helps and where it hurts (§3), and the face drawn in six versions (§4). Then the recommendation (§5), how it would be
built in Max (§6) and the questions for the user (§7).

**Status: everything here is [code]** (drawn by a generator, not built, not seen in Max or Live), unless marked
otherwise. Markers as in `AGENTS.md`. The binding inputs are those of r2 (V1–V8, G1–G35 in
`evaluation-2026-12-02.md`); nothing in this study changes the grid, the type or the colours of r2.

## Files (local, gitignored)

All under `build/automata/design/r3-radical/`:

| File | What |
|---|---|
| `make_r3.py` | the generator. From the repo root: `DYLD_FALLBACK_LIBRARY_PATH=/opt/homebrew/lib UV_CACHE_DIR=.uv-cache uv run --project tools --with cairocffi --with svgelements python build/automata/design/r3-radical/make_r3.py --icons <folder>` (about 20 s). It runs r2's grid check on every face and adds checks for icons and the new elements (§4.2) |
| `r2base.py` | a verbatim copy of r2's `make_r2.py` (tokens, canvas, components), imported by `make_r3.py` |
| `iconlib.py` | loads the third-party SVGs, rasterises them with cairo (unhinted and hinted, §4.1), and holds our own glyphs (V3) as polylines |
| `png/overview-{light,dark}.png` | **the six faces stacked, 1×**: start here |
| `png/face-v{0..5}-{light,dark}.png` | each face at 1×; `face-v*-crop-2x-*` a true 2× render of both columns |
| `png/specimen-v{1,2,3}-*.png` | the icon sheets: every symbol at 1×, true 2×, 1× pixels enlarged 4×, unhinted and hinted, plus the states |
| `png/detail-pixels-*.png` | the Dir row and the verbs row at 1×, enlarged 4×: what the 1× raster really carries |
| `png/survey-libraries-*.png`, `survey-stats.json` | 17 libraries, 7 symbols each, at the face's icon size |
| `manifest.json` | the ordered list for the chat (German titles and captions) |

The icon sets themselves were downloaded to the session's scratch folder (`…/scratchpad/icons/`), one folder per
set, never into the repo. `make_r3.py --icons` points at that folder.

## 1. How Tonemata does it

Sources: the stills in this session's scratch folder (`tonemata2/img/maxresdefault_2pq55S.png`, the full view
at 1280 × 720; `zoom_upper.png`, `zoom_lower.png`; the minimal view `min/zoom1.png`; the M4L modulators
`prod/sheet720.png`) and the research note `docs/research/notes/tonemata-and-preset-grids-2026-12-01.md` §D, §H–§M.
All **[observed]** from those pixels; real pixel sizes are unknown because the frames are screen captures, so
sizes are given relative to Tonemata's own text (about 12 px high in the frame).

**Every non-text graphic element of the plugin window:**

| Element | What it does | Size and stroke (relative) |
|---|---|---|
| Hamburger (three lines), top of the left strip | probably the menu [hypothesis] | about one text line; 1-px lines |
| Chevron (down), bottom of the left strip | grows the window from minimal to full | about a text line; 1-px line |
| Small bar-chart glyph before the two percentages | marks the preset morph / index values | smaller than a capital; filled bars |
| Square-in-square | flips a panel to its mapping page | a text line; 1-px outlines |
| "≡"-like stripes and a circle with a dot, top of the parameter column and top right | mode toggles of the random / modulator panels; meaning [open] | a text line; 1-px lines |
| "GA", "LH" | letters drawn as a logotype in cyan (not the UI font) | about twice the text size; thin |
| ▼ after `rand` | opens a drop-down | a lower-case letter |
| `|→|` (arrow to a bar) after `slw` | the ×10 "expand" switch; orange when on | a text line; 1-px lines |
| Curve box | edits the shape of the preset glide; a drawn curve with a square handle | 3 text lines high |
| Round off-white disc, orange dot when mapped | the random trigger | about 2.5 text lines; filled |
| Grey square | a second trigger (hold / freeze) | about 2 text lines; filled |
| Orange dots beside labels (`n-clk`, `r-clk`), an orange square (`f-clk`) | "this parameter is mapped"; a switch | dots about a lower-case "o" |
| 7 × 7 squares | the preset grid; white = recalled (with a green dot), grey = stored, dark = empty | squares about a text line each |
| Hairline wires | dozens of thin grey curves from the mapping slots across the window to the parameter labels | hairlines, below 1 px [observed: they look anti-aliased grey] |
| List icon and the tab letters A B C D | a page's detail view; four pages per panel | letters about twice the text size, thin |
| Range sliders with hollow circles (small = min, large = max) and an orange / yellow dot | the depth of each mapping | a slider line; 1-px circles |
| 3-D wire cube with a point, cyan point cloud with lines | the displays of two modulators (4-D controller, hand tracking) | a whole panel; 1-px lines, dashed edges |
| The cell display | the automaton: full-width bars, soft grey edges | the main display |

In the **minimal view** only two of these remain: the hamburger and the chevron. Everything else is the display.

In the author's **M4L modulators** (`prod/sheet720.png`) icons do more work: `lfo-morf` puts small line drawings
*instead of parameter names* in front of six values, and shows its five wave shapes as icons; `lfo-seq` uses
letters ("FR") and a grid icon. These devices are tiny portrait faces where words would not fit.

**So:** the plugin face has **about ten small utility icons, all thin 1-px line drawings about one text line
high, and no icon replaces a parameter name**. Its playfulness does not come from the icons. It comes from
(1) **live graphics that move**: the cell bars, the 3-D cube, the point cloud, the curve box; (2) the **hairline
wires** that criss-cross the window; (3) **coloured dots** that mark state (orange = mapped, green = second value,
cyan = generative); (4) a few **big, simple shapes**: the round disc, the grey square, the large thin tab letters.
Of these, the wires, the dots-as-colour-code and the disc are the author's signature (note §M: do not copy).

## 2. Icon libraries

### 2.1 What was checked

Each set's licence file was read from the downloaded package itself (quotes below). "Crisp" means: at the face's
icon size (11 px, §3.3) on a 1× raster. It is measured as the **share of ink in solid pixels** (coverage ≥ 0.9):
1.0 = no grey fringe at all, a 1-px stroke that sits between two pixels scores about 0. The numbers are the mean
over 7 symbols (N, NE, Hold, Step, Reseed, gear, sliders) [measured: `make_r3.py`, `survey-stats.json`];
"hinted" is our machine grid-fitting (§4.1).

| Set | Licence (as read) | Grid / stroke | 11 px unhinted → hinted | Our symbols | Character |
|---|---|---|---|---|---|
| **Radix Icons** (WorkOS) | MIT, "Copyright (c) 2022 WorkOS" | 15 × 15, filled outlines of 1-px strokes | 0.02 → 0.60 (0.56 at its native 15 px) | all 17 | precise, quiet, drawn on a pixel grid for exactly 15 px; the design-tool look of Figma-era UIs |
| Teenyicons | MIT, "Copyright (c) 2020, Anja van Staden" | 15 × 15, 1-px stroke on pixel centres | 0.03 → 0.64 (0.64 at 15) | **no diagonal arrows** | tiny, deliberate, a little quirky; the only set stroked on pixel centres |
| Charm Icons | MIT, "Copyright (c) 2021 Jay Newey" | 16 × 16, 1.5 stroke, round caps | 0.15 → 0.60 | no sliders | neat, small hand-made set |
| Octicons (GitHub Primer) | MIT, "Copyright (c) 2026 GitHub Inc." | 16 (and 12, 24), filled | 0.32 → 0.58 | **no pause** | sturdy developer-tool icons |
| **Heroicons micro** (Tailwind Labs) | MIT, "Copyright (c) Tailwind Labs, Inc." | 16 × 16, solid, drawn for 16 px | **0.55 → 0.77** (best) | no step-forward, no target | bold, compact, solid; very common in web apps |
| Bootstrap Icons | MIT, "Copyright (c) 2019-2024 The Bootstrap Authors" | 16, filled | 0.02 → 0.47 | no "unlink" | generic web UI |
| **Carbon** (IBM) | Apache-2.0 | 32 (a few at 16), filled, square ends | 0.01 → 0.66 | all | engineered, square-cut, technical; IBM Plex family look |
| Fluent System Icons (Microsoft) | package.json: "MIT"; no LICENSE file in the npm package [open: read the repo's file] | real per-size drawings 12/16/20/24 | 0.11 → 0.63 | partly at 12 px | friendly, rounded, corporate |
| Material Symbols (Google), Sharp | Apache-2.0 | 48 / variable, filled | 0.03 → 0.71 | all | the default of the web; sharp corners |
| System UIcons | public domain (Unlicense): "This is free and unencumbered software released into the public domain." | 21, 1-px stroke | 0.00 → 0.54 | no pause, no step | very light, airy |
| **Phosphor** | MIT, "Copyright (c) 2023 Phosphor Icons" | 256, six weights (thin … bold, duotone), filled outlines | 0.01 → 0.61 | all | warm, round, the best-crafted large-size set; designed for 16 px and up |
| Lucide | ISC, "Copyright (c) 2026 Lucide Icons and Contributors" | 24, stroke 2, round | 0.11 → 0.64 | all | the Feather family: the most common web icon set |
| Tabler | MIT, "Copyright (c) 2020-2026 Paweł Kuna" | 24, stroke 2 | 0.14 → 0.60 | all | large, generic |
| Iconoir | MIT, "Copyright (c) 2021 Luca Burgio" | 24, stroke 1.5 | 0.01 → 0.65 | no sliders | light, slightly quirky |
| Remix Icon | **"Remix Icon License v1.0"** (January 2026), not MIT: forbids "a competing icon library", logo use, sale as an icon pack; attribution "appreciated but not required" | 24, filled | 0.13 → 0.68 | all | crisp, generic |
| Akar | MIT, "Copyright (c) 2020 Arturo Wibawa" | 24, stroke 2 | 0.11 → 0.51 | no step | soft, rounded |
| Mono Icons | MIT, "Copyright 2020 Mono Company BV" | 24, filled | 0.15 → 0.65 | no sliders | plain |
| Streamline free sets | only some are CC BY 4.0; the rest under the "Streamline Free License"; **attribution required** for all [sourced: help.streamlinehq.com, articles 5354376 and 6021970] | — | not downloaded | — | excluded: a visible credit link does not fit a device face |
| Pixelarticons | MIT | 24 pixel grid | — | — | excluded: pixel art (the user's brief) |

**What the licences mean for an MIT repo and a frozen `.amxd`.** MIT: "The above copyright notice and this
permission notice shall be included in all copies or substantial portions of the Software." ISC: "provided that the
above copyright notice and this permission notice appear in all copies." Copying a set's path data into a painter
script is such a copy, so the notice must travel **inside the frozen device**: as a comment at the top of the painter
`.js` (frozen with it), plus a line in the README's credits. Apache-2.0 (Carbon, Material) asks for more: a copy
of the licence text and any NOTICE file with every distribution. Public domain (System UIcons) and our own drawings
need nothing.

### 2.2 The finding that matters most

**No library is crisp at 11 px.** Every set is drawn for its own grid (12, 15, 16, 24 px …). Scaled to 11 px a
1-px stroke becomes a 0.7-px stroke that falls between pixels: grey mush (survey sheet, left half of each pair;
`detail-pixels-*`, "unhinted"). Even at their native size curves and diagonals carry grey edges (Radix at 15 px:
0.56). Machine hinting (§4.1) pulls the shapes onto the grid and makes simple symbols (arrows, pause, step)
usable, but it **breaks detailed ones**: gears, sliders, broken links and 2 × 2 grids lose their structure in
almost every set (survey, right half of each pair). A designer would hand-fit each icon at 11 px; that is redrawing.

At their native size (15–16 px) the good sets are crisp, but a 15-px icon is twice the height of Ableton Sans
9.5's capitals (7 px) and fills the 16-px row: it would dominate the text (`specimen-v1-*`, row "native 15 px").

### 2.3 Shortlist

1. **Radix Icons** (MIT): the closest to the face's own precision: thin, sharp, designed on a pixel grid, complete
   for every symbol we might need (8 arrows, pause, step, reset, sliders, link / unlink, target, grid). Its
   weakness is only its size: 15 px. Used for **V1**.
2. **Heroicons micro** (MIT): the only set drawn as solid shapes for 16 px, and so the most legible at 11 px
   (0.55 even unhinted). A clearly different character (solid, heavy). But it has no step-forward (its
   fast-forward has to stand in, with the wrong meaning) and no target; solid shapes weigh more than the
   9.5-pt text. Used for **V2**.
3. **Phosphor** (MIT): the best crafted at larger sizes, with a weight axis, warm and round; if the face ever gets a
   larger icon (a 2× popout, a settings page at 16 px) this would be the choice. At 11 px it is mush like the rest.

Carbon (Apache-2.0) would be the "sharp, square-cut" alternative, but it brings the heavier licence and is drawn on a
32 grid. Teenyicons is the only set stroked on pixel centres, but it has no diagonal arrows, which is the one symbol
the face really needs.

## 3. Where a symbol helps

### 3.1 The principle

**A symbol may replace a word only where the word itself is a picture: a direction, or a transport action every
Live user reads as a symbol. A parameter's name is always a word; a value with a number stays a number; a state
word that changes the unit (Sync / Free, Key / Size) stays a word.** And: no symbol is drawn at all unless it
reads better than the word at 1×.

Reasons: the face's hierarchy rests on place and on one typeface (r2 §2). An icon in front of a label turns a text
row into a pictogram row, and the label is what the Info View, automation lanes and Push show; the face should
use the same word. Tonemata's plugin keeps this rule too (§1). The font has **no arrows and no transport glyphs**
[measured: Ableton Sans Medium has no U+2190 … U+2199, U+25B8, U+23F8, U+266A; it has • U+2022], so for those two
jobs a drawn symbol is the only alternative to a word.

### 3.2 Per control

| Control | Decision | Why |
|---|---|---|
| Rate, Surv, Seed, Expo, Pitch, Sample, Smooth, Age, Width, Drive, Out (labels) | **word** | parameter names |
| Their values | **numbers** | the values are the controls |
| Sync / Free, Key / Size | **word** | each changes what the number means (1/16 vs. 4.00 Hz); a link icon would need a legend |
| **Dir value** (8 directions) | **arrow replaces the word** | a direction *is* a picture; "NW" has to be decoded, ↖ does not; the font has no arrows |
| Hold | word, or a pause symbol | pause is a transport convention; the word is just as clear and keeps the verbs row in one rhythm |
| Step | word, or a step-forward symbol | as Hold |
| Reseed | **word** | no convention: a reset arrow would read as "reload" or "undo" |
| Settings ("…") | "…", or a sliders symbol | both read as "more"; "…" is in the font |
| X Y / W H | **word** + a small line element (the window tie, §4) | |
| Meter | the two bars (already graphic) | |
| Map (later) | **word** | |
| 4 × 4 slot grid (later) | squares (already graphic) | |

So at most four places on the face can carry a symbol (Dir, Hold, Step, settings), and only one of them
(**Dir**) gains information.

### 3.3 Size and placement

- **Icon box 11 × 11 px**, rows +2 … +12 of a band: the same box as a chip or an edit box, so an icon takes the
  same states as a word (idle, inactive tone, inverted chip when on or pressed, 1-px box when dragged). Odd, so a
  symmetric glyph has a centre pixel column.
- **Ink aligns like text:** a left-aligned icon's ink starts on the slot edge, a right-aligned icon's ink ends on it
  (Dir's arrow ends on the value edge +80). Icons in the verbs row sit on the module pitch (0, 16), the word Reseed
  then starts at 32.
- Our own glyphs keep their ink in rows +4 … +10, the rows of the capitals: **an arrow is as tall as a capital**.

## 4. The six versions

`overview-*` shows them stacked at 1×. The picture, values and layout are r2's; only the four places of §3.2 and
the two new elements change.

| | Dir | Hold, Step | Reseed | Settings | Elements |
|---|---|---|---|---|---|
| **V0** (r2) | NW | words | word | … | — |
| **V1** Radix, hinted | arrow | pause, step | word | sliders | — |
| **V2** Heroicons micro, hinted | arrow | pause, fast-forward (stand-in) | word | sliders | — |
| **V3** own glyphs | arrow | pause, step | word | sliders | window tie, Sample ruler |
| **V4** | NW | words | word | … | window tie, Sample ruler |
| **V5** recommended | own arrow | words | word | … | window tie, Sample ruler |

### 4.1 V1 and V2: library icons, unhinted and hinted

The rasteriser is cairo, which antialiases by pixel coverage as a painter's `mgraphics` does (Max 9 draws with
Skia, also coverage-based; pixel values may differ slightly [hypothesis; the string "SkiaGraphite" is in the Max
binary, observed]). "Unhinted" is the SVG path scaled to 11 px, as `mgraphics` would draw it from the file's
coordinates. "Hinted" is our grid-fitting: stroked icons get a whole-pixel stroke and their points on pixel
centres; filled icons get their points on pixel edges; per axis, two edges that were more than 0.3 px apart never
merge (so a thin stem keeps one pixel); Bezier control points move with their end points. Curves and diagonals
stay antialiased.

What the drawings show (`specimen-v1-*`, `specimen-v2-*`, `detail-pixels-*`):

- **V1 Radix unhinted:** light grey strokes, the pause bars two grey smears; the arrow reads only as a shape.
  Hinted: crisp horizontals and verticals, but the arrow's head turns into a black blob (two edges snapped onto
  the same pixels), the pause bars become 2 px wide and bolder than the text, the gear and "unlink" fall apart.
  Mean solid share 0.02 → 0.60.
- **V2 Heroicons micro:** solid shapes survive best (0.55 → 0.77). But at 11 px the arrows' heads become small
  triangles of 3–4 grey pixels; the pause bars are heavier than any stem of the text; the fast-forward glyph for
  Step says "faster", not "one step". The face reads busier than V0.
- In both, the **hinting has to be done by hand per icon** to look good, and then the icons are no longer the
  library's drawings.

### 4.2 V3: our own glyphs and two vector elements

**The glyphs** (`specimen-v3-*`): drawn for this face, in `iconlib.py` as polylines. Rules: 1-px strokes through
pixel centres, square ends, only horizontals, verticals and 45° diagonals, ink 7 px tall (cap height). Arrows: a
7-px shaft, a head of two 3-px arms (orthogonal arrows) or a 4-px corner (diagonal arrows: the shaft runs from
corner to corner of a 7 × 7 square). Hold: two solid 2 × 7 bars, 2 px apart (the only filled shape: outlined bars
read as "00" beside the type, 1-px bars as "ll"). Step: an outlined triangle with 45° flanks against a bar.
Settings: two short faders whose knobs are 3 × 3 outlined squares that cut the track. Not used on the face but
drawn for comparison: Reseed (|◁), Sync / Free (two links together / apart), Map (a square with a point), Slots
(2 × 2).

Measured [`iconlib.render_own`, cairo]: Hold and Sliders 1.00 solid; Step 0.87; N 0.70; NE 0.79. **A 45° 1-px
line renders as a 0.91 core with a 0.24–0.26 fringe on both sides**: at 1× it reads sharp, with a faint
staircase; at 2× it is clean. Nothing had to be hinted: the glyphs are drawn on the grid.

**The window tie** (column A, in the gutter x 165–177): a 1-px trace in the label tone from the picture's edge at
the window's centre row, down the gutter, into a bracket "[" that holds the X Y and W H rows. It ties the four
numbers to the orange frame without entering the picture or the text, and **it moves with the window**. It is
what Tonemata's wires do, reduced to one short, orthogonal line that belongs to one thing.

**The Sample ruler** (column B, Sample row, the extra-word slot +88 … +109): 8 ticks on a 3-px pitch, one per
generation of Rate. Short ticks (label tone, x-height) are generations; tall ticks (value tone, cap height) are
the generations Sample picks up. With Rate 1/16 and Sample 1/4 every fourth tick is tall; with Sample "= Rate" all
are tall. It shows the two-clock idea (G12) as a picture instead of a sentence. (To show it, V3–V5 set Sample to 1/4;
the value is a stand-in, not a default.)

Grid checks (`assert_icons`, run on every face render: 6 versions × 2 themes × 1× and 2×, and the overview): r2's checks for every text and
box; every icon box on rows +2 … +12 of its band; every icon's ink on a slot edge (left 0, 16, 32, 64, 88; right 48,
80); own glyphs' ink inside the capitals' rows +4 … +10; the tie inside the gutter; the ruler inside its slot. All
pass [measured: the generator's log].

### 4.3 Which reads best at 1×

- **Among the icon versions, V3.** Its glyphs are as tall as a capital and as thin as the type's stems, so they
  sit in the text like letters. V1 and V2 are either grey (unhinted) or blotchy and heavier than the text (hinted).
- **The arrow is the one icon that earns its place.** ↖ beside "Dir" is read at a glance; "NW" has to be decoded.
- **Hold and Step as symbols save nothing.** The verbs row has room for the words; two symbols plus the word
  Reseed break the row's rhythm, and the pause bars are the heaviest mark on the text side (V3, V1).
- **The sliders symbol and "…" are equal**; "…" is in the font and quieter.
- **The two elements carry most of the playfulness** (V4): the tie is the only line that crosses from the picture
  to the text, and the ruler is the only thing on the text side that looks like a clock. Both are sharp, thin,
  orthogonal: the counterpoint to the organic noise the user asked for, without a single pixel-art shape.

## 5. Recommendation

**V5: no icon library; one own symbol and two own line elements.**

1. **Dir as an own arrow** (V3's glyphs, 8 directions), drawn as polylines in the painter. It is the one place
   where a symbol says more than the word, and the font has no arrows.
2. **The window tie** and **the Sample ruler** as the "smaller graphic elements": vector, 1 px, orthogonal, in the
   label and value tones. No new colour, no fill.
3. **Hold, Step, Reseed and "…" stay words.** If the user wants more symbols, V3's pause / step / sliders are ready
   and follow the same rules.
4. **No third-party icons on this face.** None is crisp at the face's size without redrawing, and an own set of
   eight arrows needs no licence notice. Radix Icons stays the reference if a larger icon is ever needed
   (a popout, a settings page at 16 px).

The honest alternative is **V4** (no icons at all, playfulness from the two elements only); V5 differs by one
glyph.

Things to watch: the tie in the black/white and blue/white palettes meets the 1-px device line at x 164 (the tie
starts at 165, so they touch: to be drawn and judged); the ruler animating with the clock (the tall tick walking)
would be the most playful touch of all, but it is motion on the text side (r2 rule: nothing depends on it, so it
would stay optional [idea]).

## 6. Feasibility in Max (static reading, nothing run)

- **What tg's painters draw with** [code: `devices/tg/js/src/kit.ts`, `paint_max.ts`, `tg_paint_toggle.ts`]:
  plain `mgraphics` path calls: `move_to`, `line_to`, `arc`, `rectangle`, `stroke`, `fill`, `set_line_width`,
  `set_line_cap`. Its icons (the Edit Mode pencil, fold and scatter, the dice) are **polylines in code**
  (`editIcon()` returns arrays of points around a pixel-centre origin, `polyline()` draws them). The painters are
  built as ES5 because "jspainter runs on Max's legacy JS engine" (`tools/js-build.mjs`, `kit.ts` header; the
  display probe lists the legacy engine's `MGraphics`, `Image` and `JitterMatrix`, `display-probe.md` P16).
- **Our glyphs need exactly that.** V3's arrows, bars and faders are a few `move_to` / `line_to` / `rectangle` calls
  at `k + 0.5` coordinates with `set_line_width(1)` and square caps: ES5, no files, about 30 lines for all eight
  arrows. The tie and the ruler are 1-px rectangles. Max's own zoom and Retina double them cleanly, because they
  are vectors (r2 §8.3 check 4 applies).
- **SVG files are possible but not needed.** The JS API has `MGraphicsSVG` ("an SVG object handle", constructor
  with a file name or an XML string, `mapcolor` to recolour) and `mgraphics.svg_render()` draws it
  [sourced: https://docs.cycling74.com/apiref/js/mgraphicssvg/]; the `jit.mgraphics` refpage lists `svg_create`
  and `svg_render` too [sourced: local `jit.mgraphics.maxref.xml`]. Whether `MGraphicsSVG` exists in the legacy
  engine of a jspainter is [open]. An SVG drawn this way is not hinted: it looks like the "unhinted" rows of
  §4.1. A PNG per icon (`image_surface_draw`) would be blurry at 2× zoom unless drawn twice. Neither is a reason
  to leave path code.
- **A frozen device** carries the painter `.js` files it references (tg's painters are plain `.js` files beside its
  device [code]; that a freeze collects them is [hypothesis], not checked here). Icons as code travel inside them. Separate SVG or PNG files loaded by name from a
  script would have to be added to the freeze by hand, because Max collects only files it can see referenced
  [hypothesis]. Library icons as code would carry their licence notice in the painter's header comment (§2.1).
- **Where each element would live:** the arrow in the Dir row's painter (`live.numbox` or `live.menu` with a
  jspainter, the same open question as r2 §8.2); the tie in the `v8ui` that draws the window over the picture (it
  already knows the window), if that `v8ui` reaches into the gutter, else in a second small painter; the ruler in
  the Sample row's painter, which needs Rate's division as a second input (a painter sees only its own value
  [hypothesis]; it may need a hidden helper or to be drawn by the window `v8ui`) [open].

## 7. Questions for the user

| # | Question | Recommendation |
|---|---|---|
| I1 | Icons from a library, our own glyphs, or none? | **Our own** (V3's rules), and only the Dir arrow on the face (V5). No library is crisp at 11 px without redrawing |
| I2 | Hold and Step as symbols (V3) or as words (V5)? | **Words**: the row has room, and the pause bars are the heaviest mark on the text side |
| I3 | The window tie: keep it, and in the label tone or in the window's orange? | **Keep, label tone**: orange stays the window's frame only (r2 colour rule) |
| I4 | The Sample ruler: keep it? And should its tall tick walk with the clock? | **Keep it static first**; try the walking tick once the device runs, as an option |
| I5 | Should Gemini review the face direction before it goes into the design document for the build? | **Yes**, with V0, V4 and V5 side by side (`.claude/rules/counterparts.md`) |
