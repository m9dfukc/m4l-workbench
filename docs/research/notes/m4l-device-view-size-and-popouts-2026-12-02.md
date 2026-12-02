# M4L device view size, taller faces and pop-out windows

Date: 2026-12-02 · Scope: Live 12.4.16 (bundled Max 9.1.5), standalone Max 9.2.1 · Context: the planned
`automaton` device wants a large cell picture at 1 px per cell (user wish), in a strip that is 169 px high.
Evidence markers as in `AGENTS.md`; `[observed: file]` = measured on a local file named in the line.

## Questions

1. Can a Max for Live device be taller than 169 px in Live 12.3/12.4: taller device view, expanded view,
   detail-area or full-height panel?
2. Floating/pop-out windows from a device: how, how they behave in Live, how free the size is.
3. What do the kentaro M4L modulators (portrait faces of "about 224 x 377 px under Live's own header") really show?
4. Device width: limits; a non-square picture in a 160-px strip.
5. Costs and risks for a continuously animated picture: UI thread, redraw, Jitter, zoom/Retina, Max 9.1.5.

Related notes, not repeated: `m4l-gui-patterns-2026-11-25.md` (§1.9 expanded views of stock devices, §Pop-out
precedents, GUI-1 zoom open), `m4l-custom-ui-and-sync-2026-11-24.md`, `m4l-cellular-automaton-engine-and-display-2026-12-01.md`
(§1.3 Jitter, display options), `tonemata-and-preset-grids-2026-12-01.md` (the §2026-12-02 section that raised the question),
`reference/m4l-production-guidelines.md` (§Device Width, §Pop-out Windows), `reference/m4l.md`.

## Summary

1. **No. The device body is fixed at 169 px high, in every Live 12.x up to 12.4.16.** Cycling '74: "The height of all Live
   devices is fixed at 169 pixels." [sourced: https://docs.cycling74.com/userguide/m4l/live_userinterfaces/; the same
   sentence in the local copy `/Applications/Max.app/Contents/Resources/C74/docs/userguide/content/m4l/live_userinterfaces.json`].
   A keyword search of the whole Live 12 release-notes page (12.0 to 12.4.16: resiz, taller, device height/size/width,
   breakout, floating, zoom, title bar, Max for Live) finds **no** entry that changes device height or adds a taller or
   detail-area view for Max for Live [observed: `scratchpad/rn/l12.txt`, an extract of
   https://www.ableton.com/en/release-notes/live-12/]. The only "expand" features belong to Live's native devices.
2. **kentaro's "portrait" faces are not taller than 169 px.** All nine modulator products show the same height (see §3):
   the video/still is a Retina screen capture (about 2x) of a **narrow device (about 100-110 px wide, up to about 190 px for
   the widest)**, 169 px body plus Live 12's own title bar of about 17-19 px on top. The "taller than the strip" impression
   comes from the narrow width and from comparing against wide strips. This is [observed] for ratios and header; the 2x
   scale is [hypothesis].
3. **Real extra room exists only outside the device view**: a floating patcher window (`pcontrol` + `thispatcher`
   `window flags float`), freely sizable, used by shipped devices (Ableton's Granulator II pack, Fors Opal). It is a
   second window on the UI thread, with focus and always-on-top weaknesses reported by users. Ableton's guidelines
   accept it as "ideally avoided" and, if used, floating.
4. **Width is free** (fixed, content-sized or `setwidth` fold-out, no documented maximum). A 480 x 160 field is a
   legitimate alternative to a square.
5. **1 px per cell**: a device px is a layout point, not a screen pixel. On a Retina Mac at Live's 100 % zoom one cell
   is 2 x 2 physical px; at other zoom factors cells become fractional physical px **[hypothesis; open]**.

## 1. What Live 12.x offers for a larger or taller UI

### 1.1 Height

- Fixed at 169 px [sourced: Cycling '74 page above]. The page names only width as adjustable (Set Device Width,
  Clear Device Width); it says nothing about taller devices, zoom, pop-outs or Retina.
- Ableton's guidelines: "Live's **Device View** has a fixed height, which can increase the inconvenience of horizontal
  scrolling" [sourced: `reference/m4l-production-guidelines.md` §Device Width, from
  https://github.com/Ableton/maxdevtools].
- A Cycling '74 forum thread asks exactly for more vertical size ("Im creating MAX device that needs more vertical size
  than allowed in the bottom located panel of LIVE"); the only answer is the `thispatcher` "window flags float"
  pop-out, and the poster reports it works [sourced: https://cycling74.com/forums/max-device-window-size-in-ableton-live;
  user answers, no staff badge; date not shown].
- Live 12's title bar sits on **top** of the body and is not part of the 169 px: Ableton's own manual image of MPE Control
  (a stock M4L device) is 564 x 376 px; its header strip is about 34 px of that and the body about 340 px, i.e. at 2x
  about 17 px + 170 px = 188 px logical in total [observed: https://ableton-production.imgix.net/live-manual/12/MaxMPEControlExpandedViewL12.png,
  measured by eye on a local copy; 2x scale is a guess [hypothesis]]. **The face we design is 169 px; Live adds roughly 17-19 px of header above
  it.** [open: confirm with a screenshot of a device of ours in Live 12.4.16]

### 1.2 What changed for Max for Live in Live 12.2, 12.3, 12.4 (release notes, quoted)

All from https://www.ableton.com/en/release-notes/live-12/ [sourced].

| Live | Line | Relevance |
|---|---|---|
| 12.2 (2025-06-11) | "Max for Live devices now feature an Edit in Max option in the device title bar context menu. This option replaces the functionality of the Edit button, which has been removed and replaced with an icon that signifies the device is a Max for Live device." | the M4L icon in the title bar seen in kentaro's frames (§3); the manual confirms: "Prior to Live 12.2, Max devices included an Edit button" (https://www.ableton.com/en/live-manual/12/max-for-live/) |
| 12.2 | "The context menu options for all devices are now accessible via a dedicated button in the device title bar" | the "..." button in the frames |
| 12.2 | "The triangle toggle used for expanding a device's sidechain settings or breakout view is now only used for sidechain settings. A new arrow toggle is used for devices with a breakout view." | native devices only, see 1.3 |
| 12.2 | "Max for Live: Max's global zoom preference is not used inside Live" (Max 9.0.6/9.0.7 list); "Max for Live Parameter context menu: scales with Live UI scaling" | zoom, §5 |
| 12.3 (2025-11-25) | "Updated the bundled Max version to build 9.0.9"; "Updated the icons for devices and presets to improve discoverability and to better distinguish between type (audio, MIDI, instruments) and architecture (built-in devices, Max for Live)"; Device A/B comparison in the title bar's Options menu | nothing on size; the 12.3 requirement of kentaro's devices is therefore **not** explained by a size feature **[hypothesis: icons, A/B, Max 9.0.9]** |
| 12.3 | "Reduced the minimum mixer height, which makes it possible to substantially decrease the size of the mixer when editing clips" | the mixer, not the device |
| 12.3.5 | "Updated the bundled Max version to build 9.0.10 ... fix for an issue on Push 3 that occurred when disabling OpenGL in the context of Max for Live" | Jitter/OpenGL and Push 3 |
| 12.4 (2026-05-05) | "Updated the bundled version of Max to 9.1.4."; "jit.pwindow: fixed rendering when initialized off-screen in Max for Live"; "Max for Live Developer Mode" in the Options menu; "Breakout views for disabled devices now allow interaction" | `jit.pwindow` display fix present in the bundled 9.1.5; breakout = native |
| 12.4.5 / 12.4.15 | "Updated the bundled version of Max to 9.1.5" | current bundled Max |

No line mentions a device height, a detail-area/clip-view placement of a Max for Live device, or a full-height panel
[observed: keyword scan, see Summary 1]. Live's own Learn View/Picture-in-Picture resizing lines concern Live's help pane, not devices.

### 1.3 Expanded views: native devices only (as far as documented)

- Manual: "Some devices have views that you can expand above the Device View"; "Devices with this kind of view have an arrow
  toggle to the right of the Activator toggle" [sourced: https://www.ableton.com/en/live-manual/12/working-with-instruments-and-effects/]
  (Roar etc.). That view lives in the main window's detail area, above the device strip, and is drawn by Live. No Max
  object, message or attribute for it exists in the local refpages: `live.thisdevice` has only `bang`, `getstate`,
  `loadbang`, `setwidth` [observed: `/Applications/Max.app/Contents/Resources/C74/docs/refpages/m4l-ref/live.thisdevice.maxref.xml`];
  a grep of all refpages/userguide for "expanded view", "breakout", "setheight" finds only that file and `inspector.json` [observed].
- **MPE Control**, a stock M4L device with an "Expanded View" caption, is not a taller device: its manual says
  "Clicking on the triangular button in the bottom right of the visualization will unfold the advanced settings panel"
  [sourced: https://www.ableton.com/en/live-manual/12/max-for-live-devices/]; the screenshot shows one panel of the same
  body height with a wider right-hand section (564 x 376 px image) [observed: file above]. This is the **width fold-out**
  (`setwidth`), the pattern in `m4l-gui-patterns-2026-11-25.md` §1.9 and the guidelines (§Device Width: "Fold-out view").
- **Hypothesis, not checked:** the native expanded views (Wavetable, Meld, Roar, EQ Eight) use a Live-internal facility that is not
  exposed to Max for Live. [hypothesis; no Cycling '74 or Ableton statement found either way]

## 2. Floating / pop-out windows

### 2.1 How (Max side)

- Ableton's recipe: "add a pop-out window to your device by means of a sub patcher that is opened with a `[pcontrol]` object";
  "If the subpatcher window is not a floating window, opening it will take Live out of full-screen mode ... it is
  recommended to always set pop-out windows like these to floating mode" [sourced: `reference/m4l-production-guidelines.md`
  §Pop-out Windows; https://github.com/Ableton/maxdevtools]. The guidelines call the pop-out "ideally avoided".
- `thispatcher` carries the window messages: `window flags float|nofloat`, `nogrow`, `nozoom`, `noclose`, `notitle`, `window exec`;
  `savewindow` stores unusual window settings with the patch [sourced: `/Applications/Max.app/Contents/Resources/C74/docs/refpages/max-ref/thispatcher.maxref.xml`
  (flag words in its description); `pcontrol` opens/closes the subpatcher window of the objects connected to its outlet,
  `max-ref/pcontrol.maxref.xml`].
- **Shipped precedent in Ableton's own pack** [observed: `~/Music/Ableton/Factory Packs/M4L Granulator II/Granulator II/GranulatorInput II.amxd`]:
  device `openrect` 0 0 **96** 169 (a 96-px-wide device), a `pcontrol` and a subpatcher `p` holding the two messages
  "window flags nogrow, window flags float, window exec" and "window flags grow, window flags nofloat, window exec".
  `pcontrol` also appears in Ableton's Arp, Mono Sequencer, LFO, XY Pad, Poli, Bass, Vector Grain, Performer, Prearranger
  [observed: grep over the Factory Packs; what each one opens was not read]; `window flags` appears in Granulator II (2 devices),
  Vector Grain, Performer, Variations and the M4L Building Tools lesson devices.
- **Fors Opal** ships "In-Rack" and "Pop-Out" versions: "Pop-Out is hosted in its own window, much like a regular plugin";
  "The interface in the Pop-Out can be scaled up to 4 times the size" with a "Zoom factor" control "(Pop-Out only)"
  [sourced: Opal guide PDF https://ssphauycfiathltetpfq.supabase.co/storage/v1/object/public/manuals/opal-guide.pdf, text via
  `pdftotext`; page https://fors.fm/opal says "up to 400% UI scaling"; minimum Live Suite 10.1]. Same guide: with the
  pop-out "you might need to press twice in order to move focus" (MIDI mapping), and "The main Opal device is not
  controllable with a Push 2" (attributed to the sequencer owning all parameters, not to the window).

### 2.2 Behaviour in Live (all community reports, no Cycling '74 or Ableton statement; old versions)

| Report | Source | Version/date |
|---|---|---|
| A floating window "goes behind Live's interface whenever I click on it"; `topmost 1` needs a third-party external; a `metro` sending `front` works but makes windows "glow"; flag combination "nozoom, nogrow, float, noscroll, nomenu, title" plus `zoomfactor 1` and `presentation 1" worked on Mac; flags fail on a bpatcher, work on a patcher | https://cycling74.com/forums/max-device-with-floating-window-staying-on-top | no dates shown |
| "the window closes (or rather just switches) when i click back in live"; floating needs `window flags float` + `window exec` on `thispatcher`; non-floating windows do not show in fullscreen | https://cycling74.com/forums/pcontrol-pop-out-window-question | no dates shown |
| "the floating window is frozen when other Live activity is taking place"; on Catalina "only the selected track allows its corresponding window to be updated"; changing windows while the transport runs is "remarkably unreliable at times"; floating Max windows "steal key stroke focus" | https://cycling74.com/forums/floating-window-2/replies/1 | Max 5/6 to Catalina era; no dates |
| Size messages work in the editor, not in Live for one Windows user; works on Mac with the resized window "looses focus" | https://cycling74.com/forums/topic/setting-size-etc-of-a-floating-window-in-m4l/ | Live 9.0.3/9.04, OS X 10.8.3 |
| A `jit.world` window disappears when you click in Live unless floating is 0; `jit.window` can go white when `floating` is toggled | https://cycling74.com/forums/patcher-view-on-top-of-render-view-similar-to-touchdesigner/replies/1, https://cycling74.com/forums/-jit-window-turns-white-when-enablingdisabling-floating-attribute | via search summaries, not read in full |

Reading: float keeps the window above **Max's** windows but not reliably above Live's main window; the Live-side
behaviour in 12.4.16 on macOS 27 is unknown **[open]**. Position/size memory: `savewindow` stores flags with the patch; whether the position
survives Set save/load is not documented **[open]**. Closing: the window belongs to the device's patcher, so it
should close with the device; a stuck floating window was cured by sending `nofloat` from a `closebang` [sourced: forum
summary above, one user]. Undo, Push: not documented; Push 3 standalone has Jitter GL disabling handling (12.3.5 and
`Push 3 Standalone: improved disabling of Jitter GL` in the 12.4 notes), Push 2/3 cannot show a floating window **[hypothesis]**.

### 2.3 Can it be freely sized and carry a 1-px-per-cell picture?

- Size: `window size l t r b` (or `savewindow`/`openrect` of the subpatcher) sets any size [sourced: forum, "size message sets the window dimensions"; the
  Ableton Pack's subpatcher `rect` is 232 x 187 in the file above]. 400 x 400 or 600 x 600 is possible in principle; no documented upper bound **[hypothesis]**.
- Drawing options in a second window:
  - `jit.pwindow` in the subpatcher, fed by a matrix (1 cell = 1 matrix pixel, `@interp 0`): the same code path as the strip display
    [sourced: `m4l-cellular-automaton-engine-and-display-2026-12-01.md` §1.3].
  - `jit.window` as a separate OS window with `@floating` and `@size`; it is an OpenGL context (`jit.world` takes an implicit named context in a
    device); mouse events must be forwarded by hand (below).
  - `v8ui`/`jsui` in the pop-out: C74 forum reply (user TFL, who cites "Joshua from C74" for help; no staff badge on the page) says `v8ui`
    "works badly if you have multiple views of it at different sizes", "bpatchers can't be floating"; the working pattern is to
    render into a matrix and show it in a `jit.pwindow` or `jit.window`, with mouse events forwarded; he posted a patch with a
    `floating_view` attribute [sourced: https://cycling74.com/ja/forums/v8ui-floating-windows; posts dated around 2026-08]. Also
    from that thread: "`paint()` is purposefully not called when the object is fully off-screen" and "If you select another track,
    the visualisation stop[s] his animation" - the strip display stops animating when the device is not visible; a floating view fed
    from `paintoffrscreen()` keeps updating.
- A `bpatcher` cannot float itself; float the enclosing patcher window [sourced: forum threads above].

## 3. What kentaro's M4L devices show

**Sources**: product pages (https://kentaro.tools/mod-floe, https://kentaro.tools/lfo-morf: format "M4L", type audio effect,
"compatibility - Ableton Live 12.3 or later", lfo-morf: "The interface remains compact."); the product media saved locally in
`/private/tmp/claude-501/-Users-m9dfukc-Documents-Orca-m4l-main/dd58109f-4af8-49df-8946-c07705459440/scratchpad/tonemata2/prod/`
(local copies, never in git). The pages carry no manual text on size or windows; no manual of the M4L devices was read beyond the page text.

**Measured** (bounding box of everything that is not the flat backdrop, Python PNG decode, 18 stills of 9 products)
[observed: `tonemata2/prod/m_*/*.png`]:

| Still size | Height of the device | Widths (px) |
|---|---|---|
| 800 x 600 (9 stills) | **376-379** | mod-floe 224, lfo-morf/pnoise/seq/atrg/capta/d3 **225**, lfo-cluster 285, lfo-sketch 348 |
| 720 x 720 (9 stills) | **414-416** | 248 (6 products), 249, 311 (cluster), 383 (sketch) |

- The height is **constant across products** (and nothing like a free-form window). The ratio 800-frame to 720-frame is 1.100 for height and 1.100 for the
  225-px width (248/225); cluster 311/285 = 1.09, sketch 383/348 = 1.10. So all frames are the same device images at two zoom steps.
- If the device is 169 px plus a 17-19 px header (188 px) at **2x**, the widths are about 112, 142 and 174 px logical; at an exact 2.0x the 800-frame
  height would be 376 = 188 x 2.0. This fits MPE Control's own image (188 px logical at 2x) within a pixel [observed + hypothesis on the 2x scale]. The 720-frame is
  the same capture scaled by 1.1.
- **What the pixels show**: the rounded grey frame has, along its top, an **orange activator, the (truncated) device name "mo...", an M4L
  icon, a circular-arrows (hot-swap) icon, a save icon and a "..." options button** - the title-bar contents the Live 12 manual
  describes ("activate or deactivate the device, save and hot-swap presets", Show Options) and that 12.2 gave M4L devices
  [sourced: https://www.ableton.com/en/live-manual/12/working-with-instruments-and-effects/ and 12.2 notes above;
  observed: `prod/sheet800.png`, `m_mod-floe/e54daeb1230cb6e5.png`; Ableton's own MPE Control image has the identical header
  layout: name, "MPE" label, M4L icon, hot-swap, save, options]. No macOS traffic lights, no window title bar, no Live
  device-chain background around the frame: the backdrop is a flat `#1b1b1b` (video-editor background). (The Tonemata plug-in's own minimal window, by contrast, is a real macOS window with traffic lights; see the Tonemata note.)
- Conclusion: it **is** a device in Live's chain (Live's header on top), **not** a floating window and not a Max-editor capture;
  it is a narrow 169-px-body device captured at Retina scale and cut out onto a backdrop. What stays a guess: whether the capture is from
  Live or a compositing of a Live screenshot [hypothesis]; the exact capture scale (about 2x); why the product needs 12.3 (probably
  Max 9.0.9 / title-bar icon set, not a size feature, §1.2); the real logical widths (about 112-175 px) until someone loads a
  device [open].

## 4. Width, and a non-square picture in a 160-px strip

- Width: "By default, the width of a device ... is based on the contents of your device patcher"; it can be fixed with
  View > Set Device Width, cleared with Clear Device Width [sourced: https://docs.cycling74.com/userguide/m4l/live_userinterfaces/].
  `live.thisdevice` `setwidth <int>` changes it dynamically, "not automatically saved as part of the preset and/or Live set";
  `setwidth 0` returns to automatic (local refpage above, in 9.1.5 too per the gui note §fold-out). The Max docs name **no maximum**;
  a web search found none [sourced: absence; hypothesis that the practical cap is the screen, as Live scrolls the device chain
  horizontally]. Shipped widths measured in `m4l-gui-patterns-2026-11-25.md`: 402-803 px for stock fold-outs, 520-623 px for dense synths; Aliasing is 968 px. Ableton: "Is your Max for Live device a synth with a lot of ... features? ... it can have a large device
  width like Poli" [sourced: guidelines §Device Width].
- Guidelines for narrowing a wide device: fold-out, tabs, overlay (`reference/m4l-production-guidelines.md` §Device Width).
- A **480 x 160 field** (or 640 x 160) is therefore unproblematic for Live; it costs horizontal scroll room, which the Aliasing
  devices at 968 px already spend. At 1 px per cell a 160 x 160 grid is the square; a 480 x 160 field is a three-times-wider
  grid (or a 3-generation strip, see the CA note) [hypothesis on the content].
- Presentation rectangle sizes must be whole pixels "to avoid blurry shapes on non-retina screens" (guidelines).

## 5. Costs and risks of each option

### 5.1 In-strip picture (fixed 160 x 160, optional wide)

- Precedent: Inspired by Nature draws a **143 x 143 `jit.pwindow`** in a 169-px strip, driven by `jit.gen` plus GL objects
  [measured: `m4l-gui-patterns-2026-11-25.md` §1.5; CA note §1.3]. 160 x 160 is within the strip; 169 x 169 square is the full body.
- Jitter display in Live runs "in Live's interface update thread"; frame rate follows Live's UI timer, not our clock
  [sourced: CA note §1.3 citing `m4l/_m4l_overview.json`]; sampling the audio-rate CA for the picture is a separate, cheap copy.
- A `v8ui` display stops painting when not visible (another track selected): acceptable for a picture [sourced: TFL above].
- Jitter in the editor is "crippled" with a Live-only licence but not in devices [sourced: Andrew Pask in
  https://cycling74.com/forums/jitter-limitations-in-max-for-live, Max 6 era]; the user has a full licence anyway.

### 5.2 Pop-out window

- Needs a second patcher window and a second drawing path (matrix to `jit.pwindow`; `v8ui` cannot take two sizes).
- Always-on-top, focus theft and "frozen while other Live activity" reports (§2.2) are old and from forums; their current status is
  **[open]**. Keyboard: the device's other windows (Live) lose key focus when a floating Max window is clicked (same threads).
- Quality: nothing to prevent 1 px per cell at any window size, but OS windows are scaled by the display (below).

### 5.3 Compatibility with Live's bundled Max 9.1.5

- `pcontrol`, `thispatcher`, `jit.pwindow` (with the 9.1.4 off-screen fix), `live.thisdevice setwidth` are all in 9.1.5 [sourced: 12.4 notes; local refpages are 9.2.1, so
  present-in-9.1.5 is [hypothesis] except `setwidth`, whose 9.1.5 copy is in the Live app per the gui note].
- Gen/`v8` constraints are in the project rules; nothing here adds a 9.2-only feature.

### 5.4 Zoom, HiDPI, 1 px per cell

- Layout coordinates in a device are points: "SDK device coordinates are 'before any zooming'" (gui note §6) and "Max's global zoom
  preference is not used inside Live" (12.2 notes). Live's own zoom: "set the zoom amount for Live's main window (and second window, if
  open) and Settings window" (Settings > Display & Input) [sourced: https://www.ableton.com/en/live-manual/12/first-steps/]; the page says nothing
  about Max for Live or a value range (a 70-200 % slider is unverified) [open].
- Consequences **[hypothesis, all open]**:
  - Retina Mac, zoom 100 %: 1 cell = 1 pt = **2 x 2 physical px**; crisp if the picture is a matrix scaled `@interp 0` to the
    device px grid, soft if Live scales a low-resolution `jit.pwindow` backing store.
  - Zoom 125 % / 150 % on Retina: 1 cell = 2.5 / 3 physical px; 150 % is an integer multiple of the 1x pixel (3), 125 % is not
    (2.5 -> alternating 2- and 3-px cells). On a 1x display 125 % gives 1.25 px cells: uneven.
  - The same applies to a floating window if it is zoom-scaled with the main window (Live's "second window" is not a Max
    window; the setting for M4L windows is unknown). Ableton's Windows guidance: keep the system scaling at 100 % or a multiple of 50 [sourced: search snippet of
    https://help.ableton.com/hc/en-us/articles/4405388230674, not read in full; article 209775985 returned 403].
  - `jit.pwindow` has no HiDPI attribute in 9.2's refpage (`interp`, `size`, `depthbuffer`); `jit.world` has an obsolete invisible
    `high_res` attribute, "Enable high resolution accelerated drawing on supported high DPI Retina devices (default = 0)" [observed:
    refpages in `jit-ref/`].
  - Known artefacts: community reports of white flashes in M4L devices on scaled Retina modes in Max 7.3.3 / OS X 10.11.6
    (https://cycling74.com/forums/max-for-live--retina-display--glitchy-ui-elements) and a Live 11 forum post on a zoomed M4L
    device that an Ableton staffer called "a jit.pwindow problem" (https://forum.ableton.com/viewtopic.php?p=1801325, via search summary).
    Old; not evidence about 12.4.16.
- "1 px per cell" thus means "1 layout px"; the physical size depends on zoom and display. A design that tolerates 2-3 physical px per
  cell does not need exact pixel control.

## 6. What remains open (user, in Live 12.4.16 and bundled 9.1.5)

- [open] Screenshot a device of ours in the chain: is the title bar outside the 169-px body (about 17-19 px on top)? What are device widths of kentaro's or Ableton's narrow devices?
- [open] Load the test patch with a 160 x 160 `jit.pwindow @interp 0` (1 cell = 1 px) at Live zoom 100/125/150/200 % on the Retina display and, if possible, on a 1x display: are cell edges even? Does Live scale the window or
  re-render?
- [open] Floating window test: `pcontrol` + `thispatcher window flags float, window exec` with a 400 x 400 `jit.pwindow` in 12.4.16: stays above Live's main window? above other apps? remembered position after saving the Set? closes with the device/Set? keyboard focus and Cmd+Z? does it animate while another track is selected?
- [open] Full-screen Live: does opening a non-floating subpatcher exit full screen (guideline says yes)?
- [open] Push 2/3: device opened as a pop-out has no Push view; the device still maps via `live.*` parameters (not tested).
- [open] Is there any Live-internal way to expand a Max for Live device vertically (the native "expanded view" above the device strip)? Nothing found in docs; ask Cycling '74 support or test on MPE Control in Max's editor.
- [open] The 12.3 requirement of the kentaro devices (unknown reason).

## What this means for automaton

Ranked, for "a large picture at 1 px per cell":

1. **In-strip square, 160 x 160 `jit.pwindow @interp 0` fed by a matrix (grid up to 160 x 160)** - Cost: none beyond the display itself; the 143 x 143 precedent runs in
   Live. The body is 169 px high, 160 is the largest square that leaves a 4-5 px margin; to put controls beside it the strip needs
   width, which is free. A square this large fills the whole device height, so the hero element and the rest of the face must be arranged
   to its left and right. Risk: zoom unevenness (§5.4), measured in the open test above.
2. **In-strip wide field (e.g. 320 or 480 x 160) or a square plus a `setwidth` fold-out to a wider second picture** - Cost: horizontal
   scroll, as with Aliasing's 968 px; the fold-out is not stored with the Set (`setwidth` is not saved), so open the
   fold-out state from the stored parameter on load. Gains horizontal cells only; the height stays 160.
3. **Optional pop-out window for an enlarged view (e.g. 2x of the same grid at 320 x 320, or a bigger grid)** - Cost: second window, second drawing path
   (matrix -> `jit.pwindow`, `v8ui` cannot take two views; forward mouse events yourself), old forum reports on always-on-top
   and focus, Push cannot see it, `savewindow`/position memory unknown, two UI-thread consumers. Ableton's guidelines call it "ideally avoided". Worth it only if 160 x 160 proves too small;
   build it as an add-on to option 1, never as the only way to see the picture. Shipped precedents: Ableton's Granulator II, Fors Opal.
4. **Not available**: a taller device, a native expanded view above the strip, a detail-area or full-height panel for Max for Live (no documented mechanism in
   Live 12.0-12.4.16 or Max 9.1/9.2). Do not plan on "portrait faces like kentaro": they are 169-px devices, narrow, plus Live's title bar.

If the picture should be as large as possible, the best use of the fixed height is a 160-px picture with the controls to its side, plus - at
the user's choice - cells at 1 px with a grid 160 x 160 (or a wider field by option 2), and an optional zoom pop-out after the first test in Live.

## Sources

- https://docs.cycling74.com/userguide/m4l/live_userinterfaces/ (and the local `…/docs/userguide/content/m4l/live_userinterfaces.json`)
- https://www.ableton.com/en/release-notes/live-12/ (extract in `scratchpad/rn/l12.txt`, local only)
- https://www.ableton.com/en/live-manual/12/working-with-instruments-and-effects/, `/max-for-live/`, `/max-for-live-devices/`, `/first-steps/`
- https://ableton-production.imgix.net/live-manual/12/MaxMPEControlExpandedViewL12.png
- https://github.com/Ableton/maxdevtools (`reference/m4l-production-guidelines.md`)
- https://kentaro.tools/mod-floe, https://kentaro.tools/lfo-morf, media under https://media.kentaro.tools/ (local copies, scratchpad)
- https://fors.fm/opal, https://ssphauycfiathltetpfq.supabase.co/storage/v1/object/public/manuals/opal-guide.pdf
- Forum: https://cycling74.com/forums/max-device-window-size-in-ableton-live,
  https://cycling74.com/forums/max-device-with-floating-window-staying-on-top,
  https://cycling74.com/forums/pcontrol-pop-out-window-question,
  https://cycling74.com/forums/floating-window-2/replies/1,
  https://cycling74.com/forums/topic/setting-size-etc-of-a-floating-window-in-m4l/,
  https://cycling74.com/ja/forums/v8ui-floating-windows,
  https://cycling74.com/forums/jitter-limitations-in-max-for-live,
  https://cycling74.com/forums/max-for-live--retina-display--glitchy-ui-elements,
  https://forum.ableton.com/viewtopic.php?p=1801325
- Local: `/Applications/Max.app/Contents/Resources/C74/docs/refpages/{m4l-ref/live.thisdevice,max-ref/thispatcher,max-ref/pcontrol,jit-ref/jit.pwindow,jit-ref/jit.window,jit-ref/jit.world}.maxref.xml`;
  `~/Music/Ableton/Factory Packs/M4L Granulator II/Granulator II/GranulatorInput II.amxd` (read-only)
- Repo: `reference/m4l-production-guidelines.md`, `reference/m4l.md`, `docs/research/notes/m4l-gui-patterns-2026-11-25.md`,
  `m4l-custom-ui-and-sync-2026-11-24.md`, `m4l-cellular-automaton-engine-and-display-2026-12-01.md`, `tonemata-and-preset-grids-2026-12-01.md`
