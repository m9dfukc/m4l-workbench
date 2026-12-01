# tg — the original's snapshots as presets of Tangled Geometry

How the snapshots of the Reaktor ensemble TG-1S are read and turned into presets of *Tangled Geometry*
(`tg.amxd`; `tg A` until 2026-12-01; face revision 2, `face-r2-2026-12-01.md` R1), and which of them may
ship. Written 2026-12-01 by the presets agent of the face-r2 run; the precedent is aliasing (`devices/aliasing/docs/v0.4-design.md` D97–D110).

Evidence markers as in `AGENTS.md`, plus **[observed: parser]** (read from the ensemble file by the
local decoder, `tools/local/`) and **[observed: capture <file>]** (a screenshot of the user's Reaktor
session, local only, `tools/local/out/tg/`). The decoded dump of the original stays local; the
converted presets are in `presets/` (user, 2026-12-01, §5). This file quotes values only of the user's
own bank `m9dfukc` where an example is needed.

> **What a reader must know.** The presets in the bank folders of `presets/A/` are **conversions** of the
> original's snapshots onto Tangled Geometry's parameters, not recordings or copies of the original's
> sound: Tangled Geometry is a re-derived engine with known deviations (§3), and where a snapshot does not store a control or
> its stored values contradict each other, the conversion has to choose (§2.1, §2.8). Each preset's
> info text names its bank and slot and says where it is uncertain; the uncertain ones are listed in
> §2.10. They reproduce the snapshot **as it was stored**; a recall in Reaktor sets X / Y to the stored
> positions (the user's readout, §2.8), so for all but seven snapshots the original plays the same
> Mults; the seven are open (§2.8). Levels are matched offline (§4). None of them has been heard yet.

**Status:** the decoding is done, checked against captures (§1.4) and cross-checked by Gemini (§8);
the mapping (§2) is built into a local converter, which writes 309 presets into `presets/A/` (§5),
validated against the shell and level-matched offline (§4) with the r5 engine at its defaults (AA 2×,
`xsyncfm` 1, `syncsoft` 1 ms; the first conversion matched with the r2 engine); nothing has been heard;
Live presets (`.adv`) are open (§7).

## 1. Decoding the Reaktor 6 snapshots

### 1.1 Where they are

The ensemble (`reference/reaktor/TG-1S_v1.1.ens`, the save of 2026-12-01 14:20, SHA-256 `26276ddd…`;
the first conversion read the save of 2026-11-30 22:31, `a32c733b…`) holds six banks under the instrument [observed: parser]:

| Bank | Snapshots | What they store (§1.3) |
|---|---|---|
| Bank 1 | 0 | — |
| Mongrel | 51 | everything of TG-1S, but partly: of the 50 converted (without "Silence"), 37 store no sync knobs, 38 no SyncLength, 29 no SyncPhase, 21 no voice levels Amp1 … 8 (stored before those controls existed) |
| lAZyfISh | 100 | the TG-8H controls only: channels, POWER/ALT, reverb |
| Light Speed Drivers | 101 | the same |
| LSD / LF | 50 | the same |
| m9dfukc | **8** | the user's own (gr0ve 01, gr0ve 02, tension, tension ., tension .., gootch; since the 14:20 save of 2026-12-01 also syncopating, live is fading): everything except the Out level |

310 snapshots in all (308 in the 22:31 save; the 14:20 save adds the two of `m9dfukc` and changes no other
snapshot [measured: `tg_snapshots.py` dumps of both saves compared control for control, 2026-12-01]). `inventory.md` §8 (written before the last save) counts 4 in `m9dfukc`. The
22:31 save also drops three modules of the 16:44 save that the local dumps (`tools/local/out/tg/tg1s.txt`)
still show: the unconnected Sine Sync oscillator at the ensemble level and its two constants (module
IDs 31012 … 31014); the current file has 1746 modules with IDs up to 30980 [observed: parser, both
saves compared].

### 1.2 The format [observed: parser]

- A bank is a container item: its name (UTF-16) and a list of (slot, UUID); each UUID names a snapshot
  item, which holds the snapshot's name and a values block.
- The values block lists **61 entries in every snapshot**, each `(key, size, body)`. The keys are not
  the module IDs of the structure (8533 … 30980 in this save); they are each control's **"ID for
  Files"** (Properties › Function › Snapshots): randomator 1 "on" 6636 = 0x19EC, Mult 1 6652 = 0x19FC,
  X 6658 = 0x1A02, as the decoder's table has them [observed: capture 2026-12-01 000236, 000248, 000256;
  found by the Gemini cross-check]. The body is a list of typed items (float, int, float array with a
  count); each item says whether it **carries a value**.
- Values are **normalised to 0 … 1 over the control's range**: every knob value of the 308 snapshots
  for the six reverb knobs, POWER, ALT and Level lies on the grid k/127 of the knobs' mouse resolution
  127; the sync knobs (0 … 15) store k/15.
- An entry without a value means the control was not stored in that snapshot: the buttons always
  (Random, rnd, reset, TrigManualSync, the randoMation "all"), and in the older banks the controls added
  later. **Default if Missing** is off on the three Function pages captured (randomator "on", Mult 1,
  X) [observed: capture 000236, 000248, 000256]: such a control keeps its previous value when a snapshot
  without it is recalled; for the other controls the page was not captured [hypothesis: the same].
  So the older banks' snapshots have **no defined voice levels, sync or X/Y in the original either**:
  each recall inherits whatever was set before. tg's defaults for them (§2.1) are our choice.
- Two-state toggle buttons store their state as index / 2: 0 = off, 0.5 = on (Mute 0.5 only in
  "Silence", which is silent; the four randomator "on" buttons 0.5 in every snapshot that stores them,
  where the Mult knobs follow X/Y, §1.5) [hypothesis, supported by both]. The decoder reports them as
  "on" / "off".

### 1.3 Key → control

Fixed by the entry order, the entry shape (one value, two values for an XY pad, eight per-voice values,
an int) and the value grid, then checked against the capture (§1.4) [observed: parser]. The decoder
holds the full table; the controls that matter for presets:

| Control (inventory.md §4) | Stored as | Where it goes (§2) |
|---|---|---|
| `poly ch` Snap Value arrays a, b, c, d (464, per voice) | 8 values each, 0 … 1 | channels Freq Read, Amp Read, FM, Band |
| POWER, ALT | normalised knob | FM Curve, Read Curve |
| Amp1 … Amp8 | normalised knob | k Level |
| sync knobs "1" … "8" (created in the order 2 … 8, 1) | k / 15 | k Sync |
| SyncLength, SyncPhase | normalised knob | Sync Length, Sync Phase |
| Size, Decay, Daub, HiCut, LoCut, Mix | normalised knob | Reverb Size … Mix |
| Out Level, Mute | knob; toggle | not used (Output is level-matched, §4); "Silence" (Mute on) skipped |
| X, Y (0 … 0.7) | normalised fader | Macro X, Macro Y |
| Mult 1 … 4 (0.5 … 1.5, step 0.01) | normalised fader | §2.8 |
| randomator on ×4, speed ×4 | button state; knob | not converted (on everywhere; speeds are dead wiring) |
| Oscillators XY, Table XY, EDIT, CH SEL, poly ch XY, ch label, ChToTrack | display and editor state | not converted |

### 1.4 Check against a capture

The capture `2026-11-30-1754-panel-viewA` shows the panel with the user's snapshot "005 tension .."
recalled (marked as edited). Decoded values of that snapshot against the panel [observed: parser +
capture 17:54]:

- POWER 0.574803 ("LET AURO" 0.5748), ALT 0.19685 ("GOOTCH" 0.1969), X 0.440945 (0.4409), Y 0.016535
  (0.0165), Sync Length index 3 (×1), Sync Phase +1 (1): all as shown. So **"LET AURO" is POWER and
  "GOOTCH" is ALT** (settles the [hypothesis] in `inventory.md` §4; the capture 2026-12-01 000100 of
  "006 gootch" agrees: 0.5748 / 0.1417).
- The eight sync labels 2/1, 1/2, 1/4T, 1/1T, 1/16, 1/8, Off, Off = decoded 12, 10, 3, 5, 7, 8, 14, 14
  in voice order 1 … 8 (confirms the knob order 2 … 8, 1 and the k / 15 encoding).
- The 32 numeric readouts (FreqReadPos, AmpReadPos, FMFreq, BandPassFreq per voice) recomputed from the
  decoded arrays, Mults, POWER, ALT and syncs with the formulas of `signal-flow.md` §2 match all 32 to
  the 4 decimals shown (e.g. AmpReadPos voice 3: 4.5571; BandPassFreq voice 8: 78.9896). This fixes the
  array order **a = Freq Read, b = Amp Read, c = FM, d = Band**.

### 1.5 What the data says about the X/Y → Mult law

`signal-flow.md` §5 derives `Mult_k = 1.5 − d_k(X, Y)` with an IC scaling [hypothesis] and a possible
quantisation to the faders' 0.01 [open]. In **50 of the 57 snapshots** that store X, Y and the Mults,
every stored Mult equals `round(1.5 − d_k(X, Y), 2)` within 0.005 [observed: parser]; in the capture
above the BandPassFreq readout of voice 8 (78.9896) needs the rounded Mult 1.23, the unrounded 1.2333
would give 79.42 [observed: capture 17:54]. So the scaling holds and **the Mults are quantised to
0.01**. Seven snapshots break the law (§2.8).

## 2. Mapping

| Parameter | From the original | Rule | Evidence |
|---|---|---|---|
| k Freq Read, k Amp Read, k FM, k Band | Snap Value arrays a, b, c, d of voice k | the stored value (−0 → 0), then §2.8 | §1.4 |
| FM Curve | POWER | as is (both 0 … 1) | §1.4 |
| Read Curve | ALT | as is | §1.4 |
| k Level | Amp k | as is (0 … 1); not stored → 1 (default) | [observed: parser] |
| k Sync | sync knob k | §2.3 | §1.4 |
| Sync Length | SyncLength 0 … 6 | the same index (×8 … ×⅛); not stored → ×1 | §1.4 |
| Sync Phase | SyncPhase −1 … 1 | as is; not stored → 0 (default) | §1.4 |
| Reverb Size, Decay, Mod, Lo Cut, Hi Cut | Size, Decay, Daub, LoCut, HiCut | as is (same ranges, `reverb.md` §1) | [observed: parser] |
| Reverb Mix | Mix 0 … 1 | × 100 (the dial shows %) | [observed: parser] |
| Reverb On | — | On (the original has no switch) | — |
| Output | — | level-matched to −20 dBFS rms (§4); the original's Out level (only Mongrel stores it) is not used | [measured: host] |
| Macro X, Macro Y | X, Y | §2.8 | §1.5 |
| Damping, DC Block (r2: also Run; since then also Anti-Aliasing (r3), Sync On (r4), Hard Sync (r5), which no preset stores) | — | defaults (the original's fixed Rel 60 = Damping's default 2.3 s) | `port-decisions.md` §3.7 |

### 2.1 Defaults for what a snapshot does not store

The older banks lack the voice levels, sync, Sync Length / Phase, Level, X/Y and the Mults; 37 Mongrel
Mongrel snapshots lack some of them (§1.1). These snapshots were stored before those controls existed,
so their authors heard them without them (all voices at full level, free-running, no X/Y). Recalled
in TG-1S, they inherit whatever the controls were set to before (Default if Missing is off, §1.2), so
the original has no fixed value for them. The converter takes tg's defaults (Level 1, Sync Off, ×1,
phase 0, Macro X/Y at the centre): our choice, the closest to how they were made.

### 2.2 Levels

Amp k (0 … 1) → k Level unchanged; both scale the voice before it writes into the table
(`signal-flow.md` §2).

### 2.3 Sync choice

The original's 0 … 15 → the 22 entries of R1 **by label**: 0 … 13 keep their index (1/32T … 4/1),
14 (free) → 20 Off, 15 (manual) → 21 "Man ‹note›". The two relabelled choices (`port-decisions.md`
§9.1: 0 "1/32T" and 6 "1/32", where the original's FM rate and pulses disagree with the label) are used
by **no** snapshot [observed: parser], so the relabelling changes none of them. Values used: 2/1 (14
voice slots), 1/1T, 1/4T, 1/16, 1/8, 1/2, 1/1, 1/8T and, most often, free (71) and manual (45). A
voice on manual fired from the TrigManualSync button in the original; in Tangled Geometry it fires from its MIDI
note or the note A (Trig is gone in r2).

### 2.4 Reverb

Same knobs, same ranges; tg's reverb is a re-derivation (`reverb.md` §10, §12), so the same numbers
give a related, not the same, tail.

### 2.8 The Mult question (decision P4)

Tangled Geometry has no Mult parameters: Macro X / Y scale the four channels by the corner law (`port-decisions.md`
§9.3), and the original's Mults follow X/Y only while the randomators are on (`signal-flow.md` §5).
The stored Mult knobs are the multipliers that sounded when the snapshot was stored, so the converter
**reproduces the stored Mults** (`--mults stored`, the default), per snapshot:

| Case | Snapshots | Conversion |
|---|---|---|
| The stored Mults follow the stored X/Y (`round(1.5 − d_k, 2)`, within 0.006) | 49 (Mongrel 43, m9dfukc 6) | **Macro X / Y = the stored X / Y** |
| The stored Mults do not follow the stored X/Y, but another X/Y gives them | 7 (Mongrel: QuietLoud3, QuietLoud4, CominAtYa, ViolentVolcano, ViolentVolcano 2 BAND6, DancingRings, HolyCannoli) | **Macro X / Y = the point that gives the stored Mults** (a grid search over 0 … 0.7; flag `xy-from-mults`): the centre for the six with all Mults at 1.00, (0.3535, 0.483) for ViolentVolcano 2 BAND6 (max error 0.0015). No clipping |
| No Mults, no X / Y stored | 251 (the three older banks) | Macro at the centre (factor 1) |

In the first two cases the residual of the 0.01 quantisation (stored Mult ÷ tg's factor, within
±0.5 %) is folded into the channel values, so `value × factor` equals the original's `Array × Mult` to
10⁻⁶. A fold of whole Mults into the channel values (the first version of this mapping) is no longer
needed: every snapshot with Mults has an X/Y that gives them (the converter would still fold, flag
`mult-fold`, if none did). ViolentVolcano 2 BAND6's point was found by the Gemini cross-check (it read
X 0.35355, Y 0.4852; ours is the point of least error).

Why the seven break the law: the reset feeds the macro the centre without moving the X/Y faders, so a
snapshot stored after a reset but before X/Y were touched has Mults at 1.00 with the faders elsewhere;
ViolentVolcano 2 BAND6 has the law at X = the reset centre and its stored Y, i.e. only Y was moved after
a reset [hypothesis, consistent with the recall reset below].

**The recall reset — a known difference.** The wiring is `Snapshot → Value (1) → IC Send → reset`,
and the reset button's info text says "All these reset the XY to center, which in turn resets all
Mult's to 1: Choosing a new snapshot. Clicking on ALL. Double-clicking on the XY." [observed: parser,
`tg1s-net.txt` top level and `tg1s-net-ic.txt`; found by the Gemini cross-check]. So in Reaktor,
**recalling a snapshot sends the macro to the centre and the four Mults ramp to 1.00 in 100 ms**
(while the randomators are on, as in every snapshot): the stored Mults are heard at the moment of
storing, not after a recall, until X or Y is touched (then the law of the fader positions applies).
The capture of "005 tension .." with Mults ≠ 1 does not contradict this: that snapshot was stored in
the same session, not recalled [hypothesis]. The presets keep the stored Mults (lead's decision, P4:
the state the bank's author saved and heard); the other reading is one re-run away:
`--mults recall` gives Macro X/Y at the centre and no Mult fold, and changes **50 presets** (Mongrel 44,
m9dfukc 6; the six Mongrel ones with all Mults at 1.00 stay the same) [code].

**The user's readout in Reaktor (2026-12-01) refutes the centre reset on recall:** X and Y are
stored in the snapshot and a recall sets them to the stored positions, not to the centre; the hidden
Mults follow them [observed: user, in Reaktor; the Mult faders are hidden on the panel, so they were not
read directly]. So `--mults stored` stays, and for the 49 snapshots whose stored Mults follow their
stored X / Y both readings agree. The reset's info text above then describes the reset button and the
XY double-click, not the recall, or the recall's X / Y values arrive after the reset [hypothesis].
**Still open: the seven `xy-from-mults` snapshots**, whose stored Mults contradict their stored X / Y
(six with all Mults 1.00 and the faders elsewhere). If the recall drives the macro from the recalled
fader positions, the original plays them by the faders' law, not by the stored Mults, and the converter
would need a third mode (X / Y = the stored faders). To be judged in the A/B against Reaktor.

### 2.9 Not converted

The randomisers (Random, rnd buttons), the randomator speeds (dead wiring) and on-buttons (on in every
snapshot that stores them; tg's law is always on, `gui.md` G4), Boost as a control (tg: the development
Param `boost`, on), the per-voice X/Y outputs, Mute (tg has none: "Silence" is skipped), the editor and
display state (EDIT, CH SEL, ch label, ChToTrack, the display XYs), TrigManualSync, the Mult knobs as
such (§2.8). Snapshot morphing has no counterpart.

### 2.10 Where a conversion is uncertain

Kept as presets, marked in the info text and in the manifest's `uncertain` list (`presets/presets.json`;
the per-bank notes are under `banks`):

| Flag | Presets | What is uncertain |
|---|---|---|
| older bank (`banks` note) | all of lAZyfISh (100), Light Speed Drivers (101), LSD / LF (50) | the snapshot stores only the channels, the two curves and the reverb; voice levels, sync and X/Y take tg's defaults (§2.1). In Reaktor such a recall keeps whatever was set before (§1.2), so the original itself had no fixed sound for these controls |
| partly stored (`banks` note) | Mongrel: of 50, 37 without sync knobs, 38 without Sync Length, 29 without Sync Phase, 21 without voice levels | as above, for those controls |
| `xy-from-mults` | Mongrel 005 QuietLoud3, 006 QuietLoud4, 015 CominAtYa, 017 ViolentVolcano, 018 ViolentVolcano 2 BAND6, 026 DancingRings, 050 HolyCannoli | the stored X/Y faders contradict the stored Mults; Macro X/Y is set from the Mults (§2.8), so the face shows another X/Y than Reaktor's faders did |
| ~~`fast-sync`~~ | (all six of m9dfukc until r5) | **removed 2026-12-01:** voices on note values above 1 Hz restarted audibly on every pulse with `xsyncfm` 2 where the original runs free; with the r5 default 1 (Hard Sync off) they run free as in the original, so the flag, its manifest entries and the sentence in the six info texts went (§3) |
| `quiet` | lAZyfISh 041 Akkolomulator (−29.3 dBFS), LSD / LF 030 W 30 (−27.1 dBFS, since r5), 049 W 49 (−40.0 dBFS) | more than 6 dB below the level target even at Output 0 dB (§4) |
| the seven `xy-from-mults` (above) | Mongrel 7 | whether Reaktor plays them by the stored Mults or by the law of the recalled X / Y faders (§2.8) |

## 3. Known deviations that change how a converted snapshot sounds

Recorded here, not compensated in the presets:

- **The recall** (§2.8): the presets keep the stored Mults; a recall in Reaktor sets X / Y to the
  stored positions (the user's readout), so only the seven `xy-from-mults` snapshots may differ.
- **Sync reset, AA and the level match** (`port-decisions.md` §5, §9.1; `face-r4-2026-12-01.md` F6,
  F10): the presets were converted and level-matched (§4) with the r2 engine, i.e. **AA off and
  `xsyncfm` 2** (every sync pulse also reset the fast oscillator Par FM). The current defaults are
  **AA 2×** (`aa` 1), **`xsyncfm` 1** (the face's Hard Sync off: grid pulses reset only the slow
  oscillator, as the original; Man triggers also the fast one) and **`syncsoft` 1 ms** (the declick of
  Par FM's resets). No preset stores AA, Sync On or Hard Sync, so all of them now play with these
  defaults, not with the settings they were matched with. In the original a pulse is heard only while
  the voice's FM value is at or below 1 Hz. At 120 BPM and ×1 that concerns the voices on 1/8T, 1/4T,
  1/8 and 1/16: all six snapshots of `m9dfukc` have two to five such voices, which pulsed audibly with
  `xsyncfm` 2 (the `fast-sync` flag, §2.10) where the original ran free; with the default 1 they run as
  in the original, with Hard Sync on they pulse again (softened by `syncsoft`). The synced Mongrel
  snapshots use only 2/1 and 1/1 (below 1 Hz) and are not affected [observed: parser]. Voices on
  manual pulse in neither without a trigger. **Done 2026-12-01:** the levels re-measured and re-matched
  under the current defaults (§4), the `fast-sync` flag removed (§2.10).
- **The output stage**: Output stops at 0 dB, an output ceiling (knee from ±0.96) and the DC blocker
  follow the saturator (`port-decisions.md` §3.9); the original's Level reaches +6 dB.
- **The reverb**: no 1e-4 DC constant in the loop and the other items of `reverb.md` §12.
- **The engine's own deviations** (`port-decisions.md` §7): 64-bit, the table starting at 0 instead of
  the original's stored contents (the snapshots do not store the table, so every recall in the
  original starts from whatever the table holds; tg starts from 0 after Run), the fitted band-pass and
  saturator.
- **Sync in tg follows Live's song position**; the original's pulses follow Reaktor's clock.
- **Mult quantisation**: reproduced at the stored X/Y (§2.8); moving X/Y in Tangled Geometry scales continuously,
  the original in steps of 0.01.

## 4. Levels

**Rule** (as aliasing's D110 conversion, `tools/local/snapshots_to_json.py`): **Output** carries the
match; target **−20 dBFS rms**; Output kept within **−36 … 0 dB**; the original's Out level is not used.
The converter renders each preset through the host test (`test/presets/render_presets.py` `measure()`:
the gen~ C++ export of the final r2 engine, 8 s at 48 kHz, Live's transport playing at 120 BPM from
0, rms after the first 2 s), sets Output, renders again (the output stage is not linear near the top),
and checks the result with a third render. `001 Init` keeps the default Output (−6 dB: −16.0 dBFS).

**Result** [measured: host renders 2026-12-01, `build/tg/presets/levels.tsv` and `render.log`, local]:
before the match the 307 converted presets lay at −45.7 … −10.6 dBFS rms; after it **301 lie within
±1 dB of −20**, none is silent, none renders non-finite, the highest peak is −0.01 dBFS (the output
ceiling). Eight reach Output 0 dB; six of them stay below the target: 002 Init (Mongrel, −25.2), 026
Bneck Co Cata (lAZyfISh, −22.1), 041 Akkolomulator (lAZyfISh, −27.3, flagged `quiet`), 082 S 81 (Light
Speed Drivers, −24.1), 030 W 30 (LSD / LF, −22.5), 049 W 49 (LSD / LF, −39.7, flagged `quiet`). Some
fall nearly silent in the last second of the 8 s render (002 Init, 030 PopIn 2, S 5, both "S 50", W 49):
rhythmic gaps or a slow drift, not silence; to be judged by ear.

**Re-measured with the r5 engine** (AA 2×, `xsyncfm` 1, `syncsoft` 1 ms, as the presets now play;
the r5 export, same render settings) [measured: host renders 2026-12-01, `build/tg/presets/levels.tsv`,
`render-r5.log`; the r2 numbers kept as `levels-r2.tsv`, local]: the median shift against r2 is
−0.02 dB; 18 presets moved by more than 1 dB (the largest: 030 W 30 −4.6 dB, 007 Yolkoo +1.8 dB), 1 by
more than 3 dB; 284 still lay within ±1 dB of −20. **Re-matched** by the same rule (Output carries the
match, −36 … 0 dB): the 16 outside ±1 dB with Output headroom got a new Output (new − old = −20 − rms,
rounded to 0.1 dB; three landed on the default −6 dB and dropped the value) and render at −20.0 ± 0.1
dBFS, 005 S 5 at −21.0 on Output 0 [measured: `build/tg/presets/levels-rematch.tsv`].

**Converted again with the r5 engine** (2026-12-01, the 14:20 save with two new snapshots of `m9dfukc`;
the converter updated: `tg.amxd`, no `fast-sync` rule; its level match renders through the r5 export)
[measured: `build/tg/presets/convert-r5.log`, `tools/local/out/tg/tg1s-presets-report.tsv`, local]: the
307 earlier presets come out identical in every value, name and info text except Output (the match's own
rounding: within a few tenths of a dB of the hand re-match above), so the mapping holds for the current
shell; **302 of 309 lie within ±1 dB of −20**; the two new ones (007 syncopating, 008 live is fading) at
−20.0 with Output −5.9 / −7.5, no flag. Seven stay below at Output 0 dB: 002 Init (Mongrel, −24.9), 026
Bneck Co Cata (lAZyfISh, −22.8), 041 Akkolomulator (lAZyfISh, −29.3, `quiet`), 026 S 26 (Light Speed
Drivers, −22.8), 082 S 81 (Light Speed Drivers, −24.2), 030 W 30 (LSD / LF, −27.1, `quiet`), 049 W 49
(LSD / LF, −40.0, `quiet`).

These are offline numbers of tg's engine, not of the original; whether Live plays them at the same
level (and the network's start from an empty table after Run) is [open].

## 5. Policy (user, 2026-12-01: all banks become presets)

The user, after reading the first result (which kept every conversion local): "nimm auch die anderen
bänke mit als presets auf, nicht nur meine" — take the other banks as presets too, not only the user's
own. This replaces the cautious first policy (all local until the user picks).

| # | Decision | Reason |
|---|---|---|
| P1 | **Every snapshot of the five banks becomes a preset of Tangled Geometry** (then `tg A`) in `presets/A/` (309: Mongrel 50, lAZyfISh 100, Light Speed Drivers 101, LSD / LF 50, m9dfukc 8; 307 before the 14:20 save). Left out: "Silence" (Mongrel 001, muted in the original). The local listening folder `presets-reaktor/` is gone (the `.gitignore` line stays for aliasing) | user, 2026-12-01 |
| P2 | **Layout: one folder per bank** below the face, named after the bank: `mongrel/`, `lazyfish/`, `light-speed-drivers/`, `lsd-lf/`, `m9dfukc/` (until 2026-12-01 with an order prefix `1a-` … `1e-`; user: plain names, Live's browser sorts them by name); inside, `NNN-slug.json` with NNN = the snapshot's slot as Reaktor shows it (001 … 101), so the original's bank and slot order is kept. `001-init.json` stays first at the face's top level (`Init.adv` in the release); aliasing's ranges `2NN` (Claude's sounds) and `3NN` (the user's own from Live, `preset-import`) stay free at the top level | aliasing's manifest and ranges (D99, D110) with room for 307 presets; a folder per bank keeps Live's browser usable |
| P3 | **Names:** "NNN ‹snapshot name›" (e.g. "002 Init", "005 tension .."), with `/ \ : * ? " < > \|` replaced by "-": unique across the face (our "Init" and Mongrel's "002 Init"; "050 S 50" and "051 S 50" in Light Speed Drivers) and the list order of Reaktor | — |
| P4 | A preset holds only values that differ from the device's defaults; UI state (Edit Channel, Edit Mode, Display View) never | D99, D102 |
| P5 | **Info text:** "Converted from the snapshot “‹name›” (bank “‹bank›”, ‹NNN›) of the Reaktor ensemble TG-1S: a conversion for this device, not the original's sound.", then one sentence per uncertainty (§2.10). Credit only by bank name as the ensemble shows it, and the README's loose credit of the original's authors; nothing more | user, 2026-12-01; D110 (tribute line) |
| P6 | `presets/` holds only our own preset JSON (parameter values, names, info texts) and the manifest; the decoded dump of the original never leaves `tools/local/out/` | `AGENTS.md` (third-party material) |

`scripts/check_presets.py` checks `presets/` on every `tools/check.sh` run: every preset against the
shell (names, ranges, enum items, defaults left out, unique names), Init first, the layout and file
names, that only preset JSON lies there, that every converted preset names its source, and a round
trip through a synthetic Live template.

## 6. Tools

| Step | Where |
|---|---|
| Decode the banks (local) | `tools/local/tg_snapshots.py` → `tools/local/out/tg/tg1s-snapshots.json`, `.tsv` |
| Convert (this mapping, local) | `tools/local/tg_snapshots_to_json.py` (`--mults stored|recall`, `--match -20`, `--no-match`) → the five bank folders in `presets/A/` and the manifest `presets/presets.json`, plus a report `tools/local/out/tg/tg1s-presets-report.tsv`; it validates every preset against the shell and level-matches it (about 3 minutes). Idempotent: it rewrites only the bank folders and the manifest (Init, 2NN, 3NN stay), and a re-run gives the same files |
| Check | `scripts/check_presets.py` (part of `tools/check.sh`) |
| Levels | `test/presets/render_presets.py` → `build/tg/presets/levels.tsv` (local) |
| Live presets | `tools/m4l_presets.py` `template` / `make` (§7) |

The local tools run with `UV_CACHE_DIR=.uv-cache uv run --project tools python -I …` from the
workbench root (the level match needs numpy and soundfile). `tools/m4l_presets.py` lists the presets of
the bank folders too and `make` keeps the folders, numbering within each and climbing one `../` per
folder level in the device reference (aliasing's presets and `.adv` files are unchanged by this:
byte-identical before and after [measured: 2026-12-01]).

## 7. Open

- [open] Live presets (`.adv`): no `.adv` of the device (then `tg A`) exists in the User Library (searched
  read-only 2026-12-01: the folder `Presets/Instruments/Max Instrument/` is empty). The tool's synthetic
  template (`m4l_presets.py` `synthetic_template`) is a self-test fixture: no device chunk beyond the
  parameter list and Blob, no Live parameter ids or automation targets, so Live would most likely not
  load it [hypothesis]. Needed: one preset saved in Live from a **fresh** `tg.amxd` (all parameters and
  the three UI states at their defaults), then `python3 tools/m4l_presets.py template devices/tg A
  "<saved>.adv"` (face `A` = the manifest's only face, shell `tg.amxd`, folder `presets/A/`; it checks
  the defaults and the Blob) and `python3 tools/m4l_presets.py make devices/tg A <out>`: without
  `--device-ref` the presets point to the release file `Tangled Geometry.amxd` next to them (the
  manifest's `release`); `--device-ref "../tg.amxd"` points them to the unfrozen shell instead (the
  bank folders get one more `../`).
- [open] Listening: none of the 309 has been heard; the quiet ones (§4) and the 50 with Mults ≠ 1
  (§2.8) first.
- [open] Reaktor's recall of the seven `xy-from-mults` snapshots (§2.8): stored Mults or the faders'
  law. The centre reset on recall is refuted by the user's readout (2026-12-01).
- [open] Default if Missing on the controls not captured (Amp, sync, SyncLength, SyncPhase, Level):
  only matters for what the older banks inherit in Reaktor (§1.2).

## 8. Gemini cross-check (Mode 5, 2026-12-01, session `b2afa5e5`)

On the 19 claims of `build/tg/r2/presets-gemini-claims.md` (local), against the dumps, the decoder,
the converter and the captures. Weighed and verified by Claude:

| Gemini's point | Taken over? | Verification |
|---|---|---|
| Claims 4–5, 8–19 confirmed | — | — |
| Claim 2: module IDs reach 31014 | **Corrected, both right**: the local dumps are of the 16:44 save (1749 modules, up to 31014); the 22:31 save, which the decoder reads, has 1746 (up to 30980): it drops the unconnected Sine Sync and its two constants (§1.1) | parser, both saves |
| The keys are Reaktor's "ID for Files" | **Yes** (§1.2) | captures 000236 / 000248 / 000256: 6636, 6652, 6658 |
| "Default if Missing" off: an unstored control keeps its value on recall | **Yes, for the three captured controls**; the rest [hypothesis] (§1.2) | the same captures |
| Mongrel's missing counts also for Amp, SyncLength, SyncPhase | **Yes** (§1.1, §2.10): 21, 38, 29 of 50 | decoder output |
| The recall reset (Snapshot → Value 1 → IC Send → reset; Mults → 1.00) | **Yes, documented as a known difference**; the presets keep the stored Mults (lead, P4); `--mults recall` for the other reading (50 presets differ) (§2.8) | `tg1s-net.txt`, `tg1s-net-ic.txt`, the reset's info text |
| ViolentVolcano 2 BAND6 is reachable by X/Y (0.35355, 0.4852) | **Yes**, generalised: the converter searches X/Y for the stored Mults when the stored faders disagree; all 7 have such a point, nothing is folded or clipped (§2.8) | converter report: max error 0.0015 |
| Toggles decoded as knobs; a stale section reference | **Yes**: the decoder reports toggles as on / off; reference fixed | — |
