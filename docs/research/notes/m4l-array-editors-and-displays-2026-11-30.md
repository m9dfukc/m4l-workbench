# M4L array editors, gesture undo, gen~ state displays, banks and XY pads (2026-11-30)

Date: 2026-11-30 · Scope: Live 12.4.16, Max 9.2.1 (development) / 9.1.5 (Live's bundled Max) ·
Device context: `devices/tg/` — four per-voice "channels" of 8 values each (Freq Read, Amp Read,
FM, Band; 32 values 0 … 1), 4 Mult knobs, Power, Alt, 8 Levels, Damping, Output, On, DC Block
(≈ 51 parameters, `devices/tg/docs/port-decisions.md` §6); v0.2 adds 8 per-voice sync enums, an
XY → Mult pad and randomisers (D3). Face height 169 px.

**Evidence markers** as in `AGENTS.md`, plus **[user report]** (forum post, not confirmed by the
vendor). "[measured]" = a read-only scan of files on this machine done for this note: throwaway
scripts in `$TMPDIR` that reuse `patchers_in_amxd()` / `boxes()` from
`tools/src/m4l_tools/boxref.py` over the 225 `.amxd` files under `~/Music/Ableton/Factory Packs/`
(215 readable, CV Tools encrypted), plus `m4l-boxref` over Max's help/packages and Live's
resources (7,281 patch files). "[sourced: local …]" = the Max 9.2.1 documentation under
`/Applications/Max.app/Contents/Resources/C74/docs/`. Nothing was run in Max or Live.

Not repeated here (cited instead):
- `m4l-gui-patterns-2026-11-25.md`: control sizes (15-px controls, 48-px dials, 9.5-pt labels),
  theme colours, hidden-control counts, Granulator III's hidden mod-amount numboxes, Polyrhythm's
  27 × 15 table.
- `m4l-custom-ui-and-sync-2026-11-24.md`: `live.*` restyling, `jspainterfile` (legacy ES5 engine,
  dot API), one `v8ui` face + twin `live.*` parameters, `ParameterListener`, `param_connect`,
  Visible modes. **Correction to its A3/A6:** parameter-enabled `jsui` boxes do ship — 9 in MIDI
  Tools (§1.2); that scan had not covered the Factory Packs.
- `push-compatibility-2026-11-25.md` §2: `live.banks` messages, buttons, Visible modes on Push,
  Best-of bank, bank paging.
- `m4l-presets-names-steps-2026-11-29.md` §1.2/§1.5: list-valued parameters are stored as one
  hex-JSON `Blob` keyed by long name in presets; drag resolution of stepped `live.*` controls.

## Questions

1. How do shipped M4L devices present and edit arrays of 8–16 per-step / per-voice values, and
   what does each candidate object give for automation, undo, Push, theme and drawing?
2. How does Live's undo group one drawing gesture that sets 8 automatable parameters; can it be
   grouped; what does automation recording do?
3. How to display gen~ state at ~30 fps (8 table values −1 … 1, 16 read positions 0 … 8)?
4. How do shipped devices lay out `live.banks` for per-step / per-voice arrays?
5. Naming, visibility and randomise conventions for numbered arrays in shipped devices.
6. How do shipped devices build an XY control backed by two parameters?
7. (Follow-up) What are the options for a central Lissajous "scanning" XY scope of all 8 voices in
   M4L? The scope plots x = freq-table read, y = amp-table read, both −1 … 1 at audio rate, as dots
   with ~50 ms persistence (the original: Reaktor Scope-type XY, 380 × 380 px). In tg it is about
   140–160 px square.
8. (Follow-up) Which per-voice controls fit under 8 bar columns at a 30–38 px pitch, and is a tiny
   `live.dial` or a `live.numbox` the better selector for a 16-item sync enum?

---

## Summary: what this means for tg's face

1. **Use the SQ Sequencer pattern for the 4 × 8 editor.** One drawable bar editor per channel
   (not a parameter) writes 8 **Automated and Stored** `live.*` twins per channel (32 in all).
   It is the only shipped pattern that gives automation per value, Push per value and
   draw-across editing together. SQ Sequencer does exactly this: 7 lanes × 16 steps, 112 twins,
   two banks per lane. [measured: §1.1]
2. **The drawing layer: a transparent multislider over per-bar displays.** SQ Sequencer and
   Step Arp lay a fully transparent multislider (16 sliders, `contdata 1`, `spacing 2`) over 16
   single-bar multisliders that do the drawing. Melodic Steps does the same with a `ubutton`
   plus `mousestate` overlay. [measured: §1.1]
   - Multislider's native drag draws across bars (the help: Shift-drag pins one slider)
     [sourced].
   - A `v8ui` editor gives full control of look and hover; aliasing already has the `v8ui` +
     `Task` infrastructure. [code]
3. **The twins: `live.numbox`, Float 0 … 1, 15 px tall, 27–34 px wide.** Shipped widths: SQ 29,
   Polyrhythm 27–28, Vector Map 34. The twins can be visible as an LCD row or hidden boxes, as in
   Granulator III. [measured]
   - A row of `live.slider`s (shipped 18–29 × 82–101 px) is native per bar. It cannot draw
     across without the same overlay [hypothesis], so it buys little over the overlay plus
     numboxes.
4. **Do not make the 32 values a param-enabled multislider, `live.step` or `live.grid`.** Every
   shipped instance of those objects is Blob or single-value **Stored Only** (or Hidden): there is
   no automation lane and nothing on Push. [measured: §1.2; sourced: visibility table]
   - Melodic Steps, Rhythmic Steps, Step Arp and Mono Sequencer chose this deliberately for
     their step data.
   - It is the right choice only if the user prefers a clean undo history over automation.
5. **Undo grouping cannot be controlled by any API.** The LOM `DeviceParameter` and `Song` pages,
   the JS `ParameterListener` page and the SDK's `ext_parameter.h` contain no begin/end gesture
   or undo-step call. [sourced: §2.1]
   - The documented levers are visibility (Hidden; Visible with "Undo When Visible" off, which
     is **not automatable**), `live.remote~` (no undo, but it disables the parameter for the
     user), and Live 12.1.5's "only changed parameters get added to undo".
6. **Write policy (to test first, probe P1):** during a drag, drive gen~ directly for sound; write
   the 8 twins once at mouse-up (multislider `contdata 2`, or `v8ui` `ondrag` with button 0).
   That caps undo and automation writes at one value per parameter per gesture.
   [hypothesis; P1–P3]
   - A user report says that consecutive changes without mouse or keyboard input in between
     collapse into one undo step. That is unverified for `live.*` twins.
7. **Display: one small `---buffer~` written by gen~ and read by the face's `v8ui` in a `Task`
   at ≤ 30 fps** (24 values: 8 table values + 16 positions). This is aliasing's proven path
   (5 × 1024 table + heads). [measured: aliasing in use]
   - Decimate the gen~ `poke`s (for example once per 64 samples). [hypothesis]
   - No `snapshot~` fan-out: 24 objects would send 720 messages per second.
   - `live.meter~` only for per-voice levels.
   - No Factory Pack device reads a `buffer~` from JS: 0 of 225 containers contain
     `new Buffer`. Ableton draws live state with `lcd` (Granulator III) or `live.meter~`.
     [measured]
8. **Push banks: one bank per channel of 8, as SQ Sequencer ("Pitch", "Pitch2", …) and Vector Map
   ("Map Center": "1 Target Center" … "8 Target Center") do.** For tg that gives 4 channel banks
   + Levels + a Main bank (Mult 1–4, Power, Alt, Damping, Output) ≈ 6–7 banks, with On and DC
   Block as buttons. [measured: §4]
   - Shipped devices repeat favourites across banks (PitchLoop89 14, Bass 15) and leave
     parameters out (Granulator III: 68 of 116).
   - Shipped bank names are ≤ 11 characters; SQ Sequencer has the most banks (19).
9. **Names: put the index first in both names**, for example Long "1 Freq Read" / Short
   "1 Freq". Shipped precedents: Vector Map "1 Target Center" / "1 Center" and Slink MIDI
   "Band 01 Clock Divider" / "01 Divider". [measured: §5]
   - The index then survives truncation on Push and in narrow labels. [hypothesis]
   - SQ "PStep1" and Polyrhythm "Density 1" put the index last.
   - Fix long names before the first release: presets and Sets key on them.
10. **Randomise: Ableton mostly randomises Stored Only arrays from Hidden buttons.** Melodic
    Steps and Rhythmic Steps do this; Step Arp uses Automated per-lane "…Rand" buttons over Blob
    arrays. [measured: §5.3]
    - SQ Sequencer is the exception: its **Automated** RandomButton (in a Push "Random" bank)
      writes its 112 Automated step twins from inside the patch, against the guidelines' undo
      advice.
    - For tg, the randomiser writes the 32 twins once per click. Count the undo entries (P2)
      before choosing the button's own visibility.
11. **XY pad (v0.2):** shipped XY controls are a 2-D surface that is not a parameter plus two
    Automated twins. [measured: §6]
    - Max for Live Essentials' XY Pad: a 137 × 137 `pictslider` with "X Value" / "Y Value"
      numboxes.
    - Inspired by Nature (Vector devices): a 143 × 143 `jsui` field with edge `live.slider`s
      "X Offset" (155 × 18) / "Y Offset" (18 × 155) and 8-px multislider position bars.
    - `pictslider` uses bitmaps and outputs ints, so it does not follow the theme; use `v8ui`
      (or `jsui`) for a theme-following pad. A ~137–143 px square fits in 169 px.
12. **Theme:** multislider colours can take Live's dynamic colours (inspector, Dynamic tab) or be
    set at runtime from `live.colors`. Rhythmic Steps binds its bar knobs to
    `themecolor.live_control_selection`; SQ Sequencer and Step Arp use fixed RGBA. [sourced +
    measured]

Follow-up (questions 7–8):

13. **XY scope: a `v8ui` fed by a gen~-written ring `---buffer~`.** [hypothesis for the choice;
    facts in §7]
    - gen~ writes each voice's (x, y) every D samples into the ring, plus a write-index sample.
    - Each frame (≤ 30 fps) the `v8ui` reads the last ~50 ms per voice and draws them as dots.
      Persistence comes from alpha by age, or from an offscreen `MGraphics` image that is dimmed
      each frame.
    - In buffer form, "scanning" is simply the frame layout: frame n holds voice n mod 8. The
      reader knows the voice from the index, so no signal-domain multiplexing is needed.
    - Cost knob: points per voice per frame (D). How many dots `mgraphics` draws in 33 ms is
      **undocumented** (P12). aliasing's display is the only local baseline: a few per-pixel
      min/max paths per frame, not thousands of dots.
14. **`scope~` is the cheap fallback, but it does not fit "scanning" or "dots".**
    - It enters X-Y mode when both inlets get signals. In X-Y mode the help says it "uses an
      averaging algorithm" per `calccount` (2 … 8092), while the refpage says "a representative
      sample". Either way, a time-interleaved 8-voice signal would be averaged or subsampled across
      voices.
    - It has no persistence or fade attribute: the trace is replaced every `bufsize` × `calccount`
      samples, and the help gives `bufsize` 8 … 256. Dots vs lines is not documented (`drawstyle`:
      "an alternate drawing style").
    - MC inputs are documented (`mctrigchan` counts X and Y input channels). So 8 voices as two
      8-channel signals (16 gen~ outlets → 2 × `mc.pack~ 8`) into one `scope~` might give 8 traces
      **[open, P11]**.
    - Shipped XY precedent: only Max's Phase Scope example device (Max 6.0.7, 151 × 154,
      `calccount 8`) and the gen~ example `gen~.chaos` (218 × 218, `calccount 16`, `bufsize 256`).
      None of the 31 modern pack devices uses `scope~`; no shipped `scope~` uses a theme colour.
      [measured]
15. **No Jitter, no `lcd`.** [sourced + measured]
    - Ableton's vector displays use Jitter GL into `jit.pwindow`: Inspired by Nature 143 × 143;
      Poli, LFO and Envelope Follower via `jit.catch~` → `jit.gl.graph`. Ableton's help lists all
      Inspired by Nature devices as **not working on Push 3 standalone**.
    - `lcd` (Granulator II/III, PitchLoop89) and `jit.lcd` are marked **deprecated** in their
      Max 9 refpages.
16. **Per-voice sync selector under a 30–38 px column: an Enum `live.numbox`, LCD appearance
    (4), 15 px tall, about 32–34 px wide**, with items of ≤ 4–5 characters ("1/16", "1/8T", "Free",
    "Man"). [measured precedents; choice: hypothesis]
    - Shipped enum numboxes: Arrangement Looper's "Length Simple 1…4" 32 × 15 (14 items);
      Inspired by Nature's sync-rate numboxes 41–47 × 15 (19–22 items).
    - It shows the value as text and is dragged like any `live.*` control. MIDI mapping and Push
      (enum text on the display) are the same as for a dial or menu [sourced: visibility table;
      hypothesis on the Push display].
    - A tiny `live.dial` without name and value (25 × 23, appearance 1) shows no value, so the
      setting cannot be read on the face.
    - A `live.menu` that narrow ships only with ≤ 4-character items (SQ "Direction" 33 × 15,
      Vector Map 34 × 15). How it truncates longer items is undocumented (P16).
17. **Dial sizes, corrected:** the "tiny" (25 × 23) and the ~47 × 36 dials are both appearance 1
    (Tiny); the size depends on `showname`/`shownumber`. The smallest default-appearance dial
    shipped is 27 × 37 (value only; SQ Sequencer, PitchLoop89). [measured: §8]

---

## 1. Arrays of values: what shipped devices do

### 1.1 Devices with per-step / per-voice arrays [measured]

| Device (Max) | Arrays | Visible editor | Values live in | Automatable per value | Draw across |
|---|---|---|---|---|---|
| **SQ Sequencer** (9.0.7) | 7 lanes × 16 | transparent 16-slider multislider 508 × 75 (`contdata 1`, `spacing 2`, RGBA alpha 0) over 16 single-bar multisliders 29 × 75 at a 32-px pitch; none of them parameters | **112 `live.numbox` twins** "PStep1…16", "VelStep1…16", … (Float, Automated and Stored, 29 × 15; the inactive lanes' rows hidden) | **yes** | yes |
| **Step Arp** (9.0.7) | 6 lanes × 16 | transparent 16-slider multislider 338 × 99 over 16 single-bar multisliders 19 × 99 at a 21-px pitch | 6 `pattr` Blob, Stored Only (16 values each); per lane the Automated cursor parameters `<Lane>Step`, `<Lane>Value`, `<Lane>Min`, `<Lane>Max`, `<Lane>Rand` | no (only through the cursor) | yes |
| **Melodic Steps** (8.0.0) | 5 lanes × 16 | 80 single-bar multisliders 17 × 32 at an 18-px pitch, `ignoreclick 1`, under a `ubutton` (292 × 164) whose `mousestate` + `fader_logic_new` abstraction picks the bar under the mouse | the 80 multisliders themselves: Int, **Stored Only** | no | yes |
| **Rhythmic Steps** (9.0.7) | 5 lanes × 16 × 4 pages | 16 plain `slider`s 22 × 50 (`ignoreclick 1`, knob colour bound to `themecolor.live_control_selection`) under a `jsui` overlay (`sliderRangeControl.js`, 338 × 35) | 20 hidden multislider parameters "Alt-Steps[1]" …, **Blob**, Stored Only, size 16 | no | yes |
| **Mono Sequencer** (Essentials, 6.1) | 6 lanes (pitch, velocity, octave, duration, repeat, step enable) | `live.step` in mode 4 (extra1 bars), 358 × 105 per lane | the `live.step` objects, Blob, Stored Only | no | [hypothesis: yes] |
| Gated Delay (Creative Extensions, 8.0) | 2 step rows (delay, reverse) | `live.step` 257 × 20, mode 0 with only extra1 active | `live.step`, Blob, Stored Only / Hidden | no | [hypothesis] |
| **Vector Map** (8.6.0) | 4 arrays × 8 | 8 rows (`MapButton.maxpat`, 225 × 21) of `live.numbox` 34 × 15 + `live.menu` | the numboxes: "1 Target Center" …, Automated and Stored | **yes** | no |
| Slink MIDI (8.6.1) | 16 bands | `live.slider` 19 × 82 per band (Enum, `relative 1`), numboxes | the sliders, Automated and Stored | yes | no |
| Max EqGraphic31 (Building Tools, 6.0.7) | 31 bands | `live.slider` 18 × 101 per band | the sliders, Float, Automated and Stored | yes | no |
| Bass (Creative Extensions, 8.0) | 8 | `live.slider` 21 × 97 / 29 × 97 | Automated and Stored | yes | no |
| Stages / Retrigger (MIDI Tools, 8.6.4) | slider banks | `jsui` `pdm.jsui.sliderbank.js`, 137–143 × 76–77, `parameter_enable 1`, no saved parameter attributes; the embedded JS has `onclick`/`ondrag` but no `getvalueof`/`setvalueof` | not determined | not determined | yes |

Notes:
- **The overlay trick.** SQ Sequencer, Step Arp, Melodic Steps and Rhythmic Steps all separate
  a single mouse surface on top from per-bar display objects below. The top layer is a
  transparent multislider, a `ubutton` + `mousestate`, or a `jsui`.
- **The SQ data path:** the editor and the randomiser send a lane list to `s ---LaneValues`.
  `Numbers.maxpat` receives it (`r ---LaneValues` → `route <lane>` → `route 0 … 15`, 16 outlets)
  and feeds the 16 `live.numbox` parameters. The numboxes go back through `pak` (16) into the
  display multisliders with `setlist`. [measured: wiring of `SQ Sequencer.amxd`; `p Random`
  sits inside `p CacheAndModifyValues`]
- **Bar geometry for a 169-px face:**
  - Melodic Steps stacks 5 lanes of 32-px bars (lane bpatchers 288 × 31) in 164 px.
  - Rhythmic Steps stacks 4 lanes of 37 px (bpatchers 494 × 37).
  - Bar pitch is 18–32 px with 1–3 px gaps.

### 1.2 Parameter type and visibility of list-valued objects (all shipped files) [measured]

`m4l-boxref`-style scan of 7,281 files (Max help/packages, Live resources, Factory Packs):

| Object | Parameter type | Stored Only | Hidden | Automated and Stored |
|---|---|---|---|---|
| `live.grid` (113 boxes) | Blob (3) | 107 | 6 | 0 |
| `live.step` (51) | Blob (3) | 47 | 4 | 0 |
| `multislider`, parameter-enabled, in M4L devices | Int 88 / Blob 81 / Float 15 | 184 | 0 | **0** |
| `jsui`, parameter-enabled (9 boxes, MIDI Tools only) | not saved (no `valueof` block) | — | — | — |

- The visibility table of the Max user guide limits **Automated and Stored** to int, float and
  enum, and assigns "multi-value" data to **Stored Only** or **Hidden**. It also says "Stored"
  includes "recorded in Live's undo history". [sourced: local `userguide/content/parameter_mode.json`]
- A Blob parameter has no clip modulation and no range. [sourced: local `paraminspector.maxref.xml`]
- What Live stores for a list-valued parameter is one JSON entry in the preset/Set Blob, keyed
  by long name (`"Alt-Steps[1]" : [ … 16 values ]`). There is no automation lane and nothing on
  Push. [measured earlier: `m4l-presets-names-steps-2026-11-29.md` §1.2; sourced: visibility table]
- The SDK enums agree: `PARAM_TYPE_FLOAT = 0, INT, ENUM, BLOB, FILE`;
  `PARAM_VISIBILITY_VISIBLE = 0, STOREONLY, HIDDEN`. [sourced: `ext_parameter.h`]
- Whether a **single-slider** multislider set to Float can be switched to Automated and Stored
  is not shown by any shipped file. **[open, P5]**

### 1.3 Candidates for tg's 4 × 8 editor

| Candidate | Automation per value | Undo | Push | Theme | Draw across | Effort |
|---|---|---|---|---|---|---|
| Param-enabled multislider per channel (Blob) | no [sourced] | Stored Only: patch-set values flood the undo history [sourced: guidelines] | no | dynamic colours [sourced] | yes, native [sourced: help] | low |
| Single-bar multislider per value, Stored Only (Melodic Steps) | no | as above | no | dynamic colours | only with an overlay | medium |
| `live.step` (mode extra1 bars) | no (Blob) [measured] | as above | no | `live.*` palette [hypothesis] | [hypothesis: yes] | low; values are ints, extra1 range |
| `live.grid` | no (Blob) | as above | no | `live.*` palette | cells, discrete only | low; unsuitable for 0 … 1 |
| Row of `live.slider` (+ `jspainterfile`) | yes | per user drag: native (granularity [open]) | yes, via banks | native / painter | no; one control captures the mouse [hypothesis] | low (+ ES5 painter) |
| Row of `live.numbox` | yes | native | yes | native | no | low |
| **Overlay editor (multislider or `v8ui`) + 8 Automated twins per channel (SQ pattern)** | **yes** | the editor sets twins from the patch → undo entries; grouping **[open, P1]** | **yes** | multislider: dynamic colours; `v8ui`: by hand | **yes** | medium (multislider) / high (`v8ui`) |
| Parameter-enabled `v8ui` per channel (`getvalueof`/`notifyclients`) | no: list value → Blob/Stored Only [hypothesis from §1.2] | `notifyclients` undo **[open]** | no | by hand | yes | high |

---

## 2. One gesture across 8 parameters: undo and automation recording

### 2.1 APIs (none groups undo) [sourced]

- **LOM `DeviceParameter`:** properties `automation_state` (0 none, 1 active, 2 **overridden**),
  `value`, `display_value`, `state`, `is_enabled`, …; functions `re_enable_automation`,
  `str_for_value`, `__str__`. It has **no gesture, undo or begin/end call**.
  (https://docs.cycling74.com/apiref/lom/deviceparameter/)
- **LOM `Song`:** `can_undo`, `can_redo`, `undo()`, `redo()`, `session_automation_record`,
  `re_enable_automation`; no undo-step grouping. (https://docs.cycling74.com/apiref/lom/song/)
- **JS `ParameterListener`:** `getvalue`, `setvalue`, `setvalue_silent`, `silent`; nothing about
  undo, gestures or threads. (https://docs.cycling74.com/apiref/js/parameterlistener/)
- **Max SDK `ext_parameter.h`:** `object_parameter_value_changed(…, blobnotify)` and
  `…_nonotify`; no undo or gesture function. The only trace is an uncommented constant
  `PARAMETER_GESTURE_INDEX = 999999`.
  (https://raw.githubusercontent.com/Cycling74/max-sdk-base/main/c74support/max-includes/ext_parameter.h)
- None of the local refpages or user guide pages mention "gesture" for parameters (grep of
  `C74/docs`; only `bpatcher` and MC panning use the word). [measured]

### 2.2 What creates an undo entry, by path

| How a value reaches a Live parameter | Undo | Source |
|---|---|---|
| user drags a `live.*` control | an undo entry; one per drag or one per value is undocumented | **[open, P1]** |
| patch sends a number into an Automated and Stored or Stored Only `live.*` | "will flood the undo history when controlled from inside the patch" | [sourced: `reference/m4l-production-guidelines.md` §Undo History] |
| `assign <float>` to `live.dial` / `live.slider` | displayed and output, "will not be stored"; with Stored Only "will not add the new value to the Live application's undo chain" | [sourced: local `live.slider`/`live.dial` refpages] |
| `set <float>` (the feedback-free twin idiom) | "Sets and displays the current value without triggering any output"; effect on undo and on the stored value undocumented | **[open, P10]** |
| Hidden | not stored, not on Push, "not recorded in Live's undo history" | [sourced: local `parameter_mode.json`] |
| Visible / Visible (Not Stored) with "Undo When Visible" off | "becomes invisible to Live's Undo system"; on Push in banks; **not automatable**; Live 12.4: "Parameters in Max for Live devices can now be made non-automatable or non-undoable" | [sourced: local `parameters.maxref.xml`; Live 12 release notes 12.4] |
| `live.object` `set value` | "added to the undo stack in Live" (Andrew Pask); "if many things are done to live.object without doing something else with the mouse / keyboard in between, all of the actions are consolidated into the same undo" | [sourced: local `live_api.json` "adds to undo history"; user report: C74 forum "Undo History"] |
| `live.remote~` | "no undo steps are created"; automation disabled while connected; the parameter is disabled for the user (like a Macro mapping) | [sourced: local `live.remote~.maxref.xml`] |
| a value equal to the current one | Live 12.1.5: "Max for Live Parameters: only changed parameters get added to undo"; also "improvements to Stored Only parameters and undo/redo" | [sourced: Live 12 release notes 12.1.5] |

Grouping options that exist:
- (a) Write fewer times: multislider `contdata` 0 = list at mouse-down and mouse-up, 2 = mouse-up
  only, 1 = continuous [sourced: local `multislider.maxref.xml`]. For `v8ui`, `ondrag` with button
  0 marks the gesture end [sourced: earlier note A3].
- (b) Rely on the reported consolidation [user report].
- (c) Leave undo through a visibility mode, which loses automation.

No source describes merging several parameters into one named undo step. [sourced: absence in
LOM, JS, SDK, refpages]

### 2.3 Automation recording and override [sourced unless marked]

- **Arrangement:** with Automation Arm on and recording, "all changes of a control" are recorded
  (Live 12 manual §25.1). Each parameter has its own lane, so a drawn gesture over 8 twins writes 8
  lanes. [hypothesis: lanes per parameter, as for any device]
- **Session:** "When using the mouse, recording stops immediately when you let go of the mouse
  button" (touch). Hardware knobs keep recording to the loop end (latch) (§25.2.1). Which
  behaviour applies to twins set from the patch during a `v8ui` drag is **[open, P3]**.
- **Override:** changing an automated control while not recording turns its automation LED off;
  the automation "is therefore *overridden*"; Re-Enable Automation brings it back (§25.4). The LOM
  exposes this as `automation_state` 2. Whether values set from inside the patch override the
  automation the same way is [hypothesis: yes] **[open, P4]**.
- If automation playback of 32 lanes into gen~ costs CPU, the guidelines suggest "Defer
  Automation Output" or a higher "Update Limit" (§CPU Load).

### 2.4 Reports on undo floods [user report]

- C74 forum "Clogged undo history in Live due to randomization controls" (2025): "each time a
  parameter is changed it adds to the Live undo history". The proposed way out is
  `live.remote~` / `M4L.api.DeviceParameterRemote`, with the problem that its ids change per load.
- C74 forum "Parameter Modulation…without Adding to Undo History": Hidden stops the entries but
  loses MIDI mapping; one poster drives Hidden objects from a visible automatable one. A poster
  quotes the Live 12.1.5 beta note above.
- C74 forum "Undo History": `mousefilter` "creates an additional undo step if there's any
  parameter after it that's not hidden".
- Ableton help article 209066909 "Unable to undo due to certain Max for Live devices": the fix is
  to set the objects to Hidden (from the search snippet; the page returned HTTP 403 to the fetch).

---

## 3. Showing gen~ state at ~30 fps

### 3.1 Documented facts [sourced]

- **gen~ `buffer`:** "a shared reference to an external MSP buffer~ … Modifying the contents in a
  Gen buffer is directly modifying the contents of the MSP buffer~". `data` is local, 64-bit;
  `buffer` "converts from the bit resolution of the MSP buffer~ object (currently 32-bit floats)
  for all read and write operations, and may be less efficient". (local
  `userguide/content/gen/_gen_overview.json`, `gen~_operators.json`)
- **Device-unique names:** a name starting with `---` is replaced "with a unique-to-Live number"
  per device (local `m4l/live_symbols.json`).
- **JS threads:** "The JavaScript engine in Max always executes code in the low priority thread";
  events from the high-priority queue are deferred to it. `jsui` has the same limitation (local
  `javascript.json`, `custom_ui_objects.json`). `Task` is the timer of the legacy engine; `v8`
  adds `setTimeout`/`setImmediate`. jspainter scripts may not use `Task`.
- **JS `Buffer`:** `peek(channel, frame, count)` returns an array; `poke` "is more efficient …
  once with an array". Nothing about locking or threads is documented
  (https://docs.cycling74.com/apiref/js/buffer/).
- **`snapshot~`:** reports at `interval` ms or on bang; in the scheduler thread with Scheduler in
  Audio Interrupt it reports at the scheduler-time offset (local `snapshot~.maxref.xml`).
  `mc.snapshot~` outputs voice by voice, not one list (local `mc.snapshot~.maxref.xml`).
- **`live.meter~`:** a mono signal meter; `interval` 10 ms … 2 s, default 50 ms;
  `threshold_db` limits redraws (local `live.meter~.maxref.xml`).

### 3.2 Options for 8 table values + 16 positions

| Option | Path | Thread | Load at 30 fps | Where used |
|---|---|---|---|---|
| **gen~ `Buffer` → `---buffer~` (24 samples) → `v8ui` `Buffer.peek` in a `Task`** | `poke` in gen~; one `peek` per channel per frame | gen~ writes in the audio thread; the JS reads in the low-priority thread | 1–2 `peek` calls per frame; `poke` cost per sample unless decimated [hypothesis] | **aliasing** (`aliasing_display.ts`: `Task` at 33 ms, `tableBuf.peek`, `headsBuf.peek`; gen~ `Buffer atab`, `aheads` bound by `@atab ---atab`) [measured: in use since v0.1; display CPU on/off (aliasing G6) not measured] |
| 24 gen~ outlets → 24 `snapshot~ 33` → `pak` → `v8ui` | 24 outlets, 24 objects | `snapshot~` output in the scheduler; the JS defers it to low priority | ≈ 720 messages per second + 24 boxes | shipped devices use 1–9 `snapshot~` for single values: PitchLoop89 6 (25/50 ms), Granulator II 9, Slink MIDI 4 [measured] |
| `live.meter~` per voice | 8 gen~ level outlets | meter object, own interval | 8 objects, levels only | Re-Enveloper 6, PitchLoop89 4, Granulator III 2, Vector Grain 2 [measured] |
| `lcd` fed with drawing messages | messages (`paintrect`) | low priority | depends on the message rate | Granulator III `p DrawRealTimePositions` → `lcd` 693 × 64 over `waveform~` [measured] |
| Multislider with `ignoreclick 1` as a bar display | a list from `snapshot~`/JS | low priority (drawing) | small | Inspired by Nature: 8-px position bars beside the XY field [measured] |

- No Factory Pack device reads a `buffer~` from JS: a byte search for `new Buffer` in 225
  containers finds none. `new Task` appears in MIDI Tools (2–4 per device) and the Vector devices
  (1 each). [measured]
- Torn reads (gen~ writing while the JS reads) only cost one wrong frame in a display.
  [hypothesis]
- On Push 3 standalone the `v8ui` and its `Task` would run without a display
  (`push-compatibility-2026-11-25.md` §3). [inference there]

---

## 4. Push banks for arrays of 8 [measured unless marked]

### 4.1 Bank layouts of devices with arrays

| Device | Banks | Array banks | Other banks | Repeats / left out |
|---|---|---|---|---|
| **SQ Sequencer** | 19, all named | **two per lane of 16**: "Pitch" = PStep1–8, "Pitch2" = PStep9–16; the same for Octave, Velocity, Length, TimeShift, Ratchet, Condition | 0 Main, 1 Detail, 2 Random (RandomSelect, RandSteps, StepScramble, ResetSteps), 3 LaneLock, 18 Clock/Misc (last) | 144 slots, 139 unique, 5 repeated; 30 of 168 automatable left out |
| **Vector Map** | 9, built at load with `live.banks new …` | **one per array of 8**: "Map Index" = "1 Particle Index" … "8 Particle Index"; "Map Attribute", "Map Center", "Map Width" | 0 Main, Particles, Attractor, Flowfield, Emitter | — |
| **Step Arp** | 4 | **cursor bank** "Details": Tabs, `<Lane>Step`, `<Lane>Value`, `<Lane>Min`, `<Lane>Max`, `<Lane>Rand`, rewritten per selected lane by `live.banks edit 2 Details 0 Tabs 1 VelStep 2 VelValue …` | Main, Order, Misc | 29 of 52 automatable outside the saved banks (the other lanes' cursors) |
| Rhythmic Steps | 1 saved ("Main"), edited at runtime (`edit 0 Main 0 "Lock Length 1"`, `edit 0 Timing 1 "Shuffle 1" …`) | — (step data is Blob) | — | 20 of 26 left out |
| Poli | 9 | — | uses a chooser parameter: `edit 1 Oscillators 0 "Push Osc Parameter Chooser" …`, `edit 6 "Mod Matrix" 0 "Push Modulation Target Chooser" …` | 27 of 70 left out |
| Granulator III | 8 | — | "Main" repeats Grain Mode, Position, Scan, Grain Size, Shape from "Grain" | 7 repeated, 68 of 116 left out |
| PitchLoop89 | 8 | Left/Right pairs side by side | Perform-1/-2 repeat the playing controls | 14 repeated, 1 of 49 left out |

- **Pattern "one bank per array of 8": yes.** SQ Sequencer (per half-lane) and Vector Map (per
  array) do it.
- **Alternative "cursor":** Step Arp exposes one step selector + one value per lane instead of
  16 values.
- **Alternative "chooser":** Poli rewrites a bank from a chooser parameter.
- **Limits:**
  - 8 encoders per bank (plus 7 usable buttons; `push-compatibility` §2.2).
  - No maximum bank count is documented (`live.banks` refpage); the most shipped is 19.
  - Shipped bank names are 2–11 characters, ASCII ("Oscillators", "Clock/Misc", "TimeShift2").
  - The width of the Push display per bank name and per parameter name is undocumented
    **[open, P8]**.

---

## 5. Names, visibility and randomise in shipped devices [measured]

### 5.1 Naming of numbered parameters (Long / Short)

| Style | Examples |
|---|---|
| Index first | Vector Map "1 Target Center" / "1 Center", "1 Particle Index" / "1 Index"; Slink MIDI "Band 01 Clock Divider" / "01 Divider", "Band 01 Toggle" / "01 Toggle" (zero-padded) |
| Index last, spaced | Polyrhythm "Density 1" / "Density" (the short name drops the index); Map8 "Bypass 1" / "Bypass 1"; Rhythmic Steps "Length Chance 1" / "Len Chance 1"; Granulator III "Env 1 Attack" |
| Index last, no space | SQ Sequencer "PStep1" … "PStep16", "VelStep1" (Long = Short); Map8 "Curve1" / "Map" |
| Max's automatic suffix | Melodic Steps "Chance[1]" … "Chance[16]" / "Chance"; Max EqGraphic31 "Band[1]" … / "Band[1]"; Rhythmic Steps Blob "Alt-Steps[1]" |

- **Long Name:** "how the parameter will appear in Live" and in the Mappings Sidebar; unique per
  patcher hierarchy. **Short Name:** the display name on `live.*` objects, "automatically
  truncated" when too long. [sourced: local `parameter_mode.json`, `live_parameters.json`]
- The LOM's `DeviceParameter.name` is "the short parameter name as shown in the (closed)
  automation chooser" [sourced: LOM page]. Which name Push shows is **[open, P8]**.

### 5.2 Visibility counts in devices with arrays (unique long names)

| Device | Total | Automated and Stored | Stored Only | Hidden | The array values are |
|---|---|---|---|---|---|
| SQ Sequencer | 206 | 168 | 2 | 36 | Automated (112) |
| Slink MIDI | 263 | 208 | 1 | 54 | Automated |
| Vector Map | 51 saved (8 row instances at runtime) | 36 | 7 | 8 | Automated |
| Max EqGraphic31 | 34 | 33 | 0 | 1 | Automated (31) |
| Map8 | 37 | 26 | 9 | 2 | Automated |
| Polyrhythm | 12 | 10 | 0 | 2 | Automated (rows; "… Slider" twins Hidden) |
| Step Arp | 89 | 52 | 12 | 25 | Blob, Stored Only (cursor Automated) |
| Rhythmic Steps | 83 | 26 | 20 | 37 | Blob, Stored Only |
| Melodic Steps | 101 | 6 | 88 | 7 | Int, Stored Only (80) |
| Mono Sequencer | 61 | 19 | 12 | 30 | Blob, Stored Only |

- Hidden counts are dominated by UI-only buttons: icons, borders, "Map"/"Unmap", Randomize,
  Reset.
- No Factory Pack file saves a Visible mode: no `parameter_invisible` value other than 0–2, and
  no `parameter_visible_undoable` key. [measured]

### 5.3 Randomise

| Device | Randomise control (visibility) | What it writes | Writes Automated parameters from the patch? |
|---|---|---|---|
| SQ Sequencer | "RandomButton" / "RandSteps" (**Automated**, in the Push bank "Random"), "RandomSelect" (lane), "…RandRange" numboxes | `p CacheAndModifyValues/p Modify/p Random` → `---LaneValues` → the 16 step twins | **yes** |
| Slink MIDI | "Randomize All Clock Dividers", "Randomize All Trigger Modes" (Automated) | the Automated band parameters | yes [hypothesis from the names] |
| Step Arp | "VelRand", "DataRand", "LengthRand", … (Automated), "RandomButton" (Hidden) | Blob `pattr` arrays (Stored Only) | no (Stored Only) |
| Melodic Steps | "Randomize", "Slightly Random" (**Hidden**) | Stored Only multisliders | no (Stored Only) |
| Rhythmic Steps | "Randomize 1", "Randomize Less Button 1" (**Hidden**) | Blob multisliders | no (Stored Only) |
| Mono Sequencer | "Randomize velocity/octave/…" (Automated), "Randomize pitch" (Hidden) | `live.step` Blob | no (Stored Only) |
| Vector devices | "Randomize Particles" (Automated) | the particle simulation (internal state) | no [hypothesis] |

- The guidelines say Hidden is right for parameters that drive other parameters and for
  `live.text` buttons. Stored Only targets set from the patch flood undo too
  (`reference/m4l-production-guidelines.md` §Undo History). Most shipped step devices follow the
  first half: Hidden buttons. Their step data, however, is Stored Only, which the guideline counts
  as flooding as well. Whether a Blob write adds one undo step per click is **[open]**.
- SQ Sequencer is the only shipped device found that randomises **automatable** per-step
  parameters from inside the patch.

---

## 6. XY controls backed by two parameters [measured]

| Device | Surface (presentation) | Parameters | Theme |
|---|---|---|---|
| XY Pad (Max for Live Essentials) | `pictslider` 137 × 137, `parameter_enable 0`, bitmaps `M4LPictSliderback.png` / `…knob.png`, `rightvalue` / `topvalue` 100 (int outlets) | "X Value" / "Y Value" `live.numbox` 36 × 15, Float, Automated; ranges, invert and map in hidden numboxes | no (bitmaps) |
| Vector FM / Grain / Delay / Map (Inspired by Nature) | `jsui` 143 × 143 (`uiBox.js` + `flowfield.js`) and a `pictslider` 143 × 143 at the same place; 8-px multislider bars (143 × 8, 8 × 143, `ignoreclick 1`) as position readouts | "X Offset" `live.slider` 155 × 18 and "Y Offset" 18 × 155 along the edges, Automated; "Attractor X Position" numbox | `jsui` by hand |
| Convolution Reverb Pro | `pictslider` 266 × 100 "Mod X-Y Control" under `jsui` overlays (`interface_pos.js`) | twin parameters (not traced) | no |
| Max Api ATwoDSlider (Building Tools) | `pictslider` 133 × 133 | twins | no |

- `pictslider`: two values from a list; bitmap knob and background; `parameter_enable` and
  `param_connect` exist [sourced: local `pictslider.maxref.xml`]. There is no `live.*` 2-D
  object [sourced: the `m4l-ref` refpage list].
- All shipped pads keep the surface out of parameter mode and show the two values as native
  twins next to it.

---

## 7. A Lissajous "scanning" XY scope for 8 voices (follow-up)

Target: per voice the point (f, a), both −1 … 1 at audio rate, all 8 voices in one ~140–160 px
square, dots with ~50 ms persistence. The original is a Reaktor Scope-type XY display,
380 × 380, fade 50 ms (user's description).

### 7.1 `scope~` facts [sourced: local `msp-ref/scope~.maxref.xml`, `help/msp/scope~.maxhelp`]

- **X-Y mode:** "If signal objects are connected to both the left and right inlets, scope~
  operates in X-Y mode, plotting points whose horizontal position corresponds to … the left (X)
  inlet and whose vertical position corresponds to … the right (Y) inlet."
- **`calccount`** (samples per display point): "minimum value is 2, the maximum is 8092". The
  sources disagree on how a point is formed:
  - Refpage: "In X-Y mode, a representative sample from this period is used."
  - Help: "When in X-Y mode, scope uses an averaging algorithm that requires a smaller buffers per
    pixel value in order to show a larger amplitude."
- **`bufsize`** (points per trace): "If the buffer size is larger, the signal image will stay on
  the screen longer". The help's basic tab gives the range "8-256, default 128".
  - Visible time span = `bufsize` × `calccount` / sr: 50 ms at 48 kHz ≈ 2,400 samples, for example
    256 × 9–10. [arithmetic]
- **No persistence, phosphor-decay or trail attribute** in the refpage (attributes: `automatic`,
  `bgcolor`, `bordercolor`, `bufsize`, `calccount`, `delay`, `displaychan`,
  `displaysinglechannel`, `drawstyle`, `fgcolor`, `gridcolor`, `inactivealpha`, `mctrigchan`,
  `range`, `rounded`, `style`, `trigger`, `triglevel`).
  - `drawstyle` is only "an alternate drawing style"; whether X-Y draws dots or joins consecutive
    points is undocumented.
  - Clicking freezes the display.
- **Multichannel:** the help says "mc.scope auto adapts to the number of channels". `inactivealpha`
  dims "channels other than the currently highlighted channel". `mctrigchan` says "If you wish to
  use a Y input as a trigger channel, add the total number of X input channels to the channel
  number", so X and Y can each be MC. Whether X channel i is paired with Y channel i in X-Y mode is
  not stated **[open, P11]**.
- **Colours:** `fgcolor` is mapped to the style's "color" and `gridcolor` to "elementcolor".
  Dynamic (theme) colours can be chosen for colour attributes in the inspector [sourced: local
  `dynamic_colors.json`]. No shipped `scope~` uses one [measured].
- **Minimum size and CPU:** not documented.

### 7.2 What ships [measured]

| Display | Where | Size | Notes |
|---|---|---|---|
| `scope~` X-Y | Max for Live package example "Phase Scope" (Max Audio Effect, saved by 6.0.7; also in Live's bundled Max) | 151 × 154 | `calccount 8`, dark `bgcolor`, `gridcolor` alpha 0.25, `rounded 10`; L/R from `plugin~` |
| `scope~` X-Y | Max example `Examples/gen/gen~.chaos.maxpat` (Lorenz attractor from gen~) | 218 × 218 | `calccount 16`, `bufsize 256` |
| `scope~` X-Y | Max SignalViewers (Building Tools, 6.0.7) | 104 × 56 | |
| `scope~` (time) | 165 `scope~` boxes in `.amxd` files (copies in Live's bundled Max counted twice), all in devices saved by Max 6.0.7–7.0.0 or without a version stamp (Building Tools, Essentials effects, Max's M4L package examples) | 33 × 24 … 336 × 112 | none in the 31 modern pack devices |
| `jit.pwindow` + Jitter GL | Inspired by Nature: Vector FM/Grain/Delay/Map | 143 × 143 | `jit.gl.sketch`, `jit.gl.gridshape`, `jit.gl.lua`, `jit.gen` |
| `jit.pwindow` + `jit.catch~` → `jit.gl.graph` → `jit.gl.render` | Poli (Creative Extensions, 8.0; Essentials 7.1), LFO, LFO MIDI, Envelope Follower (Essentials, 7.x) | 129 × 49 … 252 × 67 | signal graphs |
| `lcd` + drawing messages | Granulator III (693 × 64 grain positions), Granulator II, PitchLoop89 (230 × 10), XY Pad, Max DopplerPan | | |
| `jsui` | Vector devices (`uiBox.js` 143 × 143 over the `pictslider`), MIDI Tools editors | | |

- **Deprecation:** the Max 9 refpages title `lcd` "Display graphics (deprecated)" and `jit.lcd`
  "QuickDraw wrapper (deprecated)". [sourced: local `max-ref/lcd`, `jit-ref/jit.lcd` refpages]
- **Jitter on Push 3 standalone:** Jitter GL is disabled there, and Ableton lists all Inspired by
  Nature devices as "does not work". [sourced: `push-compatibility-2026-11-25.md` §1.1, Push 12
  notes]
  - C74 said in 2023 that devices "which do not rely upon Jitter, Java, Mira" should work.
  - Poli, with `jit.gl.render`, is not listed as failing. [sourced: absence]
  - Whether CPU-only Jitter (`jit.matrix` → `jit.pwindow`) loads on the standalone is **[open]**;
    tg does not need it.

### 7.3 Getting 8 voices into one picture

| Way | With `scope~` | With a `v8ui` + ring `buffer~` |
|---|---|---|
| **Time-interleaved ("scanning") signal:** sample n carries voice n mod 8 | broken by design: each point averages (help) or subsamples (refpage) `calccount` ≥ 2 consecutive samples, i.e. several voices. With a "representative" sample and an even `calccount`, only some voices would show. If X-Y joins points, the lines would jump between voices. [hypothesis from §7.1] | natural: frame n of the ring holds voice n mod 8; the reader knows the voice from the index |
| **MC:** 8-channel X and 8-channel Y (16 gen~ outlets → 2 × `mc.pack~ 8`) | possible if X-Y pairs channels **[open, P11]**; per-channel colours other than `inactivealpha` dimming: [open] | not needed |
| **8 overlaid `scope~`** | 8 objects; transparent backgrounds and overdraw order [open]; heavy | — |
| **Ring `buffer~`**, 2 or 16 channels, plus a write index | — | gen~ `poke`s every D samples. The JS `peek`s the last ~50 ms (2400/D points per voice at 48 kHz) and draws dots, with alpha by age or into an offscreen `MGraphics` (`new MGraphics(w, h)`; `image_surface_draw_fast`) dimmed each frame [sourced: https://docs.cycling74.com/apiref/js/mgraphics/] |

- **JS API facts:** `MGraphics` offers `ellipse`, `rectangle`, paths and `set_source_rgba`, and
  an offscreen surface that "can also be copied into an Image object".
  - Neither the JS API nor the user guide states drawing throughput or a shape budget per frame.
    [sourced: absence]
  - The JS runs in the low-priority thread (§3.1).
- **The repo's baseline is aliasing's `v8ui`:** `Task` at 33 ms; five 1,024-cell lanes drawn as
  per-pixel min/max paths. That is on the order of the display width in vertices per lane, not
  thousands of separate dots. [code: `display_model.ts` `laneOutline`]
- **Push:** neither the `v8ui` nor the `scope~` is shown on Push; a `v8ui` and its `Task` keep
  running headless on the standalone (`push-compatibility` §3).

## 8. Per-voice controls under 8 bar columns (follow-up) [measured unless marked]

### 8.1 Dial sizes (Factory Packs, presentation boxes)

| `live.dial` appearance | Name / value shown | Shipped sizes (count) |
|---|---|---|
| 1 Tiny | neither | **25 × 23** (Vector Delay/FM/Grain 15, Arp 1) |
| 1 Tiny | value only | 37–48 × 24 (PitchLoop89), 44 × 23 (Slink) |
| 1 Tiny | both | **47 × 36** (121), 49–51 × 36 (50), 45–58 × 36 (others) |
| 0 Vertical (default) | value only | **27 × 37** (SQ Sequencer, PitchLoop89), 41–55 × 36–38 (Bass, Slink 54, Rhythmic Steps 8) |
| 0 Vertical | both | 48 × 48 is the modern standard (`m4l-gui-patterns` §2) |

Appearance counts: 0 = 803, 1 = 225, 2 (Panel) = 10, 3 (Large) = 1. The appearance names are
from the local `live.dial` refpage ("Vertical", "Tiny", "Panel", "Large").

### 8.2 Narrow menus and enum numboxes

| Object | Width × height | Items (count, longest) | Device |
|---|---|---|---|
| `live.menu` | 21 × 15 | 7 items, "1"…"10" | Granulator III "Voices" |
| `live.menu` | 26 × 15 | 12, 5 chars ("C#/Db") | Mono Sequencer "Key" |
| `live.menu` | 29 × 15 | 7, **15 chars** ("ionian (major)") | Mono Sequencer "Mode" (truncation behaviour undocumented) |
| `live.menu` | 33 × 15 | 5, 3 chars ("Fwd", "Bwd", "Snk") | SQ Sequencer "Direction" |
| `live.menu` | 34 × 15 | 5, 4 chars ("mass") | Vector Map "1 Particle Attribute" (per-slot row) |
| `live.menu` | 39–40 × 15 | **21 note values** ("128n" … ), 4 chars | Building Tools ImproBeat/CutKiller "Interval[1…8]", one per step, stacked at a 16-px row pitch (Max 6) |
| `live.numbox` Enum, appearance 4 (LCD) | **32 × 15** | 14, 4 chars ("0.25" … ) | Arrangement Looper "Length Simple 1…4" (per-index) |
| `live.numbox` Enum, LCD | 41 × 15 | 19 sync values "32n" … "8n" | Vector devices "Emitter Rate", "Particle Lifetime" |
| `live.numbox` Enum, LCD | 43–45 × 15 | 22 sync values "128n" … | Vector Grain "Grain Size Sync", Vector Delay "Delay Time Sync" |
| `live.numbox` Enum | 42 × 15 | 24, "1/64" … | Performer "Synced Slew Time" |
| `live.numbox` Enum, LCD | 47 × 15 | 19 sync values | Emit "1 Emitter Rate", Tree Tone "LFO 1 Rate Synced" |

- Of 41 shipped Enum `live.numbox`es, most use appearance 4 (LCD). Shipped sync-rate lists use
  Max note values ("32n", "16nt") or fractions ("1/16"). [measured]
- **Mouse:**
  - `live.numbox`: "Click and drag … Hold down the Shift key for more precise mouse control".
  - `live.menu`: "Click to select a menu item".
  - [sourced: local refpages] For 16 items, the drag-resolution limits reported for 100+ steps
    (`m4l-presets-names-steps` §3) should not bite. [hypothesis]
- **Mapping and Push:** an Enum parameter is the same for MIDI/key mapping and for Push whichever
  of `live.dial`, `live.numbox` or `live.menu` owns it. Push shows enum items as text, or as
  pictures via "Enumeration Icons". [sourced: `push-compatibility` §2.2; hypothesis that the
  owning object makes no difference]
- **Truncation:**
  - The user guide documents only that a too-long Short Name "will be automatically truncated".
  - How `live.menu` and `live.numbox` cut a long enum item in a narrow box is undocumented
    **[open, P16]**.

---

## Open points (probes in Max/Live)

| # | Probe | Decides |
|---|---|---|
| P1 | A probe device: a multislider (`contdata 1` vs `2`) and a `v8ui` editor, each writing 8 Automated `live.numbox` twins. Drag across all 8; read Edit → Undo and count the steps. Compare with one plain `live.slider` drag. | write policy (summary 6) |
| P2 | One "Randomise" click that writes all 32 twins: how many undo steps (with Live 12.4's "only changed parameters")? Repeat with the button Hidden vs Automated. | randomiser visibility |
| P3 | Arrangement Record + Automation Arm while drawing: 8 lanes written? Breakpoint density with `contdata 1` vs `2`? Does recording stop at mouse-up (touch) for twins set from the patch? Same in a Session clip. | automation behaviour of the editor |
| P4 | Automate one twin, then draw over it while playing: automation LED off, Re-Enable Automation lit (`automation_state` 2)? | override semantics |
| P5 | Inspector: can a single-slider multislider (Float) be set to Automated and Stored? Does Live show a lane? | rules out or allows the simplest editor |
| P6 | The 32 values as "Visible" + "Undo When Visible" off: in banks on Push, stored with the Set, no undo; check on Live's bundled 9.1.5. | the undo-clean alternative without automation |
| P7 | Display CPU: `v8ui` at 30 fps reading a 24-sample `---buffer~` vs display hidden (Live CPU meter); gen~ `poke` every sample vs decimated. | display budget |
| P8 | Push 2/3: how many characters of a bank name and of a parameter name show; Long or Short name; index-first vs index-last names after truncation. | naming |
| P9 | Runtime `live.banks edit` (Step Arp style) while Push shows the device: does the bank refresh at once? | cursor/chooser banks |
| P10 | `set <value>` into an Automated `live.numbox` twin: is the parameter value stored with the Set, does it add undo, does Live's automation see it? | feedback-free twin sync |
| P11 | `scope~` X-Y with an 8-channel MC signal in each inlet (2 × `mc.pack~ 8` from gen~): 8 separate Lissajous traces? Per-channel colour? With `drawstyle` 0/1: dots or joined lines? | the `scope~` fallback |
| P12 | `v8ui` 150 × 150 at 30 fps drawing 8 × N dots from a ring `buffer~` (N = 32, 64, 128, 300): frame time (`max.time` or a `Date` delta in the JS), Live's CPU meter, UI lag of other devices. Variant: an offscreen `MGraphics` dimmed per frame vs alpha-by-age redraw. | dots per frame, decimation D |
| P13 | gen~ ring writer: cost of `poke` (16 channels or 2 channels × 8 interleaved frames) every 1, 4, 8, 16 samples, in gen~ CPU / Live's CPU meter | decimation D |
| P14 | `scope~` X-Y with a time-interleaved (voice = n mod 8) signal and `calccount` 2/3/8: which voices appear (averaging vs representative sample)? | confirms §7.3 row 1 |
| P15 | Theme: a `scope~` with dynamic colours (`live_lcd_bg` / `live_lcd_control_fg`) changes with Live's theme; same for `v8ui` via `max.getcolor` (aliasing already does it) | colour plan |
| P16 | Narrow enum selectors: a 32 × 15 LCD `live.numbox` and a 32 × 15 `live.menu` with items "1/16T", "Free", "Manual": how do they cut long items; drag speed through 16 items; Push display of the item names | the per-voice sync selector |

## Sources

Local (read-only):
- Refpages `…/C74/docs/refpages/`:
  - `m4l-ref/`: `parameters`, `paraminspector`, `live.slider`, `live.dial`, `live.step`,
    `live.grid`, `live.remote~`, `live.meter~`, `live.text`, `live.toggle`.
  - `max-ref/`: `multislider`, `pictslider`.
  - `msp-ref/`: `snapshot~`, `mc.snapshot~` (all `.maxref.xml`).
- User guide `…/C74/docs/userguide/content/`:
  - `parameter_mode.json` (visibility table, names), `javascript.json` (threading),
    `custom_ui_objects.json`, `scheduler.json`, `dynamic_colors.json`;
  - `m4l/live_parameters.json`, `m4l/live_api.json`, `m4l/live_api_overview.json`,
    `m4l/live_symbols.json`;
  - `gen/_gen_overview.json`, `gen/gen~_operators.json`.
- Help: `…/C74/help/max/multislider.maxhelp` (Shift-click note, rapid-drag note).
- Factory Packs `~/Music/Ableton/Factory Packs/`:
  - Sequencers: SQ Sequencer, Step Arp, Rhythmic Steps.
  - Creative Extensions: Melodic Steps, Gated Delay, Bass.
  - Inspired by Nature: Vector FM/Grain/Delay/Map, Tree Tone.
  - MIDI Tools: Stages, Retrigger, Polyrhythm, Phase Pattern, Slice Shuffler.
  - Max for Live Essentials: XY Pad, Mono Sequencer, Map8, MultiMap, Convolution Reverb Pro.
  - Also: Granulator III, PitchLoop89, Hypnus Slink, M4L Building Tools (Max EqGraphic31,
    Max Api ATwoDSlider).
- Repo:
  - `reference/m4l-production-guidelines.md` (§Undo History, §CPU Load, §Push Support).
  - `devices/aliasing/js/src/aliasing_display.ts`, `devices/aliasing/gen/aliasing.genexpr`
    (Buffer/poke/Task pattern), `devices/aliasing/docs/gui.md` (G6).
  - `tools/src/m4l_tools/boxref.py` (scan functions).

Web:
- LOM DeviceParameter: https://docs.cycling74.com/apiref/lom/deviceparameter/
- LOM Song: https://docs.cycling74.com/apiref/lom/song/
- JS ParameterListener: https://docs.cycling74.com/apiref/js/parameterlistener/
- JS Buffer: https://docs.cycling74.com/apiref/js/buffer/
- Max SDK `ext_parameter.h`: https://raw.githubusercontent.com/Cycling74/max-sdk-base/main/c74support/max-includes/ext_parameter.h
- Live 12 release notes (12.1.5 undo lines; 12.4 "non-automatable or non-undoable"): https://www.ableton.com/en/release-notes/live-12/
- Live 12 manual, Automation and Editing Envelopes (§25.1, §25.2.1, §25.4): https://www.ableton.com/en/live-manual/12/automation-and-editing-envelopes/
- [user report] C74 forum "Undo History": https://cycling74.com/forums/undo-history
- [user report] C74 forum "Parameter Modulation…without Adding to Undo History": https://cycling74.com/forums/parameter-modulation-without-adding-to-undo-history
- [user report] C74 forum "Clogged undo history in Live due to randomization controls": https://cycling74.com/forums/clogged-undo-history-in-live-due-to-randomization-controls
- Ableton help 209066909 "Unable to undo due to certain Max for Live devices": https://help.ableton.com/hc/en-us/articles/209066909 (HTTP 403 to the fetch; content from the search snippet only)
- JS MGraphics (offscreen `new MGraphics(w, h)`, `image_surface_draw_fast`, drawing methods): https://docs.cycling74.com/apiref/js/mgraphics/

Local, follow-up (§7–§8):
- Refpages: `msp-ref/scope~.maxref.xml`, `msp-ref/mc.snapshot~.maxref.xml`,
  `max-ref/lcd.maxref.xml`, `jit-ref/jit.lcd.maxref.xml`, `jit-ref/jit.pwindow.maxref.xml`,
  `m4l-ref/live.dial|live.menu|live.numbox.maxref.xml`.
- Help: `help/msp/scope~.maxhelp` (tabs x/y, mc, basic).
- Examples: `/Applications/Max.app/Contents/Resources/Examples/gen/gen~.chaos.maxpat`.
- `…/C74/packages/Max for Live/patchers/Max Audio Effect/Phase Scope/Phase Scope.amxd` (Max and
  Live's bundled Max).
- `scope~` scan: 1,128 boxes in 525 of 7,281 files (580 of them RNBO); X-Y detection = signal
  sources on both inlets.
- `devices/aliasing/js/src/display_model.ts` (`laneOutline`).
- `docs/research/notes/push-compatibility-2026-11-25.md` §1.1, §3.
