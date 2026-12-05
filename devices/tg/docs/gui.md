# Tangled Geometry — face (v0.1, face revision 5)

The face of Tangled Geometry (`tg.amxd`) **as built at face revision 5** (branch `tg-overnight`,
2026-12-01). It was decided with the user on 2026-11-30 (§9) and revised four times on 2026-12-01; the
shell is generated from it (`scripts/bootstrap_shell.py`, `shell.md`) and `scripts/check_shell.py`
holds every rect, name and range below as its expectations (where this file and the checker disagree,
the checker is the built truth). Once the user has edited the shell in Max, the unfrozen `.amxd` is the
source of truth and this file is updated from it.

| Revision | What changed | Decisions |
|---|---|---|
| v0.1 (overnight run) | the first shell, then called `tg A.amxd` (N1); loaded in Live on its bundled Max 9.1.5 | §9 G1–G19; `overnight-2026-12-01.md` S1–S9 (where the built device deviated from the spec) |
| r2c | 22 Sync choices (dotted), one table band, 18-px page column (face 852 px), Trig gone, a die per row, the X/Y factor inside the voices display, Reverb On | §9.1 G20–G27; `face-r2-2026-12-01.md` R1–R8 |
| r3 | row resets, Reverb On as a power glyph dimming its panel, AA in place of Run, the scope's line trail and L/R view | §9.2 G28–G33; `face-r3-2026-12-01.md` S1–S10 |
| r4, r5 | overlays in front (clickable), the Sync die rolls Off, a quieter scope line, Sync On, AA Off · 2× · 4× with DC above, Reverb On on Sync On's row, Shift-click = all four channels, Hard Sync | §9.3 G34–G41; `face-r4-2026-12-01.md` F1–F10 |

The tables below give the current face; a short **rN:** note in place says what an earlier revision
had where that helps to read the history. The renamed device was called `tg A`; the variants `tg B` and
`tg D` rest frozen in `_legacy/` with their v0.1 shells (§11). The displays redraw from the engine at
10 fps (voices) and 15 fps (scope), not §4's "≤ 30 fps" (`display-cost.md`). Checks 14 and 17 in §10
carry what Live showed.

How it was reached (local working files in `build/tg/design/`, gitignored): research
(`docs/research/notes/m4l-array-editors-and-displays-2026-11-30.md`, building on the aliasing notes),
a shared brief (`brief.md`), two rounds in which Claude and Gemini each pitched a face blind and
critiqued the other's mock-up (`pitch-*.md`, `critique-*.md`; round 2 after the user's feedback,
`brief-r2.md` §1), a merge revised with the user's feedback (`brief-r2.md` §5–§8), a grilling round
(Q1–Q14, §9 here), a final Gemini check of the drawing and the choice among three Damping variants.
The mock-up generators hold every rect below: `make_v7.py` (voices and scope panels, displays) with
`make_damping_variants.py`, variant A (perform, reverb and out panels); `png/v7-*.png` and
`png/damp-A-*.png` are their renders (light, dark, hover, network view).

Evidence: everything here is **[code]** (drawn in the mock-ups, built by the generator and checked by
`check_shell.py` and the smoke test in standalone Max) unless marked; **[open]** items are checks in
Max/Live (§10). Markers as in `AGENTS.md`.

## 1. Frame

| Item | Value |
|---|---|
| Face | **828 × 169 px** presentation area, `openinpresentation 1`; no fold-out in v0.1 (Q7). **G42:** was 852 with the meter; **r2:** was 864; the page column right of the voices display shrank from 30 to 18 px and everything right of the Voices panel moved left by 12 px (R5) |
| Panels (rounded 4, theme surface) | Voices 4 4 358 161 · Scope 366 4 164 161 · Perform 534 4 112 161 · Reverb 650 4 112 161 · Out 766 4 58 161 (**G42:** was 78, with the meter); 4-px gutters and 4-px outer margins (**r2:** v0.1 370 wide, then 378 / 546 / 662 / 778) |
| Page column | x 340, 18 px wide, right of the voices display: Edit Mode tab on top, a die at each of the Value, Level and Sync rows (§3.1) |
| Measures (house, aliasing v0.3b+) | `live.dial` 48-px boxes with name and value inside; single-line controls 15 px; Ableton Sans Medium 9.5 pt; whole-pixel rects; few titles (**r2:** none: the "Reverb" title became the Reverb On toggle) |
| Grid | Voice columns x = 48 + 36·k (k = 0 … 7), 34 px wide. Dial columns at a 54-px pitch inside each panel (perform 538 / 592, reverb 654 / 708, out 770). Shared lines across the face: dial row 1 y 6, dial row 2 y 58, power-glyph row y 112 (Sync On, Reverb On), label line y 128 (the Sync Len, Lo Cut and Hi Cut captions, Hard Sync, DC), **bottom line y 147** (Sync menus, Sync die, Sync Length, Phase, Lo Cut, Hi Cut, AA) |
| Themes | Live dynamic colours on every `live.*` object; displays on `live_lcd_bg`-style surfaces; light and dark both checked in the mock-up |

## 2. Colours (Q9)

| Role | Colour | Used on |
|---|---|---|
| **Freq read** | blue (aliasing's read accent, `#3cc6f0` dark; shaded darker in light themes) | freq read heads in the table band, freq arrows in the network |
| **Amp read** | pink (aliasing's former write accent, `#ff5c8a` dark; shaded darker in light themes) | amp read heads, amp arrows |
| **Active / performance** | Live's theme accent (`live_control_selection` or the dial's own accent) | Damping's arc, the X/Y crosshair, the sync flash and a voice on Manual, the selected or hovered voice in scope, network and columns |
| Neutral | Live's graphite greys | bars, oscillator strip, scope dots, table brightness, zone lines (20 Hz, ∅), the X/Y factor readout, the dice, all other dials |

Each colour has one meaning. The voices themselves stay monochrome, as in aliasing.

## 3. Elements

P: **A** = Automated and Stored, **S** = Stored Only, **H** = Hidden, — = no parameter. Rects
`x y w h` in face pixels. Long Names are frozen once a version is out (`.claude/rules/max-patch.md`).
Label comments: `live.comment` 9.5 pt, 13-px boxes, text inset 4 px; their exact glyph rows in Live
are [open] (§10, check 17) and may move by a pixel.

### 3.1 Voices panel (4 4 358 161)

| Element | Object | Long / Short name | Values | P | Rect |
|---|---|---|---|---|---|
| "Osc", "Table" | `live.comment` | | | — | 8 4 38 13, 8 16 38 13 |
| Channel tab | `live.tab`, vertical, 4 rows, `multiline 1`, `livemode 1` | Edit Channel | FM · Freq · Amp · Band | S | 8 35 38 60 |
| Voices display | `v8ui` `tg_voices.js` | | oscillator strip, one table band with both read heads, bars, the X/Y factor (§4.1) | — | 48 7 288 94 |
| "Value", "Level", "Sync" | `live.comment` | | | — | 8 103 38 13, 8 125 38 13, 8 146 38 13 |
| **Value row** (Q1) | 4 × 8 `live.numbox`, Float 0 … 1, 2 decimals; only the selected channel's row is visible, the other three hidden at the same rects | "1 FM" … "8 FM", "1 Freq Read" …, "1 Amp Read" …, "1 Band" … / "1 FM", "1 FreqRd", "1 AmpRd", "1 Band" | default 0.5 | A | 48+36k 104 34 15 |
| **Level** (Q2) | 8 `live.dial`, Tiny appearance, no name, no value | "1 Level" … / "1 Level" | 0 … 1, default 1 | A | 52+36k 121 25 23 |
| **Sync** (Q5, Q6a) | 8 `live.menu` with the painter `tg_paint_sync.js` (centred text, no arrow, outline flash) | "1 Sync" … / "1 Sync" | **r2: enum 22** (was 16), ordered by family: 0–5 1/32T 1/16T 1/8T 1/4T 1/2T 1/1T · 6–13 1/32 1/16 1/8 1/4 1/2 1/1 2/1 4/1 · 14–19 1/32D 1/16D 1/8D 1/4D 1/2D 1/1D (dotted = 1.5 × the straight value) · 20 Off · 21 "Man ‹note›" (voice 1 C … voice 8 G); default Off (R1) | A | 48+36k 147 34 15 |
| Edit mode | `live.tab`, vertical, 3 icon rows: pencil, fold, **r2:** up/down arrows for Rand (the die now means "roll this row"); icons 10 × 11 px on whole pixels | Edit Mode | Draw · Morph · Rand | S | **340 7 18 49** (v0.1 340 7 30 45) |
| **Row resets** (G28, G34) | 3 `live.text` buttons, `parameter_enable 0`, label "Reset", a 7-px reset glyph by `tg_paint_toggle.js` (rest tone 0.62, pressed the text tone); each listed right before its label's hover zone, so it lies in front | — | `reset 0` / `reset 1` / `reset 2` to the voices display: the shown channel's values to 0.5 (**Shift-click:** all four channels, G40), the levels to 1, every Sync to Off (Man included) (§5) | — | 36 104 11 15, 36 125 11 15, 36 147 11 15 |
| **Value die** (G24, G40) | `live.text` button, `parameter_enable 0`, label `Dice2`, drawn by `tg_paint_toggle.js` as a frameless 12 × 12 die with 2 pips | — | rolls the selected channel's eight values; **Shift-click:** all four channels (§5) | — | 340 105 18 15 |
| **Level die** | the same, label `Dice3` (3 pips) | — | rolls the eight levels | — | 340 126 18 15 |
| **Sync die** (G35) | the same, label `Dice4` (4 pips) | — | every voice not on Man gets a note value or Off (Off 6 / 26); inactive (`active 0`) while all eight voices are on Man | — | 340 148 18 15 |

**r2:** the page column's "XY" comments (the factor is drawn inside the voices display now, §4.1) and the
Trig button (MIDI note A fires every voice on Man, §7) are gone. **r3:** the dice sat 1 px higher.

### 3.2 Scope panel (366 4 164 161)

| Element | Object | Long / Short name | Values | P | Rect |
|---|---|---|---|---|---|
| Scope / network | `v8ui` `tg_scope.js` | | §4.2 | — | 368 6 160 157 |
| View switch | drawn by the display: "SCOPE · NET" in its header and, in the scope view, the L/R slide switch at its bottom right (G33); mirrored to a hidden-box `live.tab` (aliasing D45 pattern) | Display View / View | Scope · Net · L/R, default Scope | S | off the face |

### 3.3 Perform panel (534 4 112 161)

| Element | Object | Long / Short name | Values | P | Rect |
|---|---|---|---|---|---|
| X | `live.dial` 48 | Macro X / X | 0 … 0.7, default 0.35355 (centre) | A | 538 6 52 48 |
| Y | `live.dial` 48 | Macro Y / Y | 0 … 0.7, default 0.35355 | A | 592 6 52 48 |
| FM (the original's POWER, captioned "LET AURO") | `live.dial` 48 | FM Curve / FM | 0 … 1, default 0.504 | A | 538 58 52 48 |
| Read (the original's ALT, captioned "GOOTCH") | `live.dial` 48 | Read Curve / Read | 0 … 1, default 0.504 | A | 592 58 52 48 |
| **Sync On** (G37) | `live.text` toggle (mouse-up), label "Power": the reverb's power glyph, 2 px from the panel's left edge as the reverb's | Sync On / Sync | Off · On, default On; off = every voice on a note value runs as on Off (no grid restarts, its FM glides to its own value over 500 ms), Man keeps its MIDI restarts (gen~ `syncon`); Sync Length and its caption drawn inactive while off | A | 536 112 15 15 |
| "Sync Len" | a painter caption as the reverb's (`live.text`, label "~Sync Len", ignoreclick), inactive while Sync On is off (**r4:** "Sync Length"; v0.1–r3: `live.comment`) | | | — | 538 128 52 13 |
| **Hard Sync** (G41) | `live.text` toggle (mouse-up), a pill "Hard" as AA / DC, right above the Phase box (Phase's caption is gone; its info text names it) | Hard Sync / Hard | Off · On, default Off; off = a grid restart resets only the slow oscillator (as the original, no click), a MIDI trigger on Man the fast one too; on = every restart resets the fast one too (gen~ `xsyncfm` 1 / 2 through `+ 1.`); the fast oscillator's resets are declicked over 1 ms (`syncsoft`) | A | 592 128 52 15 |
| Sync Length | `live.numbox` LCD, enum | Sync Length / Sync Len | ×8 ×4 ×2 ×1 ×½ ×¼ ×⅛, default ×1 | A | 538 147 52 15 |
| Sync Phase | `live.numbox` LCD, Float | Sync Phase / Phase | −1 … 1, default 0 | A | 592 147 52 15 |

### 3.4 Reverb panel (650 4 112 161)

The original's R60L reverb, back since the face round (user, 2026-11-30); its DSP is studied and
ported in a round of its own (`devices/tg/TODO.md`), so ranges and defaults below are working values
until then.

| Element | Object | Long / Short name | Values (working) | P | Rect |
|---|---|---|---|---|---|
| Size | `live.dial` 48 | Reverb Size / Size | the original: −48 … 60 | A | 654 6 52 48 |
| Decay | `live.dial` 48 | Reverb Decay / Decay | 0 … 120 | A | 708 6 52 48 |
| Mod (the original's Daub) | `live.dial` 48 | Reverb Mod / Mod | 0 … 2 | A | 654 58 52 48 |
| Mix | `live.dial` 48 | Reverb Mix / Mix | 0 … 100 % | A | 708 58 52 48 |
| **Reverb On** (G26, G29, G39) | `live.text` toggle (mouse-up), label "Power": `tg_paint_toggle.js` draws a 9-px power glyph (on: the text tone, off: 45 % of the way from the panel tone); listed before Size's box | Reverb On / Reverb | Off · On, default On; off = the reverb is bypassed with a 30-ms crossfade, its tail cut and its processing skipped; on again starts from an empty reverb (gen~ `rvon`, `engine-interface.md`). When off the six reverb controls and the two captions are drawn inactive (G30); they stay editable | A | 652 112 15 15, on Sync On's row (r3: 652 4; r2c: a pill at 654 109 52 15) |
| "Lo Cut", "Hi Cut" | `live.text` captions without a parameter (label "~Lo Cut", ignoreclick, active 1; their hover zones behind them), centred; inactive while the reverb is off (r2c: `live.comment`) | | | — | 654 128 52 13, 708 128 52 13 |
| Lo Cut, Hi Cut | `live.numbox` LCD | Reverb Lo Cut / Lo Cut, Reverb Hi Cut / Hi Cut | 0 … 30 each | A | 654 147 52 15, 708 147 52 15 |

### 3.5 Out panel (766 4 78 161)

| Element | Object | Long / Short name | Values | P | Rect |
|---|---|---|---|---|---|
| **Damping** (G15) | `live.dial` 48, its arc in the theme accent (§2) | Damping / Damping | 2.3 ms … 23 s (time to −20 dB), exponential, default 2.3 s | A | 770 6 52 48 |
| Output | `live.dial` 48 | Output | −48 … 0 dB, default −6 dB | A | 770 58 52 48 |
| **AA** (G31, G38; in Run's former place) | `live.numbox` LCD, enum, the name in each item | Anti-Aliasing / AA | AA Off · AA 2× · AA 4×, default AA 2×; the voices at 2 × or 4 × the rate inside gen~ (`aa`, `port-decisions.md` §5; 4× up to 48 kHz, 2× up to 96 kHz); a switch dips the voice sum for 20 ms, the voices keep their state (r3: an Off · On toggle at 770 128, default Off) | A | 770 147 52 15 |
| DC | `live.text` toggle (mouse-up) | DC Block / DC | Off · On, default On | A | 770 128 52 15 (until r3: 770 147) |

Damping is a regular dial; only its accent arc sets it apart from the other dials.

**Count:** **67 automatable parameters** (48 per voice; Macro X, Macro Y, FM Curve, Read Curve; Sync On,
Sync Length, Sync Phase, Hard Sync; 6 reverb and Reverb On; Damping, Output, Anti-Aliasing, DC Block)
**+ 3 stored-only** UI states (Edit Channel, Edit Mode, Display View). The dice and the row resets are not
parameters. **No Mult parameters** (Q3a, §6). (History: v0.1 and r2 had 65; r2 swapped Trig for Reverb
On, r3 Run for Anti-Aliasing, r4 added Sync On, r5 Hard Sync.)

## 4. Displays

Both displays read gen~ state from two device-local buffers that gen~ writes (research note §3, §7;
names passed to the scripts by message, never `---` inside JS); the frame layout is
`engine-interface.md` §5:

| Buffer | Content | Written |
|---|---|---|
| `---tgstate` (1 channel, 49 frames) | [0–7] raw oscillator per voice (Par Sync output), [8–15] table slots (voice outputs), [16–23] `frx`, [24–31] `arx` (smoothed read positions), [32–35] the four X/Y factors, [36–43] sync-reset counters per voice, [44] the scope ring's write index, [45] D, [46] tempo, [47] transport, [48] the L/R ring's write index (r3) | every 64 samples |
| `---tgscope` (4 channels, ring of 2048 frames) | channels 0, 1: (f, a) of the 8 voices, interleaved (frame n carries voice n mod 8); channels 2, 3: the output's L and R (r3, the L/R view) | every D samples; the L/R ring every 2 samples at 48 kHz |

### 4.1 Voices (`tg_voices.js`, 48 7 288 94)

Per voice column (x = 48 + 36·k, 34 px):

| Band | y | Shows |
|---|---|---|
| Oscillator strip | 7–17 | the voice's raw oscillator as a bipolar stepped line (the original's "Oscillators" display, [observed: parser, `ParSync#29.o0 → XY 'Oscillators'.i1`]) |
| **Table band** (r2: one band) | 20–24 | brightness = the slot's current value (slot k = voice k+1's output, the shared table); the freq and the amp read heads both sit in it |
| Bars | 27–98 | the selected channel's 8 values (**72 px**, r2c; v0.1 68 px at 31–98), value from the bottom |

**r2:** v0.1 had two bands (freq 20–23, amp 25–28) showing the same data (the original's AmpTable
shares the FreqTable's data, `inventory.md` §5); r2 keeps one band of 5 px and gives the bars the rest
(user's request; R5). Gaps of 2 px stay between the strip, the band and the bars.

- **Read heads:** a 1-px line per voice through the band, exactly band-high (never taller): freq
  heads blue, amp heads pink. **Split heads (r2):** where a freq head and an amp head share a pixel
  column, the freq head takes the upper 3 px and the amp head the lower 2 px, so neither hides the
  other; a lone head is 5 px. Slot k sits at the centre of column k, so x = 65 + p · 36 for a read
  position p; p from 7.5 to 8 is drawn at the right edge (x 335), p ≥ 8 (decoupled, reading the empty
  slot) is parked there dimmed. The hovered or selected voice's two heads are 2 px wide in full colour,
  the others dimmed; per pixel column and colour the strongest state wins (full over dimmed over
  parked).
- **X/Y factor (r2, variant c; replaces the page column's "XY ×1.12" comments):** the selected
  channel's X/Y factor ("×1.12", `factorText`) at the top right of the bars, right-aligned 2 px from
  the display's right edge, baseline at face y 36, 8 pt in the quiet style of the "20 Hz" label: the
  zone tone at ×1.00, the label tone otherwise. A small **chip** in the display's background tone
  (radius 2, face y 28–38, from 3 px left of the text to the display's right edge) lies behind the text
  only when something lies under it: the factor is not ×1.00 (the beyond-audio hatch can be there), or
  bar 8 of the page reaches into the chip, or the page's zone line runs through the chip's rows (the
  chip then hides the dashes behind the text); otherwise no chip. The factor is quantised to its text, so
  it repaints only when the text changes.
- **Zone label and readout never overlap (V10, after Live round 6, defect 2):** with the readout on,
  the zone line's label (∅ on Freq / Amp, "20 Hz" on FM / Band) sits above its line as before, but
  **below** it when above would reach into the table band (the line within 9 px of the bars' top, e.g.
  Freq at Read Curve 0), and **left of the readout** (ending 2 px before its box) when it would overlap
  it; it gets a small **plate** in the display's tone when a bar under it (e.g. a tall bar 8) or the
  hatch reaches into its rows, so "20 Hz" stays readable over a tall bar. Neither the label nor its plate
  ever covers its line. Without the readout (tg B, tg D) the label is drawn as in v0.1. Switched on by the shell's `xyinside 1` (tg A only;
  `shell-interface.md` §3); without it (tg B, tg D) the display sends the text to the page column as
  in v0.1.
- **Zone lines** on the bars, neutral grey, dashed, moving with X/Y and the curves: FM page: the
  20 Hz line (rhythm below, tone above) and, while the X/Y factor of FM exceeds 1, a hatched band where
  value × factor > 1 (beyond audio); Freq and Amp pages: the line where the read position reaches 7
  with the ∅ symbol (drawn as a slashed circle: Ableton Sans has no U+2205); Band page: 20 Hz.
- **Hover or drag on a column** highlights that voice everywhere: its column (theme accent, 12 %), its
  heads, its figure in the scope (the others dimmed to 40 %), its arrows in the network; its values in
  units go to the scope's footer line (§4.2).
- Redraw: on value change, on hover, and on the state buffer at ≤ 30 fps (as built: engine-driven
  frames at most 10 per second, `display-cost.md`; the r2 band, split heads and factor readout are
  covered by the same frame key and gate).

### 4.2 Scope and network (`tg_scope.js`, 368 6 160 157 in r2; was 380 6)

- **Header** (y 6–19): "SCOPE · NET" (click switches; bold = shown), and in the scope view a
  **Center** pill at the right (resets X/Y to the centre).
- **Scope** (default view): a square plot of 130 × 130 px (15 16 130 130 in the box: face 383 22 in r2), x = freq read f,
  y = amp read a (both −1 … 1), each voice drawn as a fading 1-px line over its last 20 ms (the trail,
  `trail 1`, G32), from 0.35 (oldest) to 0.85 (newest) of the text tone (G36; v0.1–r2: dots with about
  50 ms persistence), monochrome; the hovered or selected voice in the theme accent.
- **L/R view** (G33): a 14 × 7 slide-switch glyph at the scope view's bottom right toggles the plot to
  x = left, y = right of the output (the newest 480 frames of the L/R ring, 20 ms), drawn in the trail's
  tones; the footer's hint and Display View change with it.
  **X/Y pad (Q4):** a crosshair at (Macro X, Macro Y) mapped onto the square; plain drag anywhere in
  the square moves it (writes Macro X and Macro Y), double-click or Center returns it to the centre.
- **Network** view (revised 2026-12-01, face r2; `net_model.ts`): the round-1 ring (8 voice nodes
  and the empty slot ∅ at the top; ring position p = 0 … 8, node k at p = k − 1, ∅ at 8). Per voice a
  **tail** dot at its read position on a track inside the ring (freq: outer track, 14 px inside the
  ring, solid blue; amp: inner track, 22 px inside, pink) and an arrow from the tail to the voice's
  node (freq solid, amp dashed), ending just short of the node's edge, freq a little before amp so both
  ends show. The read position is continuous, so a tail can sit between two nodes (the engine reads
  both slots, interpolated). A read of the voice's own slot is a small loop beside its node. Node fill
  = the slot's table value. The **selected** (or hovered) voice's arrows are bright and 1.3 px with
  arrowheads, its tails larger, its node ringed in the theme accent; the others are dimmed to 25 %
  (60 % when no voice is selected). The tails follow the engine's smoothed read positions (500 ms
  ramps); with the DSP off they come from the parameter values. Click a node = select the voice.
  **No X/Y dragging in this view.**
- **Rewiring** (G14, built 2026-12-01; only in `tg A`, switched on by the shell's `rewire 1`,
  shell-interface.md §4): **drag a tail to another node or to ∅** = set that voice's Freq Read (freq
  tail) or Amp Read (amp tail) to the value whose read position lands there at the current Read Curve
  and X/Y factor (the inverse of the read curve). Plain drag snaps to whole positions (a node or ∅);
  **Cmd**-drag (Ctrl on Windows) places the tail continuously (to 0.01), between nodes. ∅ sets the value
  to 1 (reads ∅ at every factor ≥ 1). At a factor below 1 the far end of the ring is out of reach:
  the reachable stretch of the track is drawn during the drag and the tail stops at its end (value 1;
  the footer says "max"). During the drag the grabbed tail has an accent ring and the node (or ∅) it
  lands on a ring in the channel's colour. Freq and amp tails on one node are told apart by their
  tracks (the radius of the press); several voices' tails on one spot: the selected voice's is
  grabbed, else the nearest, else the lowest voice, and hovering a tail highlights the voice a press
  would grab. A press on a tail without a drag only selects its voice; a press on empty space
  deselects. Write policy as the bar editor (§5): during the drag the values go to gen~ (and to the
  voices display, whose bar follows), at mouse-up the Value twin once; after mouse-up the tail stays at
  its target until the engine's read has caught up (at most 0.7 s). [code: `js/test/net.test.ts`;
  the message paths ran in standalone Max 9.2.1 with the mouse handlers called by message:
  `test/net/run_net.sh`, `build/tg/net/summary.txt`, 2026-12-01] [measured: real clicks in Live 12.4.16
  on the standalone Max 9.2.1, `live-test-2026-12-01.md` "Round 6" §6.5 (b): drag to node 7 → 0.855, to
  ∅ → 1.00, only the dragged read changes, one undo step; Cmd-drag and tg B: open]
- **Footer** (y 151–162): the hovered or selected voice in units, e.g. "3 · 39.2 Hz · reads 3.8 / 3.5
  · 1.2 kHz", shortened with "…" to fit; during a rewiring drag who reads what and the value
  ("3 reads 7 (freq) · 0.86", "3 reads empty (amp) · 1.00", "3 reads pos 4.64 (freq) · 1.00 max");
  otherwise a quiet hint ("x freq read · y amp read" / "drag a dot: rewire · click: select", without
  rewiring "click a node: select").

### 4.3 Sync flash (Q5, Q6a)

- On every sync pulse of a voice (note value, or Manual by MIDI; r2: Trig is gone), its Sync menu's
  **outline** lights in the theme accent for about 80 ms; nothing else (no dot). **Changed (user,
  2026-12-05, style guide §14 Q1):** the flash is a clock event, not the player's hand, so the outline
  lights in the text tone; built in tg's face review (`TODO.md`).
- How: the shell (or a v8 helper) watches the reset counters in `---tgstate` and sets an otherwise
  unused colour attribute of that `live.menu` for 80 ms; the change repaints the box and the painter
  draws the outline from it. No parameter changes, so no undo entries [hypothesis, check 14].
  Fallback without the painter: flash the native `bordercolor`.
- A voice on Manual shows its MIDI note ("C", "C♯", … "G", with the ♯ glyph U+266F) in the theme
  accent in the closed menu, with no outline; the outline is the sync flash alone. The list names the
  entry "Man ‹note›"; the painter finds it by its text, so the 16-item menus of tg B and the 22-item
  menus of tg A both work.

## 5. Editing (Q12)

- **Edit Mode Draw** (default): press and drag across the bars draws freehand (no modifier needed);
  **Shift**-drag draws a straight line from the press point; **Cmd**-drag (Ctrl on Windows) adjusts one
  bar finely (× 0.1); double-click a bar sets 0.5.
- **Morph:** dragging on any bar moves all 8 bars by the same delta from their values at mouse-down;
  beyond 0 or 1 they reflect (fold back: `v = 1 − |((v0 + Δ) mod 2) − 1|`).
- **Rand:** dragging bar i moves it by the delta and every other bar k by `w_k · delta`, `w_k ∈ [−1, 1]`
  drawn at mouse-down (some up, some down, more or less); fold at the edges.
- **Write policy:** during a drag the display sends the values to gen~ directly, so the sound follows
  at once; at mouse-up it writes each changed twin `live.numbox` once (research summary 6) [measured:
  one undo step for a one-bar drag, a NET drag and a dice roll on the standalone Max 9.2.1, check 13;
  Morph / Rand drags, drags over automation, aborted drags and the bundled Max: [open], checks 13, 29].
- The Value row edits the same parameters directly (type, drag, map); Level dials and Sync menus are
  ordinary `live.*` controls.
- **Dice (r2, R6):** a die right of each row, drawn without a button frame (pips: 2 Value, 3 Level,
  4 Sync). A click rolls that row once:
  - **Value die:** the selected channel's eight values, each uniform over 0 … 1; **Shift-click:** all
    four channels' 32 values (G40).
  - **Level die:** the eight levels, each uniform over 0 … 1.
  - **Sync die (G35):** every voice not on Man draws one of 26 faces: the 20 note values (1/32T … 1/1D)
    at 1 / 26 each and Off at 6 / 26; a roll that would change nothing is rolled again (up to 16 times).
    Voices on Man stay untouched; with all eight on Man the die is drawn inactive (the voices display
    sends `dicesync 0|1`). (r2: only voices on a note value, among the 20 note values.)
  The dice are `live.text` buttons without a parameter; the click goes to the voices display, which
  draws the numbers and writes them with the bar editor's write policy: each changed value to gen~ at
  once, and each changed parameter once to its `live.*` object. A roll is one undo step in Live
  [measured: check 13, `live-test-2026-12-01.md` "Round 6" §6.5].
- **Row resets (G28):** the reset glyph beside a row's label writes that row's defaults the same way:
  the shown channel's values to 0.5 (**Shift-click:** all four channels, G40), the eight levels to 1,
  every Sync to Off (Man included).
- **Shift** is read at the click: the button bangs `modifiers`, whose Shift goes into a cold `i`, then
  `dice 0 $1` / `reset 0 $1`; a Shift press alone does nothing. No double-click gesture (a `live.text`
  reports none).
- **r2:** the Rand mode's icon in the Edit Mode tab is now an up/down arrow pair (scatter around the
  drawn value), because the die means "roll this row".

## 6. X/Y (Q3a, Q4)

- **No Mult knobs, no XY link switches.** Macro X and Macro Y act inside gen~ on all four channels:
  each channel's values are scaled by a factor from the distance of (X, Y) to that channel's corner, the
  original's `4-corNer xY` law (`signal-flow.md` §5), which is [open] and measured before the engine
  change; at the centre every factor is 1. The four factors are written to `---tgstate` and the voices
  display shows the selected channel's at the top right of its bars ("×1.12", §4.1; **r2:** v0.1 showed
  it as "XY ×1.12" in the page column).
- The X/Y factors never set a parameter, so automation and undo stay clean.
- Gestures: the X and Y dials, or plain drag in the scope view (§4.2); Center or double-click resets.

## 7. MIDI (Q6)

- `notein`: a note's pitch class C, C♯, D, D♯, E, F, F♯, G (any octave) fires the sync pulse of voice
  1 … 8 **if that voice is on Man**; A fires every voice on Man; other pitch classes and velocity are
  ignored. Voices on a note value or Off do not react. **r2:** the Trig button, which also fired every
  voice on Man, is gone; note A is the way to fire them all.
- The incoming trigger is visible as the sync flash (§4.3); the Sync menus' info text names the
  mapping.

## 8. Push (Q11)

`live.banks`, 8 banks (names ≤ 11 characters), as built:

| Bank | Encoders 1–8 | Buttons |
|---|---|---|
| Main | Damping, Output, Macro X, Macro Y, FM Curve, Read Curve, Sync Length, Sync Phase | Sync On, Hard Sync, Anti-Aliasing, DC Block (v0.1: Run, Trig, DC Block) |
| Reverb | Reverb Size, Decay, Mod, Mix, Lo Cut, Hi Cut, Damping, Output | Reverb On |
| FM | 1 FM … 8 FM | |
| Freq Read | 1 Freq Read … 8 Freq Read | |
| Amp Read | 1 Amp Read … 8 Amp Read | |
| Band | 1 Band … 8 Band | |
| Level | 1 Level … 8 Level | |
| Sync | 1 Sync … 8 Sync | |

What Push shows of a Short Name and how it truncates bank names is [open] (research, push note).
Reverb On is the Reverb bank's button (`live.banks` "buttons"), next to the dials it switches; the dice
and resets are not parameters and have no Push control. What a Push button does with the three-step AA
(steps through, or only Off / on) is [open]. **The user wants to revisit Push as a whole:** not every
parameter needs a place there (2026-12-01, F7); the table above is the state until then.

## 9. Decisions (user, 2026-11-30)

| # | Decision | From |
|---|---|---|
| G1 | One voice per column, one channel page at a time (tall bars), the oscillator strip and the two table bands above the bars, Level and Sync under them. **Bands: replaced by G21** | feedback r1 1–3, r2 §5–§6 |
| G2 | The Value row stays visible (exact values, mapping, automation dots); bars 68 px, judged at the first load (§11). **Bar height: replaced by G21 (72 px)** | Q1 |
| G3 | Level as Tiny dials without a value; the value shows in the scope footer and Live's status bar | Q2 |
| G4 | No Mult controls; X/Y act on all four channels in gen~; the page's factor is shown read-only. **Where it shows: replaced by G25** | Q3, Q3a |
| G5 | X/Y pad = plain drag in the scope view; Center / double-click resets; network view clicks only select; links default on (moot with G4) | Q4 |
| G6 | Sync as a drop-down (`live.menu` + painter); the sync flash is the menu's outline only. **Choices: extended by G20. Flash tone: the text tone, not the accent (user, 2026-12-05, style guide §14 Q1; built in the face review)** | Q5, feedback "outline or dot" |
| G7 | MIDI pitch classes C–G fire voices 1–8 on Man, A fires all; a voice on Man shows its note. **The Trig button: removed by G23** | Q6, Q6a |
| G8 | Fixed width (864 px with G15), no fold-out in v0.1. **Width: replaced by G22 (852 px)** | Q7 |
| G9 | The original's Boost (fixed +9 dB shelves before the reverb, no panel control) is decided by A/B in the reverb round; no face element now | Q8 |
| G10 | Colour roles of §2 | Q9 |
| G11 | Names of §3 (index-first per voice; FM Curve / Read Curve with the face labels "FM" / "Read"; Macro X / Macro Y shown as "X" / "Y"; Reverb …) | Q10, user after v7 |
| G12 | Push banks of §8 (the Mult bank fell with G4; Reverb second). **Buttons: changed by G23, G26** | Q11, Gemini final check |
| G13 | Editor modes and gestures of §5. **Rand's icon: changed by G24** | Q12, feedback r1 10–11 |
| G14 | Rewiring in the network view: ~~v0.2~~ built in face r2 (2026-12-01): drag a tail to a node or ∅ sets Freq Read / Amp Read through the inverse read curve; snap to whole positions, Cmd continuous; tracks tell freq from amp; only in `tg A` (`rewire 1`) (§4.2) | Q13; user 2026-12-01 ("NET display fully functional", Claude's reading: an editor) |
| G15 | Damping as a **regular 48-px dial with its arc in the theme accent**, at the top of the Out panel above Output; Run and DC on the label and bottom lines below (**Run: replaced by G31; the lines: G38**). The user tried a big knob (in its own column, then on the perform grid) and chose this variant A over "off the face" and "a tiny unlabelled dial beside the levels" | Q14, user after v7, variants A–C |
| G16 | The reverb is part of the instrument and on the face; ported in a round of its own | user, 2026-11-30 (TODO) |
| G17 | Run stays (the user first proposed Live's device switch instead, then kept Run for its reset). **Replaced by G31** (Run off the face) | user |
| G18 | Hovering a voice highlights it in the columns, the scope and the network | feedback on the merge |
| G19 | Per-voice sync and X/Y are v0.1 (`port-decisions.md` D3) | user |

### 9.1 Face revision 2 (user, 2026-12-01)

From two rounds of drawings (r2, r2b) and three corrections drawn as r2c; the run's decisions R1–R6
are in `face-r2-2026-12-01.md`.

| # | Decision | From |
|---|---|---|
| G20 | **22 Sync choices**, dotted values added, ordered by family: triplets, straight, dotted, then Off and Man (indices 0–21, Off 20, Man 21; R1). Replaces G6's 16 choices | user, 2026-12-01: "ok, passt" |
| G21 | **One table band** of 5 px with both read heads, split in height where they share a pixel column (freq 3 px over amp 2 px); bars 72 px (face y 27–98). Replaces G1's two bands and G2's 68 px | user, 2026-12-01 (request, then "a little lower" in r2c; R5) |
| G22 | **Page column 18 px** (Edit Mode tab 340 7 18 49, its icons 10 × 11 px); everything right of the Voices panel 12 px further left; **face 852 × 169**. Replaces G8's width | user, 2026-12-01 (save horizontal space; "narrower still" in r2c; R5) |
| G23 | **Trig is gone** (button, parameter, Push button); MIDI note A still fires every voice on Man. Changes G7, G12 | user, 2026-12-01: "ja weg" |
| G24 | **A die per row**, frameless, 12 × 12 with 2 × 2 pips (2 Value, 3 Level, 4 Sync); each rolls its row once with the bar editor's write policy; not parameters (R6). Rand's tab icon becomes up/down arrows. Changes G13's icon | user, 2026-12-01: "ja, machen wir so"; size R5 |
| G25 | **The X/Y factor inside the voices display** (variant c): top right of the bars, 8 pt, quiet; a chip behind it when the factor is not ×1.00 or bar 8 reaches into it. The page column's "XY" comments go. Replaces where G4 shows the factor | user, 2026-12-01: "Variante c nehmen"; chip R4/R5 |
| G26 | **Reverb On**: the "Reverb" title becomes a `live.text` toggle (automatable, default on; off = bypass with a 30-ms fade, the tail cut, the processing skipped); when off only the toggle goes dark. In the Reverb Push bank. **Look: changed by G29, G30** | user, 2026-12-01: "ok" |
| G27 | **Key** (Root, Scale, a Key amount; a third Perform column) is a later step, after the user has heard r2 | user, 2026-12-01 |

### 9.2 Face revision 3 (user, 2026-12-01)

Drawn at 1× before building; details, Gemini's points and tests in `face-r3-2026-12-01.md` (S1–S10).

| # | Decision | From |
|---|---|---|
| G28 | **Row reset:** a 7-px reset glyph right of each row label (36 104/125/147 11 15, `live.text` buttons, no parameter), rest tone 0.62, pressed the text tone; `reset <n>` → the voices display writes the row's defaults (Value 0.5 for the shown channel, Level 1, Sync Off incl. Man) as a die does. **The dice 1 px lower** (340 105/126/148): on the rows' axis | user: variant a, tone 0.62; "the dice seem 1 px too high" (S1, S2) |
| G29 | **Reverb On as a power glyph** at the reverb panel's top left (652 4 15 15), no label; row 109 empty. Changes G26. **Place: replaced by G39** | user: "corner", then Gemini's "top left, no caption" (S3) |
| G30 | **Reverb off dims the reverb panel** (the six controls through a tricolor signature, so they stay editable; the captions through `active`). Replaces G26's "only the toggle goes dark" | user, Gemini (S4) |
| G31 | **AA replaces Run** (770 128): Anti-Aliasing / AA, default Off; Main bank button. Run's reset stays off the face. Changes G17. **Steps, default and place: replaced by G38** | user (S5, S6) |
| G32 | **Scope: more contrast and a 20-ms 1-px line trail** per voice instead of dots (tg A only) | user (S7, S8) |
| G33 | **Scope L/R view:** a slide-switch glyph at the scope view's bottom right toggles x freq read / y amp read ↔ x left / y right, the footer's hint changes with it; Display View Scope · Net · L/R | user (S9) |

### 9.3 Face revision 4 (user, 2026-12-01)

The user's first findings in Live after r3; drawn at 1× before building; details, Gemini's points and
tests in `face-r4-2026-12-01.md` (F1–F10); G39–G41 came in r5.

| # | Decision | From |
|---|---|---|
| G34 | **Overlays in front:** the Reverb On glyph is listed before Size's box, each row reset before its label's hover zone (the first box is the frontmost; r3 had them behind, and the boxes behind took the clicks) | user: "Reverb On cannot be clicked", "the resets do nothing" (F1, F2) |
| G35 | **The Sync die** rolls every voice not on Man to a note value or Off (Off weighted 6 / 26, as a fourth family beside the 6 triplets, 8 straight, 6 dotted); a roll always changes something; inactive while all eight voices are on Man | user, Gemini's weight (F3) |
| G36 | **The scope's line quieter:** the trail and the L/R trace at 0.35 → 0.85 of the text tone (r3: the dots' 0.5 → 1); the network's dots keep S7's contrast | user: variant a of four (F4) |
| G37 | **Sync On:** a power glyph at 536 112 above Sync Length; off = the note-value voices run free (no grid restarts, FM glides over 500 ms to its own value), Man keeps MIDI; Sync Length dims; Main bank button | user: a switch rather than "Off" in Sync Length, glyph alone, as far left as the reverb's and lower (F5) |
| G38 | **AA in three steps** (AA Off · AA 2× · AA 4×, default 2×) as an enum number box on the bottom line (770 147), **DC above it** (770 128) | user (F6) |
| G39 | **Reverb On's glyph at the Sync glyph's height** (652 112, 2 px from its panel's edge, above Lo Cut): both power glyphs on one row; it overlaps no other box any more. Changes G29 | user, lead's recommendation (F8) |
| G40 | **Shift-click on the Value die rolls all four channels** (FM, Freq Read, Amp Read, Band: 32 values); Shift-click on the Value row's reset sets all four back to 0.5; a plain click acts on the shown channel as before. The click bangs `modifiers` (Shift into a cold `i`), so a Shift press alone does nothing. No double-click (a `live.text` reports none; the first click already rolls) | user, research note `m4l-dice-randomise-gestures-2026-12-01.md` (F9) |
| G41 | **Hard Sync** ("Hard", 592 128 52 15, right above the Phase box, whose caption is gone, as DC above AA; "Sync Length"'s caption shortened to "Sync Len"; Off · On, default Off = `xsyncfm` 1: the grid as the original, MIDI triggers on Man heard; on = 2): the click at every grid pulse became an option; Main bank button | user by ear: 0 clearly better than 2; Gemini: 1, so Man stays audible; three places drawn, the user's own (c) taken (F10) |

### 9.4 No meter (user, 2026-12-04)

| # | Decision | From |
|---|---|---|
| G42 | **No meter on the face:** Live's device title bar already shows the output level. The Out panel shrinks to 766 4 58 161 (insets 4 left, 2 right, as Perform and Reverb), the face to **828 × 169**; every outer margin is 4 px. gen~ outs 1/2 go to `plugout~` only. Changes the Meter row of §3.5 and G22's width | user: "die output pegelanzeige kann weg", even paddings and margins |

Scope changes against `port-decisions.md`: §6's working names and the four Mult parameters are
replaced by §3 here; D3 records sync, X/Y and the reverb as v0.1.

## 10. Open checks in Max/Live

Numbers shared with the other TODO files (`TODO.md` root and `devices/tg/TODO.md` hold them).

| # | Check | Where |
|---|---|---|
| 13 | Undo and automation when a display writes 8 automatable twins at mouse-up: one undo step or eight? does arrangement recording capture it? (research P1–P4). **r2:** the same for a die (up to eight writes per click). **Undo shown:** a bar drag, a die roll (eight writes) and a NET rewiring drag are one undo step each [measured: Live harness 2026-12-01, standalone Max 9.2.1, `live-test-2026-12-01.md` "Round 6" §6.5, `build/tg/live/16-r2/clicks/log.json`]; arrangement recording open | root TODO |
| 14 | `live.menu` with a `jspainterfile`: does setting an unused colour attribute from the patch repaint it, so a painter can draw a flash? fallback `bordercolor` — **shown (yes):** setting `tricolor` repaints the Sync menus; the outline appears on 1/4, 1/8, 1/16 while playing; a Man voice's flash not caught [measured: Live harness 2026-12-01, bundled Max 9.1.5, `live-test-2026-12-01.md` §2.5, `zoom-sync-rows.png`] | root TODO |
| 15 | ~~A painter on a vertical `live.slider` as a large knob~~: dropped, Damping is a regular dial (G15) | root TODO |
| 16 | `v8ui` scope: points per frame at 30 fps in a 130-px square (8 × N), the gen~ ring writes (D = 4 … 16), Live's CPU meter; Push standalone loads `v8ui` or not (research P12, P13) | root TODO |
| 17 | tg's face at 1× in Live, light and dark: Tiny Level dials, 34-px Sync menus with "1/32T", 4-px table bands, 68-px bars, label glyph rows — **light theme shown:** Tiny dials readable, "1/32T" fits the 34-px menus, ♯ renders, bands, heads and bars follow the live state, glyph rows legible, no overlap of "Osc" and "Table" [measured: Live harness 2026-12-01, `live-test-2026-12-01.md` §2.5, "Round 2"]. Open: the dark theme, the NET view, whether 68-px bars are enough (by hand). **r2, light theme shown:** the 18-px tab's icons, the dice crisp at 1×, one band with split heads, "×1.00" inside the display, "1/4D", "1/8D", "1/1D" with margin, "1/32D" almost edge to edge but legible, a Man voice's note alone in the accent, the Reverb On pill filled / outlined, the NET view drawn; the factor on the ∅ line of Freq / Amp (finding 2) led to V10 (§4.1) [measured: Live harness 2026-12-01, standalone Max 9.2.1, `live-test-2026-12-01.md` "Round 6" §6.4, `build/tg/live/16-r2/face/`]. Open: the dark theme, the bars' height by hand | `devices/tg/TODO.md` |
| 22 | A parameterless button-mode `live.text` with a painter (the dice): a real click sends its bang, the painter sees it pressed — **click shown:** each real click on a die rolled its row once; the dice are not among the 65 parameters ("Round 6" §6.1, §6.5 (c)). Open: the pressed look | root TODO |
| 23–26 | **r2:** the dice in Live (23: rows and one undo step shown), the NET view's clicks and rewiring drag (24: view switch, select, drag to a node and to ∅, deselect, one undo step shown; Cmd-drag, tg B open), Reverb On (25: tail cut and empty restart without a click shown through the LOM; the switch-on burst at high Mix led to E7; by ear open), dotted Sync values on Live's transport (26: 1/4D and 1/8D on the grid shown; loops and jumps open) — all "Round 6" of `live-test-2026-12-01.md` | `devices/tg/TODO.md` |

## 11. Notes

- **Bar height:** 68 px are at the low end of Ableton's shipped draw editors (Melodic Steps 32,
  Rhythmic Steps 50, SQ Sequencer 75, Step Arp 99 px; research §1.1): about 3 semitones per pixel on
  the FM page (rhythm part 32 px, tone part 35 px at the default curve); Cmd-fine gives about 0.3.
  The user judges it at the first load (check 17); more height would cost the Value row (+17 px).
  **r2:** the one band gives the bars 4 px more (72 px).
- **The dice glyph** is 12 px, not the 11 px of the Gemini consult (R4) nor "minimally larger" than
  r2b's 9: 12 is the smallest box in which 2 × 2 pips keep 1 px of air everywhere, including the
  3-pip diagonal (R5, `build/tg/r2/mock-notes.md` D3). The 11-px fallback is one constant set in
  `js/src/kit.ts` (`DIE_LO` … `PIP_REST`). The glyph sits half a pixel above the 15-px row's centre
  (an even glyph in an odd row).
- **tg B and tg D** (R2; frozen in `_legacy/` since 2026-12-01, `_legacy/README.md`): both keep their
  v0.1 shells and load **copies** of the displays and painters from the main device's r3 build, which
  lie beside them. tg B shows the one band, the split heads, the 22-choice-ready Sync painter on its 16
  items and the new tab icons in its 30-px tab; it never sends `xyinside`, `dice`, `trail` or `rewire`,
  so its page column keeps the "XY" comments and its Trig. tg D's voices display has its own copy of
  the two-band layout constants. Changes to the main device do not reach them.
- **Painters and scripts** are tg's own files (`tg_*.js`), adapted from aliasing's TypeScript painters
  (ES5 for painters), never shared by name with aliasing (same-named dependency files in two devices
  collide, `docs/research/notes/m4l-presets-names-steps-2026-11-29.md` §2).
- The info texts (`parameter_info`, `annotation`) are written with the shell, for users, per
  `.claude/rules/device-readme.md`.
