# How generative Live devices keep (or drop) their evolving state, and what that means for Automata Ten

Date: 2026-12-02 · Scope: Live 12.4.16 (bundled Max 9.1.5), Max 9.2.1 · Context: *Automata Ten*
(`devices/automata/`), 25,600 evolving cells; the user (2026-12-02) wants the Set to keep the state
"approximately", and asked how other randomness-driven devices such as a Turing Machine handle it. Builds on
`m4l-state-persistence-and-settings-menu-2026-12-02.md` (mechanisms M1 to M9, open checks P1 to P4), not repeated.
Markers as in `AGENTS.md`; `[observed: file]` = read from the named `.amxd` JSON (no Max, no Live started);
`[user report]` = forum post, not staff unless stated. maxforlive.com refused automated fetches (HTTP 403), so for
devices that are not on this machine the evidence is a search-result summary of the device page [sourced, second hand].

## Summary

1. **Nobody I could find saves the evolving state of a random process.** The common split is: *the recipe is a
   parameter* (seed, lock/loop amount, ranges), *the running state is not stored*. Where a result must be kept, it is
   **baked into ordinary stored data on a user action** (a Randomize press writes into `live.step`/`live.numbox`
   values; a MIDI Tool writes notes into the clip), never captured from a running process.
2. **Best-evidenced examples:** Stencil (shift-register Turing Machine, free): only a 16-bit seed is a parameter, the
   register lives in a node.js process and is not stored. ModShiftSEQ (shift-register sequencer): the author says the
   pitches "aren't currently saved when closing Live" and suggests recording. Ableton's Mono Sequencer, Arp, and
   Rhythmic/Melodic/SQ Sequencers: randomness is a button that writes into stored parameters. Instant Haus (Ableton):
   a stored flag `already_randomized` so the first-load random fill runs once. Live 12 MIDI Tools: generated notes are
   clip notes, undoable through Edit.
3. **No pull-at-save exists** in anything documented: VST3/AU hosts call `getState`; Live gives a Max for Live device
   no such call; every working example pushes the data into a parameter-enabled object beforehand.
4. **Undo:** Ableton's own guideline says a `Stored Only` (or Automated and Stored) parameter driven from the patch
   floods the undo history; Cycling '74 staff say a "no undo" mode for stored parameters is impossible on the patch
   side. Nothing documents a Stored Only **blob/dict** write specifically (still P1).
5. **Recommendation:** (b) capture at natural moments, on top of (a) a stored seed for the empty or failed case; no
   timer; no hope of (d). See the last section.

---

## 1. Devices and what they do with evolving state

Legend: **R** = recipe kept (seed or parameters), **S** = running state kept, **N** = neither.

| Device | Evolving thing | What the Set keeps | Evidence |
|---|---|---|---|
| **Stencil** by im9 (Turing Machine, MIDI generator, v0.1.1, free `.amxd`) | 16-bit shift register, Lock flips bits | **R**: `StencilTmSeed` (live.numbox, 0 to 65535, initial 42) and a `StencilTmSeedRandom` button; register is held by `node.script stencil.mjs` and only *echoed* to a `jsui` (`route note ready register ringHead currentNote`). No `pattr`, `dict`, `coll`. **S not kept** | [observed: downloaded `Stencil.amxd` from the release, scratchpad `random-devices/stencil/`; parameter JSON `"parameter_longname":"StencilTmSeed","parameter_initial":[42],"parameter_type":0` with default visibility]; description [sourced, second hand: https://maxforlive.com/library/device/15366/stencil , release https://github.com/im9/stencil/releases/tag/m4l-v0.1.1]. Trigger mode `seed` exists: the seed re-primes the register |
| **ModShiftSEQ** by Gross9978 (shift-register sequencer, Max 9 / Live 12) | shift register of pitches | **N for the pitches**: "The pitches aren't currently saved when closing Live so I'd suggest recording the midi/audio if you have something you like." Knobs are kept | [sourced, second hand, search summary of https://maxforlive.com/library/device/14613/modshiftseq ; page itself not fetchable] |
| **Turing Machine MIDI Generator** by Philip Meyer (Live 12 MIDI Tool, 16-bit register, Gumroad, ~£6) | register, "randomness" knob | A MIDI Tool **writes notes into the clip**; the register is not part of the Set. No statement about register persistence found | [sourced, second hand: https://maxforlive.com/library/device/10129/turing-machine-midi-generator]; the clip persistence is Live's MIDI Tools design: https://www.ableton.com/en/live-manual/12/midi-tools/ ("Generative Tools ... add new notes to the clip loop or time selection"; "can be undone and redone with the Undo and Redo commands in the Edit menu") |
| **KANTIAN Sequencer** (PWM; Euclid, Turing shift register, Nibbler; "loop" parameter sets mutation speed), **Gem** by K-teck (12-bit LFSR) | register | not documented in what I could read; not claimed | search summary only: https://maxforlive.com/library/device/14922/KANTIAN Sequencer ; https://isotonikstudios.com/product/gem-by-k-teck/ **[open]** |
| **VLM.Turbulent Sequencer** (VulumeCode; colored-noise note generator, Gumroad) | whole sequence | **R**: "length and seed for the random sequence", deterministic, "save the device as a preset or with your project" and it reloads the same sequence. The sequence is a *function of the seed*, not stored bits | [sourced: README https://github.com/VulumeCode/VLM.TurbulentSequencer] |
| **Mono Sequencer**, **Arp** (Ableton, Max for Live Essentials) | random fills of step data | **S as parameters**: `live.step` boxes (Automated and Stored, default visibility) hold the lanes; `random`/`drunk` objects exist in the `randomize` and `counterx/switcher` subpatchers. Randomize fills the lanes once on a click; the *next* random draw at play time is not stored | [observed: `…/Factory Packs/Max for Live Essentials/Max Midi Effect/Mono Sequencer.amxd` boxes `live.step` "Step enable sequence", `/datalanes/p randomize` with `random 2`, `random 100`, `coll`; `Arp.amxd` `/Velo/p rnd` `random 127` next to `pattr`] |
| **Instant Haus** (Ableton) | random pattern fill on first load | **R/flag**: a stored Int parameter `already_randomized` (`parameter_invisible: 1`, `parameter_type: 1`, `parameter_initial: [0.0]`) sits in `p initial_random` next to `live.thisdevice` and `js initial_random.js`; the fill is meant to run once per instance and the result lives in the normal parameters | [observed: `…/Max for Live Essentials/Max Midi Effect/Instant Haus.amxd`, `/midi_note_selec/initial_random`; box JSON `"parameter_longname":"already_randomized"`; that the js is gated by it is read from the wiring `live.thisdevice → … select 0 → js`, **not run** [code]] |
| **SQ Sequencer**, **Rhythmic Steps**, **Step Arp**, **Melodic Steps** (Ableton Sequencers / Creative Extensions packs) | random lanes, shuffle, "Randomize" buttons | **S as parameters**: SQ has 126 `live.numbox`, 1 `live.grid`, `coll @embed 1` for lane data, `random @range -12 12`; Rhythmic Steps has 20 `multislider` boxes with `parameter_enable 1` and `random 99.` in `controlShuffleSteps`; Step Arp stores 16-value lists in `pattr` with `parameter_enable 1`, `parameter_invisible 1`, `parameter_type 3` (blob), `random 100` in `/p Chance`. Randomness result = stored lane values | [observed: `…/Factory Packs/Sequencers/SQ Sequencer/…/SQ Sequencer.amxd`, `…/Rhythmic Steps/…`, `…/Step Arp/…`, `…/Creative Extensions/MIDI Effects/Melodic Steps/…`; `/Trans` box JSON: `"parameter_initial":[0,…],"parameter_invisible":1,"parameter_type":3` and `"text":"pattr"`] |
| **Bouncy Notes**, **Emit** (Inspired by Nature, Dillon Bastan) | physics / particle motion | **R only**: one `pattrstorage saveState` with `parameter_enable 1`, `parameter_invisible 1`, `parameter_type 3` (blob; shipped with `"slots": {}`) plus `autopattr`, i.e. the device's controls are stored as one Stored Only blob; no moving-ball state is stored | [observed: `…/Inspired by Nature by Dillon Bastan/MIDI Effects/Bouncy Notes/…/Bouncy Notes.amxd`, same in `Emit.amxd`] — this is mechanism M9 of the earlier note, in a shipped Ableton pack |
| **Stages**, **Phase Pattern**, **Polyrhythm** (MIDI Tools by Philip Meyer) | generated notes | MIDI Tool parameters (`live.*`, `jsui` params); result = clip notes. No `seed` string in the files | [observed: `…/MIDI Tools by Philip Meyer/MIDI Tools/Generators/*.amxd`; grep for "seed" in the three files found no match] |
| **Live 12 Generators (Seed, Rhythm, Stacks, Shape, Euclidean)** | notes | The manual describes Seed as "randomly generates notes within specified pitch, length and velocity ranges", output = clip notes, undoable through Edit; **no seed value is exposed or documented** | [sourced: https://www.ableton.com/en/live-manual/12/midi-tools/] |
| **Live Arpeggiator Random / Random Other / Random Once, Operator LFO "S&H"** | random pattern | Manual describes modes only; nothing found on save/reload or reseed | [sourced: https://www.ableton.com/en/live-manual/12/live-midi-effect-reference/ , modes only] **[open]**. A forum report says Retrigger with Random Once generates a new phrase: https://forum.ableton.com/viewtopic.php?p=1158321 [user report] |
| **VCV Rack "Stellare Turing Machine"** (software model, not Live, for comparison) | register | not saved with the patch; users call it normal ("AFAIK this is normal, I also learned the hard way") | [user report: https://community.vcvrack.com/t/stellare-turing-machine-isnt-supposed-to-save-sequences-with-the-patch/4779] |
| **Hardware Music Thing Modular Turing Machine** | 16-bit register in logic/MCU | Neither the repo page nor the docs I could fetch state what happens at power-off; the register is volatile circuitry in the original design. The firmware port in Whitwell's Workshop Computer notes seeds from a card serial number, so a locked card starts from a fixed pattern | **[open]** for the Mk2 manual; [sourced: https://raw.githubusercontent.com/TomWhitwell/Workshop_Computer/430d70caea80fe5923fd81a4bc02c9297d07267e/releases/03_Turing_Machine/TECHNICAL_NOTES.md ("Each Program Card's unique serial number seeds the firmware's random-number system", "A card started in a locked position should reproduce its own initial pattern until the sequence is randomized")] |

Also relevant, an Ableton rule written for exactly this: guidelines checklist, **MIDI Tools**: "Random number generators (e.g.
`random` objects) in between `live.miditool.in` and `live.miditool.out` must be reset using a seed value before being
triggered. The seed value used should only change as a result of user input. This ensures a deterministic output when
`live.miditool.in` is repeatedly triggered by Live." [sourced: `reference/m4l-production-guidelines.md` line 501,
https://github.com/Ableton/maxdevtools] That is the *seed-only* position, stated by Ableton, for tools that Live re-runs.

Not covered: the user's Live packs hold no Sonic-Faction "Probability Pack" and no Turing Machine device; Performance
Pack's Variations stores presets in `coll`/`dict ---presets_params` (a preset snapshotter, not a generator)
[observed: `…/Performance Pack by Iftah/Variations/…/Variations.amxd`]. Patches of devices not on this machine
(Meyer's Turing Machine, Kantian, Gem, ModShiftSEQ) were not read; "ModShiftSEQ pitches not saved" is the author's own
sentence in the device description.

## 2. Why this is a Max for Live problem (hardware and plug-in formats)

- **Hardware Turing Machine:** a clocked 16-bit shift register that loops, with a probability knob; I found no
  documentation of persistence (see table, [open]). The hobbyist and Eurorack practice is that you *record* a good loop.
- **VST3:** the host calls `IComponent::getState` and `setState` to save and restore the plug-in with project and
  preset ("The host can store and restore the state of the plug-in (preset and project persistence)") [sourced:
  https://steinbergmedia.github.io/vst3_dev_portal/ , IComponent section]. AU: `kAudioUnitProperty_ClassInfo`
  (`getStateInformation`/`setStateInformation` in JUCE) is the same pull model [hypothesis from general knowledge;
  not re-read here]. A plug-in simply serialises its running state at the moment of saving.
- **Max for Live has no such callback.** Live stores what it holds for the device's parameters; a device has to push
  its data into a parameter-enabled object beforehand. Evidence: (i) forum thread "Save patcher state upon saving Live
  set": answers say only that `live.*` objects and `pattr`-connected objects are saved automatically; no word of a
  notification or pull [user report: https://cycling74.com/forums/topic/save-patcher-state-upon-saving-live-set];
  (ii) "working example of saving js state in M4L": `getvalueof`/`setvalueof` work through a `pattr
  @parameter_enable 1`, the plain `js @parameter_enable` did not save by itself, and the thread never says when Live
  calls `getvalueof` [user report: https://cycling74.com/forums/working-example-of-saving-js-state-in-m4l]; (iii) the
  earlier note's finds: `live.thisdevice` fires on device save in the editor, not Set save; `closebang` fires too late
  (Jeremy of C74 confirmed in the `pattrstorage issue` thread: Tom Cosm "found that closebang runs too late in M4L, which
  Jeremy confirmed") [user report/staff: https://cycling74.com/forums/pattrstorage-issue].
  **Conclusion: no documented pull-at-save [sourced as absence]; whether a bound `pattr` is *asked* for its value at
  save time is the one case P2 still has to settle.**

## 3. Undo: what is documented

- **Ableton guidelines (maxdevtools), "Undo History"** [sourced: `reference/m4l-production-guidelines.md` lines 405 to
  419; https://github.com/Ableton/maxdevtools]:
  "This happens when a live parameter object like `[live.dial]` has its **Parameter Visibility** attribute set to
  **Automated and Stored** (default) or **Stored Only**, and is then controlled internally by the patch ... A
  live.dial set to Automated and Stored or Stored Only will flood the undo history when controlled from inside the
  patch." Fix named there: "you will likely need to change its **Parameter Visibility** setting to **Hidden**."
  And the earlier line (172 to 179): Hidden "is usually" for parameters that affect other parameters, "will prevent
  problems with overloading Live's undo buffer, and will also limit issues with preset storage". Hidden is **not stored**
  (Max refpage, `parameters.maxref.xml`), so a Hidden parameter cannot carry the Set state.
  Checklist item: "Undo History: Live's undo menu is never 'flooded'."
- **This contradicts the earlier note's reading** that Stored Only writes might be undo-free: the guideline names
  **Stored Only** as flooding. A user claims otherwise ("If you change the guilty parameters setting to 'stored only' ...
  I believe it will stop filling the undo history") [user report via search summary of
  https://forum.ableton.com/viewtopic.php?p=1693601 ; not fetched]. The Ableton help article "Unable to undo due to
  certain Max for Live devices" (https://help.ableton.com/hc/en-us/articles/209066909) exists but returned 403, not read.
  So: **documented by Ableton as flooding for `live.dial`; for a Stored Only `dict` blob written from the patch, nothing
  documented, P1 unchanged.**
- **Cycling '74 on a no-undo storage mode** [user report, C74 staff voice, thread "pattrstorage issue", https://cycling74.com/forums/pattrstorage-issue]:
  Live records every change to a visible M4L parameter in its undo history, including `pattrstorage` values; Hidden
  avoids it but is not saved; users wanted exactly "randomise all" or a timer that resumes where it left off, and
  Jeremy (C74) said there is "a technical feature on the Live side which makes implementing this ourselves impossible"
  and to ask Ableton. Workaround from a user, markmsb: a `pattr` set Stored Only, with `parameter_enable` toggled off
  while the patch writes; Jeremy called it "a horrible idea" (overhead, not for automated parameters), Jan M pointed out
  the Set then shows a dirty flag. A second thread reports the trick stopped working for Hidden
  (https://cycling74.com/forums/topic/not-spamming-lives-undo-history-vs-automation-and-preset-storage-abilities/ shows no
  staff reply and no solution).
- **Live 12.1.5:** only changed values enter undo (earlier note, via release notes). **Live 12.4:** "non-undoable"
  parameters (earlier note, `parameter_visible_undoable` / "Undo When Visible", only for the Visible modes, int/float/enum)
  [sourced: local `paraminspector.maxref.xml`].
- **How generative devices avoid the flood:** (a) they do not store the running state at all (Stencil, ModShiftSEQ,
  Bouncy Notes); (b) results are written on a **user click** (Mono Sequencer, SQ, Rhythmic Steps: one undo step per
  click, which is what a Randomize button should do); (c) a MIDI Tool's output goes to the clip, where Live undoes it as
  one apply; (d) a stored `already_randomized`-style flag changes once. None of the devices I read writes a stored parameter
  on a timer [observed: absence in the files named above; no `metro`/`qmetro` writes into a `live.*` or blob parameter
  in the stored-state paths I looked at, not an exhaustive trace].

## What this means for Automata Ten

**Common practice, in one paragraph.** Devices with evolving randomness keep the *recipe*, not the *state*: a seed, a
lock or loop amount and ranges are ordinary parameters, while the running register or physics state is rebuilt
from the seed or simply lost, and authors tell users to record the result to MIDI or audio (ModShiftSEQ; Stencil and
VLM.Turbulent Sequencer by design; Ableton's own MIDI Tools rule that a seed "should only change as a result of user
input"). Where Ableton's own devices do keep a random result, it is written once, on a user action, into ordinary stored
parameters (Mono Sequencer, SQ and Step sequencers, Instant Haus's run-once flag), so one gesture is one undo step. No
device I could read stores a continuously evolving state, none has a save-time hook to rely on, and the platform note
from Ableton is that parameters written from the patch flood undo.

**Recommendation among the options.**

- **(d) pull at save: not available**; do not design for it. P2 may still turn up a `pattr` bound `getvalueof` pull,
  but nothing documents it.
- **(c) slow timer: not until P1 shows it is undo-free.** Ableton's guideline names Stored Only as flooding, and a 10 s
  stream of identical undo entries would bury the user's real edits and make Cmd+Z restore an old picture mid-play.
- **(a) a stored seed (plus rule parameters) is the right base** and what the field does: it is tiny, ordinary, and
  gives a legal start whenever the blob is empty, wrong version or Keep State is off. By itself it cannot restore a
  long-running automaton (earlier note §1.4), so it is the fallback, not the answer.
- **(b) capture at natural moments is the best fit for "approximately"**: write the 4.3 kB blob to the Stored Only
  `dict` once per user gesture end (Reseed, draw, Hold, an explicit **Keep now**) and on **transport stop**. These are
  the same moments at which other devices write (a click), cost at most one undo step each, and the picture a user
  stops on is the one they will want back. Loss at save is "whatever ran since the last capture", which the user
  already called acceptable. Ship the README sentence "the saved picture is the last one you stopped on or kept".
- **Do first:** probe P1 (one write on a click, then a 2 s loop, into the Stored Only dict, looking at the Edit menu and
  pressing Cmd+Z) and P2 (does a `pattr`-bound `getvalueof` get asked at Set save). If P1 shows a dict write from `v8`
  is undo-free, add a dirty-flag flush every 10 s on top of (b); if not, stay with (a)+(b) and say so.
- If the user wants the Instant Haus pattern: a stored `fresh` flag (Stored Only Int) so the seed is drawn once per
  instance and not on every reload.

## Open points

| # | Check | Decides |
|---|---|---|
| G1 | Read the patches of Philip Meyer's Turing Machine MIDI Generator, Kantian, Gem, ModShiftSEQ (maxforlive.com / Gumroad; fetch refused, user would have to download or approve) | whether any real device keeps register bits |
| G2 | Music Thing Modular Turing Machine Mk2 manual: power-up state | the hardware sentence in §2 |
| G3 | Ableton help article 209066909 and forum thread p=1693601 read in full | the undo sentence for Stored Only |
| G4 | P1, P2 of the earlier note (blob write undo; `getvalueof` pull) | policy (c)/(d) |
| G5 | Arpeggiator Random Once and LFO S&H reseed behaviour on Set reload | whether Live's own devices reseed (not found) |

## Sources

Local: `/Users/m9dfukc/Music/Ableton/Factory Packs/` (`Max for Live Essentials/Max Midi Effect/{Mono Sequencer,Arp,Instant Haus}.amxd`,
`Sequencers/{SQ Sequencer,Rhythmic Steps,Step Arp}/…`, `Creative Extensions/MIDI Effects/Melodic Steps/…`,
`Inspired by Nature by Dillon Bastan/{MIDI Effects/Bouncy Notes,Instruments/Emit}/…`, `MIDI Tools by Philip Meyer/MIDI Tools/Generators/*.amxd`,
`Performance Pack by Iftah/Variations/…`); `reference/m4l-production-guidelines.md`;
`/Applications/Max.app/Contents/Resources/C74/docs/refpages/m4l-ref/{parameters,paraminspector}.maxref.xml`.
Downloaded (untrusted, read as JSON text only): `Stencil.amxd` into the scratchpad folder
`/private/tmp/claude-501/-Users-m9dfukc-Documents-Orca-m4l-main/dd58109f-4af8-49df-8946-c07705459440/scratchpad/random-devices/stencil/`;
reader scripts in `…/random-devices/scripts/` (an `.amxd` is a small `ampf`/`ptch` header followed by the patcher JSON; parse from the first `{`).
Web: https://github.com/im9/stencil/releases/tag/m4l-v0.1.1 ; https://maxforlive.com/library/device/15366/stencil ;
https://maxforlive.com/library/device/14613/modshiftseq ; https://maxforlive.com/library/device/10129/turing-machine-midi-generator ;
https://github.com/VulumeCode/VLM.TurbulentSequencer ; https://www.ableton.com/en/live-manual/12/midi-tools/ ;
https://docs.cycling74.com/userguide/m4l/live_miditools/ ; https://github.com/Ableton/maxdevtools ;
https://cycling74.com/forums/pattrstorage-issue ; https://cycling74.com/forums/topic/not-spamming-lives-undo-history-vs-automation-and-preset-storage-abilities/ ;
https://cycling74.com/forums/topic/save-patcher-state-upon-saving-live-set ; https://cycling74.com/forums/working-example-of-saving-js-state-in-m4l ;
https://cycling74.com/forums/saving-function-state-within-live-set ; https://community.vcvrack.com/t/stellare-turing-machine-isnt-supposed-to-save-sequences-with-the-patch/4779 ;
https://raw.githubusercontent.com/TomWhitwell/Workshop_Computer/430d70caea80fe5923fd81a4bc02c9297d07267e/releases/03_Turing_Machine/TECHNICAL_NOTES.md ;
https://steinbergmedia.github.io/vst3_dev_portal/ ; https://forum.ableton.com/viewtopic.php?p=1693601 ; https://help.ableton.com/hc/en-us/articles/209066909 (403) ;
https://forum.ableton.com/viewtopic.php?p=1158321 .
