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
editor modes are Randomize, Draw, Morph), "Voices: 8" and type 185. Everything else still rests on the
parser, so the capture list (§11) asks for screenshots and tooltips that confirm the types marked *?*.

**Not in this file on purpose:** snapshot values, the stored table contents, the info texts and the
library paths embedded in the file (they name third parties' folders). They stay local
(`tools/local/out/tg/`, see "Local outputs").

## Sources

| Input | Notes |
|---|---|
| `reference/reaktor/TG-1S_v1.1.ens` | Reaktor 6 ensemble: NI `hsin` container; the record stream (`KEnsemble`, 1749 `KSModul`, 1915 `KInPort`, 1607 `KOutPort`) lies in one data frame of type 104; snapshot banks are separate container items [observed: parser]. **Re-saved by the user on 2026-11-30** (adds the bank `m9dfukc`); its structure equals the 2023 study copy `learning/TG-1S_v1.1-studying.ens` byte for byte in the netlist dump [measured: 2026-11-30]. Analysed copy: SHA-256 `a6898c77…` (16:44 save; `reference/reaktor/README.md`) |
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
| Snapshot banks | container items, UTF-16 names | bank `m9dfukc` = the user's own 4 snapshots |
| Core cells | zlib-compressed documents in the ensemble header | decompress to the cell's structure text |

Not decoded (raw only): module Properties beyond the parameter header (filter/oscillator modes,
table interpolation and clip/wrap, smoother times), mono/poly flags, panel layout and views,
processing order.

### Cross-check (Gemini, Mode 5, 2026-11-30)

Gemini checked this file and `signal-flow.md` against the parser's dumps and code (no screenshots
exist yet): voices, oscillator wiring, the table write/read pair, the unwritten AmpTable, the adapter
and BPMSync formulas, the output chain and every IC link were confirmed from the dumps. Taken over:
type 553 = structure comments, type 240 not decided (clock or list), the randomators forward the X/Y
corner distances instead of random values (their eventSmoothers are dead), and a list of other dead
wiring (`signal-flow.md` §5). Gemini's confirmations rest on the same dumps as this file; they do not
replace the captures in §11.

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
| Voices | **8** | [observed: parser] instrument record; the field reads 4 in the study copy "four-voices" (the user's 4-voice variant) |
| Unison min/max | 1 / 1 | [observed: parser] the two u32 after the voice count; meaning [hypothesis] |
| Control rate (saved) | 400 Hz | [observed: parser] `KEnsemble` header; same in all 8 R6 copies |
| Tempo (saved) | 120 BPM | [observed: parser] `KEnsemble` header |
| Sample rate (saved) | 48 000 Hz in this save; 96 000 or 192 000 in the study copies | [observed: parser] — the field follows the machine at save time, so it says nothing about the original; Host vs Fixed is [open] → C1 |
| MIDI | no gate or note path in the sound: the instrument runs free (drone/rhythm generator) | [observed: parser] no Gate module (52); the only unidentified source modules are clocks (240), the tempo source (455) and one 5-output event module in `Random` (458) [hypothesis] |
| Assign mode, reassign, MIDI channel | — | [open] → C1 (matter little: no MIDI path) |
| Ensemble outputs | 16 channels; `Out 1`/`Out 2` carry L/R, channels 3–16 carry per-voice X/Y signals and are not routed to hardware in this save | [observed: parser] labels of the 16 output modules |
| Panel views | View A = full panel, View B = XY only | [observed: info text]; layout [open] → C2 |

## 2. Module type IDs

Numeric type IDs as stored, the module they stand for, and how sure that is. *?* marks a
hypothesis from port counts, port kinds (1 = audio, 2 = event, 3 = hybrid), constants and context;
the capture list C3 asks for a hover tooltip on one instance of each.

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
| 360 | Saturator | 1/1 | [observed: aliasing] |
| 414, 415, 417, 420 | Separator, Value, Merge, Hold | | [observed: aliasing] |
| 442 | Voice Combiner | 1/1 | [observed: aliasing] |
| 451, 456 | From Voice; Voice Info (Min, Max → V, Vcs, Min, Max) | 2/1; 2/4 | [observed: aliasing; probe 17:31] |
| 452, 453 | "S" modules (aliasing [open]) | 1/1 | 452: hybrid in, audio out, a time-like property (20, 100, 500) → **audio smoother?**; 453: event → event, property 200 → **event smoother?** |
| 461 | Snapshot | 12/12 | [observed: aliasing] |
| 524 | Core Cell (event) | 1/1 | [observed: parser] its Core document decompresses to the cell (§6) |
| 531 | IC Send | 1/0 | [observed: aliasing] |
| 536 | Ensemble output channel | 1/0 | [observed: parser] labels "Out 1", "Out 2" |
| 27 | Lamp? | 1/0 | labels "1".."8" next to per-voice sync indicators |
| 31 | Meter? | 1/0 | labels L/R in `Out`, range −40..0 |
| 35 | Text (panel) | 0/0 | [observed: parser] stored texts ("V1", "BandPassFreq", …) |
| 36 | Multi Display? / text display | 1/0 | labels "SyncTime", "SyncLength" |
| 112 | Negate (−x)? | 1/1 | turns HiCut/LoCut 0..30 into shelf gains (reverb `Damp`) |
| 113 | Reciprocal (1/x)? | 1/1 | `1/steps` in the selector screens |
| 118 | dB → amplitude? | 1/1 | `Out`: Level (dB) → multiplier |
| 120 | Hz → pitch (Log F)? | 1/1 | `Boost`: constants 500 and 2000 → filter P |
| 121 | Modulo (A, B → Div, Mod) | 2/2 | integer part and remainder fit every use (`Rnd 0...1`, voice picking) |
| 124 | Compare? | 2/2 | threshold tests (sync selection vs 13, FM vs 1) |
| 125, 134 | ? (event logic) | 2/4, 3/2 | editor/smoother logic only |
| 127 | Square root? | 1/1 | `corr` macros blend in⁴ with √√in |
| 154 | Selector (Pos, In 0..n) | 3–17/1 | discrete selection everywhere (sync divisions, channel views) |
| 158 | **Crossfade** (X, In0, In1 → Out; wider instances carry more channels) | 3/1, 5/2, 9/4 | [observed: probe 17:31] `corr` shape blend; FM and amplitude scaling by the table reads |
| 159 | **Stereo Pan** (Pan, In → L, R) | 2/2 | [observed: probe 17:27] per-voice output to the two voice combiners |
| 161 | Distributor? | 2/3–4 | editor routing to channels |
| 180, 181 | **Par FM** (P, F, A) and **Par Sync** (P, F, A, Snc, Ph): parabolic oscillators | 3/1, 5/1 | [observed: probe 17:31] P = −300; Reaktor shows its feedback marker "Z" at Par FM's F input; oscillator mode Properties [open] → C5 |
| 185 | **Sine Sync** oscillator (P, F, A, Snc, Ph → Out) | 5/1 | [observed: probe screenshot 17:21, ensemble level] P = 45, A = 0.8, output unconnected (a leftover). It shows that a 5-input oscillator here has the ports P, F, A, Snc, Ph, which fits 181 |
| 240 | Clock? | 0/1 | 14 instances in `BPM Selector`, each selected by one sync choice; after each record a pair (384, 12), (192, 12) … (3, 3), (64, 3) … (4, 3), (4, 2) [observed: parser, raw]; meaning [open]. Its parameter header looks like a panel element's (Gemini cross-check), so "List" is the alternative reading |
| 261 | ? | 2/1 | reverb `Mod` macros |
| 304 | **2-Pole Filter** (P, F, Res, In → HP, BP, LP) | 4/3 | [observed: probe 17:31] BP used |
| 316, 318 | High shelf? / Low shelf? (P, gain, In) | 3/1 | `Boost` +9 at 2 kHz / 500 Hz; reverb `Damp` Hi/Lo |
| 340 | Single delay? (Dly, In) | 2/1 | property max 1500 ms |
| 342 | Diffuser? (Dly, Dffs, In) | 3/1 | reverb `Diff` chains, property max 1000 ms |
| 373 | **Peak Detect.** (Rel, In → Out) | 2/1 | [observed: probe 17:27/17:28] rectifies, attack 0, exponential release: to 1/10 of the peak in 2.3 ms at Rel 0, 23 ms at 20, 230 ms at 40, 2300 ms at 60 (module info text), i.e. τ = 10^(Rel/20) ms; Properties only Mono/Mute. "inf norm" divides the signal by it with Rel = 60: the limiter/compressor in the feedback (user, 2026-11-30) |
| 400, 401, 402 | ? / ? / Randomize? | 2–3/1 | `Rnd 0...1` library macro |
| 412 | Order (In → 1, 2, 3) | 1/3 | sequencing in every event macro |
| 413, 418, 419, 447, 455, 458, 462 | event modules ? | | control layer only; 455 delivers the tempo (×60 → BPM) [hypothesis] |
| 450 | **To Voice** ("To V": V, In) | 2/1 | [observed: probe 17:29] sends knob k to voice k |
| 464 | Snap Value Array? (per voice, per snapshot) | 1/1 | the per-voice channel values of `poly ch` |
| 526 | Mouse Area? | 4/14 | mouse x/y/button into the `poly ch` editor |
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
| TG8 | POWER | 0 … 1 | 127 | 17 | shape of channel 3 (FM); IC from Random |
| TG8 | ALT | 0 … 1 | 127 | 16 | shape of channels 1–2 (table read positions); IC from Random |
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

## 5. Audio Tables

Both in `tg parlaball/crossvoice` [observed: parser]:

| Label | Ports used | Value range | Size | Stored data |
|---|---|---|---|---|
| `FreqTable` | RX ← frx (smoothed), WX ← V − 1, In ← the voice's output, W = 1 | −1 … 1 | 64 × 1 (the WAV exports are 64 samples) | yes: entries 0–7 = one sample per voice at save time, 8–15 older values |
| `AmpTable` | RX ← arx (smoothed) only | −1 … 1 | 64 × 1 [hypothesis] | no |

Both reference the same table file name. Audio Tables in Reaktor are shared by all voices, which is
what makes the cross-voice read work [hypothesis; the study copy "no-table" replaces the table with
From/To Voice routing, which supports this reading]. **AmpTable is never written** [observed: parser],
yet its panel display shows a stepped, non-zero trace like the FreqTable's [observed: probe screenshot
17:21, the user's running session]: it holds data at run time, so it shares FreqTable's data, loads the
file, or is written in a way the parser does not show [open] → C4.
Interpolation, clip/wrap and units of both: [open] → C4.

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
| m9dfukc | 4 | **the user's own**, saved 2026-11-30 |

Snapshot values are per parameter ID (§4) plus the per-voice arrays of `poly ch`; decoding them is a
later step (only needed for preset conversion).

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

Each capture names the screenshot file it produces, so every fact can be traced. Screenshots go to
`reference/reaktor/screenshots/` (local only). For every element named, the Properties pages
**Function, View and Connect** all matter, not only the structure panes (user, 2026-11-30). Who takes
them: the user, or Claude through `orca computer` if the probe (root `TODO.md`) works.

| ID | What | Why |
|---|---|---|
| C1 | *File → Ensemble Properties* (sample-rate display Host/Fixed, control rate) and the instrument's Properties → Voices / Unison / Assign page | settings snapshot |
| C2 | The panel in View A and View B, full window | face reference, layout |
| C3 | Hover tooltip (or Properties title) of one instance each of: 127 (`adapter` → first unnamed macro), 316 and 318 (`Boost`), 452 (`crossvoice`), 240 (`BPM Selector`), 455 (`BPM Selector`), 124 (`BPMSync`), 112, 113, 118, 120. Done by the probe: 158, 159, 180, 181, 185, 304, 373, 450, 456 | module identities still marked *?* in §2 |
| C4 | Properties (Function page) of `FreqTable` and `AmpTable`: size X/Y, min/max, clip/wrap, interpolation, units, file/sharing options; and whether AmpTable shows data while the ensemble runs | table semantics (§5) |
| C5 | Properties of the oscillator 181/180: oscillator mode (Standard / Anti-Aliased / Hi-Res) | aliasing character |
| C6 | Peak Detect done (probe 17:27/17:28: no Properties beyond Mono/Mute, the release comes from Rel = 60). Open: the filter 304 Properties, the smoothers 452 in `crossvoice` and `tg parlaball` (smoothing time), and whether "damping time" means anything besides Rel (user) | voice sound |
| C7 | Structure screenshots with *Debug Structure → Show Module Sorting* of `tg parlaball` and `crossvoice`. Seen so far: the feedback marker "Z" at Par FM's F input (probe 17:31); where the loop through Par Sync is broken is not visible | processing order around the table write/read (one-sample feedback) |
| C8 | Structure screenshot of each level: instrument, `TG8`, `adapter`, `tg parlaball`, `crossvoice`, `BPMSync`, `BPM Selector`, `poly ch` | cross-check of the parser's wiring (Gemini Mode 5 can read them) |
