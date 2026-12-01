# Dice scope and randomise gestures: one channel or all four (2026-12-01)

Date: 2026-12-01 · Scope: Live 12.4.16, Max 9.2.1 (development) / 9.1.5 (Live's bundled Max) ·
Device context: *Tangled Geometry* (`devices/tg/`, `tg.amxd`, face r4). Eight voices, four per-voice
channels (FM, Freq Read, Amp Read, Band; 32 values 0 … 1), one channel shown at a time by the Edit
Channel tab. The Value die (a `live.text` button, `parameter_enable 0`, drawn by
`tg_paint_toggle.js`) sends `dice 0` to `tg_voices.js`, which rolls the shown channel's eight values
(`devices/tg/docs/gui.md` §3.1, §5; `face-r2-2026-12-01.md` R6; `shell-interface.md` §2).

**Evidence markers** as in `AGENTS.md`, plus **[user report]** (forum post, not confirmed by the
vendor). "[measured]" without a test reference = a read-only scan for this note: a throwaway script in
the session scratchpad reading the JSON of the Factory Pack `.amxd` files under
`~/Music/Ableton/Factory Packs/`, and `m4l-boxref modifiers` over Max's help, Live's resources and the
packs (7,281 patch files). "[sourced: local …]" = the Max 9.2.1 docs under
`/Applications/Max.app/Contents/Resources/C74/docs/`. Nothing was run in Max or Live.

Not repeated here (cited instead):
- `m4l-array-editors-and-displays-2026-11-30.md` §2 (undo of patch-side writes, Live 12.1.5 "only
  changed parameters get added to undo", the undo-flood forum reports), §5.3 (randomise controls in
  shipped devices: visibility and what they write).
- `m4l-presets-names-steps-2026-11-29.md` §1.5 (Shift = fine drag, double-click = default on `live.*`).
- `m4l-custom-ui-and-sync-2026-11-24.md` (one `v8ui` face plus twin `live.*` parameters).

## Questions

1. Value die: roll the shown channel only, or all four channels? Pros and cons for this instrument.
2. Which gestures does a `live.text` button report in Max for Live (double-click, modifier keys)? How
   can a patch know Shift / Alt / Cmd at the click? What do Live and Ableton's devices use?
3. Alternatives: a modifier-click, a separate "all" die, a mode-dependent die, keep it per channel.
4. A recommendation and its cost (shell, TypeScript, tests), and how reliably a modifier can be read
   in Live on macOS and Windows.

## Summary

1. **Keep the plain click on the shown channel.** The die rolls what the user sees; the Value row and
   the bars show the whole result, and the row reset beside it acts on the same eight values. An
   all-four roll changes 24 values the user cannot see, jumps the sound much further (FM depth, both read
   positions and the band at once) and turns the X/Y macro into a morph between four fresh sets.
2. **Undo is not the obstacle.** One roll of eight values was **one** Live undo step [measured: Live
   harness 2026-12-01, `devices/tg/docs/live-test-2026-12-01.md` "Round 6" §6.5 (c), check 23 / 13 in
   `devices/tg/TODO.md`]. A 32-value roll goes through the same path in the same event and is expected to
   be one step too [hypothesis, new check].
3. **`live.text` reports neither double-clicks nor modifiers.** Its button mode sends a bang (and its
   text) on the click, nothing else [sourced: local `m4l-ref/live.text.maxref.xml`]. A double-click is two
   bangs: the first has already rolled the shown channel before the second could mean "all four".
4. **A double-click is the wrong gesture for a die.** Dice invite quick repeated clicks ("roll until it
   sounds right"); two fast rolls would turn into an all-four roll by accident. Detecting it needs a
   timer guess at the OS double-click interval, and either delays every single click or rolls twice.
5. **Modifiers can be read at the click.** Bang a `modifiers` object from the die's click (trigger,
   right to left) and store Shift for the `dice` message. Ableton's own Melodic Steps bangs `modifiers`
   for its click handling, and Patterns by Iftah and the M4L Step Sequencer poll it for Shift [measured:
   wiring]. The `v8ui` displays receive the flags with the click itself (`onclick(x, y, button, mod1,
   shift, caps, opt, mod2)`) [sourced: local `userguide/content/custom_ui_objects.json`], and a Cmd-drag
   in a `v8ui` display already worked in Live [measured: aliasing t11, `testlog/aliasing/2026-11-29.md`].
6. **Recommendation: Shift-click = all four channels**, on the Value die and, for symmetry, on the Value
   row's reset. A plain click stays as it is. If Max misreads Shift, the click falls back to the
   one-channel roll, the harmless direction. Cost: about 6 boxes in the shell, about 20 lines of TS,
   3–4 Node tests, the docs and one Live check (Windows stays [open]). No new glyph: the user ruled out
   further symbols beside the dice (`face-r3-2026-12-01.md` S1).

## 1. One channel or all four

### 1.1 How a roll is written today [code + measured]

- `dice 0` → `setRow(DIE_VALUE, rollUnit())` in `devices/tg/js/src/tg_voices.ts`: eight uniform values
  for `values[chan]`. Each changed one goes once to gen~ (outlet 0), then once to its Value twin
  `live.numbox` (outlet 1 → `route fm1 … bd8`): up to 8 parameter writes [code: `tg_voices.ts`
  `dice`, `setRow`; `shell-interface.md` §2 outlets 0 / 1].
- Live made **one undo step** of such a roll: one undo restored all eight values, redo brought them
  back; the same for a bar drag and a NET rewiring drag [measured: Live harness 2026-12-01 on the
  standalone Max 9.2.1, `live-test-2026-12-01.md` "Round 6" §6.5 (c), `build/tg/live/16-r2/clicks/log.json`;
  check 23 answered, check 13 partly].
- An all-four roll would write up to 32 parameters in the same message chain, triggered by the same
  click. Expect one undo step as well [hypothesis: the same grouping as for 8; not tested]. Not yet
  tested either: whether arrangement recording captures a roll (check 13, open); on Live's bundled
  Max 9.1.5 (round 6 ran 9.2.1).

### 1.2 Pros and cons

| | Shown channel only (today) | All four channels |
|---|---|---|
| What the user sees | the whole result: the bars and the Value row change | one quarter of it; FM, Freq, Amp and Band change, three of them off screen until the tab is switched |
| How far the sound moves | one aspect (e.g. only the read positions); the other three stay as a frame of reference | a new patch in one click: FM depth, both read heads and the band at once. Closer to a Rack's **Rand** (all mapped macros) |
| Control over the result | high: roll FM until it fits, then Amp, … ("roll until it sounds right" per aspect) | low: a good FM roll is lost when the next roll replaces everything |
| Relation to the other row tools | the same scope as the row reset (`reset 0` = the shown channel to 0.5) and as Draw / Morph / Rand, which all edit the shown channel | breaks that symmetry unless the reset follows |
| X/Y macro (`gui.md` §6) | each channel keeps its scale by distance to its corner; one channel's new set is scaled as before | all four sets new: the corner factors then weigh four new sets, so the pad becomes a morph between them. Can be a gain: a fresh start for X/Y exploration |
| Undo | one step [measured] | one step [hypothesis] |
| Clicks to a fully new patch | 4 Value rolls (switching the tab between them) + Level + Sync | 1 Value roll + Level + Sync |
| Risk | moderate jumps | larger jumps: a high FM depth together with a new band and new read heads; the Level die is unsmoothed already (open item in `devices/tg/TODO.md`). The listening rule (limiter after the device) applies to both |

Neither is wrong. Per channel suits *shaping*, all four suits *exploring*. The face makes the first
the natural meaning: the die sits on the Value row, which shows one channel.

## 2. Gestures on a `live.text` button, and reading a modifier

### 2.1 What `live.text` reports [sourced: local refpage]

`m4l-ref/live.text.maxref.xml`:
- Button mode (`mode` 0): "a mouse click on live.text highlights it for as long as the mouse is held
  down, sending the text out the second outlet and a bang message out the left outlet."
- `outputmode` (Mouse down / Mouse up) applies only "when it's mode attribute is set to 1 (toggle)".
- No message, outlet or attribute reports a double-click or a modifier key; the outlets are "Item
  Index" and "Item Symbol".

Consequences:
- A double-click on the die reaches the patch as two bangs, so two rolls.
  [hypothesis: Live passes both clicks to Max as clicks; the harness saw one roll per real click]
- To give a double-click its own meaning, a script must time the bangs against a guessed interval
  (macOS and Windows let the user set it; Max does not expose it to a patch [hypothesis: no such
  attribute or message found in the refpages]). Either the first roll waits that long (laggy, and
  the die "feels broken"), or it happens and is then overwritten (two undo steps, a short audible
  intermediate state).
- Dice invite repeated quick clicks. Two quick clicks meant as "roll twice" would become "all four",
  which is the opposite of what the user asked for.

### 2.2 Ways to know the modifier at the click

| Way | How | Reliability |
|---|---|---|
| **`modifiers` banged at the click** | `live.text` → `t b b`; the right bang goes to `modifiers`, its outlet 0 (Shift) into the cold inlet of an `i`; the left bang outputs the `i` → `prepend dice 0` → `tg_voices.js` (message `dice 0 <shift>`) | `modifiers`: "Polls and reports the state of the keyboard's modifier keys"; outlets Shift, Caps Lock, Option/Alt, Control, Command (Windows: outlets 4 and 5 both Ctrl; "Windows users should use the fifth outlet") [sourced: local `max-ref/modifiers.maxref.xml`]. Shipped precedent: **Melodic Steps** bangs `modifiers` with `mousestate` from `t b b` (driven by a `metro 40`) and sends its Control outlet to `s ---rightClick`; **Patterns by Iftah** (`p Solo`) polls it every 100 ms for Shift → `s ---solo`; the **M4L Step Sequencer** (`p EditButtons`) polls it (`modifiers 100`) for Shift into a `gswitch2`; **Performer** polls it for its context menu [measured: wiring of the four `.amxd`]. These are cross-platform Ableton products, so the object works in Live on both systems [hypothesis from the precedent]. |
| **`v8ui` mouse callbacks** | `onclick(x, y, button, mod1, shift, caps, opt, mod2)`; `mod1` = Cmd (Mac) / Ctrl (Windows) | The flags come with the mouse event itself [sourced: local `userguide/content/custom_ui_objects.json`]. In Live: Cmd-drag in aliasing's `v8ui` display moved the window offset as designed [measured: aliasing t11, user report, `testlog/aliasing/2026-11-29.md`]. tg's own Shift- and Cmd-drags on the bars use the same flags [code: `tg_voices.ts` `onclick`; not yet logged in Live]. Needs the die inside a `v8ui`: the dice sit in the page column at x 340, outside `tg_voices.js` (48 … 336), so this means a face change |
| `mousestate` | buttons and position only, no modifiers [sourced: local `max-ref/mousestate.maxref.xml`] | not usable alone |
| `key` / `hi` | key events need the device to have keyboard focus | not for clicks |

Focus caveat [user report]: in the C74 forum thread "Key & modifier from Live to M4L", one poster
writes that an M4L device "will ONLY register modifier keys if the device has been explicitly clicked
on", and that over an unfocused device the modifier state follows mouse events but "once the mouse is
still, the modifier keys status will NOT be updated". A die read happens *on* a click, so the device has
just received the mouse-down that carries the modifier state [hypothesis: Max updates its modifier
state from that event before `live.text` outputs]. No Cycling '74 staff answer in the thread.

Failure modes of the `modifiers` read:
- Shift down but read as up: the click rolls the shown channel only. Harmless.
- Shift up but read as down (stale state): a plain click rolls all four. Unlikely when the read is
  triggered by the click (no polling) [hypothesis]. Check it in Live after Shift-dragging a bar and
  after typing in another window.

### 2.3 Live's conventions [sourced]

Live 12 manual, keyboard shortcuts (§42):
- **Shift**: "Finer Resolution When Dragging" (§42.6, §42.7); "Add Device(s) to Selection: Shift click"
  (§42.4); "Add Items to a Selection: Shift click or drag" (§42.9); "Clips and Slots / Time Across All
  Tracks: Shift" (§42.5).
- **Alt / Option**: "Activate/Deactivate All Devices in Group: Hold Option (Mac) / Alt (Win) and click on
  device activator" (§42.4), the closest Live analogue to "this click for all of them"; also curved
  automation segments and envelope parts.
- **Cmd (Mac) / Ctrl (Win)**: "Select Multiple Items" (Cmd/Ctrl click, §42.5); ignore the grid.
- **Ctrl-click on the Mac = right-click** (Live's context menu, §42.29). Ctrl is therefore not a
  modifier to use on the Mac.
- "Reset Parameter Value: Delete or double-click" (§42.4); double-click is taken on parameters.

Ableton's randomise controls:
- **Rack macro "Rand"** (Live 12 manual §25.7.2): "You can randomize the values of all mapped Macro
  Controls in a Rack by pressing the Rand button in that Rack's title bar". Per-macro scope is set
  beforehand: "Exclude Macro from Randomization" in each macro's context menu. No modifier gesture is
  documented.
- **Drift, Meld, Roar**: no randomise button found in the Live 12 release notes or the feature pages
  [sourced: search, negative result; not proven].
- **Max for Live factory devices** [measured: parameter names, enums and info texts]:
  - **SQ Sequencer**: one Random button plus a `live.tab` "RandomSelect" (RandSteps, RandPitch, RandOct,
    RandVel, RandLength, RandShift, RandRatchet, RandCond). The tab picks the lane the button rolls, so one
    lane at a time, as tg's die with its Edit Channel tab [hypothesis for the button's wiring, from the
    enum]. One Reset per lane ("Reset the Pitch Steps", …) and "ResetSteps".
  - **Step Arp**: one "Randomize" `live.text` per lane (TranspRand, ChanceRand, DataRand, RatRand,
    VelRand, LengthRand).
  - **Melodic Steps** ("Randomize", "Slightly Random") and **Rhythmic Steps** ("Randomize", "Randomize
    Less") offer a variant as a separate button, not as a modifier
    (`m4l-array-editors-and-displays-2026-11-30.md` §5.3).
  - No shipped device found that changes a randomise button's scope by a modifier.
- **Modifier-clicks inside custom displays do ship**, named in the info text:
  - Convolution Reverb (Pro): "Double clicking a marble will reset its gain to zero. Double clicking whilst
    holding the command key (mac) or control key (windows) will reset it to its default position".
  - Mono Sequencer: "Command drag ruler to set both points".
  - Max Api DevicePreseter: "Shift-click in a circle to store … Option-shift-click to remove".
  - Function editors: "Shift-click on a point to remove it".

Workbench precedent: aliasing's table display uses **Shift = all voices** (drag draws all five rows;
Shift-double-click resets all rows) (`devices/aliasing/js/src/aliasing_display.ts` header,
`devices/aliasing/README.md`). tg's bars use Shift = straight line, Cmd = fine (`gui.md` §5). That
is a different control, so a Shift-click on the die does not collide with it.

## 3. Alternatives

| Option | For | Against |
|---|---|---|
| A. Keep per channel (today) | clear, matches the row and the reset, measured in Live | a fully new patch needs four tab switches and four rolls |
| B. Plain click = all four | one-click "new patch" | the user sees a quarter of the result; loses per-aspect shaping; reset asymmetry |
| C. Double-click = all four | no modifier to learn | `live.text` has no double-click; the first click rolls first; timing guess; collides with rapid re-rolls (§2.1) |
| **D. Shift-click = all four** (plain click unchanged) | the default stays simple; one gesture for the bold move; Live users know Shift-click as "extend"; matches aliasing's Shift = all; degrades to a plain roll if misread | hidden gesture: say it in the die's info text and the README; needs `modifiers` in the shell; Windows untested |
| D′. Alt-click = all four | Live's "Option-click the activator = all devices in the group" | Alt / Option in tg means nothing yet; less familiar than Shift on a button; Option-click inside an M4L device in Live is untested. Can be accepted *as well* (`modifiers` outlet 2 OR outlet 0) at no cost |
| E. A separate small "all" die | discoverable, no modifier | no room in the 18-px page column beside three dice and three resets; the user ruled out further symbols beside the dice (`face-r3-2026-12-01.md` S1) |
| F. Scope by Edit Mode (e.g. all four while Edit Mode = Rand) | no new control | a hidden coupling of two unrelated controls; Edit Mode is about drag behaviour on the bars, not about the die |
| G. Die inside the `v8ui` (modifier flags from `onclick`) | the most reliable flags | moves the dice out of the page column into `tg_voices.js`: a face, painter and shell change far beyond the question |

## 4. Recommendation

**D: plain click = the shown channel (unchanged); Shift-click = all four channels.** Apply the same to
the Value row's reset (Shift-click = all 32 values to 0.5), so die and reset keep one scope rule. Leave
the Level and Sync dice alone (they already cover all eight voices). Optionally accept Alt as well.

Reasons:
- The default stays what the face says (the row shows one channel, the die rolls that row), measured
  and understood.
- The bold move costs one modifier, not a new glyph, and the user ruled out new glyphs there.
- Shift-click is Live's "extend the selection" click and aliasing's "all voices".
- A misread Shift falls back to the harmless one-channel roll.
- A double-click is rejected: no support in `live.text`, and it fights the die's natural rapid use.

### 4.1 Cost

| Part | Work |
|---|---|
| Shell (`devices/tg/scripts/bootstrap_shell.py` → `tg.amxd`; ask first whether the `.amxd` is open in Max) | Value die: `live.text` → `t b b`; right → `modifiers` → outlet 0 (Shift) → right inlet of `i`; left → `i` → `prepend dice 0` → the voices display (replaces the message box `dice 0`). The same for the Value reset (`prepend reset 0`). About 6 boxes and 8 cords. Optional Alt: outlet 2 and outlet 0 into a `||` before the `i`. The die's and the reset's `annotation` / `annotation_name`: "Click: roll the shown channel. Shift-click: all four channels." `check_shell.py`: assert the chain. Check each box with `m4l-boxref` (`modifiers`, `t`, `i`, `prepend`) |
| TS (`devices/tg/js/src/tg_voices.ts`, `voices_model.ts`) | `dice(v, all?)` and `reset(v, all?)`; for `all` the value row covers `values[0..3]`: names `fm1 … bd8`, every changed one to outlet 0, then every one to outlet 1 (as today). About 20 lines; the drawn channel redraws as now |
| Node tests (`devices/tg/js/test/entries.test.ts`) | `dice 0` and `dice 0 0` unchanged (8 names, the shown channel); `dice 0 1` up to 32 names, all of outlet 0 before outlet 1, the other channels changed; `reset 0 1` sets 32 values to 0.5 and sends only the changed ones |
| Offline / standalone | `tools/check.sh tg`; the smoke test can send `dice 0 1` directly (no keyboard in an unattended run) |
| Live (user, or the harness if it can hold Shift; real clicks need the user's OK) | a **new check (next free number, 27)**: plain click = one channel; Shift-click = all four (tabs show new values); one undo step for the 32-value roll; no stale Shift after a Shift-drag on the bars or after typing in another app; Option-click if D′ is taken; on Live's bundled Max 9.1.5 before a release. **Windows: [open]** (no Windows machine here) |
| Docs | `gui.md` §5, `shell-interface.md` §2 (`dice <row> [all]`, `reset <row> [all]`), README gesture text, CHANGELOG, the tg `TODO.md` check |

### 4.2 Reliability of the modifier read

- macOS: [hypothesis, likely] from the shipped precedents and the click-driven read; Cmd in a
  `v8ui` worked in Live [measured: aliasing t11].
- Windows: [hypothesis] from the cross-platform refpage text and Ableton's shipped use, untested
  here. The forum's focus problem concerns reads *without* a click [user report].
- Ctrl on the Mac is Live's right-click (context menu), so it is not offered.

## Open points (probes in Live)

| # | Probe | Decides |
|---|---|---|
| Q1 | Shift-click on the Value die (after the build): all four channels rolled, one undo step, redo restores | D works; the undo count for 32 writes |
| Q2 | A plain click right after a Shift-drag on the bars, and after Shift-typing in another app: still one channel | no stale Shift |
| Q3 | Option-click and Cmd-click on a `live.text` in an M4L device: does Live take the click (selection, device activator) or pass it to Max? | whether D′ (Alt) can be accepted too |
| Q4 | A fast double-click on the die today: two rolls, two undo steps? | confirms §2.1 for the record |
| Q5 | The same on Live's bundled Max 9.1.5, and on Windows if a machine is available | release |

## Sources

Local (read-only):
- Refpages `…/C74/docs/refpages/`: `m4l-ref/live.text.maxref.xml`, `max-ref/modifiers.maxref.xml`,
  `max-ref/mousestate.maxref.xml`, `max-ref/mousefilter.maxref.xml`, `max-ref/v8ui.maxref.xml`,
  `max-ref/jsui.maxref.xml`.
- User guide `…/C74/docs/userguide/content/custom_ui_objects.json` (mouse callback arguments).
- Factory Packs `~/Music/Ableton/Factory Packs/` (wiring and parameter names read from the `.amxd` JSON):
  - `modifiers` wiring: Creative Extensions/Melodic Steps, Generators by Iftah/Patterns by Iftah,
    M4L Big Three/M4L Step Sequencer, Performance Pack by Iftah/Performer;
  - randomise controls: Sequencers/SQ Sequencer, Sequencers/Step Arp;
  - modifier hints in info texts: Max for Live Essentials/Convolution Reverb (Pro), Max for Live
    Essentials/Mono Sequencer, M4L Building Tools/API/Max Api DevicePreseter, Max Api CtrlEnvelope.
- `m4l-boxref modifiers` (`tools/`): 28 boxes in 15 of 7,281 files.
- Repo:
  - `devices/tg/js/src/tg_voices.ts` (`dice`, `reset`, `setRow`, `onclick`), `voices_model.ts`
    (`rollUnit`, `rollSync`);
  - `devices/tg/docs/gui.md` §3.1, §5, §6; `shell-interface.md` §2; `face-r2-2026-12-01.md` R6;
    `face-r3-2026-12-01.md` S1; `face-r4-2026-12-01.md` F3;
  - `devices/tg/docs/live-test-2026-12-01.md` "Round 6" §6.5; `devices/tg/TODO.md` checks 13, 23;
  - `devices/aliasing/js/src/aliasing_display.ts`, `devices/aliasing/README.md`,
    `testlog/aliasing/2026-11-29.md` (t11).

Web:
- Live 12 manual, Racks, §25.7.2 "Randomizing Macro Controls", §25.7.3 "Macro Control Variations":
  https://www.ableton.com/en/live-manual/12/instrument-drum-and-effect-racks/
- Live 12 manual, Live Keyboard Shortcuts (§42.4–§42.9, §42.29):
  https://www.ableton.com/en/live-manual/12/live-keyboard-shortcuts/
- Live 12 release notes (no randomise feature for Drift / Meld / Roar found):
  https://www.ableton.com/en/release-notes/live-12/
- Live 12 feature list: https://www.ableton.com/en/live/all-new-features/
- [user report] C74 forum "Key & modifier from Live to M4L":
  https://cycling74.com/forums/key-modifier-from-live-to-m4l?replyPage=1
- [user report] C74 forum "Modifier Madness": https://cycling74.com/forums/modifier-madness
- `modifiers` reference (online): https://docs.cycling74.com/reference/modifiers/
