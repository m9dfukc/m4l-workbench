# Live 12's scale and a Max for Live device: title-bar toggle, reading and following the scale (2026-12-05)

Question: can a Max for Live device take part in Live 12's scale awareness the way Live's own devices do, i.e. show
a "Use Current Scale" toggle or the current scale in the device title bar? How does a device read and follow Live's
scale and root? Context: Riffle already reads `root_note` and `scale_intervals` from `live_set`
(`devices/riffle/js/src/riffle_main.ts:111-128`, LiveAPI callbacks), Stringline does the same with `live.observer`
(`devices/stringline/scripts/bootstrap_shell.py:331-347`). Neither observes `scale_mode`.

Evidence markers as in `AGENTS.md`. `[measured: …]` here means a read-only byte/JSON read of a shipped file (no Max, no
Live was run). Nothing was tested in Live; every `[open]` is listed in §6.

## 0. Short answer

- **(a) No.** The title-bar "Use Current Scale" toggle belongs to Live's native devices (Arpeggiator, Chord, Pitch,
  Random, Scale since 12.0; Meld, Resonators, Spectral Resonator since 12.2). No Max object, attribute, patcher setting
  or LOM property puts a toggle or a scale readout into a Max device's title bar, up to Max 9.2.1 and Live 12.4.25b3
  (2026-12-03). The only title-bar text a device has is its name. Ableton's own Max devices, and Cycling '74's snippet,
  put a parameter `live.text` on the face instead: scale icon, `annotation_name` "Use Current Scale", the purple
  scale-awareness colour, 15 × 15 px in the top row of the face.
- **(b)** There is no title-bar mechanism in 9.1.5 either. Everything the face approach needs ships with the bundled
  9.1.5: the snippet, the `scale.svg` icon and the `live_scale_awareness` theme colour.
- **(c)** Song: `root_note` int 0–11 get/set/observe, `scale_name` string get/set/observe, `scale_intervals` list
  get/observe, `scale_mode` bool get/set/observe (Live ≥ 12.0.5). Since **Live 12.4.15** Clip has the same four
  properties. The Cycling '74 LOM reference does not list them yet; it refers to Live 12.4.5.
- **(d)** Observers fire on every change. The Live API runs in Live's main thread and its messages are deferred, so
  the new scale arrives on Max's low-priority queue, after some delay and not aligned to the beat. A step that is
  already scheduled can still play in the old scale. Nothing may change the Live Set from inside a notification.
- **(e)** The Song properties show the Control Bar's "current scale". That is the selected clip's scale, and it also
  follows clips as they are played. Native scale-aware devices follow the scale of the clip on **their own track**
  (MIDI clips, audio clips, Drum Rack tracks). A device that reads `live_set` therefore follows whatever clip the user
  last clicked, which can be on another track. With Live ≥ 12.4.15 a device can observe the playing clip of its own
  track instead.

Consequence for our devices: the face keeps its scale readout. It cannot move to the title bar. The choice left
open is whether the readout stays display-only or gets a "use Live's scale" toggle next to it on the face.

## 1. The title bar: native devices only

| Claim | Evidence |
|---|---|
| Live 12.0 added "a Use Current Scale toggle to the device's title bar" to Arpeggiator, Chord, Pitch and Random; the Scale device follows "the clip's Root Note and Scale Name settings". 12.0 summary: "The built-in MIDI effects Arpeggiator, Chord, Pitch, Random, and Scale have new Use Current Scale toggles in their device title bars." | [sourced: https://www.ableton.com/en/release-notes/live-12/ (12.0); same text in https://www.ableton.com/en/release-notes/live-12-beta/ under 12.0b19] |
| 12.2: Meld's Chord oscillator, Resonators and Spectral Resonator gained the toggle "in the device title bar" | [sourced: same pages, 12.2 / 12.2b9] |
| Manual: "All MIDI effects with pitch controls support scale awareness." / "When the Use Current Scale toggle in the device title bar is enabled, any pitch-related controls can be adjusted in scale degrees instead of semitones." | [sourced: https://www.ableton.com/en/live-manual/12/live-midi-effect-reference/] |
| None of the Live 12 release notes (12.0 to 12.4.16) or beta notes (up to 12.4.25b3, 2026-12-03) mentions a scale toggle or scale display for Max devices. The Max-device title-bar items are about other things: "Edit in Max" in the title-bar context menu (12.2), the Max for Live icon on uneditable devices, Developer Mode's Edit button. | [sourced: both release-note pages above, beta page searched in full as text; https://www.ableton.com/en/live-manual/12/max-for-live/] |
| LOM `Device`: the only title-bar property is `name`, "This is the string shown in the title bar of the device". Nothing about scale. | [sourced: https://docs.cycling74.com/apiref/lom/device/] |
| Max 9.2.1 refpages (`m4l-ref/*.maxref.xml`): no object or attribute about scale awareness or the title bar. `live.thisdevice` has `bang`, `getstate`, `setwidth` and the attribute `openinpresentation`, nothing else. No `live.scale*` object exists. | [sourced: local `/Applications/Max.app/Contents/Resources/C74/docs/refpages/m4l-ref/`, grep for scale/title bar; `live.thisdevice.maxref.xml`] |
| Max release notes 8.6.0, 9.1.0, 9.2.0: nothing on scale awareness. 8.6.0 only says "many of the new Max for Live features require Live 12". | [sourced: https://cycling74.com/releases/max/8.6.0, …/9.1.0, …/9.2.0] |
| Ableton's M4L Production Guidelines do not mention scale. | [sourced: https://github.com/Ableton/maxdevtools/blob/main/m4l-production-guidelines/m4l-production-guidelines.md] |
| In Live's binary the follow-scale machinery is native code: `AMayFollowScaleMixin`, `AIsFollowingScaleMediator::EnableFollowingScaleFromDevice`, per-device `UseScale` models (Meld, Transmute, Auto Shift), the Set key `UseCurrentScale`. No string links it to `MxDevice`. | [measured: `strings` of `/Applications/Ableton Live 12 Suite.app/Contents/MacOS/Live`, 12.4.16]. Reading absence from strings is weak evidence: [hypothesis] |
| A device cannot ship its own title-bar or Info View text either | [measured: our note `live-info-view-device-text-2026-11-26.md`] |

## 2. What Ableton and Cycling '74 ship instead: a toggle on the face

- **Cycling '74 snippet `Notes.ScaleAware`** (Max for Live package, Live API Snippets; saved with Max 8.6.2; the file
  is byte-identical in Max 9.2.1 and in Live's bundled 9.1.5, SHA-256 prefix `9fbc26c3a8464448`) [measured]:
  - A `live.text` parameter: longname/shortname `Scale`, enum `Off`/`On`, `annotation_name` "Use Current Scale",
    `annotation` "When enabled, the device folllows the current scale." (sic), `usepicture 1`, `pictures`
    `scale.svg` (from `C74:/media/max/picts/m4l-picts`), `remapsvgcolors 1`, `lcdcolor` [0.75 0.56 1.0],
    presentation 16 × 15 px.
  - Logic `p Scales`: `loadmess path live_set` → `live.path` → `live.observer` with `property scale_intervals`, then
    notes are mapped onto the scale. The snippet does **not** observe `root_note`.
  - File: `/Applications/Max.app/Contents/Resources/C74/packages/Max for Live/clippings/Live API Snippets/Notes.ScaleAware.maxpat`.
- **Step Arp** (Sequencers pack, saved with Max 9.0.7): the same `live.text` (embedded icon `scaleaware.svg`,
  `lcdcolor` [0.745 0.596 1.0], `usesvgviewbox 1`) at presentation [483, 5, 15, 15], the top-right corner of the face;
  its `p Scales` is a copy of the snippet (only `scale_intervals`) [measured:
  `~/Music/Ableton/Factory Packs/Sequencers/Step Arp/Ableton Folder Info/Step Arp.amxd`].
- **SQ Sequencer** (same pack): the toggle sits at [143, 3, 15, 15] next to a `live.comment` "Scale" heading. Two pairs
  of `live.menu` share the same rect: the device's own `Root`/`SQScale` and `FollowRoot`/`FollowScales` (annotation
  "Follows the current scale when the current scale toggle is set to 'On'"). `p ScriptShow` + `thispatcher` swaps
  them. `p ScaleApiLink` observes `root_note` and `scale_name` (plus `scale_intervals` elsewhere) and writes back
  `set root_note $1` / `set scale_name $1` through `live.object` [measured:
  `…/Sequencers/SQ Sequencer/Ableton Folder Info/SQ Sequencer.amxd`]. When the toggle is on, the face shows Live's
  scale and lets the user edit it [code: read from the JSON, behaviour not run].
- **MIDI Tools** take the scale from the context dictionary of `live.miditool.in`, not from `live_set`:
  `scale: {scale_mode, root_note, scale_intervals, scale_name}` [measured: `MIDI Tools by Philip Meyer/…/Stages.amxd`;
  sourced: local `docs/userguide/content/m4l/live_miditools.json`, "grid interval, selection time and selected
  scale"]. `scale_name` was added in 12.0.5 and "will default to 'Chromatic'" with no active scale [sourced: release
  notes 12.0.5]. This applies only to MIDI Tool devices.
- **Colour:** `live_scale_awareness` ("Scale Awareness", oncolor 0.745 0.596 1.0) is in `maxcolors.json` of both Max
  9.2.1 and Live's bundled 9.1.5 and in the Live themes. The `live.colors` help says: "scale_awareness: The color of
  Live's Scale Awareness toggle." [measured: `…/C74/interfaces/maxcolors.json`, `…/themes/live-dark.maxtheme`,
  `help/m4l/live.colors.maxhelp`]. Added to Live in 12.1.5 ("Max for Live Colors: added 'scale_awareness'")
  [sourced: release notes]. The pack devices set the colour as a fixed value (`expression ""`). Binding it with
  `themecolor.live_scale_awareness` should follow the Live theme [hypothesis, check S6].
- Search scope: 225 `.amxd` in `~/Music/Ableton/Factory Packs`, 110 in Live's app bundle. Only the devices above read
  Live's scale. The 22 built-in Max devices in Live's bundle (Note Echo, MIDI Tools, DS …) are encrypted (`ciph`
  chunk) and could not be read [measured].

## 3. LOM properties to read and observe

| Object.property | Type | Access | Since | Description (quoted) |
|---|---|---|---|---|
| `live_set root_note` | int | get set observe | get/set already in Live 9.7.3 ("used for control surfaces"); observe in the current docs | "The root note of the scale currently selected in Live." 0 = C … 11 = B |
| `live_set scale_name` | unicode | get set observe | as above | "The name of the scale selected in Live, as displayed in the Current Scale Name chooser." |
| `live_set scale_intervals` | list | get observe | not in 9.7.3; exact version not found (Live 12.x) | "A list of integers representing the intervals in Live's current scale (see scale_name and scale_mode)." |
| `live_set scale_mode` | bool | get set observe | Live 12.0.5 (bundled Max 8.6.2) | "Access to the Scale Mode setting in Live." |
| `live_set tuning_system` | TuningSystem (child) | get observe | Live 12 | "Live's currently active tuning system." |
| Clip `root_note`, `scale_name`, `scale_mode`, `scale_intervals` | not in the C74 docs yet | [open S4] | Live 12.4.15 (12.4.15b1, 2026-09-02) | Live's own docstrings: "Set and access the root (i.e. key) of the Clip's scale." / "Access to the Scale Mode setting of the Clip." / "Reports the Clip scale's intervals as a list of integers, starting with the root" |

Sources: [sourced: https://docs.cycling74.com/apiref/lom/song/ (the page says it refers to Live 12.4.5, see
https://docs.cycling74.com/apiref/lom/); https://docs.cycling74.com/legacy/max7/vignettes/live_object_model (Live 9.7.3:
`root_note`/`scale_name` "get, set", no `scale_intervals`, no `scale_mode`); release notes 12.0.5 ("added a new
get/set/observe Song.scale_mode property that gives access to the Scale Mode toggle in Live") and 12.4.15 ("The
following Clip properties are now available in the Max for Live API: root_note, scale_name, scale_mode,
scale_intervals")]. Clip docstrings: [measured: `strings` of the Live 12.4.16 binary]. Song `scale_name` takes the
names Major … Messiaen 7; unknown names load as Major since 12.2 [sourced: release notes 12.2].

- An unofficial thread from March 2024 says the on/off state "cannot be reached from the API". 12.0.5 (June 2024)
  added `scale_mode`, so that thread is out of date [sourced, unofficial:
  https://forum.ableton.com/viewtopic.php?p=1822421].
- Versions that matter for our releases: the LOM lives in Live, not in Max. Stock Live 12.4.15 and later bundle Max
  9.1.5 [sourced: beta notes 12.4.5b10 "Updated Max 9.1.5 to 3db35fa"; measured: bundled
  `Max.app/Contents/Info.plist` = 9.1.5 (3db35fa476d)]. Song `scale_mode` therefore needs Live ≥ 12.0.5, and the Clip
  properties need Live ≥ 12.4.15. Bundled Max 9.1.5 limits neither.

## 4. Changing the scale while playing

- `live.observer` sends the value "on each change of the property ('notification') as well as in response to bang
  messages". The Live API "runs in the main thread in Live, and all messages to and from the API are automatically
  deferred". "It is not possible to modify the live set from a notification". The overview gives the error text
  'Changes cannot be triggered by notifications' and suggests `deferlow` before any write [sourced: local
  `refpages/m4l-ref/live.observer.maxref.xml`, `live.object.maxref.xml`, `docs/userguide/content/m4l/live_api_overview.json`].
  LiveAPI callbacks in `v8` follow the same rule [hypothesis].
- So a scale change reaches the device in Max's low-priority queue, after the UI thread has handled it. A sequencer
  should keep the scale in a variable that each step reads. A note already in flight keeps the old scale. The delay
  is probably tens of milliseconds, depending on UI load [hypothesis, measure in S1].
- `scale_intervals` comes as a whole list, starting with 0 (relative to the root) [sourced: Song page]. Root and
  intervals are separate properties, so their notifications can arrive one after the other. For a moment the device
  can hold the new root with the old intervals, or the reverse [hypothesis]. Riffle applies each one at once
  (`rootNote()` and `scaleSteps()` each call `changed()`) [code: `riffle_main.ts:129-140`].
- Things that change the Song scale besides the Control Bar:
  - Selecting a clip. The Control Bar "reflects the scale settings of the currently selected clip" [sourced:
    https://www.ableton.com/en/live-manual/12/live-concepts/ §3.1]. A user reports that `scale_intervals` changes
    with the selected clip, playing or not [sourced, unofficial:
    https://cycling74.com/forums/accessing-clip-key-and-scale-via-live-object-model].
  - Launching a clip with another scale. "The Scale Mode controls will also reflect any changes when clips with
    different scales are played" [sourced: release notes 12.0].
  - Users report the scale falling back to C Major after Stop (Live 12.0, 2024). This was not confirmed and has no
    staff answer [sourced, unofficial: https://forum.ableton.com/viewtopic.php?p=1822723] [open S3].

## 5. Clip scale against Set scale (relevant to a MIDI effect)

- In Live 12 the scale is a **clip** setting: "Root Note and Scale Name choosers allow setting a root note and scale
  for the selected clip(s)"; "Scale settings apply to a selected clip or, if no clip is selected, to any subsequently
  created clips" [sourced: https://www.ableton.com/en/live-manual/12/editing-midi/ §10.6; live-concepts §3.13]. An
  unofficial forum voice puts it this way: "there's no such thing as a global scale at the 'set' level"
  [forum.ableton.com p=1822421].
- Native devices with Use Current Scale follow the clip on their own track: "the clip's current scale will be
  applied" (12.0). Arpeggiator follows "if a clip has an active scale … otherwise … its own Root Note and Scale
  choosers" (12.0b notes). 12.1 fixed "devices would not be initialised with a correct scale when no clip was playing
  on a track". Audio clips can carry a scale that "is forwarded to scale aware devices on the device chain" (12.1).
  Drum Rack tracks can have a scale (12.1) [sourced: release notes]. When a tuning system is loaded, the Scale Mode
  choosers disappear and scale-aware devices "have their Use Current Scale toggle disabled" [sourced:
  https://www.ableton.com/en/live-manual/12/using-tuning-systems/]. 12.1 partly widened this: 12-note tuning systems
  now work with the built-in scales.
- **Consequence:** a Max device that follows `live_set` follows the Control Bar, i.e. the last clip the user selected
  or launched anywhere in the Set. In a Set with clips in two keys, it can disagree with a native Arpeggiator on the
  same track [hypothesis, S3].
- **Per-track following (Live ≥ 12.4.15):** `this_device` → `canonical_parent` (a Track, or a Chain inside a Rack,
  then walk up) → observe `playing_slot_index` (int, get/observe; −1/−2 = no Session clip) → `clip_slots N clip` →
  observe the four Clip scale properties. Fall back to `live_set` when no Session clip is playing [sourced for the
  Track properties: https://docs.cycling74.com/apiref/lom/track/]. Arrangement playback has no "playing clip"
  property; there you would have to search `arrangement_clips` by position, which is costly [open S4].

## 6. Not found / open

Not found in any primary source:
- Any way, documented or shipped, for a Max device to get a title-bar toggle or a title-bar scale display. Checked:
  Live 12.0–12.4.25b3 notes, Max 8.6.0/9.1.0/9.2.0 notes, LOM `Device`, Max 9.2.1 m4l refpages, Ableton's pack
  devices, Production Guidelines.
- The Live version that added `scale_intervals` to Song, and the one that made `root_note`/`scale_name` observable.
- Ableton's help articles "Keys and Scales in Live 12 FAQ" (help.ableton.com 11425083250972) and "MIDI Tools and
  Device Updates in Live 12 FAQ" (11535349458588) returned HTTP 403 and were not read. A search snippet of the second
  says pitch devices "follow the global scale setting, or the scale setting of a playing clip" (not verified).

Checks for the user in Live 12.4.16 (numbered since 2026-12-05 as open checks 85–90 in the root `TODO.md`):

| # | Check | Decides |
|---|---|---|
| S1 | Riffle playing: change root, scale and Scale Mode in the Control Bar. Do the observers fire, and how late does the next step use the new scale (log time in v8)? | §4 timing; whether to quantise scale changes to the step |
| S2 | Scale Mode off: what do Song `root_note`, `scale_name`, `scale_intervals` report (last scale or chromatic)? | whether the device must observe `scale_mode` |
| S3 | Two tracks with clips in different scales: launch one without selecting it, select a non-playing one, press Stop. Which scale does `live_set` report, and which does a native Arpeggiator on each track use? | §5: Song or the own track's clip |
| S4 | Clip `root_note`/`scale_name`/`scale_mode`/`scale_intervals` (12.4.15): get and observe on `live_set tracks N clip_slots M clip`; arrangement clips | per-track following |
| S5 | Tuning system loaded: values of the Song scale properties | fallback rule |
| S6 | `live.text` with `lcdcolor`/`activebgoncolor` bound to `themecolor.live_scale_awareness` in bundled 9.1.5: does it follow the Live theme? | colour of a face toggle |

## Sources

- Local, Max 9.2.1: `/Applications/Max.app/Contents/Resources/C74/docs/refpages/m4l-ref/{live.thisdevice,live.observer,live.object,live.path,live.miditool.in,live.colors}.maxref.xml`;
  `…/C74/docs/userguide/content/m4l/{live_api_overview,live_miditools,live_midieffects}.json`;
  `…/C74/help/m4l/{live.miditool.in,live.colors}.maxhelp`; `…/C74/interfaces/maxcolors.json`, `…/themes/live-dark.maxtheme`;
  `…/C74/media/max/picts/m4l-picts/scale.svg`; `…/packages/Max for Live/clippings/Live API Snippets/Notes.ScaleAware.maxpat`.
- Local, Live 12.4.16 (read-only): `/Applications/Ableton Live 12 Suite.app/Contents/App-Resources/Max/Max.app` (bundled
  9.1.5: same snippet, icon, colour); `…/Contents/MacOS/Live` (strings); `~/Music/Ableton/Factory Packs/Sequencers/{Step Arp,SQ Sequencer}`,
  `…/MIDI Tools by Philip Meyer/MIDI Tools/…`.
- https://docs.cycling74.com/apiref/lom/song/ ; https://docs.cycling74.com/apiref/lom/clip/ ;
  https://docs.cycling74.com/apiref/lom/device/ ; https://docs.cycling74.com/apiref/lom/track/ ;
  https://docs.cycling74.com/apiref/lom/ ; https://docs.cycling74.com/legacy/max7/vignettes/live_object_model
- https://www.ableton.com/en/release-notes/live-12/ ; https://www.ableton.com/en/release-notes/live-12-beta/
- https://www.ableton.com/en/live-manual/12/live-midi-effect-reference/ ; https://www.ableton.com/en/live-manual/12/editing-midi/ ;
  https://www.ableton.com/en/live-manual/12/live-concepts/ ; https://www.ableton.com/en/live-manual/12/using-tuning-systems/ ;
  https://www.ableton.com/en/live-manual/12/max-for-live/
- https://cycling74.com/releases/max/8.6.0 ; https://cycling74.com/releases/max/9.1.0 ; https://cycling74.com/releases/max/9.2.0
- https://github.com/Ableton/maxdevtools (Production Guidelines)
- Forum (secondary, no staff answers): https://forum.ableton.com/viewtopic.php?p=1822421 ;
  https://forum.ableton.com/viewtopic.php?p=1822723 ; https://cycling74.com/forums/accessing-clip-key-and-scale-via-live-object-model

Caveats: web pages were read through a summarising fetch tool, except the Live 12 beta release notes, which were
downloaded and searched as text. Quotes from the other pages are the tool's extracts, not verified page text.
