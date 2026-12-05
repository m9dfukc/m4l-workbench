# Multi-destination MIDI from one Max for Live device (Hocket, 8 voices) — 2026-12-03

Question (BRIEF `docs/handoffs/hocket-overnight/BRIEF.md`): how can a Max for Live device that plays 8 interlocking
voices drive external synthesizers (hardware and other Live tracks) in Live 12.4 with Max 9.1.5 / 9.2?
Evidence markers as in `AGENTS.md`. Nothing here was run in Live; every `[open]` is a test for the user (list in §8).

Already known in the repo (read first): `m4l-cellular-automaton-engine-and-display-2026-12-01.md` §constraint 5 says
"an instrument cannot send MIDI to other tracks"; §4.3 has the `notein` → `sig~` / message timing table and open check
C5 (is SIAI on in M4L). `generative-state-in-live-devices-2026-12-02.md` has the MIDI Tool seed rule. Nothing in the
notes covers `live.routing`, multi-destination MIDI, CV Tools or stuck notes. **Correction to the CA note:** §1.2 below
says Live 11+ lets *Instruments* route MIDI output (not MIDI Effects). Still `[open]` until tested.

## 0. Short answer

- A Max device has **one** MIDI output route (index 0) and **no per-channel separation** inside Live. So "8 voices to
  8 destinations" cannot be one device with 8 MIDI outputs.
- Live splits one MIDI stream by **key zone / velocity zone inside an Instrument Rack** (chains are the only
  per-destination filter Live has). That works with plain `midiout` from a MIDI Effect. Price: each voice owns a pitch
  register (disjoint zones).
- Sample accuracy of `midiout` from the Max scheduler is limited to the signal vector (64 samples) and unproven in Live.
  Notes **written into a clip** (MIDI Tool) or **audio-rate CV** are the only two paths that avoid it.

## 1. One device, several destinations

### 1.1 What Live keeps and collapses

| Fact | Evidence |
|---|---|
| Max devices always receive MIDI on channel 1, "Live uses channel data for track filtering" | [sourced: Cycling '74 article, comments, https://cycling74.com/articles/what's-new-in-live-11-part-1] [sourced: local `userguide/content/m4l/live_midieffects.json`: "by convention all Max for Live MIDI devices receive on MIDI channel 1"] |
| Live "doesn't support channel separation for internal midi routing" (track → track). The input chooser of a track fed from another track only offers Pre FX / Post FX / Post Mixer, no channel | [sourced: forum, https://cycling74.com/forums/send-midi-from-max-effect-to-another-andor-multiple-midi-tracks-in-the-set] (old, no date); [sourced: Live 12 manual, Routing and I/O, https://www.ableton.com/en/live-manual/12/routing-and-i-o/] |
| A Max device cannot write several channels; Live overrides MPE voice allocation made in a patch. Cycling '74 support: "a 100% Ableton issue". Workaround: tag notes with a CC (CC 0 = voice number), one track per channel | [sourced: https://cycling74.com/forums/m4l-about-multiple-midi-channel-outputs-in-ableton-live] (2024 attachment date; Live/Max version not stated) |
| Live merges the MIDI output of plug-ins to one channel when it enters a track | [sourced: forum report via search, KVR / Ableton forum; no primary source] [hypothesis for Live 12.4] |
| MPE: Live uses channel 1 as global channel and never sends notes on it in MPE mode; Max template has `is_mpe` flag | [sourced: https://help.ableton.com/hc/en-us/articles/4409113250322]; [measured: `/Applications/Ableton Live 12 Suite.app/Contents/App-Resources/Misc/Max MIDI Tools/Max MIDI Generator.amxd` contains `"is_mpe" : 0`] |
| A track's output choosers pick **one** destination (`output_routing_type` / `available_output_routing_channels`) | [sourced: https://docs.cycling74.com/apiref/lom/track/] |

Conclusion: do not design on channel as the discriminator between voices inside Live. Channel is fine only on the **last
hop** to hardware (External Instrument or External Out sets it). Whether that hop overrides the channel of the notes
that arrive is `[open O1]`.

### 1.2 DeviceIO / `live.routing` for MIDI outputs

- Live 11 added MIDI routing for Max devices: "Max for Live Audio effects can now route MIDI to anywhere within Live";
  correction in the same article: "only Audio Effects can route MIDI inputs and outputs, and Instruments can only route
  MIDI output"; "MIDI effects' inputs and outputs ... are necessarily fixed to their device chain"; devices "can
  currently have only one MIDI input or output channel (index 0)". [sourced: https://cycling74.com/articles/what's-new-in-live-11-part-1]
  Live 12 comment: `live.routing` replaces the old Routing abstraction, "MIDI Effects still can't route MIDI".
  So a MIDI Effect has **no** `midi_outputs` route; an Audio Effect or Instrument has one.
- Local refpage: "live.routing only supports one midi or audio port at a time per Max for Live device. So, if you use two
  live.routing objects ... they will both point to the same port." [sourced: `/Applications/Max.app/Contents/Resources/C74/docs/refpages/m4l-ref/live.routing.maxref.xml`]
  Max Audio Effect template with `live.routing` is shipped: [measured: `Contents/App-Resources/Misc/Max Devices/Max Audio Effect.amxd` contains `live.routing`].
- The type menu includes "external device" besides tracks [sourced: README of https://github.com/h1data/M4L-ioRouting-js,
  `js ioRouting.js midi_outputs|midi_inputs|audio_outputs|audio_inputs`, `init` from `live.thisdevice`, not `loadbang`].
  So an Audio Effect or Instrument can aim its one MIDI output at a hardware port plus channel. `[open O2]`
- DeviceIO LOM properties: `routing_type`, `available_routing_types`, `routing_channel`, `available_routing_channels`
  (+ `default_external_routing_channel_is_none`) [sourced: https://docs.cycling74.com/apiref/lom/deviceio/].
  The Device page does not list `input_routings` / `output_routings` (fetch of the LOM page) `[open: exact LOM path]`.
- Ableton's own proof that one device can have many **audio** routes but only one MIDI route: pack device **Performer**
  (Performance Pack by Iftah, an Audio Effect, header `aaaa`) has `plugout~ 1 2 3 5 7 9 11 13 15 17` (10 outlets),
  eight `if.routing.maxpat` bpatchers with args `audio_outputs 0..7`, and one with args `midi_outputs 0`
  [measured: `~/Music/Ableton/Factory Packs/Performance Pack by Iftah/Performer/Ableton Folder Info/Performer.amxd`, read-only strings].
  That is the template for "8 voices to 8 Live tracks" as audio (§4).

### 1.3 Hardware ports from inside Live

- `midiout` / `noteout` in a Max device inside Live: with only a Live licence Max "will not use its own MIDI drivers.
  MIDI input arrives from Live and MIDI output is sent to Live"; limited to what Live passes between devices, no
  sysex/driver access [sourced: local `userguide/content/m4l/live_limitations.json`]. So a bare `midiout a` never reaches a
  USB port. With the full Max licence the same text says "MIDI output will be sent to the device you are editing" in the
  editor, not to drivers [sourced: same file]. Verdict: **not allowed** as a route to hardware.
- Hardware only through Live: track "MIDI To" = External port, or **External Instrument** device (MIDI to port + channel,
  audio back) [sourced: Live 12 manual, Routing and I/O]. Several External Instruments in one Instrument Rack are the
  documented way to address several channels of a multitimbral device [sourced: Live manual: "use the External Instrument
  device to route MIDI to (and audio from) the secondary outputs"; SOS technique page via search].
- **LOM `ControlSurface.send_midi`** (`call send_midi 144 64 0` to `live.object` on a control surface): sends raw bytes to
  the control surface's output port, any channel, no Live routing [sourced: https://docs.cycling74.com/apiref/lom/controlsurface/ ;
  thread https://cycling74.com/forums/-noteout-to-multiple-midi-tracks-or-midi-channels]. The thread never got it to reach other
  *tracks* (the "MaxForLive" surface port is not looped back); toward hardware it is untested here. Live API calls run
  low priority, so note timing is not stable (statement of one forum user, not measured) `[hypothesis]`. `[open O3]`

### 1.4 `send`/`receive` satellites

Several devices in one Set can share a `send`/`receive` name; this is "the only method fully in Max for Live"
[sourced: forum, https://cycling74.com/forums/send-midi-from-max-effect-to-another-andor-multiple-midi-tracks-in-the-set]; one
poster warns "doesn't ensure accurate timing". Audio via `send~`/`receive~` between devices is explicitly unsupported
[sourced: `live_limitations.json`]. A message hop inside one Max process adds no latency of its own, only the vector
rounding already present `[hypothesis]`. Cost: the user loads one tiny "voice port" device per destination (each with
its own routing). Fallback only.

### 1.5 Instrument / MIDI Effect Racks, key zones (best fit)

- Rack chains have key zone, velocity zone and chain-selector zone; a track with a rack passes notes unchanged into the
  chains whose zone matches [sourced: Live manual, Racks; common knowledge]. Each chain may hold an External Instrument
  with its own port/channel → **8 chains = 8 hardware channels from one `midiout` stream.**
- Drum Rack pads *translate* (Receive note → Play note), so they destroy the pitch; use Instrument Rack zones for pitch-true
  routing, Drum Rack only if a voice means one fixed note (a drum voice) `[hypothesis]`.
- Cost for Hocket: **a voice = a register** (disjoint key zones). Medieval hocket also keeps voices in different registers,
  so this is a musical rule, not only a workaround. Velocity zones as a second discriminator lose velocity resolution
  (8 zones × 16 values) and need a Velocity device per chain to re-expand → not recommended.
- Plug-in chains (VST/AU hosting several channels) behave the same as External Instrument [sourced: Live manual].
- Receiving tracks via "MIDI From: Hocket track · Post FX" get **all** notes. Per-track filtering then needs a rack with
  key zones on the receiving track, or a tiny Max MIDI Effect that passes only its voice tag (CC 0, see 1.1) `[hypothesis]`.

## 2. Timing

What Live's own sequencers do [measured, read-only strings of the frozen devices in `~/Music/Ableton/Factory Packs/`]:

| Device | Objects |
|---|---|
| Step Arp (MIDI Effect) | `plugsync~`, `transport`, `metro 64n @quantize 64n`, `makenote @repeatmode 1`, `delay 0.00001`, `midiparse`, `midiformat`, `notein`, `noteout`, `midiout` |
| Rhythmic Steps (MIDI Effect) | `plugsync~`, `metro 16nt`, `metro 64n @quantize 64n`, `pipe 100`, `midiformat`, `midiout` |
| Melodic Steps (MIDI Effect) | `plugsync~`, `metro`, `pipe`, `midiformat`, `midiout`, `midiparse` |

So Ableton's own step sequencers use the **message-domain, transport-quantised `metro`** and `midiout`; they do not use
audio-rate event generation. If it is good enough for them, vector-level jitter is accepted practice.

| Path | Resolution | Evidence |
|---|---|---|
| `metro @quantize` → `makenote`/`midiformat` → `midiout` | scheduler runs once per signal vector, 64 samples in M4L, events land ≤ 1 vector late (≈ 1.33 ms at 48 kHz), jitter does not accumulate. Float rounding: Live beats are floating point, Max ticks are integer, errors ~1e-5 beat | [sourced: forum, Iain Duncan and Timothy Place via poster, https://cycling74.com/forums/metro-for-syncing-to-live-transport-quantized-midi-note-output]; scheduler text [sourced: local `userguide/content/scheduler.json`] |
| v8/JS timer (`Task`) → `midiout` | low-priority queue; "not at any specific time" | [sourced: local `scheduler.json`: low-priority events "as fast as possible, but not at any specific time"] [hypothesis: tens of ms jitter under UI load]. Never use for note times |
| gen~ → `snapshot~`/`edge~` → `midiout` | with SIAI exactly one vector late but relative timing exact; without SIAI collapsed to vector start | [sourced: local `sample_accurate_messages.json`: "events generated by snapshot~ are always delayed by exactly one signal vector. However, their relative timing information is still preserved"]. Whether M4L runs SIAI = `[open C5, existing]` |
| `plugphasor~` (sample-synchronised 0..1 per beat) / `plugsync~` bar-beat-tick | clock that is exact in the audio thread; events from it become messages again at the vector | [sourced: refpages `msp-ref/plugphasor~`, `plugsync~`: "Output from plugsync~ is continuous when the scheduler is running"; phasor zero when transport stopped] |
| Sample-accurate end to end | only if everything stays signals: gate/pitch as audio (CV, §4) | [sourced: forum, "fully audio-rate chain ... gate signals inside the audio block"] |
| Notes written into a clip (MIDI Tool, §3) | Live's own clip sequencer: exact beat time, delay-compensated, loops and stop handled by Live | [hypothesis, standard Live behaviour] |

- Overdrive: high-priority events are MIDI and `metro`-like objects; with Overdrive on, timing beats UI [sourced: `scheduler.json`].
  M4L runs Overdrive and a 64-sample vector [user report in the CA note].
- Live's MIDI philosophy: "latency is preferable to jitter"; for hardware outputs Live stamps events and hands timestamps to the
  driver [sourced: https://www.ableton.com/en/live-manual/12/midi-fact-sheet/]. A device that emits at constant one-vector latency
  is therefore harmless; what must be avoided is **variable** delay (message queue, `Task`, API calls).
- Jitter measure to test: record the Hocket MIDI on a track set to record from another track, compare the note starts with the
  grid in the clip (what the user already saw as ±1e-5 beat, fine). `[open O4]`
- `seq~`, `rate~`, `what~`: no need found; no source ties them to Live MIDI timing. `midiflush` is for stuck notes (§5).
- `mc.` objects only matter for audio voices (`mc.plugout~`, max 64 channels, [sourced: https://docs.cycling74.com/userguide/mc/mc_maxforlive_interface/]).

## 3. Live 12 MIDI Tools

- Two types: **Generator** (adds notes to selected clip, `.amxd`, Live ≥ 12.0) and **Transformation** (replaces notes);
  `live.miditool.in` → logic → `live.miditool.out`; only inside these device types; Generators add "alongside the existing
  content", overlapping notes are replaced [sourced: local `userguide/content/m4l/live_miditools.json`; Live 12 manual, https://www.ableton.com/en/live-manual/12/midi-tools/].
- Note dictionary: `pitch`, `start_time`, `duration` required; optional `velocity`, `mute`, `probability`, `velocity_deviation`,
  `release_velocity`; in comes also `node_id`. Times in beats. **No channel and no MPE/note-expression key is documented**
  [sourced: same guide]. The `live.miditool.in` context outlet gives grid interval, selection time, selected scale; a third
  outlet sends notifications such as `pitch_range` [sourced: refpage `m4l-ref/live.miditool.in.maxref.xml`].
- Not available: MSP/audio objects ("not attached to the audio processing engine"), `node.script` only in a limited way, `transport`
  values unreliable [sourced: guide]. `plugsync~` is therefore also out; the tool cannot see the transport.
- UI size: shipped templates open at `"openrect" : [0, 0, 152, 147]` with a marker box "Device vertical limit" at y = 146 – 148
  [measured: `Contents/App-Resources/Misc/Max MIDI Tools/Max MIDI Generator.amxd`]. So a tool panel is about 147 px high (below the
  169 px of a device), width of the panel `[open]`. Parameters are normal `live.*` objects; `jsui`/`v8ui` panels are used by
  third-party tools (Philip Meyer, see the 2026-12-02 note) `[open: v8ui in MIDI Tools]`.
- Apply cycle: parameter change → bang `live.miditool.in` → result replaces the previous result, Undo reverts notes not parameters
  [sourced: guide, Live manual]. Live preview = the clip simply plays the result (Auto Apply on by default) [sourced: manual].
  Random generators must be seeded in a reproducible way [sourced: `reference/m4l-production-guidelines.md` line 501].
- Per-note `probability` and `velocity_deviation` are evaluated by Live at **playback**, so they survive routing to external synths
  and need no work in the device [hypothesis: standard Live 12 note-chance behaviour].

**A "hocket transformation" is possible** in this form `[hypothesis, not tried]`:
1. User duplicates the clip onto N tracks (voice tracks). Each track holds one voice's External Instrument (or the rack from §1.5).
2. A Transformation with parameter `voice k of N` and the rule (interlock pattern, rest-share, register) keeps only notes
   belonging to voice k and **omits** the others from the output dictionary. "the notes in the dictionary become the new state
   of the clip", so omitted notes vanish [sourced: refpage `live.miditool.out`].
3. Because MIDI Tool output has no channel, destination = track, not channel. This route uses *plain Live routing*, so no
   routing limit of §1.1 applies, and playback timing is Live's own.
Limit: one clip per apply; the user must apply N times (with a `k` knob) or use the per-clip duplicate. A Generator that
creates the whole Hocket for the selected clip (all voices) writes one clip only, so voices would need registers again.

## 4. CV and multichannel audio as the second route

- **CV Tools** (Ableton pack; devices CV Instrument, CV Triggers, CV Utility, CV Clock In/Out, CV In, CV LFO, ...) need "a compatible
  DC-coupled audio interface" [sourced: https://www.ableton.com/en/packs/cv-tools/]. The devices are encrypted (`ciph` header), so their internals could not be read
  [measured: header of `CV Tools/CV Instruments/CV Triggers/.../CV Triggers.amxd`]. CV Instrument is an Instrument (`iiii`), CV Clock Out an Audio Effect (`aaaa`)
  [measured: file headers]. Calibration, number of outputs, latency are not stated on the pack page `[open]`.
- A Hocket device can do the same itself: gen~ writes **pitch as DC level and gate as DC level** into `plugout~` channels
  (sample-accurate, no MIDI, no message domain). Needs a DC-coupled interface and calibration (volts per octave scale per interface)
  `[hypothesis]`. A device on its own track: output of the track routed to interface outputs.
- Routing audio to several Live tracks: Live 10+ API allows audio routing "anywhere"; routings have to be **stereo pairs**; "the Live API won't let
  us route single channels at once" [sourced: https://cycling74.com/articles/audio-routings-a-new-system-for-multi-channel-routing-in-ableton-live].
  `plugout~ 1 2 3 5 7 …` and `live.routing` per pair work in a shipped Ableton device (Performer, §1.2) [measured]. Note: the user guide still says
  "Audio input and output is limited to two channels" [sourced: local `live_audiodevices.json`, older text]; `mc.plugout~` up to 64 channels [sourced: MC guide].
  So **a Max Audio Effect can send 8 stereo pairs to 8 Live tracks (eight `audio_outputs` indexes)** `[open O5]` (instrument type allowed? test).
- A pair = 2 signals: L = pitch CV, R = gate → 8 voices = 8 pairs = 16 interface outputs (ES-9 class). Delay-compensation offsets between routed
  tracks were reported as audible in one comment `[sourced: same article, comments]`; check against the MIDI path `[open O6]`.

## 5. Stuck notes, transport, loops, tempo

All `[hypothesis]` until tested; mechanisms from refpages.

- **Own note ledger** per voice (pitch + destination). Never rely on `makenote` alone: its pending note-offs belong to the scheduler and
  may fire late or after a stop; a note-on retrigger on the same pitch of a monophonic synth needs a note-off first.
- **Transport stop:** `plugsync~` outlet 1 goes 0 → flush the ledger (note-off for each held note on each voice) and send CC 123 per channel
  where the hardware obeys it. `plugphasor~` becomes a zero signal when stopped [sourced: refpage]. `midiflush` helps only when the stream is raw MIDI:
  "sends MIDI note-off for all note-ons which have not been matched" on bang [sourced: refpage `max-ref/midiflush.maxref.xml`]; place it directly before `midiout`.
- **Live stopped twice = panic**: manual wording not verified `[open]`.
- **Loop jump / locate / scrub:** the beat ramp jumps. Detect a jump (|beat - expected| > one step) and treat it like a stop (flush), then
  resume at the new position. Do not hold the sequence state in wall-clock time; derive step from the beat position (hocket interlock is a function of step
  number, so a jump is harmless if the voice choice is a pure function of the position — a design rule for the engine).
- **Tempo change:** note length in beats ("4n" / tick time values) follows tempo; in milliseconds it does not. Use beat units so a mid-note tempo change cannot
  desynchronise the off (Max time values are tempo-relative) [sourced: `userguide/content/m4l/live_timing.json`: Live transport is a clock source for the tempo-based time system].
- **Device deleted, track frozen, Set closed:** flush in `live.thisdevice`/`freebang` `[open]`; frozen device: the Hocket MIDI route must still work (check once).
- **MIDI Tool route:** none of this applies, Live owns the notes (the best property of that route).
- **Hardware safety:** limit notes per second per port (serial MIDI, 31.25 kbaud ≈ 1 ms per 3 bytes) [sourced: MIDI Fact Sheet, serial cables]; 8 voices at 16th notes is far below that.

## 6. Options compared

| # | Route | Voices → destinations | Timing | Needs from user | Verdict |
|---|---|---|---|---|---|
| A | **MIDI Effect `midiout` → Instrument Rack, key zone per voice, External Instrument per chain** | 8 chains, hardware channel per chain | metro/vector, ≈ Ableton's own sequencers | build one rack (we can ship an `.adg` preset later) | **primary** |
| B | MIDI Tool (Generator/Transformation) writes clips | per track (duplicate clips) | Live-exact, stop/loop safe | apply, duplicate clips | **fallback, and "frozen result" option** |
| C | Audio Effect/Instrument + `live.routing midi_outputs 0` → hardware or one track | one destination per device | as A | menu setup | extra, one voice or one chain per instance |
| D | `send`/`receive` satellites with a voice-port device per destination | N devices | as A + message hop | N small devices | last resort |
| E | `ControlSurface.send_midi` | any channel, hardware only | API-thread, unknown | enable a control surface in Preferences | hardware only, test O3 |
| F | gen~ → DC pitch/gate on `plugout~` pairs, routed to interface | 8 stereo pairs | sample accurate | DC-coupled interface, calibration | **second route, for CV synths** |
| G | Channel in the stream (1..8) read by something downstream | — | — | — | **not possible** (Live collapses, §1.1) |

## 7. Recommendation

**Primary: A.** Hocket as a **MIDI Effect** (`midiin` for transport/notes in, `midiout` out; no `live.routing` needed, and a MIDI Effect cannot have one anyway)
generating notes with `metro @quantize`-style grid timing derived from `plugsync~`, followed by an **Instrument Rack of 8 key-zoned chains**, one External
Instrument (or a Live instrument, or a VST) per chain. Engine rule that follows from it: *each voice has a disjoint register*; make the registers a visible
part of the face (one cue per signal: the voice IS its register band). Optionally a rack `.adg` is generated by the workbench later. Loses: free voice crossing;
channel number cannot be the voice id.

**Fallback: B**, the MIDI Tool: same engine in TypeScript as a Generator (all voices into one clip, registers as A) and a Transformation (`voice k of N`
per duplicated clip). Gains: Live-exact timing, stop/loop safety, per-note probability. Loses: no live feedback, no `plugsync~`, panel ≈ 147 px high.
**Second route for CV synths: F** (an audio-rate variant from the same engine), kept apart from the MIDI path.

### Must be tested in Live by the user [open]

| # | Test | Decides |
|---|---|---|
| O1 | Max MIDI Effect `noteout` on channels 1..8 → External Instrument and → "MIDI To: External port, ch n": are the note channels kept or overwritten? Also: Instrument Rack key zones with notes from a Max MIDI Effect: do chains see the notes and the right pitches? | whether A can also use channels on the last hop; basic validity of A |
| O2 | Audio Effect / Instrument with `live.routing midi_outputs`: list of types (does "external device" appear?), is MIDI Instrument allowed, what channel arrives | route C, and the correction to the CA note |
| O3 | `ControlSurface.send_midi` to a hardware port from a device (one note, scope on the MIDI monitor) and its timing against route A | route E |
| O4 | Timing: record Hocket notes (A) at 120/150 BPM, 1/16 and 1/64, read the clip's note starts; same with the MIDI interface into a hardware recorder if available. Confirm `adstatus`/`dspstate~`: Overdrive and SIAI (check C5) | whether A needs the `sig~`/gen~ clock path |
| O5 | Audio Effect and Instrument with `plugout~ 1 2 3 5 7 …` + eight `audio_outputs` routings (copy of the Performer scheme): does it work in 12.4, and is the delay equal on all pairs | route F and 8 voices → 8 tracks |
| O6 | CV: DC-coupled interface, DC level out of a device, calibration, latency vs MIDI path | route F |
| O7 | Stop, loop jump, tempo change, delete device while notes are held, freeze track: any hanging notes on hardware (A) | §5 rules |
| O8 | MIDI Tool: v8/v8ui panel allowed, panel width, `live.miditool.out` with 8 × 64 notes, apply speed, undo | route B |

## Sources

- Local: `/Applications/Max.app/Contents/Resources/C74/docs/refpages/m4l-ref/{live.routing,live.miditool.in,live.miditool.out}.maxref.xml`,
  `.../refpages/max-ref/{midiout,noteout,midiflush,makenote,midiformat}.maxref.xml`, `.../refpages/msp-ref/{plugsync~,plugphasor~}.maxref.xml`;
  `.../docs/userguide/content/{scheduler,sample_accurate_messages,midi}.json`, `.../content/m4l/{live_limitations,live_midieffects,live_miditools,live_timing,live_audiodevices}.json`;
  Ableton read-only: `/Applications/Ableton Live 12 Suite.app/Contents/App-Resources/Misc/{Max MIDI Tools,Max Devices}/*.amxd`; `~/Music/Ableton/Factory Packs/{Sequencers,Creative Extensions,Performance Pack by Iftah,CV Tools}/…`.
- https://docs.cycling74.com/apiref/lom/deviceio/ ; https://docs.cycling74.com/apiref/lom/track/ ; https://docs.cycling74.com/apiref/lom/controlsurface/
- https://cycling74.com/articles/what's-new-in-live-11-part-1 ; https://cycling74.com/articles/audio-routings-a-new-system-for-multi-channel-routing-in-ableton-live
- https://docs.cycling74.com/userguide/mc/mc_maxforlive_interface/ ; https://github.com/h1data/M4L-ioRouting-js
- https://www.ableton.com/en/live-manual/12/routing-and-i-o/ ; https://www.ableton.com/en/live-manual/12/midi-tools/ ; https://www.ableton.com/en/live-manual/12/midi-fact-sheet/ ; https://www.ableton.com/en/packs/cv-tools/ ; https://help.ableton.com/hc/en-us/articles/4409113250322
- Forum (secondary, mostly undated or old): https://cycling74.com/forums/m4l-about-multiple-midi-channel-outputs-in-ableton-live ;
  https://cycling74.com/forums/send-midi-from-max-effect-to-another-andor-multiple-midi-tracks-in-the-set ;
  https://cycling74.com/forums/-noteout-to-multiple-midi-tracks-or-midi-channels ;
  https://cycling74.com/forums/metro-for-syncing-to-live-transport-quantized-midi-note-output ;
  https://cycling74.com/forums/accurate-midi-to-audio-timing-max-instrument-in-ableton-live

Caveats: web pages were read through a summarising fetch tool, so quotes are the tool's extracts, not verified page text; the Live 12 manual chapters on Racks, External Instrument
channel override and MPE Control were not read in full.
