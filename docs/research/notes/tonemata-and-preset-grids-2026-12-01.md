# Tonemata, cellular-automaton toys and preset / snapshot grids (2026-12-01)

Date: 2026-12-01 · Scope: Live 12.4.16, Max 9.2.1 (development) / 9.1.5 (Live's bundled Max) ·
Device context: *automaton* (`devices/automata/`, working name): a square window showing a cellular
automaton whose state produces sound, plus a grid of presets / parameter locks to jump between quickly.

The user's main inspiration is "Tonemata by Kentaro", and what works well there is "the grid on which
presumably presets / engine parameter settings (parameter locks) lie, which can be jumped to quickly".

**Evidence markers** as in `AGENTS.md`, plus **[user report]** (forum post, not confirmed by the vendor)
and **[not found]** (searched for, no source). "[sourced: local …]" = the Max 9.2.1 documentation under
`/Applications/Max.app/Contents/Resources/C74/docs/`. Web pages were read through a fetch tool that
summarises pages, and YouTube descriptions were read from the page HTML (`curl`); **no video was
watched or listened to, no manual page text was read** (the v2.0 manual exists only as a video).
Nothing was run in Max or Live.

Not repeated here (cited instead):
- `m4l-presets-names-steps-2026-11-29.md` §1 (Live `.adv` presets, what a preset stores, §1.7 `pattrstorage`
  in Parameter Mode, `savemode`, Initial Value).
- `m4l-array-editors-and-displays-2026-11-30.md` §2 (undo and automation recording, the visibility table,
  Live 12.1.5 "only changed parameters get added to undo", reports of undo floods).
- `m4l-dice-randomise-gestures-2026-12-01.md` §1.1 (measured: one roll of 8 `live.numbox` twins is one undo step).
- `reference/m4l-production-guidelines.md` ("Parameter Visibility", "Undo History", lines 124 to 128, 177 to 179,
  405 to 419, 488 to 489), `reference/m4l.md` (`live.*` parameters).

## Questions

1. What is "Tonemata" by "Kentaro", really? Platform, price, engine, UI, and above all: is there a
   preset / parameter-lock grid, and how does it switch?
2. Which other cellular-automaton (CA) music toys are the neighbours (ToneMatrix, Otomata, Newscool)?
3. How do established instruments do snapshots / parameter locks / scenes, and what makes jumping
   between them musical?
4. How does one build a snapshot grid in Max for Live (`pattrstorage`, `live.*` visibility, undo,
   storage in the Set, size limits)?

## Summary

1. **Tonemata exists and is by kentaro (Suzuki Kentaro), but it is not a Max for Live device and
   no preset grid is documented.** It is a **VST3 / AU instrument**, v.2.0, **$60**, "ca-based granular
   noise generator" driven by **one-dimensional cellular automata**, with a live display of the cell
   patterns, ten built-in modulators and plain **plugin presets** ("save and recall complete setups")
   [sourced: https://kentaro.tools/tonemata]. The vendor page, both release videos' descriptions and
   the manual chapter lists name **no grid of presets, no parameter locks, no scenes** (§1.4). The grid
   the user remembers is therefore either (a) the **CA display itself** (a 1-D CA drawn row by row is a
   2-D picture), or (b) something shown only in the videos, which could not be watched here. **[open]**: the
   user should say which part of the window they mean (a screenshot or timestamp).
2. **The nearest real "jump between engine settings" designs** are the Octatrack's scenes on a crossfader
   (16 scenes per part, two slots, interpolated) and the Analog Rytm's 12 scenes of up to 48 locked parameters
   per kit, recalled instantly with one pad (§3.1). Both store **only locked parameters, not the whole
   state**, which is what keeps a jump musical.
3. **Live's own Macro Variations** are the closest native analogue inside Live: they store the Rack's
   Macro positions, can exclude Macros, and a variation is launched explicitly (§3.3).
4. **Max for Live can do this with built-in objects**: `pattrstorage` in Parameter Mode keeps its whole
   bank inside the Set / preset (no external file), recalls by integer (hard jump) or by float (interpolation
   between neighbours), can switch single clients off with `active` and set a recall order with `priority`
   (§4.1, [sourced: local refpage]). A bank of N slots × M parameters is plain pattr data; the **only measured
   limit** found is **32 767 characters per blob parameter** (§4.4).
5. **Undo is the real cost of recalling many `live.*` at once**, not the storage. The guidelines say parameters
   set from the patch flood Live's undo history unless Hidden; tg measured that one write burst of 8
   `live.numbox` twins is **one** undo step in Live 12.4 (§4.3).

## 1. Tonemata

### 1.1 Identification [sourced]

| Item | Finding | Source |
|---|---|---|
| Name | **tonemata**, one of 21 products on the author's shop | https://kentaro.tools/ |
| Author | **kentaro**, run by "kentaro suzuki" (sound designer / audio programmer) and "kengo suzuki" (audio plugin developer / web developer); contact page lists hi@kentaro.tools | https://kentaro.tools/about |
| Type, format | "type: instrument", "format: VST3 / AU" (**no M4L format listed**, unlike `dots` "VST3 / AU / M4L") | https://kentaro.tools/tonemata, https://kentaro.tools/dots |
| Version, price | v.2.0, $60.00 | https://kentaro.tools/tonemata |
| Platforms | macOS (Universal) 10.12+, Windows (x64) 10+ | https://kentaro.tools/tonemata |
| Releases | v.1.0 release video 2026-06-11; "tonemata // 001" (v.2.0 preview, "lots of new features") 2026-10-30; v.2.0 release video 2026-11-21 | YouTube page data of the three videos in §1.5 |
| Other products | `sine-shards, dots, krint, simplos, helisert, particle-reverb, stranular, swirl` and the modulators `mod-capta, lfo-seq, lfo-sketch, lfo-rrnd, mod-floe, lfo-cluster, lfo-morf, lfo-pnoise, mod-d3, mod-atrg`, `clip-exporter`, `clip-renamer` (the M4L LFOs reviewed at https://www.macprovideo.com/article/audio-software/review-suzuki-kentaro-s-max-for-live-lfo-devices are the same family) | https://kentaro.tools/ |

Search found **no other product called "Tonemata"** and no Max for Live device with that name; the
maxforlive.com / max4.live listings for the author (https://max4.live/author/kentarosuzuki/) were not
opened, so a separate M4L Tonemata is **[not found]**, not excluded. A blog post of 2026-03-06 calls it a
"cellular automata–driven granular wave generator" and quotes the author "back to developing tonemata"
(https://www.musicofsound.co.nz/blog/tonemata); the first release followed in June 2026 [sourced].

The name blend the user suspected (ToneMatrix + Otomata) is **[hypothesis]**: "tone" + "automata" is the
simpler reading, and it fits "ca-based".

### 1.2 Engine [sourced unless marked]

From the shop page (https://kentaro.tools/tonemata):
- "A granular noise generator driven by one-dimensional cellular automata."
- "Use past cell states to shape how the pattern evolves while audio feedback builds density."
- "Blend continuous sound with sharp pulses and repeating fragments, with rhythms drawn from groups of on
  and off cells."
- "Watch the patterns unfold in the live display as you shape the sound."
- "Ten built-in modulators animate sound textures and cell evolution": mod-atrg, mod-d3, mod-floe,
  mod-capta, lfo-morf, lfo-pnoise, lfo-cluster, lfo-rrnd, lfo-sketch, lfo-seq.
- "Save and recall complete setups with plugin presets."

**Parameter chapters of the manual videos** (the only structure of the engine that is published; the
chapter names are the author's):
- v.1.0 manual (https://www.youtube.com/watch?v=fyPJvNDez20): intro, **rule**, **n-clk**, **r-clk**,
  **f-clk**, **gate**, **res**, **o-lap**, **pitch**, **fb**, **freeze**, **trigger-button**.
- v.2.0 manual (https://www.youtube.com/watch?v=temzcznawqk): intro, **rule**, **n-clock**, **memory**,
  **age**, **r-clock**, **r-seed**, **f-clock**, **f-clock rate**, **resolution**, **pitch**, **pulse**,
  **latch**, **feedback 1**, **feedback 2**, **o-lap**, **trigger**, **gate**.
- Mapping of modulators (separate video, VST3/AU): https://youtu.be/2Ecq85adYyM (mapping button, range
  fader, detailed view, manual mode, sequential mapping, remove modulation).

Reading of the chapter names **[hypothesis, not confirmed by any text]**: *rule* = the 1-D CA rule
(probably an elementary rule number, as in Wolfram's 0 to 255); *n-clock* = the clock that steps the CA
(n = next generation); *r-clock* / *r-seed* = a re-seed clock and its seed (random reset of the row);
*f-clock* = a grain / frame clock; *memory* and *age* = how many past rows feed the next one and how
old cells are treated ("use past cell states"); *resolution* = number of cells; *o-lap* = grain overlap;
*pulse* / *latch* / *gate* / *freeze* = how cells gate or hold grains. None of this is documented in
text that I could read; **it is [open] until someone reads the manual videos**.

How a cell becomes sound is therefore **only known at the level of the shop text**: cells gate / shape
**granular noise grains** and pulses; **it is not a note sequencer** (nothing in the sources names
pitch per cell; "pitch" is a single parameter chapter).

### 1.3 UI [sourced / not found]

- The shop page shows three thumbnails (the three videos) and two media files: a demo clip
  https://media.kentaro.tools/tonemata/997a2f4159f11c2a.mp4 (webm twin
  https://media.kentaro.tools/tonemata/9c012fd6ff3c7467.webm, shown at 4:3, max 800 px wide) and the
  social image https://media.kentaro.tools/tonemata/2243aa560b60307c.webp (page source of
  https://kentaro.tools/tonemata). The 4:3 clip is probably the main view **[hypothesis]**.
- The "live display" is described as showing the cell patterns. **Window size, number of grids, what a
  cell holds: [not found]** in any text.
- No source mentions a preset grid, parameter locks, scenes, a crossfader, morph or MIDI note recall
  for Tonemata. The shop page says of the whole product line only: "Save and recall complete setups with
  plugin presets", i.e. the host's ordinary preset menu (https://kentaro.tools/dots says the same).

### 1.4 The preset / parameter-lock grid: what could be established

**Nothing.** Specifically:
- Shop text, the three YouTube descriptions, the v.1.0 and v.2.0 manual chapter lists and the blog post
  contain **no** grid of presets, "lock", "scene", "snapshot", "morph" or "recall by key" for Tonemata.
- Storage per cell, number of slots, quantised or hard switching, saving with the Set: **[not found]**
  (for a VST3/AU the Set stores the plugin state, as for any plugin, **[hypothesis]**).
- Possible explanations of the user's impression **[hypothesis]**: (a) the user means the **CA display**,
  where a row of cells moves down a field and "jumps" in character when *rule*, *r-seed* or *freeze*
  change; (b) the **ten modulators** (notably `lfo-seq`, a step sequencer, and the mapping page with
  "sequential mapping") switch engine parameters in steps, which looks like parameter locks; (c) a feature of
  v.2.0 shown only in the videos ("lots of new features", https://www.youtube.com/watch?v=UzLm8PMHIKE).
- What to ask the user: which of the three, and a timestamp of the video where the grid appears.

### 1.5 URLs

| What | URL |
|---|---|
| Product page (text, demo clip) | https://kentaro.tools/tonemata |
| Release video v.2.0 (2026-11-21) | https://www.youtube.com/watch?v=TsZaNKtI4Mc |
| Manual video v.2.0 | https://www.youtube.com/watch?v=temzcznawqk |
| "tonemata // 001" (v.2.0 preview, 2026-10-30) | https://www.youtube.com/watch?v=UzLm8PMHIKE |
| Release video v.1.0 (2026-06-11) | https://www.youtube.com/watch?v=rTcuqd669IE |
| Manual video v.1.0 | https://www.youtube.com/watch?v=fyPJvNDez20 |
| Mapping-section manual (VST3/AU) | https://www.youtube.com/watch?v=2Ecq85adYyM |
| Channel, Discord, X | https://www.youtube.com/@kenaro_tools, https://discord.gg/Cn5xvCY2N5, https://twitter.com/kentaro_tools |
| Screenshots | none beyond the video thumbnails and the media files above |

## 2. Related inspirations (one line each; the full CA prior-art survey is another agent's)

- **ToneMatrix** (André Michelle, 2009, Flash): a 16×16 grid of buttons played by a step sequencer into
  a sine synth with delay; the original's note layout is **[not found]** in an authoritative source
  (https://www.audiotool.com/board/manual/tone_matrix describes Audiotool's re-implementation;
  https://metafilter.com/80598/Tone-Matrix is the 2009 thread). Not a CA; the "grid you click" idea.
- **Otomata** (Batuhan Bozkurt, earslap): rules as stated on the author's page
  (http://earslap.com/page/otomata.html): "Each alive cell has 4 states: Up, right, down, left"; each
  cell moves one step in its direction per cycle; hitting a wall "triggers a pitched sound whose
  frequency is determined by the xy position of collision" and the cell reverses; meeting another cell
  it "turns itself clockwise". Grid size and the scale list are not given on that page; a second release
  added a scale selector [sourced].
- **Newscool** (Reaktor Factory Library, Game of Life sequencer): Conway's rules (a dead cell with three
  live neighbours of eight becomes alive; a live cell with two or three survives); loop modes Loop /
  Start / Manual; each dot's colour maps to one of eight tone generators; presets load whole boards
  (https://alijamieson.co.uk/2016/05/25/reaktors-newscool/). User Library follow-ups: "Newscool Life
  MIDI-Sequencer v1.2" (https://native-instruments.com/en/reaktor-community/reaktor-user-library/entry/show/10649)
  and "Newscool Drums for DAW"
  (https://native-instruments.com/en/reaktor-community/reaktor-user-library/entry/show/15193).
- **Seq is Life** (Taito Otani, M4L, Game-of-Life step sequencer): https://github.com/Taito-Otani/seqIsLife,
  https://nineteen95.stores.jp/items/601e6a662438602881a84a26.
- **Cellular Degradation** (ndivuyo / Dillon Bastan, M4L, CA + polyphonic synth):
  https://maxforlive.com/library/device/6997/cellular-degradation.
- **Less Concepts** (Cycling '74, elementary CA in M4L, with tutorial):
  https://cycling74.com/tutorials/algorithms-less-concepts-max-for-live-device-cellular-automata.
- **Cellular Mod** (Iris Devices, Gumroad): https://irisdevices.gumroad.com/l/cellularmod.

## 3. Snapshot grids, parameter locks, scenes: how established instruments do it

### 3.1 Elektron

| Feature | Stored | Recall | Excluded | Source |
|---|---|---|---|---|
| **Parameter lock** (Digitakt, Analog Four / Rytm, Octatrack) | per trig, one value for any locked parameter ("parameter locks enable all trigs to have their own unique parameter values"); entered by turning a data knob while holding a trig or in live recording | played with the step, i.e. sequenced at the clock | the manuals list no per-parameter exclusions in the places read; **[open]** for the exact list | Digitakt manual, search excerpt: https://cdn.www.elektron.se/media/downloads/digitakt/Digitakt_User_Manual_ENG_OS1.50_230303.pdf (PDF could not be fetched; wording from the search summary); https://www.manualsdir.com/manuals/657161/elektron-analog-four.html?page=45 |
| **Analog Rytm scenes** | 12 scenes per kit, "a collection of fixed parameter locks"; **up to 48 parameters** across the kit's tracks can be locked into any scene (search summary) | one pad per scene, **instant** ("an instant makeover of how the tracks of the active kit will sound, at the touch of a single pad"); one scene active at a time; no fade time mentioned | everything not locked in the scene stays as it is | https://www.manualsdir.com/manuals/657159/elektron-analog-rytm.html?page=29 |
| **Analog Rytm performance macros** | modulation **depths** (not fixed values) assigned to 8 macro knobs | continuous, by hand | n/a | https://www.manualsdir.com/manuals/657159/elektron-analog-rytm.html?page=30 (contrast with scenes from the search summary) |
| **Octatrack scenes + crossfader** | **16 scenes per part**, each "a set of locked parameter values", assigned to crossfader slots A and B | crossfader position **interpolates** between scene A (left) and scene B (right); with one empty scene it interpolates against the part's normal values; "locked scene parameters have priority over parameter locks"; extra scene-only volume parameters (XLV, XVOL, XDIR) for fades | parameters without a scene lock are untouched | https://www.manualsdir.com/manuals/657165/elektron-octatrack.html?page=74 |

Musical point **[hypothesis]**: scenes work because each stores **few** deliberate parameters; the
crossfader or pad lets the player *push* the engine in one direction, then return.

### 3.2 NI Maschine "Lock" snapshots

The MK3 manual's chapter "Using Lock Snapshots" lists: creating, Extended Lock mode, updating,
**recalling**, **morphing between** snapshots, deleting, and **triggering via MIDI**
(https://docs.native-instruments.com/online-guides/maschine-mk3-manual/en/playing-on-the-controller, table
of contents read; body text beyond the first 100 000 characters was not read). A search summary adds:
basic Lock captures every modulable parameter in the project; Extended Lock stores up to **64 snapshots**
on the pads in banks; snapshots can be fired by MIDI notes / program changes in plug-in mode; recording
the firing into the arrangement is **not** possible per users (https://community.native-instruments.com/discussion/comment/49627
**[user report]**). The 64 figure and the MIDI mapping are **[hypothesis]** until the manual body is read.

### 3.3 Ableton Live

- **Macro Variations** (Live 11 and later, Instrument / Drum / Audio Effect Racks): "Variations save the
  current state of a Rack's Macro Controls as presets", useful for capturing "snapshot" states; the New
  button creates one; "a stored variation can be launched through its launch button"; clicking a variation only
  selects it, **activation needs the arrow or Enter**; **Exclude Macro From Variations** (right-click a
  Macro) keeps a Macro out; available per Rack only (https://www.ableton.com/en/live-manual/12/instrument-drum-and-effect-racks/,
  §25.7.3; the older FAQ is https://help.ableton.com/hc/en-us/articles/360019103480, which returned 403 and is
  quoted from a search summary). The manual does not state a maximum, and the section read does not
  describe MIDI mapping or morph. Recall is a **hard jump**.
- **Variations** (Iftah, Live 12 Performance Pack, an M4L device): stores "the current state of Live and
  all of its parameters", recalled "immediately", named states, for switching during a performance
  (https://www.soundonsound.com/techniques/ableton-live-12-performance-pack-itfah). Details (morph, quantisation, exclusions) are **[not found]**.
- **Third-party M4L snapshot / morph devices**: *Parameter Morpher* (midrun; two presets, one morph knob,
  per-parameter morph on/off, A/B capture; https://maxforlive.com/library/device/13368/Parameter Morpher, seen
  only in a search summary), *J74 Morph* (fabriziopoce; interpolates between snapshots of track settings),
  *MSteppySnap* (Tomavatars; MIDI-triggered 8-preset wheel that morphs; https://isotonikstudios.com/product/msteppysnap-by-tomavatars/).
  The forum thread "Octatrack Scene Fader - Did someone copy this in M4L?" (https://forum.ableton.com/viewtopic.php?p=1785610)
  shows users asking for 16 morphable snapshots, and a device by "doubleUG" for 8 parameters
  **[user report]**.

### 3.4 Reaktor

Reaktor has snapshots per instrument; a "Snapshot Morph" macro and a User Library "Snapshot Morpher"
glide between neighbouring snapshots from one control (https://native-instruments.com/en/reaktor-community/reaktor-user-library/entry/show/5635,
https://native-instruments.com/en/reaktor-community/reaktor-user-library/entry/show/9709); the old
"Snap Isolate" option is called "Include in Snapshots" in Reaktor 6
(https://community.native-instruments.com/discussion/comment/126313 **[user report]**), i.e. a control can
be excluded from snapshot recall. Reaktor's own manual text (Diving Deeper) was **not read**; MIDI program
change mapping is **[not found]**. The workbench already knows Reaktor's snapshot banks from the tg port
(`devices/tg/docs/presets.md`).

### 3.5 Others

- **Monome grid scripts**: *Skylines* stores the whole patch except tempo in memory slots shown as a block of
  lit pads, hold-to-save, separate delete mode (https://github.com/markelmart/skylines); *cc-canvas* offers
  grid-controlled MIDI CC with snapshot recall (https://www.github.com/monome/cc-canvas); norns saves
  parameter sets as numbered PSETs, but state outside parameters is not saved (https://www.soundonsound.com/reviews/monome-norns).
  All three from search summaries, repos not opened.
- **Kilohearts Snap Heap / Phase Plant snapshots, Rossum Control Forge, 4ms, Madrona Labs**: **[not found]**;
  searches returned nothing usable (the only snapshot-and-XY-morph hit was the third-party SnappySnap,
  https://electricsmudge-web.pages.dev/manual: 12 snapshots, 2-D morph by distance weighting). Not used below.
- **Hexamorph** (Sinusoidal__, a plugin inspired by the Octatrack, with scenes on a crossfader; announced on
  the Ableton forum thread above) shows the idea is current; self-promotion, no details checked.

### 3.6 What makes the jump musical **[hypothesis, drawn from §3.1 to §3.5]**

1. **Store a few things.** Octatrack scenes and Rytm scenes lock a handful of parameters; everything else
   keeps its value, so a jump changes character, not the whole instrument.
2. **Jump on a beat or by hand, never at random times.** Elektron locks are clocked with the steps; the
   sources for Live's Macro Variations say nothing about quantisation, so a performance device has to decide this
   itself.
3. **Two modes are both used**: instant (Rytm, Live Variations, Maschine recall) and interpolated (Octatrack
   crossfader, Maschine morph, Reaktor Snapshot Morph).
4. **A way to keep a parameter out** (Live: Exclude from Variations; Reaktor: Include in Snapshots; pattrstorage
   `active`) is part of every system.
5. **Not recording the jump** is a known pain (Maschine users, Live users): the jump should be visible as an
   *automatable parameter* (the slot index), so Live records it.

## 4. Snapshot grids in Max for Live

### 4.1 `pattrstorage` facts [sourced: local `max-ref/pattrstorage.maxref.xml`]

- **Recall by integer** `int` = hard jump to that slot. **By float** `1.5` = interpolation 50 % between slots 1 and
  2 (`float` message); `fade` and `recall <a> <b> <w>` recall between two slots at weight 0..1;
  `recallmulti 1.3 2.3 5.4` recalls several slots with normalised weights.
- **Per-client interpolation** with `interp <client> <mode> …`: `off`, `linear`, `thresh`, `ithresh`, `pow`, `table`.
  So some parameters can jump (e.g. a rule number: `thresh`, `off`) while others glide.
- **Per-client** `active <client> 0|1` (ignored on recall when 0), `priority <client> <n>` (lower first),
  `setall`, `getstoredvalue`, `setstoredvalue` (write one client's value in a slot without sending it),
  `copy`, `insert`, `remove`, `delete`, `lock <slot> 0|1` (a locked slot cannot be overwritten), `slotname`,
  `getslotlist`, `getlockedslots`, `storenext`.
- **Slot 0** "is allowed, but is not saved in a file"; usable as a scratch slot.
- **Attributes seen**: `parameter_enable`, `savemode` (0 neither prompt nor autosave, 1 prompt, 2 autosave on patcher
  save, 3 autosave on free), `autorestore`, `changemode` ("only changed values are sent … repeated data is
  filtered"), `outputmode`, `greedy`, `subscribemode`, `writefilter`, `activewritemode`.
- **Parameter Mode** (`parameter_enable 1`): "the value of a `pattrstorage` object in Parameter Mode is its
  entire storage state (what is ordinarily saved to an external file), rather than the currently recalled
  slot"; it can be "saved in presets, set as an initial value or stored in the Set"; `savemode 0` disables
  the external file; with an Initial Value the file-less use is assumed; "Auto-update Parameter Initial
  Value" rewrites the Initial Value on every change [sourced: local `userguide/content/m4l/live_limitations.json`;
  see `m4l-presets-names-steps-2026-11-29.md` §1.7]. Online: https://docs.cycling74.com/userguide/m4l/live_pattr/
  (parameter mode of `pattr`, "ensures that the data internal to pattr is also stored (and recalled) using
  Live's document"; `autopattr` is invisible to Live's parameter system).
- **Slot names** (`slotname`) can label presets for a `umenu` / `preset` display.

### 4.2 `live.*` parameters and visibility

- A `live.*` object is a stored parameter with Parameter Visibility **Automated and Stored** (default),
  **Stored Only** or **Hidden**; Hidden values are not stored, not on Push, "not recorded in Live's undo
  history" [sourced: local `parameter_mode.json`, via `m4l-array-editors-and-displays-2026-11-30.md` §2.2;
  `reference/m4l-production-guidelines.md`, lines 124 to 128, 177 to 179].
- A `pattrstorage` client must be a pattr-capable object; `live.*` objects are clients through their scripting
  name (`varname`) [sourced: guidelines line 106 and the refpage]. Hidden objects are stored by
  `pattrstorage` slots but then recalled **inside the patch only**, and **not at all from a Live Set load**, since
  they are not Live parameters **[hypothesis]**; either keep them Automated and Stored / Stored Only or store the bank
  in a `pattrstorage` in Parameter Mode, which carries it itself.
- **Which parameters to give the slots** is therefore a design choice: *engine* parameters (rule, rates,
  seeds, pitch) as `live.*` clients; the *grid selection itself* as one Automated `live.tab` / `live.menu`
  / `live.numbox` (slot index 0 .. N-1) so that Live can automate and record the jumps, and the player can map
  keys or Push pads to it **[hypothesis]**.

### 4.3 Undo and automation when a recall sets many `live.*` at once

- Guidelines: a `live.dial` that is Automated and Stored or Stored Only "will flood the undo history when
  controlled from inside the patch"; "If you need to control a native-looking interface element from within
  your patch, you will likely need to change its Parameter Visibility setting to Hidden"; the checklist item is
  "After adding the device, there is only one new undo" [sourced: `reference/m4l-production-guidelines.md`,
  lines 405 to 419, 488 to 489, 179].
- Live 12.1.5 release notes: "only changed parameters get added to undo", plus improvements for Stored
  Only [sourced, via `m4l-array-editors-and-displays-2026-11-30.md` §2.2]. So a recall that sets 30 parameters
  to the values they already hold adds nothing.
- **Measured for tg**: one burst of 8 parameter writes (the Value die) is **one** undo step in Live 12.4 on
  Max 9.2.1 [measured: `m4l-dice-randomise-gestures-2026-12-01.md` §1.1, `devices/tg/docs/live-test-2026-12-01.md`
  Round 6 §6.5 (c)]. A 32-value burst is expected to be one step too [hypothesis, check 23 / P2 in
  `m4l-array-editors-and-displays-2026-11-30.md`]. On Live's bundled Max 9.1.5: [open].
- Forum reports: a Cycling '74 forum thread says clip / arrangement **automation** of M4L parameters
  makes undo "impossible" (https://cycling74.com/forums/topic/not-spamming-lives-undo-history-vs-automation-and-preset-storage-abilities/
  [user report]); a poster there recommends Live's own **Device Presets** over `pattrstorage` to avoid its undo
  problems **[user report]**. Another thread: "if many things are done to `live.object` without doing something
  else with the mouse / keyboard in between, all of the actions are consolidated into the same undo"
  (https://cycling74.com/forums/undo-history, search summary **[user report]**). Ableton's help article
  https://help.ableton.com/hc/en-us/articles/209066909 ("Unable to undo due to certain Max for Live
  devices": set the objects to Hidden) returned 403; the fix is from a search summary.
- **Recall from a MIDI note or a clocked jump** (not a mouse gesture) might behave differently from the die
  click for undo grouping: **[open]**, a new probe.
- **No API groups undo** (`array-editors` note §2.1: LOM `DeviceParameter` and `Song`, JS `ParameterListener`,
  SDK `ext_parameter.h` have no gesture / undo call) [sourced].
- **Automation interplay [hypothesis, array-editors §2.3]**: setting an automated parameter from the patch while not
  recording should turn its automation LED off (override); a grid of N slots that recall M automated parameters
  would override all their lanes. The honest options are: parameters in slots **not** automated (Stored Only),
  or only the **slot index** automated.

### 4.4 Storing the bank, and its limits

| Carrier | What is stored | Limits / behaviour | Source |
|---|---|---|---|
| `pattrstorage` in Parameter Mode | the whole bank (all slots, all clients) | stored in the Set, in Live device presets and as an Initial Value, no external file needed (`savemode 0`) | local `live_limitations.json` |
| a `blob` parameter | any pattr data, "non-automatable, anonymous parameter data" | **32 767 characters** (32 KB − 1) per blob in a pattr in parameter mode; split across several symbols or use a dict | https://cycling74.com/forums/what-is-the-maximum-size-blob-i-can-store-in-a-pattr **[user report]** (C74 forum; a poster "Jeremy" suggests splitting or using a dictionary, affiliation not shown) |
| `dict` with `@parameter_enable 1`, `@embed 0` | the dict's content in the Set | "if you save the Liveset the current data of the dict is saved with the Liveset"; `@embed 1` writes into the device file instead; do **not** name it with a random `---` name or Live cannot find it again; a named dict shared between devices becomes global | https://cycling74.com/forums/automatically-storing-dict's-inside-a-ableton-session-inside-a-max-for-live-device-again **[user report]** |
| `dict` size | large dicts | "Maximum dictionary size exceeded" at ~125 notes; "The Max for Live API now supports large dicts" in Live 11.0.5b2 | https://cycling74.com/forums/maximum-dictionary-size-exceeded-max-for-live **[user report]** |
| `pattr` + `parameter_enable` on a `v8` / `js` object | state of a script | "attached `[pattr @parameter_enable 1]`" is the pattern the forum reports for `js` | the dict thread above, search summary **[user report]** |
| a file next to the device (JSON/XML) | factory banks | not saved with the Set; `m4l-presets-names-steps-2026-11-29.md` §1.6 | repo |

Size estimate **[hypothesis]**: 16 slots × 24 parameters × ~8 characters is ~3 KB, far below the blob limit;
a full CA seed per slot (e.g. 64 cells) adds ~64 numbers per slot, about 1 KB per slot, still fine for
16 slots. The measured limit applies to a *single* blob; a pattrstorage bank is made of many small
clients, so the limit would not be reached by parameters alone.

### 4.5 How existing M4L snapshot devices solve it **[user report / search summaries, not opened]**

- *Parameter Morpher* (midrun): A/B capture and one morph knob, per-parameter morph on/off.
- *J74 Morph*, *MSteppySnap*: morph between stored states; MSteppySnap triggers them from MIDI.
- doubleUG's device (Ableton forum thread above): presets and morphs for 8 mapped parameters, store in the
  device; chapelier fou's variant is `maxforlive.com` library id 6850 (from the thread).
- Ableton's *Variations* (Performance Pack) works on Live parameters, not device-internal state.
- A Cycling '74 forum post describes storing a plugin's values in a multislider and interpolating with
  `pattrstorage` (https://cycling74.com/forums/vst~-snapshots-in-max-for-live, search summary **[user report]**).
- The common pattern: **a bank of slots, a recall that sets the `live.*`**, optional morph; none of the sources
  gives a better trick for undo than "Hidden or Stored Only".

### 4.6 Grid UI objects (checked locally in earlier notes)

`live.grid` and `live.step` exist in `m4l-ref/` (see `m4l-array-editors-and-displays-2026-11-30.md`); a
preset grid can also be drawn by the `v8ui` that draws the CA window, with clicks reported as
`onclick(x, y, button, mod1, shift, caps, opt, mod2)` so Shift / Cmd-click can mean "store here" and plain click
"recall" [sourced: local `custom_ui_objects.json`, via `m4l-dice-randomise-gestures-2026-12-01.md` Summary 5].

### 4.7 MIDI-note recall of snapshots (user idea: an instrument that also runs without MIDI)

**How Tonemata does it: not documented.** The product page (read completely, `https://kentaro.tools/tonemata`)
says only "type: instrument" and names no MIDI input, note-to-pitch, polyphony, note-triggered presets or
trigger source; the manual chapters include **trigger-button** (v.1.0) / **trigger** (v.2.0), **gate**,
**latch**, **pulse** and a single **pitch** parameter, which suggests a manual or MIDI trigger that opens the
gate **[hypothesis]**. The video manuals were not watched, so what notes do in Tonemata is **[open]** (T2).

**How others do it:**
- Maschine: Lock snapshots can be **triggered via MIDI** (a section title of the MK3 manual,
  https://docs.native-instruments.com/online-guides/maschine-mk3-manual/en/playing-on-the-controller; mapping of notes
  to snapshots: search summary only, one pad = one sequential note or program change **[user report / hypothesis]**).
- Elektron: scenes by pad, locks by step; the sources read describe no MIDI-note recall.
- Live: Macro Variations are launched with a button or Enter; whether a Variation can be MIDI-mapped is not stated in
  the manual section read (§3.3). Programs changes are not passed to M4L devices: "MIDI input and output will be
  limited to those messages that Live will recognize and pass between devices" [sourced: local
  `m4l/live_limitations.json`, "Unlimited MIDI Hardware Messages (sysex, program changes, etc.)"].
  So **recall by note** (not program change) is the only portable way in an M4L instrument **[hypothesis, derived]**.

**Doing it in M4L (what the sources support):**
1. **Where notes arrive.** Max "events with timing information", e.g. from a MIDI keyboard, are scheduler
   (high-priority) events; with Overdrive on they run in their own thread and are handled before low-priority
   ones [sourced: local `userguide/content/scheduler.json`]. Live runs Max for Live devices with the scheduler
   on (their `metro` / `transport` follow Live's transport [sourced: local `m4l/live_timing.json`]);
   whether `notein` carries sample-level time stamps into the patch is **not documented** [not found]. Reported
   jitter: Ableton's MIDI Fact Sheet puts most jitter at about ±1 ms at 44.1 kHz with a 512-sample buffer, with
   occasional ±6 ms (https://www.ableton.com/en/live-manual/12/midi-fact-sheet/, search summary). A C74 forum thread
   reports about 0.5 ms and "variable timing deviations" between MIDI input and resampled audio at the message to
   audio boundary (https://cycling74.com/forums/accurate-midi-to-audio-timing-max-instrument-in-ableton-live)
   [user report; no staff answer].
2. **A recall written to gen~ `param`s is not sample accurate.** A forum answer says a named parameter's new
   value is picked up the next time a vector is calculated and held for that vector; signal inlets give per-sample
   resolution (https://cycling74.com/forums/transferring-a-message-inside-gen~-at-audio-rate,
   https://cycling74.com/ja/forums/sample-accurate-ableton-live-transport-sync-within-gen [user report]). Max's own page
   "Sample Accurate Messages" covers which signal objects react to scheduled events with sample accuracy
   (https://docs.cycling74.com/userguide/sample_accurate_messages/, search summary; page not read in full).
   **Consequence [hypothesis]:** recall by note is "tight" (the next vector, in Live's default 64-sample Max vector size, about
   1.5 ms at 44.1 kHz), not sample accurate; the jump lands within the same vector for every parameter if all
   writes happen in one message burst.
3. **Make the jump coincide with the note.** If the note should *start* a sound with the new slot, write the slot first and
   the note-on gate after, in one `trigger` chain right to left from `notein`; both then reach gen~ in
   the same vector. If the jump must happen on a grid (CA step) instead, quantise in the patch: hold the note-selected
   slot as "pending" and apply it at the next CA step clock (a signal-rate step pulse from gen~ into a
   `change` / `edge~`, whose conversion is block-limited, hence tight, not exact)
   [hypothesis; `edge~` limit from https://cycling74.com/forums/getting-exactly-1-tick-interval-out-of-4n-master-phasor, user report].
4. **Sample-accurate route if ever needed [hypothesis]:** carry the slot choice as a signal into gen~ (`sig~` / `mc` or a
   signal inlet latched on the CA step), and let gen~ pick one of N parameter sets itself; this costs a
   gen~ rewrite (all slots in a gen~ `Data`) and gives up `pattrstorage` interpolation, so it is not worth it
   unless 1.5 ms jitter is audible.
5. **Without MIDI:** the same slot index as an Automated `live.*` (§4.2, design take-away 5) works from the mouse,
   Live automation, key / MIDI mapping and Push; notes are one more producer of the same index
   **[hypothesis]**. No source treats an M4L instrument that "also runs without notes"; the `trigger`/`gate` chapters of
   Tonemata suggest a manual trigger button (§1.2).
6. **Note mapping choices [hypothesis]:** a contiguous range (e.g. C1 up, 16 notes) for the slots, selectable base
   note; velocity ignored or used as morph depth; notes outside the range go to the engine's pitch. A note
   range that is both "slot" and "pitch" would collide, so a mode switch (Keys play pitch / Keys recall slots)
   is needed.

## What this means for automaton

1. **Treat "a grid that jumps between engine settings" as the instrument's main performance gesture, but
   lock few parameters per slot.** Octatrack and Rytm scenes lock a handful of parameters, Rytm up to 48
   across a kit; a slot should hold the engine's character parameters (rule, rates, seeds, density, a few
   levels), not the whole device. [sourced: §3.1 for the instruments, §3.6 for the inference] [hypothesis]
2. **Hard jump first, morph second.** Rytm scenes, Live's Macro Variations and Variations by Iftah all jump
   instantly; Octatrack and Maschine add interpolation. A CA rule or seed cannot be interpolated anyway, so
   discrete parameters must jump (`pattrstorage` `interp thresh` or `off`) while continuous ones may glide
   (`linear`). [sourced: §3.1, §3.3, §4.1] [hypothesis for the split]
3. **Quantise recall to the beat or to the CA's own step clock (default on), with an "immediate" option.**
   Elektron's locks are clocked with the steps; the Live documentation read says nothing about quantising
   Macro Variations. In M4L a deferred recall at the next `metro @quantize`/transport boundary is cheap.
   [hypothesis; Elektron locks sourced §3.1]
4. **Slot count 16 (4 × 4) by default, a few banks later.** It matches the Octatrack's 16 scenes per part,
   fits a square window beside a CA field, and a bank of 16 × ~30 parameters is a few KB, far below the only
   measured limit (32 767 characters per blob). [sourced: Octatrack §3.1, blob limit §4.4] [hypothesis for 4 × 4]
5. **The slot index is one Automated `live.*` (a `live.tab` or `live.numbox`); the engine parameters are
   Stored Only.** Then Live can automate, record and MIDI-map the *jumps*, the user can play them from Push or
   a pad controller, and the recall writes up to ~30 parameters with no automation lanes of their own, which
   the guidelines recommend for patch-driven parameters. Keep a few "performance" parameters Automated and
   expect that a recall overrides their automation. [sourced: guidelines §Undo History, §Parameter Visibility;
   hypothesis for the split]
6. **Store the whole bank in a `pattrstorage` in Parameter Mode (`savemode 0`, no external file), keep the
   CA seed of each slot as part of the slot, and ship a factory bank as a generated Initial Value or a pattr JSON
   plus Live `.adv` presets for the patches.** This keeps a Live Set self-contained. [sourced: local
   `live_limitations.json`, `m4l-presets-names-steps-2026-11-29.md` §1.7] [hypothesis for the factory bank]
7. **Per-parameter "exclude from jump" (pattrstorage `active 0`) and a per-slot lock** (`lock`), so the
   player can keep volume, filter or output gain steady across jumps, and cannot overwrite a favourite slot by
   accident. The exclusion is a feature of every system in §3.6.4. [sourced: refpage; Live / Reaktor §3.3, §3.4]
8. **Store with a modifier-click (Shift) and recall with a plain click.** Mouse modifiers are available in
   `v8ui`'s `onclick`, and Shift-click was already adopted for the tg dice. A store gesture that is not
   reachable by accident matters in performance. [sourced: `custom_ui_objects.json`, tg dice note]
   [hypothesis for the exact mapping]
9. **MIDI-note recall of slots: one more producer of the slot index, not a separate path.** The Maschine manual
   lists "Triggering Lock snapshots via MIDI"; Tonemata documents no MIDI at all (§4.7). Program changes do not
   reach M4L devices, so use a `notein` range (e.g. 16 notes from a base note, with a "Keys: play / recall"
   switch) that writes the same Automated slot-index parameter that the mouse and Live mapping write. The device
   must run fully without MIDI (the mouse, the CA's own clock and the trigger button). [sourced: local
   `live_limitations.json`, §3.2 table of contents; hypothesis for the design]
10. **Timing of a note-triggered jump: "tight", not sample accurate, and good enough.** gen~ `param` writes take
    effect at the next vector (Live: 64 samples, about 1.5 ms), so write the slot before the note-on gate in one
    right-to-left `trigger`, and optionally hold the slot "pending" until the next CA step for a quantised jump.
    Only a signal-rate slot selection inside gen~ would be sample accurate. [forum user report for the vector
    boundary; hypothesis for the rest; T6]
11. **Measure undo for this case before the first release**: the tg result (8 writes = 1 undo step) is promising,
    but a 30-parameter recall from the clock or from MIDI is a new case, and so is Live's bundled Max 9.1.5.
    Add the probe to the device's `TODO.md` as a check (next free number). [measured for tg; open for
    automaton]
12. **Ask the user about "the grid" in Tonemata** before the design document is fixed: the sources show a CA
    display and plugin presets only (§1.4). If the user means the CA field, the preset grid is **our own idea**,
    not a copy, which also settles questions of originality. [sourced: §1.4] [hypothesis for the cause]

## Open points

| # | Question | Who / how |
|---|---|---|
| T1 | Which part of Tonemata is "the grid"? Timestamps in the release videos (§1.5) | user |
| T2 | Read the Tonemata v.2.0 manual video for rule / memory / age / pulse / latch semantics (§1.2) | user, or a transcript the user supplies |
| T3 | Does one 30-parameter recall (clocked, MIDI-triggered) make one undo step in Live 12.4 (Max 9.2.1 and 9.1.5)? | probe device, user |
| T4 | Does a recall override automation lanes of Automated parameters (LED off)? | probe, user |
| T6 | Time stamp and jitter of `notein` into gen~ in Live (note-on to audio onset, with and without a slot write; 64 vs 512 buffers; Max 9.1.5) | probe, user |
| T5 | Maschine Lock manual body, Reaktor Diving Deeper snapshot chapter, Elektron manual text (PDF fetches failed) | follow-up web check |

## Sources

Primary (author, vendor, local docs):
- Tonemata: https://kentaro.tools/tonemata, https://kentaro.tools/, https://kentaro.tools/about,
  https://kentaro.tools/dots, YouTube pages listed in §1.5 (descriptions read; no video watched).
- Local: `/Applications/Max.app/Contents/Resources/C74/docs/refpages/max-ref/pattrstorage.maxref.xml`,
  `…/userguide/content/m4l/live_limitations.json`, `live_parameters.json`, `live_pattr.json`;
  `reference/m4l-production-guidelines.md`.
- Ableton Live 12 manual, Racks chapter: https://www.ableton.com/en/live-manual/12/instrument-drum-and-effect-racks/.
- Cycling '74 docs: https://docs.cycling74.com/userguide/m4l/live_pattr/.
- Otomata: http://earslap.com/page/otomata.html. Newscool: https://alijamieson.co.uk/2016/05/25/reaktors-newscool/.
- Elektron (manual mirrors): https://www.manualsdir.com/manuals/657165/elektron-octatrack.html?page=74,
  https://www.manualsdir.com/manuals/657159/elektron-analog-rytm.html?page=29.
- NI Maschine MK3 manual: https://docs.native-instruments.com/online-guides/maschine-mk3-manual/en/playing-on-the-controller.

Secondary / forum / search summaries (read as **[user report]** or **[hypothesis]**):
- https://www.musicofsound.co.nz/blog/tonemata,
  https://www.macprovideo.com/article/audio-software/review-suzuki-kentaro-s-max-for-live-lfo-devices,
  https://www.soundonsound.com/techniques/ableton-live-12-performance-pack-itfah,
  https://forum.ableton.com/viewtopic.php?p=1785610, https://isotonikstudios.com/product/msteppysnap-by-tomavatars/,
  https://maxforlive.com/library/device/13368/Parameter Morpher,
  https://cycling74.com/forums/what-is-the-maximum-size-blob-i-can-store-in-a-pattr,
  https://cycling74.com/forums/maximum-dictionary-size-exceeded-max-for-live,
  https://cycling74.com/forums/automatically-storing-dict's-inside-a-ableton-session-inside-a-max-for-live-device-again,
  https://cycling74.com/forums/topic/not-spamming-lives-undo-history-vs-automation-and-preset-storage-abilities/,
  https://cycling74.com/forums/undo-history, https://help.ableton.com/hc/en-us/articles/209066909,
  https://help.ableton.com/hc/en-us/articles/360019103480,
  https://community.native-instruments.com/discussion/comment/49627,
  https://community.native-instruments.com/discussion/comment/126313,
  https://github.com/markelmart/skylines, https://www.github.com/monome/cc-canvas,
  https://www.soundonsound.com/reviews/monome-norns, https://electricsmudge-web.pages.dev/manual.

**Not reached or not found**: Tonemata manual text, window screenshots and any statement about a preset
grid; maxforlive.com / max4.live listing of an M4L Tonemata; Elektron Digitakt PDF (host unreachable);
Reaktor 6 Diving Deeper snapshot chapter; Maschine "Using Lock Snapshots" body; Kilohearts, Rossum, 4ms and
Madrona Labs snapshot pages; any Cycling '74 or Ableton staff statement on undo grouping of a multi-parameter recall.

## Tonemata from its screenshots and videos (added 2026-12-01)

Method: all images of https://kentaro.tools/tonemata (video poster frames, the 800 x 600 demo clip
`media.kentaro.tools/tonemata/997a2f4159f11c2a.mp4`, social image) and of `mod-floe`, `lfo-seq`, `dots`, `helisert`
pages were downloaded and looked at; YouTube thumbnails (`maxresdefault`) and **storyboard sheets** (one frame
every ~5 s, 320 x 180) of the v.2.0 manual and the other videos were fetched; no video was downloaded and the
videos have **no speech** (auto captions contain only "[music]"). Local copies (never in git):
`/private/tmp/claude-501/-Users-m9dfukc-Documents-Orca-m4l-main/dd58109f-4af8-49df-8946-c07705459440/scratchpad/tonemata/`.
Marker `[observed: X]` = read from pixels of X. Text in the v.2.0 manual video's **hover-help panel** was read from
320 x 180 frames magnified 8x: words are partly guessed, the sense is solid; it is marked **[observed: manual storyboard,
low resolution]**. Third-party descriptions: **[not found]** (search of the web, KVR, the blog above: nothing beyond
the vendor's own pages).

### A. Correction of the sections above

- §1.4 "Nothing" / §1.3 "no grid": **wrong.** Tonemata v.2.0 has a 7 x 7 grid of preset slots in its main window, the
  same component as the author's M4L device **mod-floe** ("fluid preset manager"). The note could not see it because
  the shop text never names it; the *mod-floe* page does ("w/ tonemata" in its video list) and describes it
  [sourced: https://kentaro.tools/mod-floe].
- §1.2 hypotheses about the parameters are now partly confirmed or corrected in section C. In particular **r-clock /
  r-seed are not a "re-seed clock with a seed"** in the sense of a random generator only (r-seed chooses *which pattern* the
  reset restores), and **f-clock is the grain clock**, as guessed.
- §1.2 "it is not a note sequencer": still right for cells, but v.2.0 **has MIDI**: the f-clock help text says "when off,
  midi note pitch sets it" [observed: manual storyboard, low resolution].

### B. The grid the user means

**Identification (ranked).**

1. **The 7 x 7 preset grid with `slw` (mod-floe's UI, built into Tonemata v.2.0).** Evidence:
   - Tonemata v.2.0 main window, right column: 7 columns x 7 rows of small squares, above a row `[bars icon] 0.00 % 0.00 %`
     (grey, green) and a square-in-square icon, below `slw`, an arrow-to-bar icon, a curve box with `24.3 %`, `100 %`, and a big
     round pale button [observed: https://i.ytimg.com/vi/temzcznawqk/maxresdefault.jpg; also
     https://i.ytimg.com/vi/TsZaNKtI4Mc/maxresdefault.jpg is only the visualiser view].
   - The same component alone in the M4L device mod-floe (7 x 7, `slw`, curve, round button, orange header with
     refresh / save / more icons) [observed: https://media.kentaro.tools/mod-floe/e54daeb1230cb6e5.webp and the clip
     https://media.kentaro.tools/mod-floe/5b914f23da9adaca.mp4].
   - Tonemata v.1.0 was an M4L device with a separate "mod-floe 1" device docked on its right edge
     [observed: https://i.ytimg.com/vi/fyPJvNDez20/maxresdefault.jpg]; v.2.0 merges both into one plugin window.
   - Tonemata's own text lists `mod-floe` among its ten modulators, and the big view shows a module "mod-floe-1" whose
     "preset number" and "preset manual-morph" are mapped from other modulators
     [observed: https://i.ytimg.com/vi/2Ecq85adYyM/maxresdefault.jpg is the helisert variant; Tonemata:
     the 1280 x 720 frame of the tonemata "main view" video, `_astro/maxresdefault_2pq55S.webp` of the page].
   - Fits the user's wording exactly ("grid ... which can be jumped to quickly"; "parameter locks"): mod-floe
     "store up to 48 presets without locking anything" [sourced: https://kentaro.tools/mod-floe]. The vendor's
     word is *preset*; the user's "parameter lock" is the Elektron term, not the vendor's.
2. **`lfo-seq` grid (up to 8 x 8 step values, with preset slots)**: a modulator, not an engine-preset grid; it can
   *sequence* mod-floe's preset index (below) [sourced: https://kentaro.tools/lfo-seq]. Second place.
3. **The CA display** (stack of horizontal bars, section D): not a grid of slots. Third.

**What a cell is.** Each of the 49 squares is one preset slot. Lighter grey = stored, near-black = empty; one cell is
drawn white (the recalled one, with the number tooltip such as `15` or `6` when the pointer is over it); a green dot marks a
second position (probably the scaled-index position, same green as the second percentage) **[hypothesis]**. "up to 48
presets" with 49 cells: one cell is probably a scratch / current state **[hypothesis]**.

**How switching works** [observed: mod-floe manual video `yvIOnSSn-3g`, hover-help panel, storyboard; sourced: its chapter list
"map, store, recall, manual morph, scaled index, ramp smooth, random setting, random trigger button"]:

| Action | What happens (help text, quoted as read) |
|---|---|
| Map | Assign up to 24 parameters (yellow dots mark registered parameters, https://youtu.be/kZ6Lw6qXqnY description). "mod-floe does not lock the parameters you've assigned. After mapping, you can freely adjust those device parameters manually and store the results in a preset slot." |
| Click a cell | "restore" = recall: "Once presets are stored, clicking a slot recalls its preset smoothly" (smoothly = through `slw`). |
| Shift+click | store into that slot. Shift+Opt+click: delete. ("The commands are: click: restore, shift + click: store, shift + opt + click: delete".) |
| Manual morph (first percentage, white) | "You can manually morph between the previously recalled preset and the current one from 0-100%. You can also store any point in that morph as a new preset slot." |
| Scaled index (second percentage, green) | "This parameter scans through the stored preset slots from 0-100%. By mapping an external modulation source to it, you can move through presets without manual operation." Another modulator (an LFO, `lfo-seq`, ...) can therefore step or sweep through the grid. The page for `lfo-seq` says the same from the other side: presets "can be recalled directly or sequenced through the Index parameter". |
| `slw` (ramp smooth) | "Controls the morphing between presets with the set length and curve. Turning on the expand switch multiplies the length by 10x." Two numbers (length %, curve %), a curve editor, the arrow-bar icon = expand switch (orange when on). So a click is a **glide with an adjustable curve, down to near-instant**, not a hard jump; with length near 0 it is a jump **[hypothesis]**. |
| Round button | "Random Trigger Button: Randomizes all assigned parameters according to the settings you specified for each. The ramp smooth curve is applied during this process. You can also store the result in a preset slot and recall it later." Random setting page (the square-in-square icon top right, tabs A B C D): "Set per-parameter random values that are applied when the trigger button is pressed. You can toggle on/off and define the min/max range for each parameter. Parameters with random enabled are highlighted in yellow." |
| After a random | "You can manually morph between the results of randomized settings and store the outcome as a new preset slot." |

Why it feels fast: one click on a cell moves **all registered parameters at once** over the `slw` time; Tonemata registers
rule, n-clk, mem, ..., vol in its main page (section C) and the user can still turn any knob afterwards and store again. The
main page also shows a **second, dimmer value** next to some parameters (e.g. `pulse 54.4 % 33.3 %`, `fb 81.2 % 61.3 %`,
`r-clk 24 rand`); pairs match the v.2.0 chapter pairs memory/age, pulse/latch, feedback 1/2, f-clock/f-clock rate,
r-clock/r-seed **[observed: the 1280 x 720 main view frame; the pairing is a hypothesis]**. Modulation: every control has an
orange dot (modulation target), the lower two panels are mapping pages with tabs A B C D and slots "15.MAP ... 18.MAP", thin curves
run from the modulators to the controls (the "wires") [observed: same frame].

Jumps from outside: the mapping shows another modulator driving "mod-floe-1 preset number" and "preset manual-morph", so
slots are reachable by **modulation** (LFO, sequencer, trigger-driven modulators like `mod-atrg`); MIDI recall of slots
and DAW automation of the index: **[not found]** (the plugin is a normal VST3/AU, so host automation of exposed
parameters is expected **[hypothesis]**).

### C. Parameters (v.2.0 manual hover help, read from low-resolution frames)

All quotes **[observed: manual storyboard `temzcznawqk`, low resolution; wording partly reconstructed]**; the
Tonemata chapter times are those of the video description [sourced].

| Parameter | What it does |
|---|---|
| rule | "sets the rule (0 to 255) for updating each cell from its own state and its two neighbours; changing it resets the pattern on the next active clock tick." So: elementary 1-D CA, Wolfram numbering, 3-cell neighbourhood. Confirms §1.2. |
| n-clock | "sets the number of clock cycles between cell generations. Higher values slow the evolution of the pattern." (the clock is the sound's grain clock, see f-clock; n = clocks per generation). |
| memory | "blends cell patterns before applying the rule. 0 % uses the current pattern and 100 % uses the past pattern selected by age." |
| age | "selects how many generations back memory reads, from 1 to 32. If that generation is unavailable, it uses the reset pattern." So the CA keeps a **history of 32 generations**; memory mixes the current row with an older row before the rule is applied. |
| r-clock | "sets the reset interval in generation steps. At 1, every step restarts from r-seed. 0 disables periodic resets." (words reconstructed) |
| r-seed | "selects the reset pattern. Seed defines a pattern from the rule. rand activates cells at random, line activates one central cell, edge activates the second half of the cells, ... spreads the rule's ... across the cells." Choices seen: rand, line, edge, and a rule-derived option (the dropdown `rand v` in the main view). |
| f-clock | "when on, f-clock rate sets the clock frequency; when off, midi note pitch sets it." |
| f-clock rate | "sets the clock frequency while f-clock is on. Higher values raise the source pitch and speed up cell evolution." |
| resolution | "sets the number of cells, from 2 to 256, changes apply at the next generation without resetting the pattern." |
| pitch | "transposes grain playback in semitones without changing the speed of cell evolution." (main view shows e.g. `-16.43 st`) |
| pulse | "blends continuous sound (0 %) with strikes triggered by cell changes. Turn up for shorter strikes and a longer minimum gap. At 100 %, only strikes and any latch repeats remain." |
| latch | "adds short repeats of the last audible pulse strike between hits. Higher values allow more repeats. Below 50 %, cell groups also shape the timing; repeats require both pulse and latch above 0." (reconstructed) |
| feedback 1 | "returns grain output to the grain buffer. Higher values build denser, more blurred textures. When pitch is shifted, each pass shifts it again, spreading the sound across pitches." |
| feedback 2 | not read (chapter only). |
| o-lap | "higher values stretch grains across more clock cycles, lengthen pulse strikes, and draw on older cell patterns." |
| trigger | "normal mode: presets reset the pattern using r-seed. Hold mode: freezes cell evolution and keeps sound playing while the button is held." (reconstructed; v.1.0 had `freeze` and `gate` as separate switches) |
| gate | not read; v.1.0 had a `gate` switch. |
| vol | output level in dB. |

So the engine is **not** pure noise: the 1-D cell row (2 to 256 cells, resolution) is turned into a **grain buffer of
that length**, clocked by n/f-clock, with pulse strikes triggered by cell *changes* ("rhythms drawn from groups of on and
off cells" [sourced]) and a feedback path; MIDI pitch drives the clock when f-clock is off.

### D. UI layout

Tonemata v.2.0 is a **resizable VST3/AU window** titled `tonemata_2.0/-`; three sizes appear [observed]:

- Closed: narrow portrait window (about 280 x 440 px at 1x in the videos), a hamburger icon top left, a chevron bottom left
  (expand), the CA display filling the rest.
- Wide: help panel on the left (hover-help; also an intro text "a granular noise generator driven by one-dimensional cellular
  automata ... watch the cells evolve in the visualiser" [observed: https://i.ytimg.com/vi/temzcznawqk/maxresdefault.jpg]),
  display in the middle, preset grid column on the right.
- Full: the "main view" (about 570 x 580 px in the frame), stacked as below.

The **CA display** is a column of full-width horizontal bars, one per cell (2 to 256), light grey = on, near black = off,
mid greys = blended memory values; at low resolution a few fat bars, at high resolution a fine stripe pattern
[observed: https://media.kentaro.tools/tonemata/a57cef74ef3b2e42.webp (about 100 thin lines) vs. the 4:3 demo clip
(about 6 fat bars)]. It is **one generation drawn as a vertical stack, not a scrolling 2-D history** [observed in the clip
frames: the bars change as a whole]; whether a history is shown is **[open]**.

```
+--------------------------------------------------------------------------------------+
| o o o                      tonemata_2.0/-                                            |
+--+-----------------------------------------------------------------+-----------------+
|= | [bars] 50.0%  54.5%  [sq]   rule   111  [GA][=]    [o] [LH]      |  modulator slot |
|  |  morph  index              n-clk . 21                           |  (here mod-d3:  |
|  | +--+--+--+--+--+--+--+     mem   36.4%      15 (age)            |  3-D cube/point |
|  | |  |  |  |  |  |  |  |    r-clk . 24  --   rand v (r-seed)     |  cloud, x y z   |
|  | +--+--+--+--+--+--+--+     f-clk  [#]  --  82.7% (rate)         |  values)        |
|  | | 7 x 7 preset slots |     res    73.3%                        |                 |
|  | |  white=recalled     |    pitch  -16.43 st                     |                 |
|  | |  grey=stored        |    pulse  54.4%   33.3% (latch)         |                 |
|  | +--+--+--+--+--+--+--+     fb     81.2%   61.3% (fb 2)         |                 |
|  | slw [>|] 79.6% ( curve ) (O)    o-lap  62.3%                    |                 |
|  |     89.8%  [curve box]  random  vol  0.0 dB   [ trigger ]      |                 |
+--+-----------------------------------------------------------------+-----------------+
| lower left: tabs [] A B C D          | CA display (stack of bars) | lower right: tabs |
|  mapping page: "tonemata main o-lap" |   ======  ====   =======   | [] A B C D        |
|  "tonemata main reset seed"          |   ====  ==========  ===    | mod-floe-1        |
|  15.MAP 16.MAP 17.MAP 18.MAP         |   (full width, 2..256 bars)| preset number  o--o|
|  (slots for mapped targets)          |                            | manual-morph   o--o|
|                                      |                            | main trigger   o--o|
+--------------------------------------------------------------------------------------+
```
The sketch is schematic **[observed: the main view frame, 1280 x 720]**; the arrangement of the upper right is a reading
(the cube / point-cloud and the `GA`, `LH` labels belong to modulator / preset-engine modes whose meaning is **[open]**:
`GA` and `LH` are blue labels at the top of the parameter column and top right; `GA` may mean a "generative / genetic"
randomisation mode of the random trigger and `LH` a distribution (for example Latin hypercube), **[hypothesis]** from
"design random distributions tailored to each parameter type" in the description of the video "with tonemata"
(https://youtu.be/220S3oQo5WI) and from the `dots`-family UI).

Visual language shared by the whole kentaro line [observed: helisert, dots, lfo-morf, mod-floe frames]: near-black
panel, grey text labels, white values, **green** for the second-order / modulatable values, **orange dots** for mapped
parameters, blue for generative sections, a round pale button for the main action, `slw` + curve for transitions.

### E. What this means for automaton

- The grid is **not a grid of CA states but a preset manager over the whole engine** (the same 24 parameters plus the pattern
  reset), recalled by click with a **glide (`slw`)**, with manual morph, **scaled index (0 to 100 % across stored slots)** for
  modulation, and a **random trigger** that moves every registered parameter by its own min/max rule. Those four (click
  recall, morph, index, random) are what makes jumping fast and musical; it keeps every parameter free (no locks).
- Compared with §3.1 of this note: closest to Octatrack scenes (glide with a curve) + Maschine "Lock" snapshots, but **stores the
  whole registered set** and has no "locked subset" concept other than choosing which parameters are registered.
- For the 7 x 7 -> automaton 4 x 4 question (§What this means 4): 48 slots with a 24-parameter limit is the existing
  benchmark; a recall changes up to 24 parameters at once, as in §4.3.

### F. Still unknown

- Whether v.2.0's built-in grid also recalls by MIDI note / program change, and the meaning of the green dot, of the first
  grey percentage vs. the white one, of the square-in-square icon, `GA`, `LH` and the cube modulator.
- Text for feedback 2, gate, the `trigger` modes in detail (read at about 4 px height).
- Whether the CA display keeps a visible history; the exact window sizes.
- No third-party review, forum thread or social post describing the workflow was found (searches 2026-12-01).

Sources (added): https://kentaro.tools/mod-floe, https://kentaro.tools/lfo-seq, https://kentaro.tools/helisert,
https://www.youtube.com/watch?v=yvIOnSSn-3g (manual: mod-floe v.1.0), https://www.youtube.com/watch?v=WLExZ9cGgWQ,
https://www.youtube.com/watch?v=i1NICnYXSfI ("added manual morphing between presets ... between the current and previous
preset from 0 to 100 %"), https://www.youtube.com/watch?v=kZ6Lw6qXqnY, https://www.youtube.com/watch?v=220S3oQo5WI,
https://www.youtube.com/watch?v=9ooVXHvgHuE.

## Tonemata's interface language, minimal view and modulator system (added 2026-12-02)

Question (user, 2026-12-02): the radicality of the Tonemata interface, its minimal view, and modulators that are
optional by default, as a possible global concept for our devices. Method: the 4:3 clip
`https://media.kentaro.tools/tonemata/9c012fd6ff3c7467.webm` was downloaded (800 x 600, VP9, 9.08 s) and
frames were cut with ffmpeg (a still every 1.5 s, a 3 fps contact sheet); every other file the product pages
reference under `media.kentaro.tools/` (Tonemata: 2 webp; the ten modulator products: webp, mp4, webm each) was
downloaded and looked at; the storyboard of the **mapping-section manual** (`youtu.be/2Ecq85adYyM`, helisert +
lfo-morf, which has on-screen help text) was fetched and its text read. Local copies, never in git:
`/private/tmp/claude-501/-Users-m9dfukc-Documents-Orca-m4l-main/dd58109f-4af8-49df-8946-c07705459440/scratchpad/tonemata2/`
(`min/` frames, `img/` Tonemata stills, `prod/` M4L products, `map/` mapping-manual sheets). Markers as above;
`[observed: min/f_NN]` = frame NN of the minimal clip (t = (NN-1) x 1.5 s). No video was listened to; the help
text of the mapping manual is on screen at 320 x 180 px per frame and partly reconstructed.

### G. Correction: the 4:3 clip is the minimal view

The "4:3 demo clip" of §1.3 and §D ("about 6 fat bars", "probably the main view") **is the minimal interface**; the
page's "main view" thumbnail is the full window (`img/maxresdefault_2pq55S.png`, 1280 x 720). The mp4 and webm
twins show the same minimal window; the page also carries `a57cef74ef3b2e42.webp` (720 x 720, a still of the
same minimal window with 256-ish thin bars) and the social image `2243aa560b60307c.webp` (the wide view with the
help text). The page text is set in **Ubuntu** (web font, `@font-face` in the page CSS) [sourced: page CSS].

### H. The minimal view

**What remains on screen** [observed: min/f_01, zoom1.png, dense.png]:

| Element | Observation |
|---|---|
| Window | a plain macOS window titled `tonemata_2.0/-` (grey title, standard traffic lights), about 254 x 375 px in the 800 x 600 frame (scale to real pixels unknown **[open]**), portrait about 2 : 3, centred on a `#1b1b1b` backdrop |
| Left strip | about 28 px wide, window-body grey `#2d2d2d`; **top: a hamburger** (three thin grey lines), **bottom: a chevron** pointing down; nothing else |
| Display | one rectangle, about 218 x 338 px, inset about 8 px from the right and bottom edge, slightly rounded bottom corners, **filling the whole rest of the window**; no frame, no label, no scale |
| Text | **none at all** apart from the window title: no parameter name, no value, no tooltip in any of the 6 + 27 frames |
| Colour | **greys only** (measured: off `#131313..#151515`, mid `#646464`, `#8e8e8e`, on `#c5c5c5`, window `#2d2d2d`, backdrop `#1b1b1b`); the only colour on screen is the red close light of the OS |

**Cell display** [observed: min/f_01..f_06, dense.png]: a stack of **full-width horizontal bars, one per cell**, light
= on, near-black = off, grey = values between (memory blends). At the clip's low resolution there are 6 to about 20
visible bands, from a few fat blocks to fine stripes; frames show whole-field changes (almost all light, almost
all dark, mostly mid grey), so the pattern is **a single generation drawn as a column**, not a scrolling 2-D history
(as in §D). Between bands there are **soft vertical gradients** (f_02: glowing edges, f_04: blurred stripe fields), i.e. the
display is smoothed, not hard pixels. At the highest resolution (`img/a57cef74ef3b2e42.png`) the same window shows about
100 thin lines, one dark gap in the middle: the display scales from "chunky blocks" to "barcode" with the
resolution parameter without any change of its frame.

**Minimal to full** [observed: min/f_01 chevron and hamburger; img/2243...png wide view; temzcznawqk storyboards in §D]:
the **chevron at the bottom of the strip** grows the window (to the wide view with the intro text and the 7 x 7
slot grid on the right, and further to the full view); the **hamburger at the top** is probably the menu (presets,
settings) **[hypothesis]**; neither is labelled and **no click is shown in the clip** (no cursor in any frame), so
what each opens is [open]. In the wide and full views the strip stays at the left edge and the display becomes
the centre of the lower row, so the minimal view is "the display, alone, in a window with two icons" and the
full view is "the same display plus panels", not a different mode **[hypothesis from the layouts]**.

**What is hidden** in the minimal view: every parameter (rule, clocks, memory, pitch, pulse, feedback, o-lap, volume),
the preset grid with `slw` and the random button, both modulator panels and both mapping pages **[observed: compared
with img/maxresdefault_2pq55S.png]**. The window is an *instrument that is played by MIDI and by presets set earlier*, and
a **monitor** of the engine state **[hypothesis]**.

### I. What makes the interface radical

All **[observed]** from `img/maxresdefault_2pq55S.png` (full), `img/zoom_upper.png`, `img/zoom_lower.png`, the wide view
and the M4L sheets `prod/sheet720.png`, `prod/sheet800.png`, unless marked:

1. **One typeface, one size for labels and values.** A light humanist sans (Ubuntu on the web page; the plugin face looks the
   same **[hypothesis]**), about 12 px at 1x, no bold, no caps, no sentence case: the labels are the short lower-case words
   `rule n-clk mem r-clk f-clk res pitch pulse fb o-lap vol` in grey, values in white right beside them. The only larger text
   are the tab letters `A B C D` and the greyed `15.MAP`-style placeholders.
2. **Values are the controls.** No knob, no slider caption, no dial ring for the engine parameters: a parameter is a
   **label + number** on one text line (`rule 111`, `res 73.3 %`, `pitch -16.43 st`, `vol 0.0 dB`), and the number is the thing
   one drags **[hypothesis: no widget other than the number is drawn; the mapping manual says "Drag either pointer" for
   range sliders only]**. Units are part of the number (`%`, `st`, `dB`).
3. **Four to five colours, each with a fixed job.** Near-black panels, grey for labels and unset things, white for the active
   value, **green** for the second / modulated value (`54.5 %`, `81.2 %`), **orange** for "this is mapped / a trigger" (the dot beside
   `n-clk`, `r-clk`, the square on `f-clk`, the mapped target names), **cyan blue** for the generative / hand-tracking sections
   (`GA`, `LH`, the point cloud). The window's frame has no colour.
4. **Pairs instead of sections.** Related values sit in one line: `mem 36.4 %   15` (memory and age), `pulse 54.4 %   33.3 %`
   (pulse, latch), `fb 81.2 %   61.3 %` (feedback 1, 2), `f-clk [square] 82.7 %` (switch and rate). The second value is dimmer;
   it is the same parameter family, not a new row. This halves the line count (11 lines for about 18 parameters).
5. **A strict column grid.** Labels left-aligned in one column, values right of them at one fixed x, second values at another;
   the preset grid is 7 x 7 squares of equal size with equal gaps; the two lower panels mirror each other (tabs on top, four
   slots below). No separators, no group boxes; **space and a 1 px panel edge** are the only dividers.
6. **State is drawn where the thing is, not in a legend.** The recalled preset is the one white square, a stored one is
   lighter grey, an empty one near-black; the live position of a modulated parameter is a small **orange dot on the slider**;
   modulation routes are **thin grey curves** drawn across the window from a source slot to the target's label
   (`img/maxresdefault_2pq55S.png`: dozens of hairlines run from the lower panels up to the parameter column). No
   numbers, no arrows, no routing menu.
7. **Empty is a state with a label, and the label is the invitation.** An unassigned slot is the grey word `15.MAP`, `P3.MAP`,
   `1.MAP` in a larger size than the filled ones; there is no "+" or "add" word. Filled slots show a two-line name
   (`mod-floe-1` grey over `preset number` white or orange).
8. **No skeuomorphism at all.** No shadows, bevels, gradients (except the display's soft stripes), no textures, no knob
   caps; buttons are flat shapes: a round off-white disc (the trigger, with one orange dot when mapped), a grey square
   (second trigger), a hollow circle (range handle), a small curve box (`slw`'s ramp).
9. **Density without noise.** About 40 numbers and 4 mapping pages are on screen at once in 570 x 580 px (in the frame),
   yet each element has its own whitespace of about one line; the density comes from deleting furniture, not from small text.
10. **Display first.** In the minimal view the display *is* the window; in the full view it sits in the middle of the lower
   row where the wires start. The sound's state is the one image, everything else is a text list around it.
11. **Animation is information, not decoration.** The only motion seen is the display (cell evolution, soft edges), the orange
    slider dots, and the white cell of the preset grid; the mapping manual shows a **blinking map button** as the one "attention"
    cue ("the map button starts blinking when enabled", §K) [observed: map/rA.png].
12. **The same language in every product.** The ten modulators and the effects (`prod/sheet720.png`) share panel colour,
    typeface, the round off-white trigger disc, `slw` + curve box, green / orange / blue value colours, the same top-right
    "map page" icon (square in square) and the same hollow-circle range sliders, i.e. a **component kit**, which is why
    the plugin can embed them (modulator panels in Tonemata = the M4L devices' faces, §K).

### J. The modulator system

**Full-view layout** [observed: img/maxresdefault_2pq55S.png, img/zoom_upper.png, zoom_lower.png, tsz.png frames of the release video]:

```
 +-----------------------------------------------------------------+
 | = | mod-floe panel:        | parameters (value-is-control)  | modulator panel:     |
 |   |  [bars] 50.0% 54.5% [] |  rule   111      GA [=]        |  e.g. mod-capta      |
 |   |  7x7 squares           |  n-clk .  21                    |  point cloud, LH,    |
 |   |  slw 79.6%  (curve) (O)|  mem   36.4%     15             |  or two mod-d3 cubes |
 |   |       89.8%            |  ...  vol  0.0 dB   [ ]         |  with x y z w values |
 | v +------------------------+---------------------------------+---------------------+
 |   | [list] A B [C] D       |  display (the CA bars, centre)  | [list] [A] B C D    |
 |   |  tonemata               |  ===  ==== ======              |  mod-floe-1          |
 |   |  main o-lap  (orange)   |  wires leave the edge dots     |  preset number       |
 |   |  tonemata               |  of the panels and curve up    |  o---*------------o  |
 |   |  main reset seed        |  to the parameter labels       |  preset manual-morph |
 |   |   15.MAP                |                                |  o----*-----------o  |
 |   |   16.MAP  17.MAP 18.MAP |                                |   P3.MAP  o-------o  |
 |   |                         |                                |  main trigger        |
 |   |                         |                                |  o--*-------------o  |
 +---+-------------------------+--------------------------------+----------------------+
```
(schematic; panel boundaries are a reading of the frame **[observed]**, the placement of the display in the middle of the lower row is observed.)

**What is on the page** [sourced: https://kentaro.tools/tonemata; observed: `prod/sheet720.png`]. The ten modulators are *built in* to the
plugin and are also separate M4L devices of the same author (below). Their faces, as far as the stills and clips show:

| Modulator | Mini-UI in its own panel | Source / output |
|---|---|---|
| mod-floe | 7 x 7 slot grid, `slw` + curve box, round trigger, two percentages (morph, index) | preset manager, 24 parameters, 48 slots [sourced: its page] |
| lfo-seq | 8 x 8 step grid, step size = square size, `1/12` rate menu, `slw` | V (values) and T (triggers) grids [sourced: its page] |
| lfo-morf | wave display with morph point, five wave icons (saw down, square, sine, triangle, saw up), six blue value pairs, `BEAT` / `1.00 Hz`, round trigger | morphing LFO, up to 8 targets [sourced] |
| lfo-pnoise | radial plot with 8 numbered points, `0.71 Hz`, `35.0 %`, round trigger | 8 Perlin-noise sources [sourced] |
| lfo-cluster | an orbit disc with circles, eight coloured dots at the right as outputs, three small knobs (`14.2 %`) | 8 parallel LFOs with a field between them [sourced] |
| lfo-rrnd | probability curve drawn on x = value, y = likelihood; 8-voice trigger output | [sourced: its page; not seen in a still] |
| lfo-sketch | free drawing canvas, playback range slider, `2.00 x`, `1.00 x`, row of 8 slots | stroke playback [sourced] |
| mod-atrg | audio spectrum with a min / max threshold lines, `-6.7 dB`, `6.1 dB`, slew | audio-edge trigger [sourced] |
| mod-capta | hand point cloud with `LH` / `RH` toggle and the pinch distances as numbers; map page `P1.MAP .. P4.MAP` | webcam hand tracking: four pinch values [sourced] |
| mod-d3 | 3-D cube with a point, `x y z w` values | 4-D controller, 16 targets [sourced] |

**Empty state, adding, removing.** Slots are **always present and empty by default**: the mapping page shows `1.MAP .. 4.MAP`
(lfo-morf, two pages `A B`) or `P1.MAP .. P4.MAP` (mod-capta, four pages `A B C D` = 16 slots [sourced: its page]) as grey
placeholders with a hollow-circle range slider under each [observed: prod/morf_strip.png, capta_strip.png]. In the plugin's full
view the upper row holds one or two modulator panels (a cube pair in one frame, a hand point cloud in another, an empty dim square
at the top right in a third) [observed: tsz.png, maxresdefault_2pq55S]; the page labels the plugin "ten built-in modulators"
[sourced]. **How a modulator is chosen for a panel (menu, the small list icon at the top left of each lower panel, a hamburger entry)
is not visible in any still or clip I could read: [open].** For the separate M4L devices the "add a modulator" gesture is Live's
own: drop the device on the track [hypothesis from the product structure; sourced: formats "M4L, audio effect"].

**Assigning a modulator to a parameter** [sourced: help text of the mapping-section manual, `youtu.be/2Ecq85adYyM`, read on screen
in `map/rA.png`, `rB.png`, chapters 00:06 to 01:34; observed: the UI shown]:

| Step | How |
|---|---|
| Arm | the **map button** (the square-in-square icon at the panel's top right) "starts blinking when enabled. While it blinks, click the parameter you want to modulate to assign it" |
| Result | the target's name appears in the next free slot (grey `main o-lap`) and a **range slider** shows under it |
| Range | "The range slider determines the modulation range in default remote mode. A **yellow pointer shows the current post-modulation value**. A **small pointer marks the min and a large pointer the max**. Drag either pointer to adjust the range. If inverted, the fader enters inverse mode and the yellow pointer turns blue." |
| Fader keys | Option/Alt + double-click: swap min / max (inverse); Option/Alt + vertical drag: shrink / expand the range; Option/Alt + horizontal drag: move the range, width kept; double-click: reset the pointer |
| Detailed view | the list icon at the top left of the page "lets you enable ... min and max values numerically and apply per-control delay" and switch each control between **remote** and **manual** mode (min/max boxes, `delay` ms per slot) |
| Remote vs manual | "default remote mode: assigned targets are **locked** and cannot be adjusted"; "**manual mode** leaves assigned parameters unlocked: modulation is applied **relative to the target's current value**, so you can tweak the base value while the modulation runs; a unipolar / bipolar switch is provided, and the slider reflects the parameter's current position" |
| Sequential mapping | "hold **Cmd/Ctrl** while assigning: after each assignment the next map button arms automatically", so one pass assigns several parameters |
| Remove | "Hold Option/Alt and hover over an assigned parameter, then press the X button"; "Hold Option/Alt and click the modulation page area to remove all modulations on that page" |

**Depth display on the target.** The target's own control shows only the **orange dot** beside its label (`n-clk`, `r-clk`) in the plugin's main
page [observed: zoom_upper.png]; the range lives in the slot under the *modulator*, not on the parameter, plus the hairline wire from the slot to the target.
Rule of the author's UI **[hypothesis]**: the modulated control is not a second widget, just a coloured dot.

**How many are active.** M4L devices: 8 targets per LFO / noise / cluster / atrg / lfo-morf, 16 for mod-d3 and mod-capta (4 pages x 4), 24 registered
parameters for mod-floe [sourced: product pages]. In the plugin: no stated maximum; two modulator panels and two mapping pages are visible at once
(four tabs `A B C D` each) [observed].

**Can a modulator target the preset grid?** **Yes**: the mapping page shows `mod-floe-1 preset number` and `mod-floe-1 preset manual-morph` as
targets of the lower-right modulator, next to `tonemata main trigger` [observed: zoom_lower.png]; `lfo-seq` "can sequence presets through the Index
parameter" [sourced]. The preset grid is therefore modulatable like any other parameter: the grid's *index* and *morph* are exposed targets.

### K. The author's M4L devices: mapping in Max for Live

[sourced: the product pages https://kentaro.tools/mod-floe, /lfo-seq, /lfo-morf, /lfo-cluster, /lfo-pnoise, /lfo-sketch, /lfo-rrnd, /mod-atrg, /mod-capta, /mod-d3;
observed: `prod/sheet720.png`, `sheet800.png`, `morf_strip.png`, `capta_strip.png`]
- Format "M4L", type "audio effect", "Ableton Live 12.3 or later" for every modulator product, price $0 to $15; Tonemata is VST3/AU only.
- **Device face**: portrait, about 224 x 377 px in the 800 x 600 captures (lfo-sketch 348 x 376, lfo-cluster 285 x 377) under Live's own header
  (orange activator, truncated title `mo...`, four header icons). This is **not** the classic 169 px strip: either the
  captures are scaled or the devices use a taller layout; **[open]**, to be settled from the user's Live (Live 12.3 is the stated minimum,
  I did not find which 12.3 feature the author relies on **[not found]**).
- **Map flow in a Live device**: the square-in-square icon (top right of every face) **flips the face to the mapping page** (`morf_strip.png` frame 6,
  `capta_strip.png` frame 6): list icon, page tabs `A B (C D)`, N slots `1.MAP`.. or `P1.MAP`.. each with a two-handle range slider. The map button
  then blinks; clicking a parameter **in any other device in the chain** assigns it (the manual shows helisert's `main-length` etc. appearing as slot
  names `main-length`, `main-rate-st`) [observed: map/rB.png frame sequential mapping]. So the M4L devices map by **clicking the
  target's own control** (a "learn" mode, like Live's MIDI map but with a blinking arm button), not by a menu or by dragging a wire. Whether this uses
  the Live API's parameter lookup (`live.object` selected parameter) or a Live 12.3 feature **[open]**; the mapping is stored as the target path.
- Ranges, remote / manual lock, delay, sequential mapping and X-to-remove are as in section J, in a 4-slot-per-page layout.
- **Modulators are separate devices** in M4L: optional by construction (nothing is modulated until a modulator device is on the track); Tonemata
  re-uses the same panels inside the plugin.

### L. Design principles one could take over without copying

Each with the evidence it comes from:

1. **One typeface, one size, two tones (label grey, value white).** Evidence: I.1, whole full view.
2. **Values are the controls: a number with a unit is the widget; no knob where a number will do.** Evidence: I.2, `rule 111`, `vol 0.0 dB`.
3. **A colour is a job.** Few colours and each means one thing (e.g. one colour for "mapped / modulated", one for "second value"); the rest stays grey.
   Evidence: I.3.
4. **Pair related values on one line instead of making sections.** Evidence: I.4 (memory/age, pulse/latch, feedback 1/2).
5. **Column grid, no boxes: space is the divider.** Evidence: I.5.
6. **Draw state on the thing**: a position dot on the control, a lit cell in the grid; no legends. Evidence: I.6.
7. **Everything optional starts absent and is an invitation, not an empty widget.** An unused slot is a quiet placeholder (`P3.MAP`) that
   costs one line and no controls; a feature appears when assigned. Evidence: I.7, J (empty state); modulators as separate M4L devices (K).
8. **The picture of the engine is the instrument; a minimal view = that picture alone with two tiny controls** (expand, menu). Evidence: H.
9. **One gesture family for mapping**: an "arm" button (blinking) and a click on the target; a held modifier keeps the arm for the next one; a
   second modifier removes. Evidence: J (the mapping manual help text).
10. **Range, not depth, as the modulation display**: a slider with a min and a max handle and one live dot, so direction, width and current
    value are one picture. Evidence: J (range slider text), `zoom_lower.png`.
11. **Remote (locked) vs manual (relative, free) as an explicit per-mapping choice.** The modulated control stays honest. Evidence: J.
12. **Modulatable means the grid's own selectors too (index, morph)**, so the same mapping gesture drives jumping between presets. Evidence: J
    (`preset number`, `preset manual-morph` slots).

For *our* devices (square cellular automaton, window, M4L) this suggests, **[hypothesis, not decisions]**: the A/B "optional modulators" as
absent-until-armed slots on one mapping page per device, the display as the window's main content in a reduced face, and
parameters as label-number lines; the user's own question "optional by default as a global concept" maps to principle 7.

### M. What would be copying (do not reproduce)

- The **combination** of: dark panel + grey/white/green/orange/blue code + the particular glyph set (three-bar hamburger, chevron in the strip,
  square-in-square map icon, round off-white trigger disc, hollow-circle range handles with a yellow pointer) + `slw` ramp box + the **7 x 7
  slot grid beside a text parameter column** [observed: whole kit].
- The **parameter names and pairings** (`n-clk`, `r-clk`, `f-clk`, `o-lap`, `mem/age`, `pulse/latch`, `fb`, `slw`, `GA`, `LH`) and the numbered
  `15.MAP` / `P3.MAP` placeholders with the two-line "device grey / parameter white" slot name.
- The **hairline wires** from slots across the window to target labels, drawn as long grey curves (a recognisable signature).
- The **minimal window itself**: tall portrait window, left strip with a hamburger on top and a chevron at the bottom, one full-bleed bar display,
  macOS window title in `name_version/-` form.
- The **mapping gesture set** as a whole (blinking map button, Cmd/Ctrl sequential, Option/Alt + X to remove, Alt-drag range edits) is a feature
  of the author's product line; take the *idea* (arm and click), not the exact modifier map.
- The **colour assignment** (green = second value, orange = mapped, blue = generative) and the exact greys listed in H.
- Any name of the ten modulators, and `mod-` / `lfo-` prefixes.

### N. What could not be established

- What the chevron and the hamburger of the minimal view open, and how the 10 modulators are chosen for a panel (no video was watched, no click
  appears in the clip; the list icon at the top left of the lower panels is unexplained).
- Real pixel sizes (the clips are 800 x 600 or 1280 x 720 captures, possibly scaled); the typeface of the plugin itself.
- Whether M4L devices of the author use a non-standard height and why Live 12.3 is required.
- The numbering `15.MAP .. 18.MAP` under tab `C` (global slot index or something else) and the exact assignment of the two lower pages to the two upper panels.
- How a number is edited (drag, double-click, typing) in the plugin: the mapping manual shows range sliders only.

Sources (added): https://media.kentaro.tools/tonemata/9c012fd6ff3c7467.webm, https://media.kentaro.tools/tonemata/997a2f4159f11c2a.mp4,
https://media.kentaro.tools/tonemata/a57cef74ef3b2e42.webp, https://media.kentaro.tools/tonemata/2243aa560b60307c.webp, the media of
https://kentaro.tools/{mod-floe,lfo-seq,lfo-morf,lfo-cluster,lfo-pnoise,lfo-sketch,lfo-rrnd,mod-atrg,mod-capta,mod-d3}, and
https://www.youtube.com/watch?v=2Ecq85adYyM (mapping section manual, storyboard text).
