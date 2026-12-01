# tg — face (v0.1)

The face of `tg` as decided with the user on 2026-11-30, before the shell is built. This file is the
reference when `tg.amxd` is generated; once the user has edited the shell in Max, the unfrozen `.amxd`
is the source of truth and this file is updated from it.

> **Built 2026-12-01.** The shell was generated from this spec in the overnight run as `tg A.amxd`
> (decision N1; `scripts/bootstrap_shell.py`, `shell.md`) and loaded in Live on its bundled Max 9.1.5
> (`live-test-2026-12-01.md`). The spec below is left as decided. Where the built device deviates:
> `overnight-2026-12-01.md` "Open questions for the user", S1–S9 (scope persistence, footer, dial arcs,
> flash attribute, double-click, meter, Damping scale, panels, Value rows). The displays' frame rates
> differ from §4's "≤ 30 fps": engine-driven redraws at 10 fps (voices) and 15 fps (scope, every other
> trail dot) (`display-cost.md`). Checks 14 and 17 in §10 carry what Live showed.

How it was reached (local working files in `build/tg/design/`, gitignored): research
(`docs/research/notes/m4l-array-editors-and-displays-2026-11-30.md`, building on the aliasing notes),
a shared brief (`brief.md`), two rounds in which Claude and Gemini each pitched a face blind and
critiqued the other's mock-up (`pitch-*.md`, `critique-*.md`; round 2 after the user's feedback,
`brief-r2.md` §1), a merge revised with the user's feedback (`brief-r2.md` §5–§8), a grilling round
(Q1–Q14, §9 here), a final Gemini check of the drawing and the choice among three Damping variants.
The mock-up generators hold every rect below: `make_v7.py` (voices and scope panels, displays) with
`make_damping_variants.py`, variant A (perform, reverb and out panels); `png/v7-*.png` and
`png/damp-A-*.png` are their renders (light, dark, hover, network view).

Evidence: everything here is **[code]** (drawn in the mock-up, nothing built or run in Max/Live yet)
unless marked; **[open]** items are checks in Max/Live (§10). Markers as in `AGENTS.md`.

## 1. Frame

| Item | Value |
|---|---|
| Face | **864 × 169 px** presentation area, `openinpresentation 1`; no fold-out in v0.1 (Q7) |
| Panels (rounded 4, theme surface) | Voices 4 4 370 161 · Scope 378 4 164 161 · Perform 546 4 112 161 · Reverb 662 4 112 161 · Out 778 4 78 161; 4-px gutters |
| Measures (house, aliasing v0.3b+) | `live.dial` 48-px boxes with name and value inside; single-line controls 15 px; Ableton Sans Medium 9.5 pt; whole-pixel rects; few titles (one: "Reverb", regular weight) |
| Grid | Voice columns x = 48 + 36·k (k = 0 … 7), 34 px wide. Dial columns at a 54-px pitch inside each panel (perform 550 / 604, reverb 666 / 720, out 782). Shared lines across the face: dial row 1 y 6, dial row 2 y 58, label line y 128, **bottom line y 147** (Sync menus, Trig, Sync Length, Phase, Lo Cut, Hi Cut, DC) |
| Themes | Live dynamic colours on every `live.*` object; displays on `live_lcd_bg`-style surfaces; light and dark both checked in the mock-up |

## 2. Colours (Q9)

| Role | Colour | Used on |
|---|---|---|
| **Freq read** | blue (aliasing's read accent, `#3cc6f0` dark; shaded darker in light themes) | freq read heads in the table band, freq arrows in the network |
| **Amp read** | pink (aliasing's former write accent, `#ff5c8a` dark; shaded darker in light themes) | amp read heads, amp arrows |
| **Active / performance** | Live's theme accent (`live_control_selection` or the dial's own accent) | Damping's arc, the X/Y crosshair, the sync flash and a voice on Manual, the selected or hovered voice in scope, network and columns |
| Neutral | Live's graphite greys | bars, oscillator strip, scope dots, table brightness, zone lines (20 Hz, ∅), all other dials |

Each colour has one meaning. The voices themselves stay monochrome, as in aliasing.

## 3. Elements

P: **A** = Automated and Stored, **S** = Stored Only, **H** = Hidden, — = no parameter. Rects
`x y w h` in face pixels. Long Names are frozen once a version is out (`.claude/rules/max-patch.md`).
Label comments: `live.comment` 9.5 pt, 13-px boxes, text inset 4 px; their exact glyph rows in Live
are [open] (§10, check 17) and may move by a pixel.

### 3.1 Voices panel (4 4 370 161)

| Element | Object | Long / Short name | Values | P | Rect |
|---|---|---|---|---|---|
| "Osc", "Table" | `live.comment` | | | — | 8 4 38 13, 8 16 38 13 |
| Channel tab | `live.tab`, vertical, 4 rows, `multiline 1`, `livemode 1` | Edit Channel | FM · Freq · Amp · Band | S | 8 35 38 60 |
| Voices display | `v8ui` `tg_voices.js` | | oscillator strip, two table bands, bars (§4.1) | — | 48 7 288 94 |
| "Value", "Level", "Sync" | `live.comment` | | | — | 8 103 38 13, 8 125 38 13, 8 146 38 13 |
| **Value row** (Q1) | 4 × 8 `live.numbox`, Float 0 … 1, 2 decimals; only the selected channel's row is visible, the other three hidden at the same rects | "1 FM" … "8 FM", "1 Freq Read" …, "1 Amp Read" …, "1 Band" … / "1 FM", "1 FreqRd", "1 AmpRd", "1 Band" | default 0.5 | A | 48+36k 104 34 15 |
| **Level** (Q2) | 8 `live.dial`, Tiny appearance, no name, no value | "1 Level" … / "1 Level" | 0 … 1, default 1 | A | 52+36k 121 25 23 |
| **Sync** (Q5, Q6a) | 8 `live.menu` with the painter `tg_paint_sync.js` (centred text, no arrow, outline flash) | "1 Sync" … / "1 Sync" | enum 16: 1/32T 1/16T 1/8T 1/4T 1/2T 1/1T 1/32 1/16 1/8 1/4 1/2 1/1 2/1 4/1 Off, "Man ‹note›" (voice 1 C … voice 8 G); default Off | A | 48+36k 147 34 15 |
| Edit mode | `live.tab`, vertical, 3 icon rows (pencil, fold, dice) | Edit Mode | Draw · Morph · Rand | S | 340 7 30 45 |
| "XY" and the page's X/Y factor (Q3a) | `live.comment` × 2, the second set by the shell ("×1.12"), centred | | read-only | — | 340 54 30 13, 340 68 30 13 |
| Trig | `live.text`, button mode | Trig / Trig | fires every voice on Man | A | 340 147 30 15 |

### 3.2 Scope panel (378 4 164 161)

| Element | Object | Long / Short name | Values | P | Rect |
|---|---|---|---|---|---|
| Scope / network | `v8ui` `tg_scope.js` | | §4.2 | — | 380 6 160 157 |
| View switch | drawn by the display in its header ("SCOPE · NET"), mirrored to a hidden-box `live.tab` (aliasing D45 pattern) | Display View | Scope · Net, default Scope | S | off the face |

### 3.3 Perform panel (546 4 112 161)

| Element | Object | Long / Short name | Values | P | Rect |
|---|---|---|---|---|---|
| X | `live.dial` 48 | Macro X / X | 0 … 0.7, default 0.35355 (centre) | A | 550 6 52 48 |
| Y | `live.dial` 48 | Macro Y / Y | 0 … 0.7, default 0.35355 | A | 604 6 52 48 |
| FM (the original's Power, "LET AURO" or "GOOTCH") | `live.dial` 48 | FM Curve / FM | 0 … 1, default 0.504 | A | 550 58 52 48 |
| Read (the original's Alt) | `live.dial` 48 | Read Curve / Read | 0 … 1, default 0.504 | A | 604 58 52 48 |
| "Sync Length", "Phase" | `live.comment`, centred | | | — | 550 128 52 13, 604 128 52 13 |
| Sync Length | `live.numbox` LCD, enum | Sync Length / Sync Len | ×8 ×4 ×2 ×1 ×½ ×¼ ×⅛, default ×1 | A | 550 147 52 15 |
| Sync Phase | `live.numbox` LCD, Float | Sync Phase / Phase | −1 … 1, default 0 | A | 604 147 52 15 |

### 3.4 Reverb panel (662 4 112 161)

The original's R60L reverb, back since the face round (user, 2026-11-30); its DSP is studied and
ported in a round of its own (`devices/tg/TODO.md`), so ranges and defaults below are working values
until then.

| Element | Object | Long / Short name | Values (working) | P | Rect |
|---|---|---|---|---|---|
| Size | `live.dial` 48 | Reverb Size / Size | the original: −48 … 60 | A | 666 6 52 48 |
| Decay | `live.dial` 48 | Reverb Decay / Decay | 0 … 120 | A | 720 6 52 48 |
| Mod (the original's Daub) | `live.dial` 48 | Reverb Mod / Mod | 0 … 2 | A | 666 58 52 48 |
| Mix | `live.dial` 48 | Reverb Mix / Mix | 0 … 100 % | A | 720 58 52 48 |
| "Reverb" | `live.comment`, regular weight | | | — | 666 109 52 13 |
| "Lo Cut", "Hi Cut" | `live.comment`, centred | | | — | 666 128 52 13, 720 128 52 13 |
| Lo Cut, Hi Cut | `live.numbox` LCD | Reverb Lo Cut / Lo Cut, Reverb Hi Cut / Hi Cut | 0 … 30 each | A | 666 147 52 15, 720 147 52 15 |

### 3.5 Out panel (778 4 78 161)

| Element | Object | Long / Short name | Values | P | Rect |
|---|---|---|---|---|---|
| **Damping** (G15) | `live.dial` 48, its arc in the theme accent (§2) | Damping / Damping | 2.3 ms … 23 s (time to −20 dB), exponential, default 2.3 s | A | 782 6 52 48 |
| Output | `live.dial` 48 | Output | −48 … 0 dB, default −6 dB | A | 782 58 52 48 |
| Run | `live.text` toggle (mouse-up) | Run / Run | Off · On, default On; its rising edge resets the engine (`port-decisions.md` §4) | A | 782 128 52 15 |
| DC | `live.text` toggle (mouse-up) | DC Block / DC | Off · On, default On | A | 782 147 52 15 |
| Meter | `live.meter~`, stereo, graphite colours | | | — | 838 8 14 153 |

Damping is a regular dial; only its accent arc sets it apart from the other dials.

**Count:** 65 automatable parameters (48 per voice, Macro X, Macro Y, FM Curve, Read Curve, Sync
Length, Sync Phase, Trig, Damping, 6 reverb, Output, Run, DC Block) + 3 stored-only UI states (Edit
Channel, Edit Mode, Display View). **No Mult parameters** (Q3a, §6).

## 4. Displays

Both displays read gen~ state from two device-local buffers that gen~ writes (research note §3, §7;
names passed to the scripts by message, never `---` inside JS) [proposal]:

| Buffer | Content | Written |
|---|---|---|
| `---tgstate` (1 channel, 48 frames) | [0–7] raw oscillator per voice (Par Sync output), [8–15] table slots (voice outputs), [16–23] `frx`, [24–31] `arx` (smoothed read positions), [32–35] the four X/Y factors, [36–43] sync-reset counters per voice, [44] the scope ring's write index | every 64 samples |
| `---tgscope` (2 channels, ring of 2048 frames) | (f, a) of the 8 voices, interleaved: frame n carries voice n mod 8 | every D samples (D to be fixed by check 16) |

### 4.1 Voices (`tg_voices.js`, 48 7 288 94)

Per voice column (x = 48 + 36·k, 34 px):

| Band | y | Shows |
|---|---|---|
| Oscillator strip | 7–17 | the voice's raw oscillator as a bipolar stepped line (the original's "Oscillators" display, [observed: parser, `ParSync#29.o0 → XY 'Oscillators'.i1`]) |
| Freq table band | 20–23 | brightness = the slot's current value (slot k = voice k+1's output, the shared table) |
| Amp table band | 25–28 | the same data (the original's AmpTable shares the FreqTable's data, `inventory.md` §5) |
| Bars | 31–98 | the selected channel's 8 values (68 px), value from the bottom |

- **Read heads:** a 1-px line per voice through its band, exactly band-high (never taller): freq
  heads blue in the upper band, amp heads pink in the lower. Slot k sits at the centre of column k,
  so x = 65 + p · 36 for a read position p; p from 7.5 to 8 is drawn at the right edge (x 335), p ≥ 8
  (decoupled, reading the empty slot) is parked there dimmed. The hovered or selected voice's two heads
  are 2 px wide in full colour, the others dimmed.
- **Zone lines** on the bars, neutral grey, dashed, moving with X/Y and the curves: FM page: the
  20 Hz line (rhythm below, tone above) and, while the X/Y factor of FM exceeds 1, a hatched band where
  value × factor > 1 (beyond audio); Freq and Amp pages: the line where the read position reaches 7
  with the ∅ symbol (drawn as a slashed circle: Ableton Sans has no U+2205); Band page: 20 Hz.
- **Hover or drag on a column** highlights that voice everywhere: its column (theme accent, 12 %), its
  heads, its figure in the scope (the others dimmed to 40 %), its arrows in the network; its values in
  units go to the scope's footer line (§4.2).
- Redraw: on value change, on hover, and on the state buffer at ≤ 30 fps.

### 4.2 Scope and network (`tg_scope.js`, 380 6 160 157)

- **Header** (y 6–19): "SCOPE · NET" (click switches; bold = shown), and in the scope view a
  **Center** pill at the right (resets X/Y to the centre).
- **Scope** (default view): a square plot of 130 × 130 px (395 22 130 130), x = freq read f,
  y = amp read a (both −1 … 1), all 8 voices as dots with about 50 ms persistence (an offscreen image
  faded each frame, research §7), monochrome; the hovered or selected voice in the theme accent.
  **X/Y pad (Q4):** a crosshair at (Macro X, Macro Y) mapped onto the square; plain drag anywhere in
  the square moves it (writes Macro X and Macro Y), double-click or Center returns it to the centre.
- **Network** view: the round-1 ring (8 voice nodes and the empty slot ∅ at the top), per voice a
  solid blue arrow from its freq read position and a dashed pink arrow from its amp read position;
  node fill = the slot's table value; the selected (or last touched) voice's arrows bright, the others
  at 25 %. Click a node = select the voice. **No X/Y dragging in this view.** Rewiring by dragging an
  arrow's tail is v0.2 (Q13).
- **Footer** (y 151–162): the hovered or selected voice in units, e.g. "3 · 39.2 Hz · reads 3.8 / 3.5
  · 1.2 kHz", shortened with "…" to fit; otherwise a quiet hint ("x freq read · y amp read" /
  "click a node: select").

### 4.3 Sync flash (Q5, Q6a)

- On every sync pulse of a voice (note value, Manual by MIDI or Trig), its Sync menu's **outline**
  lights in the theme accent for about 80 ms; nothing else (no dot).
- How: the shell (or a v8 helper) watches the reset counters in `---tgstate` and sets an otherwise
  unused colour attribute of that `live.menu` for 80 ms; the change repaints the box and the painter
  draws the outline from it. No parameter changes, so no undo entries [hypothesis, check 14].
  Fallback without the painter: flash the native `bordercolor`.
- A voice on Manual shows its MIDI note ("C", "C♯", … "G") in the theme accent in the closed menu; the
  list names the entry "Man ‹note›".

## 5. Editing (Q12)

- **Edit Mode Draw** (default): press and drag across the bars draws freehand (no modifier needed);
  **Shift**-drag draws a straight line from the press point; **Cmd**-drag (Ctrl on Windows) adjusts one
  bar finely (× 0.1); double-click a bar sets 0.5.
- **Morph:** dragging on any bar moves all 8 bars by the same delta from their values at mouse-down;
  beyond 0 or 1 they reflect (fold back: `v = 1 − |((v0 + Δ) mod 2) − 1|`).
- **Rand:** dragging bar i moves it by the delta and every other bar k by `w_k · delta`, `w_k ∈ [−1, 1]`
  drawn at mouse-down (some up, some down, more or less); fold at the edges.
- **Write policy:** during a drag the display sends the values to gen~ directly, so the sound follows
  at once; at mouse-up it writes each changed twin `live.numbox` once (research summary 6) [hypothesis,
  check 13].
- The Value row edits the same parameters directly (type, drag, map); Level dials and Sync menus are
  ordinary `live.*` controls.

## 6. X/Y (Q3a, Q4)

- **No Mult knobs, no XY link switches.** Macro X and Macro Y act inside gen~ on all four channels:
  each channel's values are scaled by a factor from the distance of (X, Y) to that channel's corner, the
  original's `4-corNer xY` law (`signal-flow.md` §5), which is [open] and measured before the engine
  change; at the centre every factor is 1. The four factors are written to `---tgstate` and the page
  column shows the selected channel's ("XY ×1.12").
- The X/Y factors never set a parameter, so automation and undo stay clean.
- Gestures: the X and Y dials, or plain drag in the scope view (§4.2); Center or double-click resets.

## 7. MIDI (Q6)

- `notein`: a note's pitch class C, C♯, D, D♯, E, F, F♯, G (any octave) fires the sync pulse of voice
  1 … 8 **if that voice is on Man**; A fires every voice on Man (as Trig does); other pitch classes and
  velocity are ignored. Voices on a note value or Off do not react.
- The incoming trigger is visible as the sync flash (§4.3); the info texts of Trig and the Sync menus
  name the mapping.

## 8. Push (Q11)

`live.banks`, 8 banks (names ≤ 11 characters):

| Bank | Encoders 1–8 | Buttons |
|---|---|---|
| Main | Damping, Output, Macro X, Macro Y, FM Curve, Read Curve, Sync Length, Sync Phase | Run, DC Block, Trig |
| Reverb | Reverb Size, Decay, Mod, Mix, Lo Cut, Hi Cut, Damping, Output | |
| FM | 1 FM … 8 FM | |
| Freq Read | 1 Freq Read … 8 Freq Read | |
| Amp Read | 1 Amp Read … 8 Amp Read | |
| Band | 1 Band … 8 Band | |
| Level | 1 Level … 8 Level | |
| Sync | 1 Sync … 8 Sync | |

What Push shows of a Short Name and how it truncates bank names is [open] (research, push note).

## 9. Decisions (user, 2026-11-30)

| # | Decision | From |
|---|---|---|
| G1 | One voice per column, one channel page at a time (tall bars), the oscillator strip and the two table bands above the bars, Level and Sync under them | feedback r1 1–3, r2 §5–§6 |
| G2 | The Value row stays visible (exact values, mapping, automation dots); bars 68 px, judged at the first load (§11) | Q1 |
| G3 | Level as Tiny dials without a value; the value shows in the scope footer and Live's status bar | Q2 |
| G4 | No Mult controls; X/Y act on all four channels in gen~; the page's factor is shown read-only | Q3, Q3a |
| G5 | X/Y pad = plain drag in the scope view; Center / double-click resets; network view clicks only select; links default on (moot with G4) | Q4 |
| G6 | Sync as a drop-down (`live.menu` + painter); the sync flash is the menu's outline only | Q5, feedback "outline or dot" |
| G7 | MIDI pitch classes C–G fire voices 1–8 on Man, A fires all; a voice on Man shows its note | Q6, Q6a |
| G8 | Fixed width (864 px with G15), no fold-out in v0.1 | Q7 |
| G9 | The original's Boost (fixed +9 dB shelves before the reverb, no panel control) is decided by A/B in the reverb round; no face element now | Q8 |
| G10 | Colour roles of §2 | Q9 |
| G11 | Names of §3 (index-first per voice; FM Curve / Read Curve with the face labels "FM" / "Read"; Macro X / Macro Y shown as "X" / "Y"; Reverb …) | Q10, user after v7 |
| G12 | Push banks of §8 (the Mult bank fell with G4; Reverb second) | Q11, Gemini final check |
| G13 | Editor modes and gestures of §5 | Q12, feedback r1 10–11 |
| G14 | Rewiring in the network view is v0.2 | Q13 |
| G15 | Damping as a **regular 48-px dial with its arc in the theme accent**, at the top of the Out panel above Output; Run and DC on the label and bottom lines below. The user tried a big knob (in its own column, then on the perform grid) and chose this variant A over "off the face" and "a tiny unlabelled dial beside the levels" | Q14, user after v7, variants A–C |
| G16 | The reverb is part of the instrument and on the face; ported in a round of its own | user, 2026-11-30 (TODO) |
| G17 | Run stays (the user first proposed Live's device switch instead, then kept Run for its reset) | user |
| G18 | Hovering a voice highlights it in the columns, the scope and the network | feedback on the merge |
| G19 | Per-voice sync and X/Y are v0.1 (`port-decisions.md` D3) | user |

Scope changes against `port-decisions.md`: §6's working names and the four Mult parameters are
replaced by §3 here; D3 records sync, X/Y and the reverb as v0.1.

## 10. Open checks in Max/Live

Numbers shared with the other TODO files (`TODO.md` root and `devices/tg/TODO.md` hold them).

| # | Check | Where |
|---|---|---|
| 13 | Undo and automation when a display writes 8 automatable twins at mouse-up: one undo step or eight? does arrangement recording capture it? (research P1–P4) | root TODO |
| 14 | `live.menu` with a `jspainterfile`: does setting an unused colour attribute from the patch repaint it, so a painter can draw a flash? fallback `bordercolor` — **shown (yes):** setting `tricolor` repaints the Sync menus; the outline appears on 1/4, 1/8, 1/16 while playing; a Man voice's flash not caught [measured: Live harness 2026-12-01, bundled Max 9.1.5, `live-test-2026-12-01.md` §2.5, `zoom-sync-rows.png`] | root TODO |
| 15 | ~~A painter on a vertical `live.slider` as a large knob~~: dropped, Damping is a regular dial (G15) | root TODO |
| 16 | `v8ui` scope: points per frame at 30 fps in a 130-px square (8 × N), the gen~ ring writes (D = 4 … 16), Live's CPU meter; Push standalone loads `v8ui` or not (research P12, P13) | root TODO |
| 17 | tg's face at 1× in Live, light and dark: Tiny Level dials, 34-px Sync menus with "1/32T", 4-px table bands, 68-px bars, label glyph rows — **light theme shown:** Tiny dials readable, "1/32T" fits the 34-px menus, ♯ renders, bands, heads and bars follow the live state, glyph rows legible, no overlap of "Osc" and "Table" [measured: Live harness 2026-12-01, `live-test-2026-12-01.md` §2.5, "Round 2"]. Open: the dark theme, the NET view, whether 68-px bars are enough (by hand) | `devices/tg/TODO.md` |

## 11. Notes

- **Bar height:** 68 px are at the low end of Ableton's shipped draw editors (Melodic Steps 32,
  Rhythmic Steps 50, SQ Sequencer 75, Step Arp 99 px; research §1.1): about 3 semitones per pixel on
  the FM page (rhythm part 32 px, tone part 35 px at the default curve); Cmd-fine gives about 0.3.
  The user judges it at the first load (check 17); more height would cost the Value row (+17 px).
- **Painters and scripts** are tg's own files (`tg_*.js`), adapted from aliasing's TypeScript painters
  (ES5 for painters), never shared by name with aliasing (same-named dependency files in two devices
  collide, `docs/research/notes/m4l-presets-names-steps-2026-11-29.md` §2).
- The info texts (`parameter_info`, `annotation`) are written with the shell, for users, per
  `.claude/rules/device-readme.md`.
