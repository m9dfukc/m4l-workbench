# tg — inventory of the original (TG-1S v1.1)

Analysis of the Reaktor ensemble **TG-1S v1.1** (03/2023), the template and inspiration for the
device `tg`, an original design inspired by it (user, 2026-11-30; sources in
`reference/reaktor/README.md`). This file
records what the original **is**: settings, module types, structure, panel controls, tables, Core
cells, internal connections, snapshot banks. What it *does* is in `signal-flow.md`; what we decide
to do about it will be in `port-decisions.md`.

Evidence markers as in `AGENTS.md`, plus:

- **[observed: parser]**: read from the ensemble file by the local parser (`tools/local/`, the
  user's private tools repository, never published). Field meanings are inferences; each one names
  the check that fixes it.
- **[observed: aliasing]**: a module type ID that the aliasing port fixed with a screenshot
  (`devices/aliasing/docs/inventory.md` §2); the IDs are the same in Reaktor 5 and 6 files
  [measured: the aliasing ensemble's R5 file and its R6 re-save agree module for module, see
  "Parser status"].
- **[observed: info text]**: from the ensemble's own info texts (paraphrased, never quoted here).

**[observed: probe <time>]** marks a screenshot taken through `orca computer` during the remote-control
probe on 2026-11-30 (17:21–17:31) in the user's Reaktor session (audio off, nothing saved), kept
privately in `tools/local/out/tg/probe/` with the time in the file name. They show the instrument
panel, the ensemble level, `tg parlaball`, `inf norm`, `AmpControl`, and the Function/Info/View/Connect
pages of `Peak Detect.` and the `Amp1` fader. Parser fields they fix: the parameter ID is the
**Automation ID** (Amp1: 18 in both); the field read as "steps" is the **Mouse Resolution** (127); a
fader also has Default, Step Size, Fine-tuning Factor and an "ID for Files" that the parser does not
decode yet. The first screenshot (17:21) confirms the panel labels (the four channels are FreqReadPos, AmpReadPos, FMFreq, BandPassFreq; per-voice
sync shows divisions such as 2/1, 1/4T, 1/16 or Off; the reverb's unlabelled knob is "Decay"; the
editor modes are Randomize, Draw, Morph), "Voices: 8" and type 185.

**[observed: capture <time>]** marks a screenshot of the capture session on 2026-11-30 (17:42–17:54,
same conditions: the user's Reaktor session, audio off, only navigation and selection, nothing saved,
no panel control touched; at 18:05, with the user's OK, the panel's A/B view button for View B and
back), kept privately in `tools/local/out/tg/captures/` as
`2026-11-30-<HHMM>-<what>.jpg`. It took the capture list (§11): the Properties pages of both Audio
Tables, the smoothers, oscillators, filter, crossfades, pan, the Boost and Out modules, the ensemble
and the instrument; the module type of every row that was still *?* in the voice and output paths;
and structure screenshots of every level with Reaktor's module sorting shown (purple number bars,
already switched on in the user's session). What is still *?* below rests on the parser alone.

**Not in this file on purpose:** snapshot values, the stored table contents, the info texts and the
library paths embedded in the file (they name third parties' folders). They stay local
(`tools/local/out/tg/`, see "Local outputs").

## Sources

| Input | Notes |
|---|---|
| `reference/reaktor/TG-1S_v1.1.ens` | Reaktor 6 ensemble: NI `hsin` container; the record stream (`KEnsemble`, 1749 `KSModul`, 1915 `KInPort`, 1607 `KOutPort`) lies in one data frame of type 104; snapshot banks are separate container items [observed: parser]. **Re-saved by the user on 2026-11-30** (adds the bank `m9dfukc`); its structure equals the 2023 study copy `learning/TG-1S_v1.1-studying.ens` byte for byte in the netlist dump [measured: 2026-11-30]. Analysed copy: SHA-256 `a6898c77…` (16:44 save; `reference/reaktor/README.md`). A later save (22:31) adds two snapshots and drops the unconnected Sine Sync with its two constants (1746 modules; `presets.md` §1.1). |
| `reference/reaktor/learning/` | The user's study copies (2023–2024) and two older third-party ensembles; §9 |
| Info texts in the file | Authorship chain and short manuals of the embedded macros [observed: info text] |

### Parser status (2026-11-30)

The parser that read the aliasing ensemble (Reaktor 5, 2008) now reads Reaktor 6 files too. Checks
[measured: runs 2026-11-30]:

- **R5 unchanged:** the 2008 aliasing `.ens` dumps byte-identical to the reference dump of 2026-11-24
  (text, JSON, snapshot and table exports).
- **R6 against R5:** the Reaktor 6.5.2 re-save of the aliasing instrument (`Aliasing Synth.ism`)
  gives the same 323 modules in the same order with the same types, child counts, wiring and
  parameter blocks (min/max/steps/parameter ID) as the R5 file; the only differences are the
  two XY parameter sets (R6 header shows the X set) and 4 labels the heuristic misses.
- **TG-1S:** 1749 of 1749 modules placed in the tree; 4 Core documents decompressed; 6 snapshot banks
  read.
- **Study copies:** all 8 Reaktor 6 copies parse. The two Reaktor 5 ensembles in `learning/` still
  fail (other child-count layouts), which does not matter for TG-1S.

What the R6 decoding adds [observed: parser, each verified as stated]:

| Field | Where | Verified by |
|---|---|---|
| Container | NI `hsin` item tree; record stream in the frame of type 104 inside a subtree item; `NRKT` header for `.ism` | parse of both files consumes every byte of the item tree |
| Module ID | u32 after the type ID, unique per file | — |
| Child count | after the module's closing `]`: u32 4, u32 count | aliasing R6 = R5 counts (323/323); TG-1S 1749/1749 |
| Macro terminal → port | u32 at the end of a terminal record | port names match terminal labels where both exist (390 of 407; the rest have no readable label) |
| Parameter header | min, max, mouse resolution, Automation ID of panel elements and constants | aliasing R6 = R5 values; field names fixed by the probe (Amp1) |
| **Internal connections** | two ID lists in the parameter header (sends, receives) | reproduces the aliasing ICs the screenshots showed (aliasing §7 had them [open]) |
| Instrument voices | u32 in the instrument record | TG-1S 8, study copy "four-voices" 4 |
| Snapshot banks | container items, UTF-16 names; values decoded (61 entries per snapshot, normalised) | bank `m9dfukc` = the user's own 6 snapshots; decoding checked against capture 17:54 (`presets.md` §1.4) |
| Core cells | zlib-compressed documents in the ensemble header | decompress to the cell's structure text |

Not decoded (raw only): module Properties beyond the parameter header (filter/oscillator modes,
table interpolation and clip/wrap, smoother times), mono/poly flags, panel layout and views,
processing order.

### Cross-check (Gemini, Mode 5, 2026-11-30)

Gemini checked this file and `signal-flow.md` against the parser's dumps and code (no screenshots
exist yet): voices, oscillator wiring, the table write/read pair, the AmpTable without a write of its
own (the captures later showed it shares the FreqTable's data, §5), the adapter
and BPMSync formulas, the output chain and every IC link were confirmed from the dumps. Taken over:
type 553 = structure comments, type 240 not decided (clock or list), the randomators forward the X/Y
corner distances instead of random values (their eventSmoothers are dead), and a list of other dead
wiring (`signal-flow.md` §5). Gemini's confirmations rest on the same dumps as this file; they do not
replace the captures in §11.

**Second cross-check against the captures (Gemini, Mode 5, 2026-11-30, after the capture session):**
Gemini compared this file's §1, §2, §5, §11 and `signal-flow.md` §2–§4 with the capture screenshots
and the parser dumps. It confirmed all eight claims put to it: the shared table, the table Properties,
the module-sorting numbers and both "Z" markers (and the loop reasoning built on them), the
`OldNewParaSwitch` and `BPMSync` wiring, the Sync Pulse table (it read the 14 raw pairs from the file
itself; they match Rate/Duration in ticks at 24 per quarter), the smoother times, every type marked
"[observed: capture]", and that no wire in the 16 structure screenshots contradicts the netlist.
Rejected: its note that the `Out` level smoother has "Always Active" on (the orange icon belongs to
the event multiplier next to it, and the smoother's Function page shows only Mono/Mute, capture 17:52).

### Local outputs (private, `tools/local/out/tg/`, regenerate from the file)

| File | Content |
|---|---|
| `tg1s.txt`, `tg1s.json` | full record dump (tree, ports, wiring by index) |
| `tg1s-net.txt` | readable netlist per macro: type names, constants, panel ranges, wiring resolved through macro ports |
| `tg1s-net-flat.txt` | 1401 primary-to-primary edges |
| `tg1s-net-ic.txt`, `tg1s-net-panel.txt` | resolved internal connections; panel elements |
| `tg1s-container.txt`, `tg1s-types.txt` | container item tree; per-type summary |

Regenerate: `python3 -I tools/local/reaktor_dump.py <ens> --json tools/local/out/tg/tg1s.json >
tools/local/out/tg/tg1s.txt` and `python3 -I tools/local/reaktor_netlist.py <ens> [--ic|--panel|--flat]`.

## 1. Settings snapshot

| Setting | Value | Evidence |
|---|---|---|
| Instrument | one instrument "TG-1S PARLABALL" in the ensemble | [observed: parser] |
| Voices | **8** | [observed: parser] instrument record; the field reads 4 in the study copy "four-voices" (the user's 4-voice variant); [observed: capture 17:53] instrument Function page: Voices 8, Lock Voices off |
| Unison min/max | 1 / 1, Spread 0.05 | [observed: capture 17:53] instrument Function page ("Max Voices", "Min Voices"); these are the two u32 after the voice count in the parser |
| Voice allocation | Oldest; Automatic Voice Reduction off; Voice & MIDI slave to: None | [observed: capture 17:53] (matters little: no MIDI path) |
| Event loops | enabled (instrument and ensemble) | [observed: capture 17:53] |
| Ensemble level | Voices 1, Unison 1/1; snapshot master = the instrument; Look "Compact" | [observed: capture 17:53] ensemble Function page |
| Control rate (saved) | 400 Hz | [observed: parser] `KEnsemble` header; same in all 8 R6 copies |
| Tempo (saved) | 120 BPM | [observed: parser] `KEnsemble` header |
| Sample rate (saved) | 48 000 Hz in this save; 96 000 or 192 000 in the study copies | [observed: parser] — the field follows the machine at save time, so it says nothing about the original; the session ran at 48 000 (toolbar "Off 48000", audio off) [observed: capture 17:42]. The user plays this ensemble at 48 kHz and sometimes with Reaktor's 2× oversampling (user, 2026-11-30) |
| MIDI | no gate or note path in the sound: the instrument runs free (drone/rhythm generator) | [observed: parser] no Gate module (52); the other source modules are the 14 Sync Pulse clocks (240) and the Tempo Info (455) of the tempo sync [observed: capture 17:49], and one 5-output event module in `Random` (458) [hypothesis] |
| MIDI in | instrument channel 1, sustain/hold controllers inactive; MIDI out channel 1 | [observed: capture 17:53] instrument Connect page (matters little: no MIDI path) |
| Automation | instrument Max ID 65, 62 in use | [observed: capture 17:53] instrument Connect page; fits the parameter IDs 1–62 of §4 |
| Ensemble outputs | 16 channels; `Out 1`/`Out 2` carry L/R, channels 3–16 carry per-voice X/Y signals and are not routed to hardware in this save | [observed: parser] labels of the 16 output modules |
| Panel views | View A = full panel, View B = XY only | [observed: info text]; View A [observed: capture 17:54, `panel-viewA`]; View B [observed: capture 18:05, `panel-viewB-window`, A/B header button clicked with the user's OK and set back to A]: only the top-level XY, enlarged to 380 × 380 px, Object Type Scope, Fade Time 50 ms, no cursor |

## 2. Module type IDs

Numeric type IDs as stored, the module they stand for, and how sure that is. *?* marks a
hypothesis from port counts, port kinds (1 = audio, 2 = event, 3 = hybrid), constants and context.
The capture session (17:42–17:54) fixed every type in the voice, tempo-sync and output paths by its
Properties title, info text or structure label; the remaining *?* rows are control-layer or reverb
modules.

| ID | Module | In/out | Evidence |
|---|---|---|---|
| 4 / 5 / 6 | Macro / macro In / macro Out terminal | | [observed: aliasing] |
| 9 | Instrument (and ensemble root) | | [observed: aliasing] |
| 20, 22, 24, 25 | Knob/Fader, Button, Switch, XY | | [observed: aliasing] |
| 30 | Numeric readout | 1/0 | [observed: aliasing] |
| 100 | Constant | 0/1 | [observed: aliasing] |
| 110, 111, 114, 115 | Add, Multiply, Divide, Subtract | | [observed: aliasing] |
| 117 | Exp (pitch → Hz) | 1/1 | [observed: aliasing] |
| 163 | Router | 2–3/1 | [observed: aliasing] |
| 208 | Audio Table | 10/3 | [observed: aliasing] |
| 260 | LFO | 5/3 | [observed: aliasing] |
| 300 | 1-pole filter (P, In → HP, LP) | 2/2 | [observed: aliasing] |
| 360 | Saturator | 1/1 | [observed: aliasing]; info text [observed: capture 17:52]: soft saturation, output limited to ±2 for inputs beyond ±4 |
| 414, 415, 417, 420 | Separator, Value, Merge, Hold | | [observed: aliasing] |
| 442 | Voice Combiner | 1/1 | [observed: aliasing] |
| 451, 456 | From Voice; Voice Info (Min, Max → V, Vcs, Min, Max) | 2/1; 2/4 | [observed: aliasing; probe 17:31] |
| 452 | **Smoother "S"** with audio output: steps become linear ramps of the set Transition Time (ms) | 1/1 | [observed: capture 17:44, 17:47, 17:52] module info text; times read: `crossvoice` frx and arx 500 ms, `tg parlaball` fm 500 ms, `Out` level 20 ms; reverb delay times, loop gain and Mix **100 ms** [observed: capture 2026-12-01 000602, 000656, 000657] |
| 453 | **Smoother "S" with event output** (corrected 2026-12-01) | 1/1 | [observed: capture 2026-12-01 000228] info: the input is sampled at the control rate, steps become ramps clocked by it; Transition Time **100 ms** (the stored 200 is another field). In the randomators: the live XY → Mult path (`signal-flow.md` §5), not a dead one |
| 461 | Snapshot | 12/12 | [observed: aliasing] |
| 524 | Core Cell (event) | 1/1 | [observed: parser] its Core document decompresses to the cell (§6) |
| 531 | IC Send | 1/0 | [observed: aliasing] |
| 536 | Ensemble output channel | 1/0 | [observed: parser] labels "Out 1", "Out 2" |
| 27 | **Lamp** | 1/0 | [observed: capture 17:49] labels "1".."8", the per-voice sync indicators; range 0..1 |
| 31 | Meter? | 1/0 | labels L/R in `Out`, range −40..0 |
| 35 | Text (panel) | 0/0 | [observed: parser] stored texts ("V1", "BandPassFreq", …) |
| 36 | **Multi Text** (the input selects one of several texts) | 1/0 | [observed: capture 17:49] labels "SyncTime", "SyncLength"; the first SyncTime entry reads "1/32T" |
| 112 | **Negate** ("−x") | 1/1 | [observed: capture 17:54, label in `poly ch/selector/screen`] turns HiCut/LoCut 0..30 into shelf gains (reverb `Damp`) |
| 113 | **Reciprocal** ("1/x") | 1/1 | [observed: capture 17:54, same place] `1/steps` in the selector screens |
| 118 | **Exp** (Lvl → A): dB → linear amplitude | 1/1 | [observed: capture 17:52] module info text; `Out`: Level (dB) → multiplier |
| 120 | **Log** (F → P): Hz → pitch in semitones | 1/1 | [observed: capture 17:51] module info text; `Boost`: 500 and 2000 Hz → shelf P |
| 121 | **Modulo** (A, B → Div, Mod) | 2/2 | [observed: capture 17:54, label] integer part and remainder (`Rnd 0...1`, voice picking) |
| 124 | **Compare** (A, B → ">", "<=") | 2/2 | [observed: capture 17:46, 17:48] "Comparing Logic Function"; `OldNewParaSwitch` (FM vs 1, audio) and `BPMSync` (sync choice vs 13, event). That ">" gives 1 when A > B and "<=" the complement is read from the port names [hypothesis] |
| 125 | **Compare/Equal** (A, B → ">", "<", "=", "!=") | 2/4 | [observed: capture 17:54, label] editor logic in `poly ch` |
| 134 | ? (event logic) | 3/2 | editor/smoother logic only |
| 127 | **Square Root** | 1/1 | [observed: capture 17:51, label] `corr` macros blend in⁴ with √√in |
| 154 | **Selector/Scanner** (Pos, In 0..n): Curve None = switch, Linear/Sine = crossfade between the two inputs nearest Pos; optional Wrap | 3–17/1 | [observed: capture 17:46] module info text. `OldNewParaSwitch`'s instance is set to **Linear** (Min Num of Ports 2, Wrap off); with Pos = 0 or 1 from a Compare it still acts as a switch. The four in `4-corNer xY`'s "0-1 to 1-0" macros: **Linear**, Min Num of Ports 2, Wrap off [observed: capture 2026-12-01 000208] → `1 − Pos`. Other instances not read |
| 158 | **Crossfade** (X, In0, In1 → Out; wider instances carry more channels) | 3/1, 5/2, 9/4 | [observed: probe 17:31; capture 17:47] Curve **Linear** in both voice instances (Min Num of Ports 1); `corr` shape blend; FM and amplitude scaling by the table reads. Behaviour for X outside 0..1 is not a Property [open] |
| 159 | **Stereo Pan** (Pan, In → L, R) | 2/2 | [observed: probe 17:27; capture 17:48] Curve **Linear**; info text: left L = Max·In, R = 0; centre L = R = In; right L = 0, R = Max·In |
| 161 | Distributor? | 2/3–4 | editor routing to channels |
| 180, 181 | **Par FM** (P, F, A) and **Par Sync** (P, F, A, Snc, Ph): parabolic oscillators | 3/1, 5/1 | [observed: probe 17:31] P = −300; Reaktor shows its feedback marker "Z" at Par FM's F input. [observed: capture 17:47] Properties only Mono/Mute: **no oscillator mode** to choose (C5 settled); info texts: parabolic function "similar to sine wave", logarithmic P, linear F and A, Par Sync with a sync input |
| 185 | **Sine Sync** oscillator (P, F, A, Snc, Ph → Out) | 5/1 | [observed: probe screenshot 17:21, ensemble level] P = 45, A = 0.8, output unconnected (a leftover). It shows that a 5-input oscillator here has the ports P, F, A, Snc, Ph, which fits 181 |
| 240 | **Sync Pulse** ("Sync Pls."): pulses from the internal or MIDI clock; Properties Value, Rate, Duration | 0/1 | [observed: capture 17:49] 14 instances in `BPM Selector`, one per sync choice (rates in `signal-flow.md` §2, `BPMSync`). The pair stored after each record is **(Rate, Duration) in clock ticks at 24 per quarter note**: input 13 = 4/1 with 1/8 = (384, 12), input 0 = 1/16T with 1/32T = (4, 2) [observed: parser + capture, all 14 match] |
| 261 | **Slow Random** (F, A) (corrected 2026-12-01) | 2/1 | [observed: capture 2026-12-01 000824/000825] smoothed random steps at the control rate, F = cutoff of an internal 1-pole lowpass; reverb `Mod` macros (`reverb.md` §4) |
| 304 | **2-Pole Filter** (P, F, Res, In → HP, BP, LP) | 4/3 | [observed: probe 17:31] BP used. [observed: capture 17:47/17:48] Properties only Mono/Mute (no mode); not shown on the panel; info text: 12 dB/octave resonant multimode, unity gain in the passband, boost at the resonant frequency |
| 316 | **Hi Shelf EQ** (P, B in dB, In) | 3/1 | [observed: capture 17:51] `Boost` +9 dB at 2 kHz (mono module); reverb `Damp` Hi |
| 318 | **Lo Shelf EQ** (P, B in dB, In) | 3/1 | [observed: capture 17:51] `Boost` +9 dB at 500 Hz (mono module), before the Hi Shelf; reverb `Damp` Lo |
| 340 | **Single Delay** (Dly, In) (corrected 2026-12-01) | 2/1 | [observed: capture 2026-12-01 000655/000656] Linear Interpolation, Max Delay 1500 ms; reverb loop delay (`reverb.md`) |
| 342 | **Diffuser Delay** (Dly, Dffs, In): allpass with a feedback delay (corrected 2026-12-01) | 3/1 | [observed: capture 2026-12-01 000653/000654] Linear Interpolation, Max Delay 1000 ms; reverb `Diff` chains |
| 373 | **Peak Detect.** (Rel, In → Out) | 2/1 | [observed: probe 17:27/17:28] rectifies, attack 0, exponential release: to 1/10 of the peak in 2.3 ms at Rel 0, 23 ms at 20, 230 ms at 40, 2300 ms at 60 (module info text), i.e. τ = 10^(Rel/20) ms; Properties only Mono/Mute. "inf norm" divides the signal by it with Rel = 60: the limiter/compressor in the feedback (user, 2026-11-30) |
| 400, 401, 402 | ? / ? / Randomize? | 2–3/1 | `Rnd 0...1` library macro |
| 412 | Order (In → 1, 2, 3) | 1/3 | sequencing in every event macro |
| 455 | **Tempo Info**: current tempo in beats per second | 0/1 | [observed: capture 17:49] module info text; `BPM Selector` multiplies it by 60 |
| 413, 419, 447, 458, 462 | event modules ? | | control layer only |
| 418 | **Step Filter** ("StpFlt": In, Tol) (corrected 2026-12-01) | 2/1 | [observed: capture 2026-12-01 000900] passes an event only if it differs from the previous by more than Tol; reverb `phases` (Tol 0) and the randomators' eventSmoother |
| 260 (reverb) | LFO ports F, A, W, Snc, Ph → Sin, Tri, Pls | 5/3 | [observed: capture 2026-12-01 000814, 000823] Properties only Mono/Mute |
| 158 (reverb) | Crossfade, stereo instance, **Curve Sine** | 5/2 | [observed: capture 2026-12-01 000600] Mix of the reverb |
| 163 (randomators) | "Router" with Ctl, 1, 0 (legacy 2→1 relay) | 3/1 | [observed: capture 2026-12-01 000236] info: events at "1" pass if Ctl > 0, else those at "0" |
| 450 | **To Voice** ("To V": V, In) | 2/1 | [observed: probe 17:29] sends knob k to voice k |
| 464 | **Snap Value**: stores its input per snapshot, follows Morph and Random Merge | 1/1 | [observed: capture 17:52] `poly ch/snapshot`, 4 instances, polyphonic (Mono off), so one value per voice; range 0..1, Default 0.5, Clip off, Write Thru on |
| 526 | **Mouse Area** | 4/14 | [observed: capture 17:52, label] mouse x/y/button into the `poly ch` editor |
| 553 | Structure comment (text box) | 0/0 | [observed: parser] 90 instances; they hold explanatory text (the Scale macro's documentation, a forum link); found by the Gemini cross-check |

## 3. Structure tree

Child counts and order as stored [observed: parser]. Library-macro names are kept; library file
paths are left out.

```
Ensemble root (20): 16 output channels, 2 constants (45, 0.8) → type 185, the instrument
└─ TG-1S PARLABALL — instrument, 8 voices (69 children)
   ├─ R60L Reverb (36)        stereo reverb: Diff L/R (diffuser chains + 4 delay-modulated taps),
   │                          Damp ×2 (shelves), phases (4 LFO "Mod" macros); Size, RT, Daub,
   │                          HiCut, LoCut, Mix knobs
   ├─ inf norm (11)           stereo normaliser after the reverb
   ├─ TG8 (12)                the tone generator: knobs POWER, ALT
   │  ├─ adapter (21)         4 control channels → frx, arx, sm, f (three "corr" shaping macros)
   │  └─ tg parlaball (33)    per voice: crossvoice (2 Audio Tables), oscillators 181/180,
   │                          2-pole filter, inf norm, AmpControl (Amp1..8), BPMSync (sync per
   │                          voice, BPM Selector, BPMToFMFreq), OldNewParaSwitch, displays
   │                          (OldChView, DataView V1..V8View, XY "Oscillators")
   ├─ ch label (9)            channel-label switch (display)
   ├─ Random (27)             9 × "Rnd 0...1" + IC sends to POWER, ALT and the six reverb knobs;
   │                          buttons "all", "tg", "Rvrb"
   ├─ poly ch (15)            4 per-voice control channels a–d: snapshot (4 per-voice arrays),
   │                          rnd, draw/edit (randomize, draw, drag), selector, screen (XY views
   │                          EDIT, CH SEL), Mouse Area
   ├─ Out (15)                library stereo out: saturators, Level (dB), Mute, meters
   ├─ randoMation (9)         library macro, 4 randomators here (IC → the 4 Mult knobs), each with
   │                          an eventSmoother (Core cell "eventMin = 2.5") whose output is unconnected
   ├─ 4-corNer xY (34)        library macro: X/Y position → 4 corner distances → randomators → Mults
   ├─ Boost (13)              library "tiMbre": two shelving filters per channel
   ├─ XYOut (47)              per-voice table reads → ensemble outputs 3–16
   + top level: 4 Mult knobs (0.5..1.5) and 4 multipliers (channels × Mult), XY (−1..1, shows the
     table reads), X/Y knobs (0..0.7), reset button, Snapshot module → reset via IC, two voice
     combiners, Separator/Hold/IC (unconnected input), 24 text modules, 18 instrument outputs
```

## 4. Panel controls

Label, range, steps and parameter ID as stored [observed: parser]. "IC" = written by an internal
connection (§7). Values per snapshot stay local.

| Macro | Control | Range | Mouse res. | ID | Notes |
|---|---|---|---|---|---|
| top | Mult ×4 (channel 1–4) | 0.5 … 1.5 | 127 | 1–4 | scale the four `poly ch` channels; IC from randomators 1–4 |
| top | X, Y | 0 … 0.7 | 127 | 39, 42 | into 4-corNer xY |
| top | reset (button) | 0.35355 | 127 | 61 | sets X, Y to centre; IC from the Snapshot module |
| top | XY (display/pad) | −1 … 1 | 399 | 40 | x = FreqTable read, y = AmpTable read |
| TG8 | POWER | 0 … 1 | 127 | 17 | shape of channel 3 (FM); IC from Random. Default 0.504, step 1/127, knob "Big", **label hidden** [observed: capture 17:54] |
| TG8 | ALT | 0 … 1 | 127 | 16 | shape of channels 1–2 (table read positions); IC from Random. Same Properties as POWER [observed: capture 17:54] |
| tg parlaball | XY "Oscillators" | 0 … 8 | 127 | 37 | per-voice oscillator display |
| AmpControl | Amp1 … Amp8 | 0 … 1 | 127 | 18–25 | level of voice 1 … 8 |
| BPMSync | 1 … 8 (sync choice per voice) | 0 … 15 | 127 | 26–33 | 0–13 = a clock division, 14 = free, 15 = manual trigger [hypothesis from the selector wiring] |
| BPM Selector | SyncLength | 0 … 6 | 127 | 62 | ×8 … ×0.125 |
| BPM Selector | SyncPhase | −1 … 1 | 127 | 34 | phase input of the synced oscillator |
| BPM Selector | TrigManualSync (button) | 0 … 1 | 127 | 35 | |
| OldChView | ChToTrack | 1 … 8 | 127 | 36 | which voice the numeric displays follow |
| R60L Reverb | Size | −48 … 60 | 127 | 12 | IC from Random |
| R60L Reverb | Decay (panel label; no label in the structure) | 0 … 120 | 127 | 8 | IC from Random |
| R60L Reverb | Daub | 0 … 2 | 127 | 7 | modulation depth; IC from Random |
| R60L Reverb | HiCut, LoCut | 0 … 30 | 127 | 9, 10 | shelf cuts; IC from Random |
| R60L Reverb | Mix | 0 … 1 | 127 | 11 | IC from Random |
| Random | three buttons (all / tg / Rvrb) | 0 … 1 | 127 | 13, 14, 15 | "all" fans out by IC |
| poly ch | XY views EDIT, CH SEL; channel XY | 0 … 1 | 799 / 255 | 44, 50, 48 | editor and channel display |
| poly ch / rnd | two buttons | 0 … 1 | 127 | 46, 47 | randomise channel values |
| randoMation | randomator speed ×4 | 0 … 500 | 200 | 53, 55, 57, 59 | no effect: feeds only the dead eventSmoother (§6) |
| randoMation | randomator on ×4, global on | 0 … 1 | 127 | 54, 56, 58, 60, 52 | open the XY → Mult path per Mult knob |
| Out | Level | −48 … 6 dB | 127 | 5 | |
| Out | Mute | 1 … 0 | 127 | 6 | |
| ch label | Switch (8 labels) | 0 … 1 | 127 | 43 | display |

Displays (no parameters): 55 numeric readouts (per-voice FM, BandPass, read positions, BPM, predicted
BPM), 8 sync lamps, 9 sync-time displays, 2 meters.

Panel View A [observed: capture 17:54, `panel-viewA`]: the knob row under the XY shows four knobs
captioned X, Y, "LET AURO" and "GOOTCH" (panel texts). Since POWER and ALT hide their labels, these
captions are theirs: **LET AURO = POWER, GOOTCH = ALT** [observed: parser + capture 17:54: the decoded
POWER / ALT of the recalled snapshot "005 tension .." are 0.574803 / 0.19685, the panel shows 0.5748 /
0.1969; `presets.md` §1.4]. The four Mult knobs do not
appear in View A.

## 5. Audio Tables

Both in `tg parlaball/crossvoice` [observed: parser]; Properties [observed: capture 17:43/17:44]:

| Label | Ports used | Value range | Size | Stored data |
|---|---|---|---|---|
| `FreqTable` | RX ← frx (smoothed), WX ← V − 1, In ← the voice's output, W = 1 | −1 … 1 | 64 × 1 | yes: entries 0–7 = one sample per voice at save time, 8–15 older values |
| `AmpTable` | RX ← arx (smoothed) only | −1 … 1 | 64 × 1 | the same data (below) |

The Function pages of the two modules are identical [observed: capture 17:43, 17:44]:

| Property | Value |
|---|---|
| Status | Mono **off** (polyphonic module), Mute off |
| Size | X 64, Y 1 |
| File | the same table file ID, **Clients 2** |
| Init Mode | **Backup With Structure** (the data is saved with the ensemble and loaded at start; not Zero Initialize, not Load From File) |
| Value range | Min −1, Max 1, Default 0, Stepsize 0, Num Step 0 |
| Interpolation | **X** (linear between neighbouring entries) |
| Clip/Wrap XY | **Clip** |
| Units | X: Index, Y: Index (RX, WX count entries, 0 … 63) |
| Info | empty; Connect page not available for tables |
| View (panel) | Multi Line, 316 × 20 px, Y Auto Fit, Value Auto Fit, X grid step 1, View A, label shown |

**The AmpTable is a second read head on the FreqTable's data**: both modules are clients of one table
(same file ID, "Clients 2"), and their panel displays show the same contour at 17:42 and 17:54
[observed: capture]. So `a` is, like `f`, a sample written by one of the voices (or a stored entry
beyond index 7), read at its own position `arx`; the amplitude path is live, not constant. Reaktor
Audio Tables are one memory for all voices, which is what makes the cross-voice read work
[hypothesis, consistent with the study copy "no-table", which rebuilds `crossvoice` with From/To
Voice]. The displays also mark positions: the FreqTable shows markers at 0 … 7 (the write slots
V − 1), the AmpTable at the read positions of the current snapshot (e.g. 4.56 and 5.14, which match
the AmpReadPos readouts) [observed: capture 17:54, `panel-viewA`].

Not visible in the Properties: whether a read in the module that also writes (the FreqTable) sees the
value written in the same sample, and in which order the 8 voices pass a module [open] → render
(see `signal-flow.md` §4).

## 6. Core cells

Four instances of one event Core cell, labelled "eventMin = 2.5", one per randomator's eventSmoother
[observed: parser]. The decompressed Core document holds a library "Clip Min" macro (an event
clipped from below at 2.5, threshold changes do not fire events) and an automatically inserted
"legacy R5 SR" compatibility macro, so the cell came from Reaktor 5 [observed: parser, Core document
strings]. In this ensemble the cells are **dead**: the eventSmoother that holds each one has its
output unconnected [observed: parser; Gemini cross-check 2026-11-30]. There is no Core DSP in the
sound path.

## 7. Internal connections (IC)

Resolved from the parameter headers [observed: parser]:

| From | To |
|---|---|
| Random: IC sends `k1`, `k2` | TG8 POWER, ALT |
| Random: IC sends `sz`, `rt`, `hd`, `ld`, `mx`, `db` | reverb Size, RT, HiCut, LoCut, Mix, Daub |
| Random: button "all" | poly ch/rnd button, Random buttons "tg" and "Rvrb" |
| randoMators 1–4: IC sends | the four Mult knobs; what they send is the inverted, smoothed corner distance of the X/Y point, not a random value (`signal-flow.md` §5) |
| Random: IC send `tg` | no target (dead) |
| randoMation global on | randomators 1–4 on |
| top-level IC send after the Snapshot module (value 1) | reset button (XY to centre, so Mults return to 1) |
| top-level IC send after Separator/Hold | Random "all" button (its input is unconnected, so dead) |

These links are UI behaviour (randomise, reset), not DSP.

## 8. Snapshot banks

Six banks [observed: parser]; names and counts only (values stay local):

| Bank | Snapshots | Note |
|---|---|---|
| Bank 1 | 0 | |
| Mongrel | 51 | the TG-1S author's bank (names like Init, QuietLoud, RhythmicJunk, GhostHouse, Fader) |
| lAZyfISh | 100 | carried over from TG-8H |
| Light Speed Drivers | 101 | "S 1" … "S 100" |
| LSD / LF | 50 | "W 1" … "W 50" |
| m9dfukc | 6 | **the user's own**, saved 2026-11-30 (4 at 16:44, 6 in the 22:31 save) |

Snapshot values are per "ID for Files" of each panel element plus the per-voice arrays of `poly ch`;
decoded and converted into presets of tg A: `presets.md`.

## 9. The user's study copies

What the parser shows of each (the user's own description is [open]):

| Copy | Modules | Top-level macros kept |
|---|---|---|
| studying | 1749 | all (structure = the original's) |
| studying-2 | 1618 | all |
| four-voices | 1517 | all; instrument set to 4 voices |
| studying-minimal | 1200 | without reverb and XYOut |
| studying-minimal-2 | 957 | also without randoMation and 4-corNer xY; no Core cells |
| no-table | 1015 | like minimal-2; `crossvoice` rebuilt with From/To Voice and per-voice "Amp" source knobs |
| no-table-2 | 1278 | like minimal, with the no-table `crossvoice` |
| test-with-euroreakt | 4232 | a different ensemble around TG-1S (538 Core documents) |

## 10. Embedded library material and authorship

[observed: info text and macro labels] The ensemble is a chain of modifications (TG-8H → TG-8H Live →
TG-1S) by three authors and embeds library macros by others: the R60L reverb, randoMation and
4-corNer xY (from the TG-8H Live author's library), an eventSmoother credited to a third person, an
"Out Stereo" macro, a "tiMbre" boost and a "Scale" macro linked to an NI forum thread. The authors are
named loosely in the device README; library macros may be studied and their behaviour re-derived, as
is common practice in the Reaktor community, without copying (user, 2026-11-30).

## 11. Capture list (Reaktor 6.5.2, standalone, audio off)

Each capture names the screenshot file it produces, so every fact can be traced. Screenshots stay
local in `tools/local/out/tg/probe/` (probe) and `tools/local/out/tg/captures/` (capture session),
named `2026-11-30-<HHMM>-<what>.jpg`; copies of both lie in `reference/reaktor/screenshots/`. For every element named, the Properties pages **Function, View
and Connect** all matter, not only the structure panes (user, 2026-11-30); for modules that are not
panel elements Reaktor greys out View and Connect, so Function and Info are all there is.

| ID | What | Status |
|---|---|---|
| C1 | Ensemble and instrument Properties (voices, unison, allocation, MIDI, automation); sample rate and control rate | **Done** [observed: capture 17:53, `ensemble-*`, `instrument-*`; §1]; sample rate from the user (48 kHz, sometimes 2× oversampling). The control rate (400 Hz) rests on the parser; it lives in Reaktor's Settings, out of the remote control's reach, and matters little (no LFOs in the voice) |
| C2 | The panel in View A and View B | **Done**: View A (`panel-viewA`, 17:54), View B (`panel-viewB-window`, 18:05) |
| C3 | Type of every *?* module in the voice, sync and output paths | **Done** [observed: capture 17:46–17:54; §2]: 27, 36, 112, 113, 118, 120, 121, 124, 125, 127, 154, 240, 316, 318, 452, 455, 464, 526 (probe: 158, 159, 180, 181, 185, 304, 373, 450, 456). Still *?*: 31, 134, 161, 261, 340, 342, 400–402, 413, 418, 419, 447, 453, 458, 462 (control layer, reverb, dead randomator path) |
| C4 | `FreqTable` and `AmpTable` Properties and AmpTable's data | **Done** [observed: capture 17:43/17:44; §5]: shared table, Clients 2, Backup With Structure, X interpolation, Clip, Index units |
| C5 | Oscillator mode of 180/181 | **Done**: there is none, Properties only Mono/Mute [observed: capture 17:47] |
| C6 | Peak Detect (probe), filter 304, smoothers 452 | **Done** [observed: capture 17:44–17:52]: filter without mode Properties; smoothers 500 ms (frx, arx, fm) and 20 ms (Out level). The user's "damping time" is the Peak Detect's Rel (user, 2026-11-30) |
| C7 | Module sorting and feedback markers in `tg parlaball`, `crossvoice`, `OldNewParaSwitch` | **Done** [observed: capture 17:43–17:48]; order and "Z" markers in `signal-flow.md` §4 |
| C8 | Structure screenshot of each level | **Done**: instrument (17:51), `TG8` (17:45), `adapter` (17:51) and its first `corr` macro, `tg parlaball` (17:44), `crossvoice` (17:43), `OldNewParaSwitch` (17:46), voice `inf norm` (17:48), `BPMSync` (17:48), `BPM Selector` (17:49), `Boost`, `Out`, stereo `inf norm`, `poly ch`, `poly ch/snapshot`, `poly ch/selector/screen` (17:51–17:54), ensemble (17:53). Gemini Mode 5 found no wire that contradicts the parser ("Cross-check" above) |
