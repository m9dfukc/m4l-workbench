# Presets, same-named dependency files and stepped dials of a Max for Live device (2026-11-29)

Question: three facts that feed the decision "both lasting devices (`Aliasing Anti`, `Aliasing Rungler`)
in one folder with shared runtime files, or two device folders", plus one bug:

1. How do **Live presets** of a Max for Live device work (file type, location, how a preset refers to
   its device, what is stored, how to ship them outside a Pack), and what are the Max-side alternatives?
2. What happens when **two devices bring a file of the same name** in different versions and both are
   loaded in one Set: unfrozen in two folders, and frozen?
3. Why can **stepped `live.dial`s** (Transpose Int −48 … 48 / 97 steps, Write/Read Pitch Int −64 … 130 /
   195 steps, Fine Float −1 … 1 / 2001 steps, all painted by a `jspainterfile`) not be set step by step
   in Live 12.4 / Max 9.2.1 (user, 2026-11-29: "I can't get Transpose back to zero")?

Device context: the working tree changed while this note was written. At its start `devices/aliasing/`
held three unfrozen shells (`Aliasing.amxd`, `Aliasing B.amxd`, `Aliasing R.amxd`, the last with its own
`aliasing_r.gendsp`); at its end (16:31) it holds two, `Aliasing A.amxd` and `Aliasing R.amxd`, which
share every runtime file: `aliasing.gendsp`, `aliasing_display.js`, `aliasing_pages.js` and the
`aliasing_paint_*.js` painters [measured: both project blocks]. The dial declarations quoted in §3 are
the same in all of them. Released so far: 0.3.0-beta.1 as `Aliasing.amxd` and `Aliasing B.amxd`.

**Evidence markers** as in `CLAUDE.md`, plus **[user report]** (a forum post, not confirmed by the
vendor). "[sourced: local …]" is the documentation shipped inside Max 9.2.1
(`/Applications/Max.app/Contents/Resources/C74/docs/`), "[measured]" a read-only check of files on this
machine done for this note (scripts were throwaway; decompressed copies went to `$TMPDIR` only).
Nothing here was run in Max or Live.

Not repeated here: search path and project basics (`m4l-toolchain-dependencies-2026-11-24.md` §7),
`jspainter` engine and attributes (`m4l-custom-ui-and-sync-2026-11-24.md` §A2), Ableton's control
choices per device (`m4l-gui-patterns-2026-11-25.md`), presets and device transfer on Push
(`push-compatibility-2026-11-25.md` §1.4, §3).

## Summary

- **A Live preset is an `.adv` file: gzip-compressed XML that names its device by file reference**
  (`PatchSlot › MxPatchRef › FileRef`: a path type, a relative path that ends in the `.amxd` file name,
  an absolute path, pack name/id, file size and CRC) and stores every stored parameter by its **Long
  Name** [measured: factory presets; sourced: Ableton guidelines]. Renaming or moving the `.amxd` breaks
  presets and Sets that reference it [sourced: Live 12 manual §32.3]. Nothing in a preset refers to the
  device's side files, so one folder or two makes no difference to presets; the **final file name and
  install location of the `.amxd`** do.
- **A preset holds Stored Only and Blob parameters too**, not only automatable ones [sourced: Max user
  guide]. In the file all multi-value parameters sit in one `Blob` element as JSON text keyed by long
  name [measured]. No factory preset stores a dictionary-valued entry (9 155 blob entries checked: single
  values and lists only), so the `dict` "Table" in a preset is **[open]**.
- **Shipping presets outside a Pack has no documented recipe.** Ableton recommends keeping devices and
  presets in the User Library and providing presets or a demo Set [sourced]. A preset saved on the
  developer's machine points to the developer's device path; an Ableton developer describes a manual
  rewrite of the `FileRef` that makes a preset load from the folder of its device [user report, from
  Ableton staff]. Live also writes absolute paths (user folder) into presets [measured: 65 factory
  presets].
- **Frozen devices use their own embedded files** "even if similarly named files reside on your disk in
  the Max search path" [sourced: Max user guide], and Ableton ships packs whose frozen devices embed
  same-named files with different contents (7 devices of one pack, each with its own `gui_main.maxpat`)
  [measured]. No source states what two such devices do in one Set; the shipped practice implies it
  works [hypothesis].
- **Unfrozen devices find files by name only.** Documented order: the patcher's folder, its project,
  the Max 9 folder, the search path [sourced]. Ableton's patch standard and its developer warn that with
  two same-named files reachable, a device "may well end up loading a different dependency than the one
  [it] started out with" [sourced / user report]. Whether two unfrozen devices in two folders each get
  their own neighbour file in one Set is **[open]**; one copy per file name on disk is the documented way
  to make the question disappear.
- **The dial bug is most likely the plain mouse drag of `live.*` objects, which does not address every
  step** once a control has many values; `parameter_steps` defines the grid, not the drag resolution.
  Five independent forum reports from 2010 to 2026 describe it (0 … 200 with 201 steps moves in twos;
  −36 … 36 in 0.1 steps moves by about 0.6; "128 steps is maximum resolution for mouse control"), all
  with the same way out: **Shift-drag, the arrow keys, typing, double-click** [user report]. Cycling '74
  documents none of the drag arithmetic [sourced: absence]. If the reports hold, D2's hypothesis was
  half right (a cap exists) and its fix could not work. Not yet known: how the user tried.

## 1. Presets of a Max for Live device

### 1.1 What the vendors say

- "Presets are a feature of Live … Since it is Live, not Max, that does the saving, the state must be
  known to Live, which means a preset captures the state of all the parameters you have defined."
  [sourced: local user guide `m4l/live_presets`]
- A preset saved for a device in the Library "appears beneath the device hierarchically"; for a device
  outside the Library the preset shows "the device name in square brackets before the preset name". To
  put a device into the Library, use Max's Save As rather than moving the file, which "permits Live to
  keep track of your device and manage its presets" [sourced: same page; its screenshots are from the
  Live 8 Library, the text is unchanged in 9.2.1].
- Save Preset (the disk icon in the title bar) puts the preset into "its corresponding folder in the
  Presets folder of the User Library"; dragging the title bar into any folder in Places saves it there
  [sourced: Live 12 manual §23.2.5]. §5.5.2 of the same manual says new presets "are stored in your
  current Project" by default: the two passages disagree; §23.2.5 describes the button.
- "By default, a Max device is saved to the relevant folder in the User Library based on its device
  type … It is recommended to always use the default location because Max devices are saved separately
  as AMXD files rather than as part of a Live Set. Moving or renaming a referenced AMXD file later can
  break the associated file path in Live. If this happens, you can use the File Manager to locate the
  file" [sourced: Live 12 manual §32.3].
- Live 11's manual had more: "If you save a preset for a Max device, Live will try to maintain the
  necessary file references by copying the Max device into your User Library and saving the preset
  based on this copy … we recommend always storing Max devices and their presets in your User Library"
  [sourced: Live 11 manual §27.2]. The Live 12 chapter no longer has the sentence; whether Live 12.4
  still copies is **[open]**. A current help article describes the same copying for Templates: devices
  outside the User Library get "redundant copies" there and the Template references the copy [sourced:
  help "Saving Max for Live devices in Templates", updated 2026-11-07].
- Guidelines: "Try providing some versatile presets, or even a demo Live Set"; release checklist "The
  device comes with a collection of presets" [sourced: `reference/m4l-production-guidelines.md`
  §Presets, §Final Checklist]. They say nothing on how to deliver preset files.

### 1.2 The `.adv` file [measured]

Four factory presets were decompressed (`gzip`, magic `1f 8b`) and 1 768 factory presets of Max devices
(Live 12.4.16 App-Resources and the installed Factory Packs) were scanned.

- Root: `<Ableton MajorVersion="5" MinorVersion="12.0_12049" … Creator="Ableton Live 12.0.5d1">` with one
  child `MxDeviceInstrument`, `MxDeviceAudioEffect` or `MxDeviceMidiEffect`. Presets written by Live 9
  use an older `FileRef` layout (`RelativePathElement` children, a binary alias in `Data`).
- **The device reference**, here from the factory preset `PitchLoop89/Presets/Zen.adv` (abridged: one
  `Type` element and the closing tags left out, two elements joined on one line):

  ```xml
  <PatchSlot><Value><MxPatchRef Id="2"><FileRef>
      <RelativePathType Value="5" />
      <RelativePath Value="PitchLoop89/Ableton Folder Info/PitchLoop89.amxd" />
      <Path Value="/Volumes/data/tmp/trunk/PitchLoop89/PitchLoop89/Ableton Folder Info/PitchLoop89.amxd" />
      <LivePackName Value="PitchLoop89" /> <LivePackId Value="www.ableton.com/278" />
      <OriginalFileSize Value="795353" /> <OriginalCrc Value="63313" />
  ```

  All 1 768 presets use `RelativePathType` 5 (1 721) or 7 (47). The values, as listed by an Ableton
  developer: −1 Invalid, 0 Unknown, 1 RelativeToDocument, 2 RelativeToOldLibrary, 3 RelativeToProject,
  5 RelativeToFactoryPack, 6 RelativeToUserLibrary, 7 RelativeToBuiltinContent [user report: Mattijs
  Kneppers, C74 forum 2025-12-08]. So the reference is *base location + relative path including the file
  name*, with the absolute path, size and CRC as extras; what Live does with size and CRC is not
  documented.
- **Parameters**: one `MxDFloatParameter` / `MxDIntParameter` / `MxDEnumParameter` each, with `Index`,
  `Name` (the long name), `ShortName`, `MinValue`, `MaxValue`, `Default`, modulation fields and the value
  in `Timeable › Manual`. That fits "Live identifies the `[live.*]` parameter … by its Long Name"
  [sourced: guidelines §Updates].
- **Multi-value parameters**: `BlobSlot › MxDBlob › Blob` is hex-encoded JSON text, one key per long
  name, e.g. `"Alt-Steps[1]" : [ 0, 0, … ]` (Rhythmic Steps, 20 keys of 16 values) or `"Voices" : [ 4 ]`
  (Granulator III). 9 155 entries in the scan: 8 092 single values, 1 063 lists (the longest 1 792
  values), **no dictionary**.
- Also in the file: `FileDropList` (a `live.drop` file as a full `FileRef`), `IdRefList` (Live API ids),
  `LastPresetRef` (where the preset was saved from) and the Info text.
- **Private paths**: 65 factory presets carry an absolute `/Users/…` path in the device reference, and
  `LastPresetRef` can hold the author's User Library path. The `LastPresetRef` of one decompressed
  preset shows the folder Live used for a user preset of a Max audio effect:
  `…/User Library/Presets/Audio Effects/Max Audio Effect/<name>.adv`.

### 1.3 Layouts Ableton ships [measured]

| Layout | Example | Reference type |
|---|---|---|
| `X.amxd` next to a folder `X/` with the `.adv` files (sub-folders = categories) | `Max for Live Essentials/Max Instrument/Poli.amxd` + `Poli/…`, `Max Midi Effect/Arp.amxd` + `Arp/*.adv` | 5 (pack) |
| folder `X/` with the `.adv` files and `X/Ableton Folder Info/X.amxd` + `Properties.cfg` (`DeviceId = "device:m4l:…"`, `IsProtected`) | `Sequencers/Rhythmic Steps/`; built-in devices use the same device folder (`Devices/Instruments/Drum Synth/DS Kick/`, no presets in it) | 5 (pack), 7 (built-in) |
| device and presets in different folders of a pack | `PitchLoop89/PitchLoop89/Ableton Folder Info/PitchLoop89.amxd`, presets in `PitchLoop89/Presets/` | 5 |
| `.amxd` and `.adv` in one folder (Live 9 era) | bundled Max, `Max Audio Effect/Max EnvFollower/` | 5 |

The `Ableton Folder Info` variant belongs to packs and built-in content; whether a plain folder in
Places is shown as a device with presets when it has such a `Properties.cfg` is [open] and not worth
relying on.

### 1.4 Rename, move, new version, changed parameters

| Change | Sets | Presets | Marker |
|---|---|---|---|
| `.amxd` moved or renamed | the reference breaks; repair in the File Manager | "As soon as you move the .amxd file all your presets lose their path"; repair one by one (Manage Device File, save over the preset) or via Manage Project › Locate | [sourced: Live 12 manual §32.3, §5.6]; [user report: Ableton forum 2009/2022, C74 forum 2021] |
| newer `.amxd` at the same path and name | loads the new device; values are recalled by Long Name | same | [sourced: guidelines §Updates: "Live Sets reference a Max for Live device … the device is not contained within the Live Set"] |
| a Long Name changed | "this will break the parameter value recall" | same mechanism (`Name` in the file) | [sourced: guidelines]; [measured: file layout] |
| a parameter removed, added, or its range changed | not documented | not documented (the preset stores `MinValue`/`MaxValue` too) | **[open]** |
| "significant changes" | Ableton: publish "the AMXD file with a different file name, in most cases … appending a version number", so old Sets keep the old device | presets of the old name do not follow | [sourced: guidelines §Updates] |
| preset loaded into another device | — | "Presets for 'Foo' load into Foo, Foo-1, and Foo-2 but not into a different device" | [user report: Ableton forum 2009] |

A Set can carry its device: Collect All and Save copies devices into the Project's Presets folder, and
the guidelines suggest storing a Set "with a frozen copy" of the device [sourced: manual §5.7,
guidelines §Updates]. Ableton's help warns that collecting can break unfrozen devices' references and
names freezing as the way around it [sourced: help "Max for Live devices stop working after Collect All
and Save"].

### 1.5 What a preset stores

- Parameter Visibility decides: "Automated and Stored" and "Stored Only" are "saved in a Live Set,
  included in Live Presets"; "Stored Only … may include multi-value data (e.g., multislider or
  dictionary)"; "Visible (Not Stored)" and "Hidden" are not stored [sourced: local user guide
  `parameter_mode`, visibility table].
- Blob: "Parameters that cannot be automated or modulated, but can be stored in presets … any type of
  data you can store with a `pattr` object: single values, lists, dictionaries, arrays or symbols"
  [sourced: same page].
- So the documentation covers the `dict` "Table" (Blob, Stored Only); the files only show lists (§1.2).
  → **[open]**, one check: save a preset with a drawn table, load it into a fresh instance. A table of
  5 × 1 024 floats is about 100 kB of hex JSON before gzip [hypothesis: arithmetic].
- A `live.drop` file is stored as a file reference; on saving a preset Live copies the file into the
  Library depending on "Collect Files on Export" [sourced: local user guide `m4l/live_files`].

### 1.6 Shipping presets next to a device outside a Pack

- **No official recipe.** What exists: the User Library recommendation (§1.1), Packs made with File
  Manager › Manage Project › Create Pack (`.alp` of a whole Project, restored as a folder; "external
  files … are not automatically saved with the Pack") [sourced: Live 12 manual §5.9].
- A developer who shared a folder with a frozen `.amxd` and its `.adv` files found the presets
  unlinked on the other machine; presets copied into a Project by hand "still point to the .amxd in the
  User Library" [user report: C74 forum 2021]. Another developer does not bundle presets at all "for
  fear they will break as soon as the user moves the .amxd" [user report: Ableton forum 2022].
- **The `FileRef` rewrite** [user report: Mattijs Kneppers (works for Ableton according to other
  posters, who also credit him with the production guidelines), C74 forum 2021-08-09]: unpack the `.adv` or `.adg`, in the device's
  `FileRef` set `RelativePath` to just the device's file name, `RelativePathType` to 1, remove `Path` and
  `Type`; "The presets should now load correctly when placed next to the device". His follow-up
  (2025-12-08) adds removing every absolute `<Path Value="/Users…` and `<BrowserContentPath …` line.
  Not Ableton documentation, not tested here. → **[open]**
- **Generating `.adv` from scratch**: the container is plain gzip XML [measured], but the schema is
  undocumented and versioned (`MinorVersion`, `SchemaChangeCount`). Patching Live-saved presets is the
  reported practice; a generator is [hypothesis] and would need a round trip through Live per version.
- **Racks (`.adg`)** reference the device through the same `FileRef` (the rewrite above names both)
  [user report]; no Ableton recommendation for racks as the preset carrier was found.
- **A demo Set** is what the guidelines name besides presets; it references the device by path as
  well.

### 1.7 Max-side alternatives inside the device

- `pattrstorage` in Parameter Mode: its value "is its entire storage state (what is ordinarily saved to
  an external file), rather than the currently recalled slot", so the bank travels in Sets, presets or
  as an Initial Value without a file (`savemode 0`; with an Initial Value file-less use is assumed;
  "Auto-update Parameter Initial Value") [sourced: local user guide `m4l/live_limitations`]. `autopattr`
  cannot register objects with the parameter system [sourced: same page].
- The `preset` object "does not work with Live's preset mechanism, and never will … use parameter-aware
  pattr objects or live.xxx objects" [user report: "zicarell", Ableton forum 2009; by the handle
  Cycling '74's D. Zicarelli, affiliation not shown on the page].
- Snapshots save "the state of all parameter-enabled objects in a patch" and are embedded in the
  patcher [sourced: local user guide `snapshots`]; the page does not say whether they can be recalled
  inside a device running in Live → [open].
- A factory menu fed from data inside the device (what `devices/aliasing/TODO.md` plans for v0.4, "JSON + menu"): a
  forum answer recommends exactly this for presets that must survive any move of the file ("100 %
  working", `umenu` + embedded data) [user report: C74 forum 2021]. The guidelines have no chapter on
  it. Recalling such a preset sets `live.*` parameters from inside the patch, which is the case the
  guidelines warn about for the undo history [sourced: guidelines §Undo History, written for continuous
  control]; what one recall does to Live's undo list is [open].

### 1.8 Consequences for the two devices [hypothesis unless marked]

- Presets belong to one `.amxd` each; two devices need two preset sets whatever the folder layout.
- Fix the release file names and the install location first; every later rename costs all presets and
  Sets made by users [sourced]. This already applies once: Sets made with the 0.3.0-beta.1 files
  `Aliasing.amxd` / `Aliasing B.amxd` will not find a device called `Aliasing A.amxd` or
  `Aliasing Anti.amxd` and need the File Manager [sourced: Live 12 manual §32.3; not tested]. A new file
  name for a changed device is what the guidelines recommend, so this is a note for the changelog, not
  an obstacle.
- Make Live presets from the **frozen release device at its installed place**, not from the unfrozen
  shell in the repo: if Live copies the device on saving a preset (§1.1), the copy of an unfrozen shell
  has no `.gendsp`/`.js` next to it.
- `.adv` files contain absolute paths: scrub them before a commit or a release (`CLAUDE.md`: nothing
  private beyond the username).
- A built-in factory menu is the one variant that cannot lose its link; Live presets are the variant
  users expect. They do not exclude each other.

## 2. Same-named dependency files in two devices

### 2.1 Documented

- Search order: "The folder containing the currently open patch", then its project, the Max 9 folder,
  "The folders in the current search path, in order" [sourced: local user guide `search_path`].
- "Max for Live devices are just projects, and follow the same rules as projects"; "Project-specific
  elements are loaded before any other files on the Max search path"; "Dependencies are always presumed
  to be local. If no local version can be found, the global version will be used" [sourced: local user
  guide `search_path`, `projects`].
- The C API has **one** default path: "The default path is searched before the Max search path. For
  instance, when loading a patcher from a directory outside the search path, the patcher's directory is
  searched for files before the search path" (`path_setdefault`, `path_getdefault(void)`) [sourced: Max
  SDK 8.2.0 file API]. Which folder is "default" when a device looks up a file *after* another device
  has loaded is not stated.
- Frozen: "When a frozen device is opened, the files inside the device are used, even if similarly
  named files reside on your disk in the Max search path" [sourced: local user guide
  `m4l/live_freezing`].
- Unfreezing writes the embedded files to the device's project folder
  (`~/Documents/Max 9/Max for Live Devices/<Device> Project/`), "conflicts are now auto-resolved in
  favor of the Device version", the losing copies go to a Discarded folder [sourced: local user guide
  `projects` §Max for Live Device Projects, `m4l/live_unfreezing`].
- Release notes: Max 9.1.0 "Dependency Cache: removed from saved patches"; 9.0.3 "Search Path: externals
  are prioritized when resolving object names" [sourced]. Our generated shells carry an empty
  `dependency_cache` [measured: `bootstrap_shell.py`, the saved shells].
- No page says how `v8`, `v8ui`, `jspainterfile` or `gen~ @gen` differ from abstractions in this, and no
  page describes two devices in one Set.

### 2.2 Ableton's own rules [sourced: `reference/patch-code-standard.md`]

- "Dependencies are only included in the repository once. If dependencies are used by multiple
  devices, they live in a shared folder."
- "There are no abstractions with the same name as any other commonly used abstraction, because
  dependency caching might replace the abstraction with another."
- "We never store frozen devices"; after an unfreeze "remove everything from the
  `~/Documents/Max 8/Max for Live Devices/` folder to reduce the risk of editing the wrong dependency".
- "Don't include any dependencies in the device projects." This one does not fit our shells: Freeze
  embedded our painters only once they were listed in the project [measured: aliasing t7,
  `.claude/rules/max-patch.md`].

### 2.3 Reports

- "Max only looks up dependencies by filename. Whatever it finds first in any of its search folders is
  used … The way to avoid your abstraction being replaced by another is to never have multiple
  dependencies with the same filename in the Max search path, or even better, on disk. A common culprit
  for duplicate dependencies is unfreezing" [user report: Mattijs Kneppers, C74 forum 2023-07-03].
- "Multiple devices, unfrozen or never frozen, may have different dependencies with the same names …
  If both abstractions are in the Max search path, it is unclear for any of the two devices which
  version of the dependency will be used at which point. Both devices may well end up loading a
  different dependency than the one they started out with" [user report: "Mattijs" writing for
  Showsync, 2020-09-03].
- "search pathes in Max and M4L are the same"; shared files belong in one central place or in each
  device project's folder [user report: C74 forum 2014].
- Stale copies after unfreezing: a device keeps loading an old abstraction or an old `.js` from its
  project folder (2021, 2025, two threads in 2026); the one reply that reads as Cycling '74 staff
  ("Jeremy") asks for reproduction steps and gives no explanation [user report]. The same poster wrote
  in 2015: "Every Max for Live device is actually a Project. When the M4L device is opened/saved, a
  folder (named as the device) is created in ~/Documents/Max 7/Max for Live Devices, and the
  dependencies of unfrozen devices are unpacked into that folder."
- An external is shared across devices: a copied device failed with a wrong-architecture `live.scope~`
  unless the stock LFO had been loaded before it [user report: C74 forum 2023].
- **No report was found** of two *frozen* devices exchanging a same-named abstraction, script or
  `.gendsp` in one Set (searched: C74 forum, Ableton forum, `Ableton/maxdevtools` issues).

### 2.4 What Ableton ships [measured]

290 frozen `.amxd` under Live's App-Resources and the Factory Packs embed 964 file names; 299 names
occur in more than one device, **62 of them with differing content** (26 `.maxpat`, 11 `.svg`, 9 `.mxo`,
8 `.js`, 2 `.gendsp`, 2 `.genexpr`, …). Within one pack ("Inspired by Nature"): `gui_main.maxpat` in 7
devices with 7 contents (84 to 221 kB), `emitter.gendsp` in 5 devices with 3 contents, `patchSizing.js`
in 4 devices with 4 contents; "MIDI Tools by Philip Meyer": `pdm.scale.js` in 5 devices with 2 contents.
(The count of 62 compares hashes; some pairs have the same size and may differ trivially. The examples
named here differ in size.) These devices are meant to be used side by side, so Ableton relies on a frozen device reading its own
embedded copy [hypothesis: inferred from shipped content, not from a test].

### 2.5 Answer

| Case | Documented | Reported | Unverified |
|---|---|---|---|
| (b) two frozen devices, same file name, different content | each uses "the files inside the device" | nothing against it; Ableton ships it (§2.4) | no explicit statement or test for two devices in one Set; externals (`.mxo`) are one class per Max process and outside this |
| (a) two unfrozen devices in two folders, each with its own file | own folder and project first | if both copies are reachable by search path, the first found wins and devices can swap files | the common case *without* either folder in the search path; lookups after load (script reload after a file change, a `jspainterfile` set later); `v8` `require` |
| a user unfreezes both frozen devices | copies land in two project folders under `Max for Live Devices` | this is the usual source of duplicates | whether those folders then feed the other device |

Test that would settle (a) and (b): two probe devices in two folders, each with `probe.js` (posts its
own text), `probe.gendsp` (outputs its own constant) and one painter of the same name; load A then B and
B then A in one Set, unfrozen and frozen, and read the Max console and the two outputs. → **[open]**

### 2.6 Consequences for the folder decision [hypothesis unless marked]

- Released, frozen devices may share file names; documentation and Ableton's practice agree.
- For development, **one copy per file name on disk** is what Ableton's standard asks for: the current
  single folder gives that for every runtime file. Two folders with same-named files that differ
  recreate the reported hazard; with two folders, either the shared files stay in one shared place, or
  every file that differs gets a device-specific name.
- Copies exist today under `build/aliasing/smoke/**` (same names as the runtime files) [measured]; they
  are outside any search path unless a test patch is opened from there.
- A project folder `Aliasing Project` exists under `~/Documents/Max 9/Max for Live Devices/` [measured:
  top-level listing only, 2026-11-29; contents not read]. If it holds copies of the runtime files from
  an unfreeze or a freeze test, it is the stale-copy case of §2.3. → user to check and clear.

## 3. Stepped dials that cannot be set exactly

### 3.1 Documented

- Steps: "The number of discrete steps between the minimum and maximum values … Values are inclusive,
  so steps `4` with a range `10 40` will have the possible values `10`, `20`, `30`, and `40`" [sourced:
  local user guide `parameter_mode`; same in `m4l-ref/parameters.maxref.xml`]. Our declarations follow
  it: 97 for −48 … 48, 195 for −64 … 130, 2001 for −1 … 1 in 0.001 [code: `int_param()`, `valueof()`;
  read back from the saved shells].
- Mouse: "Click and drag in the dial to change the value. Hold down the Shift key for more precise
  mouse control" [sourced: `live.dial.maxref.xml`, identical in Max 9.2.1 and Live's bundled 9.1.5; the
  Max 7 page named Command/Control, read as a search excerpt only].
- Reset: "For Live UI objects, you can also double-click on the object to restore its initial value"
  [sourced: local user guide `parameter_mode`]; `live.dial @triangle 1`: a click on the triangle
  restores it; `live.numbox`: a double-click "in the triangle region" [sourced: refpages].
- Neither `live.dial` nor `live.numbox` has an attribute for drag sensitivity or a mouse mode
  [measured: attribute lists of both refpages].
- "When using `@jspainterfile`, all of the underlying logic of the object is still handled in native Max
  C code. Your JavaScript drawing function changes how the object appears, but nothing else" [sourced:
  local user guide `custom_ui_objects`]. The same page: objects with a text field "will have some
  issues" under a painter, which is why the attribute is hidden for number boxes; whether `live.numbox`
  counts as one is not stated (our matrix cells are painted `live.numbox`es).
- `@active 0`: "the mouse action does not cause output" [sourced: `live.dial.maxref.xml`].
- Live's own controls: up/down arrows decrement/increment, Shift + arrows "in Octaves or Fine
  Adjustments", Shift = "Finer Resolution When Dragging", Delete = "Return to Default", 0 … 9 = "Type In
  Value" [sourced: Live 12 manual §42.6; Live 11 lists the same modifier]. The manual does not say which
  of these reach a Max device's controls.
- Release notes: Max 8.0.8 "live.* UI objects: improve how different mouse drag speeds changes values"
  (so the increment depends on drag speed); 8.6.0 "Max for Live: Keyboard input changes parameter value
  during modulation"; 9.0.5 "live.* UI objects: cannot be changed while being remote controlled". No
  entry about Steps or the drag of `live.dial` / `live.numbox` in the notes of 8.6.0 to 9.2.1 [sourced:
  26 release pages scanned by keyword].
- **Not documented anywhere found:** pixels per full range, what Shift divides by, how Steps enters the
  drag, the arrow-key increment, typed entry on a `live.dial`.

### 3.2 Reports [user report throughout; Cycling '74 forum]

| Year | Control | Observation |
|---|---|---|
| 2010 | `live.slider`/`live.numbox`, Int 0 … 10 | "almost uncontrollable", better with the fine modifier or the arrow keys; setting Steps to the number of values "seems to help"; Emmanuel Jourdan (answering as Cycling '74): "In the next incremental, it will behave better with small ranges" |
| 2009 | `live.dial`, 0 … 127 | "live.dial always outputs +1 or -1 when used with the mouse" |
| 2012 | `live.dial` | after a click it has focus: "if you click the up or down arrows, or type numbers, those values change the live.dial object" |
| 2020 | `live.numbox`, −36 … 36 in 0.1 (721 steps) | "the 'normal' drag ends up incrementing by ~.60"; "If I shift-click-drag … I get the .10 increment … Using the up/down keys also seems to get the .10 increment"; advice: split into Semitones and Fine |
| 2020 | `live.dial`/`live.numbox`, 0 … 100 % | "you get odd or even numbers, ie 0% then 2% and then 4%"; "I didn't find that the steps fix the situation" |
| 2019/2024 | `live.numbox`, Enum with 642 items | not every value reachable even with the modifier; reply: "128 steps is maximum resolution for mouse control" |
| 2026 | `live.numbox`, 0 … 200 | Steps 0: "I can only land on odd numbers"; Steps 201: "only … even numbers"; Steps 402: every integer. Reply: "a normal change would move the value two by two, but a precision change [Shift] would allow for actual 1 by 1 steps … there is a maximum number of steps you can have for a normal change" |
| 2018 | `live.dial`/`numbox`/`slider` in Live | after fast changes the output differs from the display by ±1, worse at large audio buffers; support: "a known bug with no workarounds" |

Read together: a plain drag covers the range in a limited number of positions (0.6 of 72 is about 120;
"128"), so a control with more values moves by several steps per position, and a control that moves in
twos stays on the parity it started from. Our own t3 saw "2-st jumps" on Pitch before Steps was set
(`testlog/aliasing/2026-11-25.md`), and the complaint did not go away with Steps = number of values:
both match the 2020 and 2026 reports. The reports do not agree on where the cap lies (the 2020 report
has twos at 101 values, the 2009 one single steps at 128), and no vendor statement exists → the
mechanism is **[open]**.

### 3.3 What Ableton's devices declare [measured]

Main patchers of the `.amxd` files in Live's App-Resources and the Factory Packs, Int-type `live.dial` /
`live.numbox` / `live.slider`: 431 parameters, of which **382 have no Steps at all** (47 of them with
more than 128 values), 41 have Steps equal to the number of values, 6 more (Max SpectralHarm TranspL/R
−24 … 24 with 51), 2 fewer. No device uses a doubled step count. `M4L.dl.12.Transposer` and
`M4L.dl.13.Harmonizer` declare −24 … 24 as **Float** with semitone unit style and 49 steps. (Wide
transposition on `live.numbox`: established before, see the task background.)

### 3.4 Candidate causes, ranked by support

1. **Plain drag skips steps; values of the other parity are out of reach** [user report ×5, own t3;
   mechanism open]. Fits "still not fixed" and "cannot get back to zero" (a value reached by another
   gesture, automation or a preset can lie between the positions a plain drag visits). Fine (2001
   steps) would then move by roughly 0.016 st per position and miss 0.000 unless the drag starts there.
2. **The dial is inactive**: the page script sets `active 0` on Transpose while both pointers are in
   Sync [code: `aliasing_pages.ts`, `pages_model.ts`]; an inactive dial ignores the mouse [sourced].
   Specific to Transpose, trivially checked.
3. **The parameter is under remote control** (macro, MIDI or key mapping): cannot be changed by hand
   [sourced: Max 9.0.5 notes]. Only if something is mapped.
4. **Display and output disagree after fast changes** at a large audio buffer [user report 2018, "known
   bug"]. Our painter draws its own number from `box.getvalueof()` [code: `paint_max.ts`], so it shows
   the object's value, not the output.
5. **Steps count wrong for the range**: excluded, the counts follow the documented inclusive rule
   [sourced, code].
6. **The painter changes mouse handling**: excluded by the documentation [sourced].

### 3.5 Telling them apart in Live (user)

1. Transpose with at least one pointer in Hz (dial not grey), nothing mapped: **double-click** it (should
   read 0), then drag slowly upward and read the values: 1, 2, 3 or 2, 4, 6? Then the same with **Shift**
   held.
2. With the dial clicked: press **↑** once, then type a number (e.g. `-7`, Enter). If these give single
   steps and exact values, cause 1 stands and the parameter itself is fine. From the odd value, a plain
   drag that only reaches odd values confirms the parity explanation.
3. The same gestures on a stock Int semitone dial without a painter, e.g. TranspL of
   `Max SpectralHarm.amxd` (bundled Max, `…/packages/Max for Live/patchers/Max Audio Effect/Max
   SpectralHarm/`, −24 … 24). Same behaviour → a property of `live.dial`, no declaration of ours will
   change it; different → compare declarations.

### 3.6 Remedies per cause

| Cause | Remedy | Marker |
|---|---|---|
| 1 | Nothing to repair in the declaration. Tell users the exact gestures (Shift-drag, arrows, typing, double-click = default) in the README and the info texts | [user report] for the gestures in Live; confirm with 3.5 |
| 1 | Fewer values per control: split wide pitch ranges (Octave + Semitone + Fine), the advice given in the 2020 thread | [user report] |
| 1 | `live.numbox` for pitch values, as Ableton does for wide transposition: typed entry is the natural gesture there. The drag reports above are about `live.numbox` too, so this helps through typing, not through dragging; a painter on a number box collides with its text field | [measured] for Ableton's choice; [sourced] for the painter caveat; typed entry under our painter [open] |
| 1 | Steps = 2 × values − 1 (a half-step grid, so that a two-step move is one value); worked once for 0 … 200 with 402 | [user report ×1]; no Ableton device does it [measured]; probe before use |
| 1 | Float type + Int/semitone unit style + Steps = number of values (Ableton's Transposer). Documented only as the way past 256 values; whether Float drags differently from Int is unknown; the DSP must then round | [sourced] for the pattern, [open] for the effect |
| 2 | no change, or do not grey Transpose | [code] |
| 3 | unmap | [sourced] |
| 4 | smaller audio buffer; nothing to change in the device | [user report] |

One probe device would settle the declaration question offline-cheaply: five controls for −48 … 48
(Int/97, Int/no Steps, Int/193, Float + semitone unit/97, `live.numbox` Int/97), each wired to a number
box, without painters; the user drags each slowly and with Shift. → done, §3.7.

### 3.7 Measured: the step probe (2026-11-29) [measured: `testlog/aliasing/2026-11-29.md`, t11 point 4]

Ten declarations side by side (`devices/aliasing/test/probe-steps/make_stepprobe.py`), dragged by the user
in Live 12.4.16, slowly, fast back and forth, and with Shift:

| | declaration | plain drag | zero point |
|---|---|---|---|
| A | `live.dial` Int −48 … 48, 97 steps, painter | 2-steps; parity shifts after fast moves | until the parity shifts, then double-click only |
| B, C, D | as A without painter / Int no steps / Float 97 steps | as A | as A |
| E | `live.dial` Float −48 … 48, 193 steps | 1-steps | sometimes lost after fast moves |
| F | `live.dial` Float −100 … 100, 201 steps | 2 %-steps, parity shifts | sometimes |
| G | `live.dial` Float −100 … 100, no steps | odd fractional values | sometimes |
| H | `live.dial` Float −64 … 63, 128 steps | **1-steps** | **always** |
| I, J | `live.numbox` Int 97 / Float 201 steps | 2-steps, parity shifts | sometimes |

Shift-drag gave clean one-value steps on all ten. Only the painted dial (A) is drawn as bipolar.

- Cause 1 of §3.4 holds; the painter (A = B), Int vs Float (B = D), Steps vs none (B = C) and dial vs
  number box (I, J) do not change it. The 2 × values − 1 remedy (E) gives single steps but keeps a hidden
  half-step remainder, so 0 can still be missed.
- [hypothesis] A drag moves an unquantised value at a fixed resolution and snaps it to the step grid
  afterwards; with exactly 128 values per range (Live's 7-bit control resolution) one drag position is
  one value, so no remainder builds up.
- Remedies that remain: ranges of exactly 128 values for a stepped control whose centre matters
  (−64 … 63); otherwise the gestures (Shift, double-click = default). The workbench chose the gestures
  for now (`devices/aliasing/docs/v0.4-design.md`, D59).

## Open points

| # | Check | Who |
|---|---|---|
| O1 | ~~Dial gestures 3.5 (1–3) in Live 12.4.16; then the probe of §3.6 if cause 1 holds~~ done: §3.7 | user |
| O2 | Preset with a drawn table: save, load into a fresh instance, table restored? (dict in a Blob, §1.5) | user |
| O3 | Does Live 12.4 copy an `.amxd` from outside the User Library when a preset is saved, and which `RelativePathType` does the preset get? | user saves, Claude reads the `.adv` |
| O4 | Kneppers' `FileRef` rewrite: does a preset with `RelativePathType` 1 + bare file name load next to the frozen device from any folder, on Live 12.4? | Claude patches, user loads |
| O5 | Two-folder probe of §2.5: unfrozen and frozen, both load orders | Claude builds, user loads |
| O6 | Preset or Set against a device version with a removed/added parameter or a changed range | user |
| O7 | ~~`~/Documents/Max 9/Max for Live Devices/Aliasing Project`: stale copies of runtime files?~~ It was empty; removed on the user's request (2026-11-29) | user |
| O8 | Undo entries produced by one recall of an internal (menu) preset | user |

## Sources

Read 2026-11-29. Web pages were fetched as HTML and reduced to text locally unless noted.

**Local (Max 9.2.1, `/Applications/Max.app/Contents/Resources/C74/docs/`)**
- `userguide/content/m4l/{live_presets,live_freezing,live_unfreezing,live_resolveconflicts,live_sharing,live_files,live_pattr,live_parameters,live_limitations}.json`
- `userguide/content/{parameter_mode,search_path,projects,snapshots,presets_and_interpolation,pattr,custom_ui_objects}.json`
- `refpages/m4l-ref/{live.dial,live.numbox,live.slider,parameters}.maxref.xml`; the same `live.dial` and
  `live.numbox` pages in Live's bundled Max 9.1.5
- `reference/m4l-production-guidelines.md`, `reference/patch-code-standard.md` (Ableton `maxdevtools`,
  <https://github.com/Ableton/maxdevtools>)
- Files inspected read-only: Live 12.4.16 `App-Resources` (incl. the bundled Max's "Max for Live"
  package) and the installed Factory Packs: 1 768 `.adv` of Max devices, 290 frozen and 45 unfrozen
  `.amxd`; `devices/aliasing/*.amxd`, `scripts/bootstrap_shell.py`, `js/src/*.ts`; the Max logs (no
  duplicate-file warnings in them)

**Ableton**
- Live 12 manual: <https://www.ableton.com/en/live-manual/12/max-for-live/> (§32.2, 32.3, 32.5),
  <https://www.ableton.com/en/live-manual/12/working-with-instruments-and-effects/> (§23.2.3–23.2.6),
  <https://www.ableton.com/en/live-manual/12/managing-files-and-sets/> (§5.5.2, 5.6, 5.7, 5.9),
  <https://www.ableton.com/en/live-manual/12/live-keyboard-shortcuts/> (§42.6)
- Live 11 manual: <https://www.ableton.com/en/live-manual/11/max-for-live/> (§27.2),
  <https://www.ableton.com/en/live-manual/11/live-keyboard-shortcuts/> (§36.5)
- Help centre, through its JSON API (`help.ableton.com/api/v2/help_center/en-us/articles/<id>.json`):
  "Saving Max for Live devices in Templates"
  <https://help.ableton.com/hc/en-us/articles/6195586576146>, "The User Library"
  <https://help.ableton.com/hc/en-us/articles/209774085>, "Max for Live devices stop working after
  Collect All and Save" <https://help.ableton.com/hc/en-us/articles/209069749> (summary only),
  "Managing content in Places" <https://help.ableton.com/hc/en-us/articles/209070649>, "New Keyboard
  Shortcuts in Live 12" <https://help.ableton.com/hc/en-us/articles/12840878679452>, "Supporting older
  Live versions with your Max for Live device" <https://help.ableton.com/hc/en-us/articles/4406321223186>
- Live 12 release notes <https://www.ableton.com/en/release-notes/live-12/> (searched for the fine-adjust
  modifier; nothing on Max device controls)
- Forum "Preset saving, MfL device copying" (2009–2022)
  <https://forum.ableton.com/viewtopic.php?p=980378>
- `Ableton/maxdevtools` issues, searched through the public GitHub API for steps, preset, dial, freeze:
  nothing on these topics

**Cycling '74**
- Max SDK 8.2.0, file API: <https://sdk.cdn.cycling74.com/max-sdk-8.2.0/group__files.html>
- Legacy guide "Live Presets and the Live Library":
  <https://docs.cycling74.com/legacy/max8/vignettes/live_advancedpresets> (same text as the local page)
- Release notes `https://cycling74.com/releases/max/<version>` for 8.0.8, 8.6.0–8.6.5, 9.0.0–9.0.10,
  9.1.0–9.1.5, 9.2.0, 9.2.1
- Forum, presets: <https://cycling74.com/forums/embedding-adv-presets-with-a-max-for-live-amxd-or-how-to-send-device-to-someone-else-with-presets>
- Forum, dependencies:
  <https://cycling74.com/forums/bpatcher-keeps-creating-duplicate-files-and-using-old-version>,
  <https://cycling74.com/forums/where-to-best-put-your-m4l-files-dependencies>,
  <https://cycling74.com/forums/m4l-warning-you-have-multiple-files-in-your-search-path-with-the-name>,
  <https://cycling74.com/forums/how-to-force-the-use-of-the-correct-abstraction-after-unfreezing-a-device>,
  <https://cycling74.com/forums/max-for-live-device-discarding-new-js-file-with-old-js-file>,
  <https://cycling74.com/forums/m4l-bpatcher-keeps-pointing-to-the-wrong-file>,
  <https://cycling74.com/forums/max-for-live-freezing-filepaths-and-unclear-behavior>,
  <https://cycling74.com/forums/issues-creating-copy-of-existing-m4l-devices>,
  <https://cycling74.com/forums/js-file-included-in-amxd-but-not-found>,
  <https://cycling74.com/forums/best-practice-for-js-file-organization-in-max-for-live-devices>
- Forum, steps and mouse: <https://cycling74.com/forums/livenumbox-steps-attribute> (2026),
  <https://cycling74.com/forums/livenumbox-steps-rounding-error> (2025),
  <https://cycling74.com/forums/live-numbox-and-steps> (2020),
  <https://cycling74.com/forums/live-numbox-bug-it-doesn't-send-the-value-it-displays> (2018–2020),
  <https://cycling74.com/forums/problem-with-live·dial-live·numbox-and-live·slider> (2018–2023),
  <https://cycling74.com/forums/live-numbox-resolution-for-mouse-control> (2019/2024),
  <https://cycling74.com/forums/live-slider-or-numbox-in-int-mode> (2010),
  <https://cycling74.com/forums/low-accuracy-of-dial-object-movement> (2009),
  <https://cycling74.com/forums/remove-focus-from-live-dial> (2012),
  <https://cycling74.com/forums/simulating-the-shift-drag-function-of-livedial> (2025),
  <https://cycling74.com/forums/how-to-increase-float-dial-every-0-001> (2023),
  <https://cycling74.com/forums/detecting-key-return-press-in-numbox> (2020)

**Not reached or not found**
- `https://cycling74.github.io/max-sdk/group__files.html` returned a stub; the 8.2.0 copy on
  `sdk.cdn.cycling74.com` was used instead.
- The Max 7 `live.dial` refpage (Command/Control as the fine modifier) is known from a search excerpt
  only.
- No vendor page on the drag arithmetic of `live.*` objects, on typed entry into a `live.dial`, on
  shipping `.adv` files outside a Pack, on the `.adv` schema, or on two frozen devices with same-named
  files in one Set.
- Third-party vendors' install instructions for presets were searched for and not found in a citable
  form.
