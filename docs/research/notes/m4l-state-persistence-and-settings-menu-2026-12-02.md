# Keeping a 160 × 160 cell state with the Live Set, and a settings menu in a Max for Live device

Date: 2026-12-02 · Scope: Live 12.4.16 (bundled Max 9.1.5), standalone Max 9.2.1 · Context: *Automata 10*
(`devices/automata/`, decisions V1–V8 and G1–G11 in `devices/automata/docs/evaluation-2026-12-02.md`). The user
said (2026-12-02) that besides the settings and a seed number **the automaton's current state should be kept
with the Live Set**, and that a **settings menu** "to switch such things on and off" might make sense, since no
device here has one yet. Evidence markers as in `AGENTS.md`; `[observed: file]` = read from a local file named in
the line; `[user report]` = forum post, not Cycling '74 or Ableton staff unless stated.

## Questions

Part 1 (state with the Set): mechanisms and limits; whether Live offers a save-time hook or pulls a value at
save; getting 25,600 bits out of and back into `gen~`; the "store almost nothing" alternative; a recommendation.
Part 2 (settings menu): how Ableton's and others' devices offer rarely-changed options; which parameter kinds
settings should be; 2 to 3 patterns for a 169-px face with sketches, cost and checks.

Related notes, not repeated: `m4l-cellular-automaton-engine-and-display-2026-12-01.md` (§4.1 seeds in a dict Blob,
§5 table "State with the Set", `Data` vs `buffer~`; open checks C8, C9), `tonemata-and-preset-grids-2026-12-01.md`
(§4.1 `pattrstorage`, §4.2 visibility, §4.3 undo, §4.4 blob table), `m4l-array-editors-and-displays-2026-11-30.md`
(§1.2 parameter types of shipped devices, §2.2 undo by path), `m4l-presets-names-steps-2026-11-29.md`,
`m4l-gui-patterns-2026-11-25.md` (§1.9 density widgets), `m4l-custom-ui-and-sync-2026-11-24.md` (A3b parameter-enabled
`v8ui`), `m4l-device-view-size-and-popouts-2026-12-02.md` (§1.3 expanded views, `setwidth`),
`reference/m4l-production-guidelines.md`, `devices/tg/docs/shell.md`, `devices/aliasing/js/src/aliasing_display.ts`.

## Summary

1. **A 3,200-byte state is small.** As one base64 string it is 4,268 characters (hex 6,400), under the 32,767
   characters a single symbol can hold [user report, Jeremy, C74 forum; the cause is `ATOM_MAX_STRLEN` 32768].
   Stored as a **`dict` with `@parameter_enable 1` (Parameter Type Blob, Parameter Visibility Stored Only)** it
   travels in the Set and in `.adv` presets, exactly as aliasing's 5,120-float "Table" does [sourced: local
   `parameter_mode.json`; measured: `.adv` carries `"Table": [ {} ]`, `devices/aliasing/docs/v0.4-design.md` D102
   notes]. Size is not the problem; **Live's undo history and the capture moment are.**
2. **No save-time hook exists** that anyone has documented. `live.thisdevice` bangs when the *device file* is saved
   in the editor or a preset is loaded, not when the Set is saved; the LOM has no save notification; `closebang` /
   `freebang` are reported to fire too late or not at all when a Set closes [sourced: local `live.thisdevice`
   refpage; user report: C74 forum threads below]. Whether Live **pulls** a `getvalueof` value of a js/v8 object at
   save time is **not established by any source** I found; the only working example on record pushes through a
   `pattr` [user report]. A probe (P2) would settle it in one evening.
3. **Undo is the real constraint.** A write from the patch into a Stored Only or Automated parameter creates an
   undo entry ("flood" if periodic) [sourced: guidelines §Undo History]; and Cmd+Z then restores the *older blob*,
   i.e. the picture would jump back mid-play. Only Hidden (not stored, so useless here), a Visible parameter with
   "Undo When Visible" off (cannot be a Blob, §1.1) and `assign`-style writes to Stored Only objects are documented to
   stay out of the undo chain, and `assign` is documented for floats only. Whether a Stored Only dict write from
   `v8` adds an undo step is **[open, P1]**. Until P1 is measured, capture on **user actions and transport
   stop**, not on a timer.
4. **"Seed + generation count" fails in general** (rule changes, free clock, drawing) and is only a fallback (§4).
5. **Settings menu:** Ableton's option views sit on a **dark `live_lcd_bg` panel** even in the light theme (Meld Settings, Echo
   Character, Operator global shell, LFO Multimap; §2.1b), entered by a title-bar tab or a corner icon, never a gear. Pick the
   **dark fold-out column** (`live.thisdevice` `setwidth`, entry toggle *not stored* so the
   device always loads closed). It is the pattern Ableton's guidelines name for "device configurations", keeps the
   160-px picture and main controls untouched, and costs no new mechanism. Fallback where width is scarce: a
   page swap by `script hide`/`show` (already measured in `tg`). Settings are **Stored Only** parameters (not
   automatable, not on Push); they travel in presets, which is a trade-off (§Part 2, 2).

---

# Part 1: keeping the cell state with the Set

## 1.1 Mechanisms, limits and what each survives

Facts about Live's parameter system first.

- Parameter types: Int (0 to 255), Float (32-bit), Enum, **Blob** ("parameters that cannot be automated or
  modulated, but can be stored in presets ... any data you can store with a `pattr`: single values, lists,
  dictionaries, arrays or symbols") [sourced: local `userguide/content/parameter_mode.json`, "Parameter Data
  Types"].
- Parameter Visibility table [sourced: same file]:

| Mode | Automation | Stored (Set, presets) | Visible (Push) | Types | In Live's undo |
|---|---|---|---|---|---|
| Automated and Stored | yes | yes | yes | int, float, enum | yes |
| Stored Only | no | yes | no | multi-value (blob, dict) and others | yes unless excluded (below) |
| Visible | no | yes | yes | int, float, enum | yes; "Undo When Visible" off removes it |
| Visible (Not Stored) | no | no | yes | int, float, enum | same |
| Hidden | no | **no** | no | multi-value | **no** ("not recorded in Live's undo history") |

  "Hidden ... Not stored in the Live Set or presets", so a Hidden blob cannot carry the state.
- "Undo When Visible" exists only for the two Visible modes: "when disabled, a Visible parameter becomes invisible
  to Live's Undo system" [sourced: local `parameters.maxref.xml`, `paraminspector.maxref.xml`]. Visible modes list
  int/float/enum only, so a Blob cannot use it **[hypothesis from the table; the inspector was not tried]**. Live
  12.4 added "non-automatable or non-undoable" parameters [sourced via `m4l-array-editors-and-displays-2026-11-30.md`
  §2.2: Live 12 release notes 12.4]; the bundled Max is 9.1.5, so whether the attribute is present there is **[open]**.
- `assign` to `pattr`, `live.text`, `live.menu`, `live.tab`: "If the Parameter Visibility attribute is set to Stored
  Only, the assign message will not add the new value to the Live application's undo chain" [sourced: local
  `pattr`, `live.text`, `live.menu`, `live.tab` refpages]. The pattr page documents `assign` with a **float**; the
  live.* pages say the assigned value "will not be stored". So `assign` is a display/no-undo path, **not** proven as a
  storage path for a list or dict **[open, P1]**.
- A value equal to the current one adds nothing since Live 12.1.5 ("only changed parameters get added to undo")
  [sourced via the array-editors note]. A changing grid is always a changed value.
- What this repo measured: one burst of 8 parameter writes (the tg Value die) is one undo step in Live 12.4 on Max
  9.2.1; a rewiring or bar drag one step [measured: `devices/tg/docs/live-test-2026-12-01.md` Round 6 §6.5, `m4l-dice-randomise-gestures-2026-12-01.md`
  §1.1]. **Nothing in this repo measures a periodic or event-driven blob write** from the patch. Aliasing writes its
  table after every drawing gesture (A29), its undo effect is still a [hypothesis] (`v0.2-build.md` A29).

| # | Mechanism | Size limit | Set save/reload | `.adv` preset | Duplicate / copy | Freeze | Undo |
|---|---|---|---|---|---|---|---|
| M1 | **`dict @parameter_enable 1`**, Blob, Stored Only, `@embed 0` | dicts hold arrays, no single-symbol cap on elements; "Maximum dictionary size exceeded" at about 125 notes on old Live, "supports large dicts" since Live 11.0.5b2 [user report] | "if you save the Liveset the current data of the dict is saved with the Liveset" [user report: C74 forum "automatically storing dict's inside a Live session"]; aliasing uses it, reload **[open]** (aliasing t5 "table storage across a Set reload") | yes [measured: `"Table": [ {} ]` in a fresh `.adv`, aliasing v0.4 D102 notes] | per instance [hypothesis: Live copies the last stored value, not the live grid] | stored with the Set [hypothesis] | an entry per patch-set change unless excluded [sourced: guidelines]; P1 |
| M2 | **`pattr @parameter_enable 1`**, Stored Only, list or symbol | per symbol **32,767 characters** [user report: C74 forum "What is the maximum size blob I can store in a pattr"; test: 65,536 written, 32,767 read back; Jeremy: `ATOM_MAX_STRLEN` 32768, split or use a dict] | "ensures that the data internal to pattr is also stored (and recalled) using Live's document" [sourced: local `live_pattr.json`]; value is kept only with Parameter Mode on and visibility Automated and Stored or Stored Only [sourced: local `live_limitations.json`] | yes (same store) | as M1 | as M1 | as M1; `assign` documented undo-free for floats |
| M3 | `v8` / `v8ui` with `getvalueof`/`setvalueof` (+ `notifyclients()`) **bound by a pattr** | return value "a number, a string, an Array of number and string, or a Max Dict" [sourced: local `javascript.json`] | works through the pattr: forum example reports the `pattr @parameter_enable 1` workaround worked in Live, and a pattr bound to a js did not work in Live 10.1.2b5 until the device was frozen once [user report: C74 forum "working example of saving js state in M4L"] | as M2 | as M2 | as M2 | `notifyclients` undo **[open]** (`m4l-custom-ui-and-sync-2026-11-24.md` A3b, G-UI2) |
| M4 | `v8` object itself with `@parameter_enable 1` (attribute exists on `v8`, `v8ui`) | same value types | The same forum thread: it "doesn't really do anything with JS"; the poster found no persistence without a pattr [user report, Live 10 era; Max 9 not re-tested] **[open, P2]** | unknown | unknown | unknown | unknown |
| M5 | hidden `live.*` parameters (e.g. 800 `live.numbox`) | 800 parameters with long names | yes | yes | yes | yes | one write each; "must be Hidden to avoid undo", but Hidden is not stored: **unusable** |
| M6 | `buffer~` contents | no `embed` attribute on `buffer~` [observed: local `buffer~.maxref.xml` attributes list `samps`, `embed` absent] | **not saved** with the Set [sourced: engine note §5, row "`Data` vs `buffer~` persistence"; `_gen_overview`] | no | no | no | none |
| M7 | `dict @embed 1` / `coll @embed 1` | as M1 | written **into the device patch**, not per Set instance; "if the embed attribute is set to 1, [it] overrides this attribute on any other dicts with the same name" [sourced: local `dict` refpage; coll: "data in the coll is saved with its patcher"] | no | all instances share the saved device file | n/a | none |
| M8 | a file beside the Set (JSON, `.als` folder, Project folder) | free | **not acceptable**: not inside the Set file, lost on Save As / Collect All and Save / moving the Set / share by email; unreliable outside a saved Project; frozen devices and sandboxed copies cannot rely on a path | no | breaks per instance | — | none |
| M9 | `pattrstorage @parameter_enable 1` (Parameter Mode) | "the value of a pattrstorage in Parameter Mode is its entire storage state", saved "in presets, set as an initial value or stored in the Set" [sourced: local `live_limitations.json`] | yes | yes | as M1 | as M1 | as M1; but then slots, clients and interpolation come for free, a single blob does not need them |

**Where "32,767" comes from:** a *symbol* is at most `ATOM_MAX_STRLEN` = 32,768 bytes including the terminator
[user report, Jeremy in the C74 thread; the same number appears in Max SDK headers, not re-read here]. It binds a
single string or symbol atom. It does **not** bind a list of numbers (800 ints are 800 atoms) or a dict (aliasing's
table is 5,120 floats, about 40,000 characters as JSON, and was saved in Live and an `.adv`; its reload is open).
For this device the question never arises: **4,268 characters as one string**, or 800 ints. Keep it a single
string or a list of ≤ 31-bit ints (Max ints are 32-bit in older paths; JSON numbers stay exact to 2^53).

**What the repo already does:** aliasing stores a 5-voice table as an unnamed scratch `Dict` that the shell's
`dict ---atable` (Parameter Mode, Blob, Stored Only, long name "Table") clones; display gestures write it; on load a
`dictionary` message or a by-name read after `live.thisdevice` restores it [code: `aliasing_display.ts` lines 177,
300 to 312, 330 to 346, 396 to 408; `bootstrap_shell.py` lines 1257 to 1267]. `---` in the name would hide the dict from Live's lookup per the forum
thread ("do not name it with a random `---` name or Live cannot find it again"), but aliasing used `---atable`; the
resolved name for a parameter-enabled dict is Live's concern, **[open]** whether the forum remark applies to a
named parameter dict (aliasing t5 shows it).

**Update 2026-12-05 [measured: Live 12.4.16, bundled Max 9.1.5, store probe `devices/corral/test/probe/store-probe.amxd`,
testlog/corral/2026-12-05.md "t1, follow-up: check 95"; root `TODO.md` check 105]:** the forum remark does not hold for a
parameter dict. M1 with `dict ---name` fed `dictionary <scratch>` lands in the saved Set, and so do a fixed-name dict, a dict
written by name and banged, a dict fed `parse <json>`, a `v8` in Parameter Mode (`getvalueof` + `notifyclients`, M3 without a
pattr) and a `pattr` (M2). JSON inside a string survives with its escaped quotes. One Cmd-Z restores the older value of all six
written in one go, and each object then sends it (a dict its own name, `v8` `setvalueof`). Undo back to before the first write
restores the **empty** value, so a device must treat an empty restore as its default state (Corral B6). A device that writes
once at mouse-up gets one undo step per gesture (Corral: a click, a drag, an Alt-click). Still open: a real close and reopen,
presets (P3), periodic writes (P1 (b)).

## 1.2 When to capture

**Is there a save-time notification? No documented one.**

- `live.thisdevice`: a bang from the left outlet "when the Max Device is opened and completely initialized",
  "every time a new preset is loaded or the device is saved (and thus reloaded within the Live application)",
  middle outlet device enabled/disabled, right outlet preview mode [sourced: local `live.thisdevice.maxref.xml`].
  "Device is saved" means the editor saving the `.amxd`, not the Set.
- LOM: `live_set` has observable properties but none for "will save" / "saved" in the Live API docs found
  [sourced: absence in local `live_api.json`, `live_api_overview.json`; not an exhaustive read of the LOM page].
- Forum: "no straightforward way to detect when a Live Set is saved in Max for Live"; hacks were capturing the save
  key command, prompting on `[closebang]`, a master device that recalls slot 1 on all presets, and a patch that polls the Set's
  `.als` modification time via node.js and writes a JSON beside it [user report: C74 forum "is it possible for M4L
  presets to be saved automatically when saving the Live Set", answers by Jan M and one user; no Cycling '74 answer
  in the thread]. Polling mtime is *after* the write and is a file beside the Set (M8), so it is no capture hook.
  Another thread reports `live.thisdevice`, `freebang`, `closebang` do not work to detect the Set closing before MIDI
  out is gone [user report: C74 forum "Be notified the Live Set is closing, before MIDI out is unavailable?"].
  `closebang` is too late: the Set is already written by the time devices are freed **[hypothesis]**.
- **Pull at save?** Is a js/v8 `getvalueof` called by Live when it writes the Set, so that the object can answer
  with the *current* grid without having pushed? The documentation says only that `getvalueof` lets the object
  "participate in the pattr system" [sourced: local `javascript.json`]. For a parameter-enabled pattr or `dict`,
  Live holds the parameter value itself; objects tell the system of changes with `notifyclients()`
  [sourced: `m4l-custom-ui-and-sync-2026-11-24.md` A3b, https://docs.cycling74.com/apiref/js/jsthis/ (cited there)].
  I found **no source that says Live calls `getvalueof` at save time** and the Live 10 forum report suggests a
  parameter-enabled js does not store on its own. Treat "pull at save" as **[hypothesis: not available]** and run
  probe P2 before relying on or dismissing it.

**Capture policies if there is no hook** (the cost is Live's undo list and "Set modified" state; unmeasured, P1):

| Policy | Loss at a save | Cost | Notes |
|---|---|---|---|
| (a) On every user gesture that changes the grid (Reseed, draw, Hold, Rule change) | up to the free run since the last gesture | one undo entry per gesture, in a place where the user expects one | Cmd+Z then restores the earlier picture: acceptable here, as aliasing's A29 intends |
| (b) On transport stop | everything since the stop | none while playing | the CA clock follows the transport by default (G5); a Set saved while playing keeps the old picture |
| (c) An explicit "Keep" action (button) | whatever the user did not keep | one undo entry | forgettable; fits the settings menu ("keep state" on/off is exactly this switch) |
| (d) Timer every N s while changed | at most N s | an undo entry per capture unless proven undo-free; **Cmd+Z would first revert captures, restoring an older picture mid-play** | do not ship before P1 |
| (e) Pull at save | none | none | only if P2 shows it |

## 1.3 Getting 25,600 bits out of and back into `gen~`

- **Layout** [code: `devices/automata/docs/engine-sketch.md` §2.3, §3.2, written for N ≤ 64, to be re-cut for 160]:
  one `buffer~ ---cagrid` with float32 cells (1 = alive), three generations in channels 0 to 2, a header channel with the
  newest-channel index and a generation counter. A 160 × 160 grid is 25,600 frames per channel (102 kB per
  generation), `gen~` writes it, the display reads it.
- **Read:** `Buffer.peek(channel, index, count)` in `v8` returns the values (JS Buffer API
  https://docs.cycling74.com/apiref/js/buffer/, cited in the engine note's sources); one call for the whole 25,600
  frame channel, then pack 32 cells per int (800 ints) or 8 per byte and base64 (4,268 characters). The work is a
  few ten-thousand operations in the low-priority thread **[code, not measured]**.
  Read the **newest published channel by the header**, not the one being written, using the engine's tear guard (the
  display does the same; a tear needs two generations during one read: engine note §1.4, C6). A torn snapshot is still
  a legal picture, so a miss costs nothing audible **[hypothesis]**.
- **Write path to Live:** `v8` builds a Dict (`new Dict()`, `parse(JSON.stringify({v:1, seed, gen, bits}))`) and sends the
  `dictionary <name>` message to the parameter dict, as aliasing does; keep a short echo guard like its
  `expectEcho` so the restore path does not re-enter [code: `aliasing_display.ts` 303 to 312, 396 to 408].
- **Restore order** at load, from aliasing's code comment "Live has restored the parameters before `live.thisdevice`
  fires" **[code; the probe G-UI5 behind it was untested]**:
  1. Live loads the device, restores parameter values (the dict may or may not output; aliasing handles both).
  2. `live.thisdevice` bangs; the shell sends `buffers <names>` to the `v8`, which binds `Buffer` objects.
  3. If a restore arrived earlier than the `Buffer` exists, keep it as `pendingRestore` and apply it at step 2
     (aliasing: `applyRows` returns early without a buffer), otherwise read the dict by name as a fallback.
  4. Apply: `poke` the grid into the **back** channel, then set a "state valid" cell in the header; `gen~`
     copies it into the running generation at the next tick, ramped by the existing generation glide, so there is
     no hard step. If the audio engine is already running (a preset recall while playing) a short output mute or the
     3-ms generation crossfade [code: engine-sketch `glide`] hides the switch **[hypothesis; listen in S7]**.
  5. If the blob is empty, wrong version, wrong length, or **Keep state is off**: seed from the seed number as on a
     fresh device. Seed numbers above 255 need a **Float** parameter with an integer unit style (exact to 2^24), not
     Int (0 to 255) [sourced: guidelines §Parameter Type and Unit Style].
- **Presets:** a Stored Only blob goes into every `.adv` the user saves, so a saved preset carries the picture, and
  loading it replaces the grid. Live cannot store a parameter in the Set but not in presets. With Keep state off
  the blob is written empty once, so presets stay small and portable. Presets generated by the workbench carry an
  empty blob (D102 precedent: "The Table is optional ... only if the probe shows it arrives through an `.adv`").
- **Duplicate device / track:** the copy gets the last *captured* picture, not the live one **[hypothesis]**; with a
  Set saved and reloaded the same holds. **Freeze:** the render starts from the restored state, not from the
  running grid, so a frozen take can differ from real time (engine note C7) **[hypothesis]**.

## 1.4 The alternative that stores almost nothing: seed + rule + generation count

The kernel is integer and exact [code: engine-sketch], so the state after *n* generations is a function of the
seed, the rule and *n*. It reproduces the picture only if every one of these holds:

- No rule control moved (direction, survival: G6) and none was automated. A move at generation *k* is an event;
  a log of (generation, parameter, value) is needed.
- No Reseed, drawing or Hold edits (every edit is an event with its cells).
- The generation count is itself reproducible: with the **free clock in Hz** it is not (wall time), with the
  **transport clock** it depends on the playhead path (stops, loops, locates), so it has to be counted, not derived
  from the beat.
- The replay is fast enough at load: 160² cells at about 41 ops per cell [code: engine-sketch op count] is about
  1 M ops per generation, so 10,000 generations are 10 G ops, seconds in `gen~` at full speed, more in `v8`, and
  every load of a long session would stall.

A short event log is realistic only for sessions with no knob movement. A two-hour set with automated rules has
thousands of events and the first lost event gives a different picture (CA are sensitive). It **fails in general**.
It is a useful **fallback**: store seed + rule + generation count (about 60 bytes) in a small normal parameter set
and replay up to a cap (say 2,000 generations) when the bit blob is missing; **[hypothesis]** and not needed while
the 4.3 kB blob is cheap.

## 1.5 Recommendation for Automata 10

- **Mechanism: M1**, one `dict` Blob parameter "State" (Stored Only, `@embed 0`, a fixed name without `---`
  random suffix) next to ordinary parameters: Seed (Float, integer unit style), Keep State (Stored Only toggle),
  rule direction and survival (Automated and Stored). Payload `{v:1, seed, gen, w:160, bits:"<base64 4268>"}`;
  no state key when Keep State is off. [aliasing precedent: code + `.adv` measured; Set reload: open]
- **Capture:** on user gestures (Reseed, drawing, window/rule changes that the user makes by hand), **on transport
  stop**, on Hold, and on an explicit "Keep now" action, once per gesture end (mouse-up), never per generation.
  No timer until P1 shows the dict write is undo-free. [design; P1 decides]
- **Undo:** each capture is, until P1, assumed to be one undo entry, and Cmd+Z restores the earlier picture (a
  feature for drawing, a surprise for a transport stop). If P1 shows the capture is undo-free, add a 10-s
  "dirty flush". If it floods, keep (a) to (c) only and say so in the README.
- **Restore:** §1.3 order, pending state until the buffers are bound, state valid flag, glide crossfade, seed
  fallback.
- **Not recommended:** pattr-bound `getvalueof` as the only path until P2; any file; `buffer~` `@embed`;
  hidden `live.*` arrays.

# Part 2: a settings menu in a Max for Live device

## 2.1 What exists

- **Ableton's guidelines** name three ways to save width for secondary controls [sourced:
  `reference/m4l-production-guidelines.md` §Device Width, lines 270 to 336]: **fold-out view** ("set the device width
  dynamically by clicking an arrow button ... works particularly well for separating the main device parameters
  from device configurations", example Surround Panner), **tabbed view** (Convolution Reverb Pro), **overlay view**
  ("a button that toggles an overlay view over the entire device ... introduce an advanced parameters section", example
  Live's LFO with its Multi-map button). Secondary parameters in "a pop-up window or a fold-out view or a tab" should be
  MIDI-mappable too (§MIDI Mapping). Pop-out windows "ideally avoided", floating if used (§Pop-out Windows). When the
  width is dynamic, "make sure that the initial device width matches the initial state of the device, to prevent a
  quick size flash" (end of §Device Width).
- **Stock devices** [sourced: `m4l-gui-patterns-2026-11-25.md` §1.9, manual
  https://www.ableton.com/en/live-manual/12/max-for-live-devices/]: LFO, Shaper, Envelope Follower have a
  Show/Hide Multimap button (overlay); Envelope Follower a triangle that expands audio routing; MPE Control a
  triangle that "will unfold the advanced settings panel" (a width fold-out). Older DrumSynth Kick 402 to 803 px by
  `setwidth`; SQ Sequencer pages by `script hide`/`show` and a `setwidth` fold-out [measured: same note §1.6, §1.7].
- **Third party** [sourced: same note §1.10]: Fors Opal has view tabs "Sequencer / Mixer / Settings" and an in-rack and a
  pop-out version; Dillon Bastan's Iota edits one selected box in a bank; Dub Machines has no hidden pages. I did
  not open a device by Iftah; no claim.
- **Live 12 Meld / Roar "expand" arrows** are drawn by Live above the strip; no Max object or message exists for
  them [sourced: `m4l-device-view-size-and-popouts-2026-12-02.md` §1.3: grep of refpages and userguide]. Native-only
  **[hypothesis]**.
- **Device title-bar context menu:** nothing in the refpages or userguide adds entries; I found no statement
  either way, so "an M4L device cannot add entries" is **[hypothesis]**.
- **`live.thisdevice` `setwidth`:** "Sets the width of the device. The setwidth message will dynamically set the
  width ... **This width is not automatically saved as part of the preset and/or Live set.** The message `setwidth 0`
  returns to the default condition where the width is calculated by using the device's visible objects"
  [sourced: local `live.thisdevice.maxref.xml`]. It is a message to `live.thisdevice` (the device, not a box),
  present in 9.1.5 [sourced: `m4l-gui-patterns` note §1.11 citing the bundled Max; the device-size note lists the
  same message]. The device width is otherwise set by View > Set Device Width or the patcher's `openrect`
  [sourced: local `live_userinterfaces.json`, guidelines §Custom Device Width].
- **`umenu`** has `parameter_enable`, `checkitem`/`clearchecks` and `menumode` (Normal, Scrolling, Toggle ...) [sourced:
  local `umenu.maxref.xml`], so a pop-up with check marks is possible, but it is not a `live.*` object (no theme
  colours, no Push, no mapping unless parameter-enabled) and it holds one selected item. `live.menu` and `live.tab`
  are enum parameters; neither draws check marks. Aliasing has a painter for `live.menu` (`aliasing_paint_menu`).

## 2.1b What option views look like in Ableton's devices (visual evidence)

The user remembered "a black / dark background, at least in the light theme". Method: the Live 12 manual's
device screenshots, fetched from `https://ableton-production.imgix.net/live-manual/12/<name>.png` (page lists:
`/live-manual/12/max-for-live-devices/`, `.../live-instrument-reference/`, `.../live-audio-effect-reference/`,
`.../working-with-instruments-and-effects/`) into
`/private/tmp/claude-501/-Users-m9dfukc-Documents-Orca-m4l-main/dd58109f-4af8-49df-8946-c07705459440/scratchpad/live-settings/img/`
(outside the repo), looked at with the image reader; colours sampled from the PNG pixels. All screenshots are
**one theme: Live 12's light theme** (grey device body, light title bar); a dark-theme manual image was not
found, so how the panels look in Live's dark themes is **[open]**.

**Finding: yes, a convention. Every secondary / options / matrix / "global" view that Ableton draws as an
overlay or expanded panel sits on a near-black surface, whatever the theme of the device around it.**
Sampled surface colours [observed: pixels of the files named]: M4L LFO display and Multimap overlay
`#1f232c` (`MaxLFOL12.png`, `MaxLFOMultimapL12.png`, `MaxShaperMultimapL12.png`), Operator global shell `#1f232d`
(`OperatorGlobalL12.png`), Wavetable MIDI matrix `#242832` (`WavetableMIDITabL12.png`), Echo Character tab and
Hybrid Reverb EQ `#242424` (`EchoCharacterTabL12.png`, `HybridReverbEQSectionL12.png`); the device body around them
is a light grey (`#c0c2c6` to `#d6d6d6`). In M4L terms that is `themecolor.live_lcd_bg` for the panel and
`live_lcd_control_fg_zombie` for labels, as the stock M4L devices use them [sourced: `m4l-gui-patterns-2026-11-25.md`
lines 83 to 86, 395 to 403; `devices/tg/docs/gui.md` §Themes: "displays on `live_lcd_bg`-style surfaces"].

| Device (file) | What the view is | How you enter and leave it [observed] | Surface and controls inside [observed] |
|---|---|---|---|
| **LFO**, **Shaper** (`MaxLFOMultimapL12`, `MaxShaperMultimapL12`) | "Multimap": 8 target rows replace the waveform display | a small list icon at the top right of the dark display (LFO) enters; a "minus" box top right of the overlay leaves | dark; labels light grey; **Map** buttons outlined orange, Mod/Range cells cyan fills, values cyan/orange; no knobs; rows of flat buttons |
| **MPE Control** (`MaxMPEControlExpandedViewL12`) | right-hand "advanced" panel unfolds, device gets wider | the triangle at the bottom right of the curve display [sourced: manual text; not visible as a glyph in this crop] | right panel is a dark column with orange check squares, "Smooth / Rise / Fall / Default" lines, thin dividers; curve display dark |
| **Envelope Follower** (`MaxEnvelopeFollowerSidechainL12`) | "Audio Routing" panel unfolds to the left | a round play-style triangle button at top left of the panel | the panel is light (device surface) with a dark outline; only the *selection box* "Audio From" is dark with orange text and triangles; two meters |
| **Expression Control** (`MaxExpressionControlL12`) | main face: vertical tab strip at the left, dark curve display, light side columns | tab strip (Vel, Press, Slide, Rand, Incr) | the dark area is the display only; options (Source menu, Target, Range) are on the light surface with grey buttons |
| **MIDI Monitor** (`MaxMIDIMonitorFlowL12`) | the log itself | three outlined mode buttons Note / Flow / MPE | the whole log is dark with light-grey text, orange / green / blue event colours |
| **Meld** (`MeldSettingsL12`, `MeldMIDITabL12`) | **Settings** tab: a dark panel covers the middle of the device; the rest of the device stays visible, dimmed | a tab row in the title bar ("A \| B \| Settings"); clicking Settings opens the panel, clicking another tab or Settings again closes it | dark; section headers (Oscillators, Scale Awareness, Glide) as plain light text with thin dividers; **check squares** are outlined (off) or filled cyan / orange (on, per engine colour A cyan, B orange); values as coloured text; Porta / Gliss as outlined and filled buttons; no dials, no grey fills |
| **Echo** (`EchoCharacterTabL12`) | **Character** tab: a dark panel over the middle (Gate, Ducking, Noise, Wobble, Repitch) | tab row in the title bar ("Echo \| Modulation \| Character"); selected tab drawn as a dark tab joined to the panel | dark; four quadrants separated by 1-px lines; each quadrant a coloured check square + name; **values as coloured text** (orange, cyan), no knobs |
| **Hybrid Reverb** (`HybridReverbEQSectionL12`) | EQ view replaces the reverb display | tab row "Reverb \| EQ" in the title bar | dark display with a cyan curve and orange numbered nodes; the bottom strip is dark with orange values and outlined type buttons |
| **Operator** (`OperatorGlobalL12`) | the **global shell**: algorithm, modulation routing, voices, panning | a panel at the lower right (algorithm icon, Time / Tone / Volume), outlined when selected | dark; orange menus and values, cyan Voices, outlined check boxes; **text-only controls** (dropdown triangles, colour = value) |
| **Wavetable** (`WavetableMIDITabL12`, `WavetableGlobalControlsL12`) | Mod Sources / Matrix / MIDI / MPE tabs at the top right; the **Matrix and MIDI** tabs are dark, Mod Sources is light | tab row above the panel | MIDI/Matrix: a dark grid with green or cyan values; the global column at the right stays on the light surface, outlined in black |
| **Drift** (`DriftGlobalL12`) | the global column (Mode, Voices, Drift, Legato, Glide) is simply visible | none; a black outline marks it | **light** panel with a black frame; ordinary light controls |
| **Sampler** (`SamplerMIDITabL12`) | six tabs in the title bar (Zone, Sample, Pitch/Osc, Filter/Global, Modulation, MIDI) | tab row in the title bar | **light** grey surface with ordinary light dropdowns and number boxes; only waveform and zone editors are dark |
| **Roar** (`RoarExpandedViewL12`, `ExpandedViewToggleL12`) | **Expanded view** above the device strip: stage detail, Modulation Matrix | a small up-arrow box in the title bar (outlined on hover) | dark charcoal, stage curves cyan / orange, matrix cells dark with coloured values; **Live's own, not available to M4L** |
| **EQ Eight, Phaser, Meld "expanded"** (`EQEightExpandedViewL12`, `PhaserExpandedViewL12`, `MeldExpandedViewL12`) | the same detail-area mechanism | same up-arrow | dark displays |
| **Title-bar context menu** (`SamplerTitleBarContextMenuL12`) | Live's own right-click menu on the title bar: Cut, Copy, Paste, Rename, Edit Info Text, Delete, Group, Fold, Show Preset Name, **Copy Max for Live Path** (for M4L devices), Save as Default Preset, plus device-specific toggles like "Use Constant Power Fade for Loops" | right-click title bar | native menu; the device-specific items are drawn by Live for the stock devices; **no mechanism for an M4L device to add one is documented** [hypothesis] |

**What this says:**

1. **Convention:** options and dense secondary content sit on a near-black panel with light-grey section
   headers and thin dividers, in the light theme *and* as the panel's own identity (Operator global shell, Echo
   Character, Meld Settings, Hybrid EQ, Wavetable Matrix/MIDI, M4L Multimap). Counter-examples: Drift's global column,
   Sampler's tabs, Envelope Follower's routing panel and Expression Control's options are **light**; so the rule is
   "dark for an overlay or secondary *view*, light for a permanent *column* or a *tab page* of ordinary controls".
2. **Entering and leaving:** (a) a **tab in the title bar row** (Meld, Echo, Hybrid Reverb, Wavetable, Sampler): the
   selected tab is drawn joined to the panel and the tab row stays visible, so the same click leaves; (b) a **small
   icon box at the display's corner** (LFO and Shaper list icon, "minus" to leave; MPE Control's triangle; Envelope
   Follower's round arrow); (c) Roar / EQ Eight / Phaser: an up-arrow in the title bar, native only.
   A **gear** is not used by any of these devices [observed: none in the 50 screenshots read]. The M4L
   mechanism behind (a) and (b) is `script hide`/`show` or a `bpatcher`/panel layer, behind the MPE Control
   triangle `setwidth` [sourced: guidelines; `m4l-gui-patterns` §1.9].
3. **Controls inside look different:** flat, **text-led**: coloured text values (orange for the first source or
   "on", cyan for the second), outlined or filled check squares instead of grey toggle buttons, no dials,
   no grey-filled number boxes; only hover or focus draws a fill. They share the accent colours with the
   normal surface (orange `live_control_fg`-style, cyan) but live on `live_lcd_bg`.
4. **The overlay dims or covers** the middle of the device and leaves the device edges and title bar visible
   (Meld, Echo); the dark panel has a 1 to 2 px darker outline and a soft shadow [observed: `MeldSettingsL12.png`,
   `EchoCharacterTabL12.png`].

## 2.2 Parameter kinds for settings

| Setting | Kind | Why | Presets |
|---|---|---|---|
| Palette (3 values) | **Enum, Stored Only** (`live.menu` or `live.tab`) | a UI preference; no automation lane, nothing on Push [sourced: visibility table "UI state (e.g., which tab is selected)"] | goes into every user preset and loads with it |
| Keep state in Set | **Int 0/1 toggle, Stored Only** | a behaviour switch, not a performance control | goes into presets too (so a preset can carry or drop the picture) |
| MIDI mode (later) | Enum, Stored Only; Automated and Stored only if it is to be automated or put on a Push bank | `live.banks` takes only visible parameters | as above |
| Frame thickness (later) | Enum or Int, Stored Only | UI preference | as above |
| the Settings entry toggle itself (open/closed) | **not stored**: a `live.text` without parameter or a Hidden toggle | the device must load closed so `setwidth` and the initial width agree | none |

Observed precedent: tg stores Edit Mode and Display View as Stored Only [shell.md]; **a Display View reload in a Set
is [open]** (`devices/tg/TODO.md` check 20). Undo: a mouse click on a Stored Only control is a normal undo step, which is
right for a setting. Presets: Live cannot keep a parameter out of presets; for factory presets set the defaults
(palette, keep state) and document that a user preset also stores them (aliasing D102 "no UI state in presets" is
a rule for *our* presets). A better home for the palette would be a Set-level preference, which Live does not offer to
M4L **[hypothesis]**.

## 2.3 Patterns for a 169-px face, following the convention of §2.1b

Common rules taken from §2.1b: the settings view is a **dark panel** (`live_lcd_bg`, 1 to 2 px darker outline, light-grey
section headers `live_lcd_control_fg_zombie`, 1-px dividers), controls inside are **flat and text-led** (outlined
or filled check squares, coloured value text, no dials, no grey fills; accent = the theme accent), entered and left by
the **same control**, which stays visible. The entry control is a **tab in a title-bar-like row or a small icon box in a
corner, not a gear** (no Ableton device uses a gear). Sketch scale: 1 character about 8 px wide, 1 line about 13 px high; real
pixel sizes are in the text. All three need a "Settings" label, not an icon alone, because a bare icon is no
convention here.

Automata 10 face as known: the 160 × 160 picture at x 5, y 4; main controls in a column to its right (about
190 px); settings known: palette (3), Keep State (on/off), later MIDI mode and frame thickness.

### A. Dark fold-out column (`setwidth`), like MPE Control and Envelope Follower  -- **pick**

```
closed: 360 x 169                                   open: setwidth 488 (+128)
+----------------------+--+-------------------+     +----------------------+--+-------------------+-----------------+
|                      |  | main controls     |     |                      |  | main controls     |#################|
|  160 x 160 picture   |  |                   |     |  160 x 160 picture   |  |                   |# Settings    [-]#|
|                      |  |             [Set >]     |                      |  |             [Set <]#  Palette      #|
|                      |  |  tab 52 x 15      |     |                      |  |                   |#  Blue/Black v #|
|                      |  |                   |     |                      |  |                   |#  [x] Keep state#|
+----------------------+--+-------------------+     +----------------------+--+-------------------+# #=dark panel    #|
```

- The entry is a 52 × 15 `live.text` "Settings >" at the column's bottom right (MPE Control's triangle,
  Envelope Follower's arrow; here with a word). It toggles `setwidth 488` / `setwidth 360` on `live.thisdevice`.
  The 128-px column is a `panel` with `bgfillcolor` `live_lcd_bg`, a darker 1-px frame, the heading "Settings"
  at the top and a "[-]" box top right (LFO's minus) that is the same toggle.
- Controls inside: an outlined `live.text` toggle for Keep State (checked = filled in the accent), a flat
  `live.menu` / `live.tab` for the palette drawn as coloured text with a ▼ (Operator's menus); painters exist
  for both (`aliasing_paint_menu`, `_toggle`) and must take `live_lcd_*` colours.
- Resembles: **MPE Control** and **Envelope Follower** (fold-out width), with Operator's / Echo's inside look.
- Cost: low. Checks: P5 (`setwidth` on 9.1.5, no flash; the toggle is not stored so the device loads closed [sourced:
  `setwidth` is "not automatically saved"]); both themes; the 1-px picture does not move when the width changes.

### B. Dark overlay panel over the control column (`script hide`/`show`), like Meld Settings and Echo Character

```
+----------------------+--+----------------------+      the panel covers the column, picture stays
|                      |  | main controls        |      +----------------------+--+----------------------+
|  160 x 160 picture   |  |                      |  ->  |                      |  |######################|
|                      |  |  [Settings] 60 x 15  |      |  160 x 160 picture   |  |# Settings        [-] #|
|                      |  |                      |      |                      |  |# Palette  Blue/Black v #|
+----------------------+--+----------------------+      +----------------------+--+----------------------+
```

- A title-bar-like **tab pair** "Main | Settings" (each 52 × 15, flat, the selected one joined to the panel) at the top of the
  control column; "Settings" shows a dark `panel` and its controls and hides the main controls by
  `thispatcher` `script hide`/`show` [measured: tg Value rows 8 shown / 24 hidden, `shell.md`; aliasing pages].
  Not stored: the device opens on "Main".
- Resembles: **Meld** (Settings tab, dark panel) and **Echo** (Character tab), with LFO's list icon as the compact variant.
- Cost: low to medium (every control in the show/hide list; the hidden ones stay MIDI-mappable [sourced:
  guidelines §MIDI Mapping]). Good for devices that are already wide (tg, aliasing) because no width is needed.
- Checks: P6, themes, no flicker on switching, Push banks unaffected.

### C. Dark overlay panel over the picture, entered from a corner icon, like LFO / Shaper Multimap

```
the 160 x 160 picture:                   after the corner icon (15 x 15, top right of the picture):
+----------------------[=]+              +----------------------[-]+
|                          |              |##########################|
|        picture           |      ->      |# Settings               #|
|                          |              |# Palette  Blue/Black  v  #|
|                          |              |# [x] Keep state          #|
+--------------------------+              +--------------------------+
```

- The panel covers **the picture itself** (160 × 160, the only dark surface the face already has, so it matches
  without a new colour); the controls stay where they are. The list icon [=] (LFO's glyph) and "minus"
  [-] are one `live.text` painted by the `v8ui`. The picture keeps running underneath, paused only visually
  (the CA is not stopped).
- Resembles: **LFO and Shaper** (the Multimap overlay replaces the waveform display) and, for the layout, Hybrid
  Reverb (EQ view replaces the reverb display).
- Cost: low (a `v8ui` mode: the painter draws the settings list itself and handles clicks, as aliasing's pages do), but
  it blocks painting while open and hides the picture the user came to see; and the controls inside are painted,
  not `live.*` (parameters would still need `live.*` twins off the face; Stored Only). Medium risk.
- Checks: the click in the corner does not toggle a cell or the window; `v8ui` redraw under the list.

**Pick:** **A** for Automata 10 (width is free, the picture and the main column stay untouched, the entry control
is a word + arrow like Ableton's own fold-outs), **B** as the workbench default where the face is already wide, and C only if
the user wants the settings without any width change. Floating windows stay discouraged [sourced: guidelines].
All three follow the dark-panel rule; the **palette setting itself** (blue/black/white · black/white · blue/white)
must be read by the panel painters too, so the settings panel follows the chosen palette's black.

---

# Open checks

| # | Check (user in Live 12.4.16, once with standalone 9.2.1 and once on bundled 9.1.5) | Decides |
|---|---|---|
| P1 | Probe device: a Stored Only `dict` Blob with a `v8` writing a 4.3 kB state (a) once on a button, (b) every 2 s, (c) via `assign`-style on a pattr. Read the Undo item in Edit, press Cmd+Z several times (what comes back, does the picture jump?), watch the Set "modified" mark; repeat with Undo When Visible if the Blob type allows it | capture policy, timer yes or no |
| P2 | Probe: a parameter-enabled `pattr` bound to a `v8` whose `getvalueof` increments a counter and posts; and `v8 @parameter_enable 1` alone. Save the Set; does the counter move at save? Reopen: does `setvalueof` arrive, with what? | pull at save (policy e), M3/M4 |
| P3 | Set save, close, reopen with the dict filled (aliasing t5): comes back? blob size in the `.als`? duplicate device, duplicate track, copy to another Set, save/load an `.adv`, Freeze Track | M1 works at all; presets carrying the picture |
| P4 | Restore order: log the sequence of dict output, `live.thisdevice` bang and `buffers` message on Set load and on `.adv` recall; does `v8` get the dict before the `Buffer` exists? | pendingRestore design |
| P5 | `setwidth` from a gear toggle: works on 9.1.5, no flash on load, width after Set reload is the closed width, neighbouring devices | pattern A |
| P6 | Hidden (`script hide`) `live.*` still mappable and in Push banks; show/hide through `thispatcher` timing | pattern B |
| P7 | A Live theme change and the dark theme with the settings column | A and B looks |
| P9 | Look of Live's own option panels in Live's **dark** themes (Meld Settings, Echo Character, Operator shell, LFO Multimap on the user's screen, both themes): is the panel still darker than the device body, same colours? Screenshot for the mock-up; `live_lcd_bg` value in our painters | dark-panel rule in dark theme |
| P8 | A 160 × 160 restore plus first tick at audio rate: no click when recalled while playing (S7 listening) | glide/mute |

# Sources

Local (read-only), Max 9.2.1 at `/Applications/Max.app/Contents/Resources/C74/docs/`:
- `refpages/max-ref/pattr.maxref.xml`, `dict.maxref.xml`, `coll.maxref.xml`, `umenu.maxref.xml`, `v8.maxref.xml`
  (`embed`, `parameter_enable`), `v8ui.maxref.xml`, `thispatcher.maxref.xml`, `bpatcher.maxref.xml`;
  `refpages/msp-ref/buffer~.maxref.xml`; `refpages/m4l-ref/live.thisdevice.maxref.xml` (`setwidth`),
  `live.text`, `live.menu`, `live.tab`, `parameters.maxref.xml`, `paraminspector.maxref.xml`.
- `userguide/content/parameter_mode.json` (Parameter Data Types, Parameter Visibility table),
  `userguide/content/m4l/live_limitations.json`, `live_pattr.json`, `live_userinterfaces.json`,
  `userguide/content/javascript.json` (`getvalueof`, `setvalueof`, `save`).
- Repo: `reference/m4l-production-guidelines.md`, `reference/m4l.md`, `devices/tg/docs/shell.md`,
  `devices/aliasing/js/src/aliasing_display.ts`, `devices/aliasing/scripts/bootstrap_shell.py`,
  `devices/aliasing/docs/v0.2-build.md` (A29), `v0.4-design.md` (D102), `devices/tg/docs/live-test-2026-12-01.md`,
  `devices/automata/docs/engine-sketch.md`, the notes listed above.

Web:
- Live 12 manual images (fetched for §2.1b into the scratchpad folder `live-settings/img/`, not the repo), `https://ableton-production.imgix.net/live-manual/12/<name>.png`: MaxLFOL12, MaxLFOMultimapL12, MaxShaperMultimapL12, MaxMPEControlExpandedViewL12, MaxEnvelopeFollowerSidechainL12, MaxExpressionControlL12, MaxMIDIMonitorFlowL12, MaxNoteEchoL12, MeldSettingsL12, MeldMIDITabL12, EchoCharacterTabL12, HybridReverbEQSectionL12, OperatorGlobalL12, WavetableMIDITabL12, WavetableGlobalControlsL12, DriftGlobalL12, SamplerMIDITabL12, SamplerTitleBarContextMenuL12, RoarExpandedViewL12, ExpandedViewToggleL12, SpectralResonatorL12; pages https://www.ableton.com/en/live-manual/12/max-for-live-devices/ , /live-instrument-reference/ , /live-audio-effect-reference/ , /working-with-instruments-and-effects/
- Parameter Mode: https://docs.cycling74.com/userguide/parameter_mode/
- Using pattr in Live devices: https://docs.cycling74.com/userguide/m4l/live_pattr/
- User Interfaces in Max for Live (device width): https://docs.cycling74.com/userguide/m4l/live_userinterfaces/
- `live.thisdevice`: https://docs.cycling74.com/reference/live.thisdevice
- JS Buffer: https://docs.cycling74.com/apiref/js/buffer/ ; jsthis: https://docs.cycling74.com/apiref/js/jsthis/
- Ableton maxdevtools production guidelines: https://github.com/Ableton/maxdevtools (Device Width, Undo History, Pop-out Windows)
- Ableton manual, Max for Live devices: https://www.ableton.com/en/live-manual/12/max-for-live-devices/
- [user report] C74 forum, working example of saving js state in M4L (pattr workaround; Live 10.1.2b5 bound-pattr problem):
  https://cycling74.com/forums/working-example-of-saving-js-state-in-m4l
- [user report] C74 forum, max size of a blob in a pattr (32,767 characters; `ATOM_MAX_STRLEN`):
  https://cycling74.com/forums/what-is-the-maximum-size-blob-i-can-store-in-a-pattr
- [user report] C74 forum, M4L presets saved automatically when saving the Live Set (no save detection):
  https://cycling74.com/forums/is-it-possible-for-m4l-presets-to-be-saved-automatically-when-saving-the-live-set
- [user report] C74 forum, notified that the Live Set is closing (live.thisdevice, freebang, closebang not usable):
  https://cycling74.com/forums/be-notified-the-live-set-is-closing-before-midi-out-is-unavailable
- [user report] C74 forum, automatically storing dicts inside a Live Set:
  https://cycling74.com/forums/automatically-storing-dict's-inside-a-ableton-session-inside-a-max-for-live-device-again
- [user report] C74 forum, Maximum dictionary size exceeded in Max for Live:
  https://cycling74.com/forums/maximum-dictionary-size-exceeded-max-for-live
- Live 12 release notes (12.1.5 changed-only undo; 12.4 non-undoable parameters), cited via the array-editors note:
  https://www.ableton.com/en/release-notes/live-12/
