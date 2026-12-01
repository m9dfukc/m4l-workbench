# tg D "Guest" — tg as an audio effect

**Status (2026-12-01, overnight, builder D):** built in full (no fallback to the "smallest convincing
version"): engine, host test (35 checks pass), displays with Node tests, shell `tg D.amxd` as an Audio
Effect, preview, smoke test in standalone Max 9.2.1 (passes; re-run with the round-2 displays: passes). **Nobody has heard it.** Not loaded in Live.

Spec: `variants-ideas.md` §3 and §10.3. Evidence markers as in `AGENTS.md`: **[measured: host]** =
`test/host/run_d.sh` on the C++ export of `tg_d.gendsp` (standalone Max 9.2.1), log
`build/tg/host-d/run.log` (local); **[measured: smoke]** = `test/smoke_d/run_smoke_d.sh`, summary
`build/tg/smoke-d/summary.txt` (local); **[code]** = written, not run; **[hypothesis]** = how it sounds.

## The idea

The table of tg has 64 entries and the voices use eight; Guest gives the next eight to the track's
audio, split into eight bands at the voices' own Band pitches. One dial, **Listen**, moves every voice's
two read positions along the table: at 0 the voices hear only each other (that is A), turned up they
glide through their neighbours into the input band under them, so a drum loop bends their pitch and
gates their level. **Blend** swaps the oscillators for the input itself, cut into the same eight bands
and gated and panned by the network.

## How to try it in the first minute

**Ears first:** put a limiter after tg D and turn the monitor down. It is an effect with internal
feedback whose oscillators can jump to full scale (`AGENTS.md`, safety rules).

1. Drop `tg D` on an audio track with a **drum loop** (kick, snare, hats; anything with gaps). Press play.
   The default state: Listen 35 %, Mix 50 %, Follow on, Blend 0, the voices in the rhythm range (FM
   0 … 0.3: about 0.1 … 8 Hz). You should hear the loop with the network's clicks and pulses on top,
   and the pulses should stop when the loop stops (Follow).
2. **Turn Listen slowly from 35 % to 100 %.** In the voices display the blue and pink read heads drop
   out of the table bands into the **In** band below them; in NET view the top node turns from ∅ into
   **In** and the arrows gather there. Listen for the network's rhythm catching the kick and the hats
   (pitch bends on the hits, gating in the gaps) and drifting off again in between.
3. **Blend to 100 %, Mix to 100 %:** now you hear the loop itself, cut into eight bands that the network
   gates and pans. Slow FM values = a slow eight-band gate and auto-pan; drag the FM bars up for a
   faster, buzzier chop.
4. **Follow off** lets the oscillators drone under the loop; **Listen 0** is A's drone beside the track.
5. To lock the network to Live's tempo, set some voices' Sync to a note value (as in A).

## What changed against A

**Engine** (`gen/tg_d.genexpr` → `tg_d.gendsp`, a copy of A's engine, A's order of steps A, B, C kept):
- `in5`, `in6` = the track's audio; `x = (in5 + in6)/2 · In Gain` (NaN/inf removed, bounded ±16).
- Per voice a second TPT band-pass on `x` with the voice's own coefficients (its Band pitch) and a peak
  normaliser with the Damping release and the floor **Sens** (−80 … −20 dB, default −50): the guest
  value `gn`, |gn| ≤ 1. Silence in stays 0, never lifted to full scale.
- Step B writes `clip(gn, ±1) · min(Listen, 1)` into slot 8 + v after every read of the sample (D2).
- Listen (0 … 8 slots, 100 ms ramp) is added to both read positions of every voice.
- **Carve:** per voice the un-normalised input band × the voice's amplitude read A × Level, panned like
  the voice.
- Output stage: `wet = sat((1 − Blend) · 0.25 · net · Follow + Blend · 1.0 · carve)` → A's DC blocker →
  Output (dB) → `out = dry + Mix · Run · (wet − dry)` → A's output ceiling → safety stage. Follow = the
  input's envelope (5 ms / 300 ms) × 4, clipped to 0 … 1, crossfaded in 20 ms by the switch.
- Gone: A's Boost, reverb and stereo normaliser (D1, D3).
- `tgstate` grows to 64 frames: A's 48 (frames 16 – 31 now carry the read positions with Listen added),
  48 – 55 the guest slots, 56 Listen in slots, 57 Follow's gain, 58 Blend, 59 Mix.
- New Params: `listen` 0 … 8 (default 0), `sens` −80 … −20 (−50), `ingain` −24 … +24 (0), `blend` 0 … 1
  (0), `mix` 0 … 1 (0.5), `follow` 0/1 (1). `mix` is also the name of a gen operator; gencheck knows it
  compiles as a Param (G303, info).

**Face** (`tg D.amxd`, 864 × 169, an **Audio Effect**):

```
 4      62 66              436 440        604 608         720 724                  860
 ┌───────┐ ┌────────────────┐ ┌────────────┐ ┌────────────┐ ┌───────────────────────┐
 │Listen │ │ Voices as A    │ │ SCOPE·NET  │ │  X     Y   │ │ Damping  Mix       ▮▮ │
 │ Sens  │ │ + "In" band    │ │ NET: top   │ │  FM   Read │ │ Output   Blend     ▮▮ │
 │ Gain  │ │ under Table    │ │ node "In"  │ │ SyncL Phase│ │ Run      Follow    ▮▮ │
 │ 0.0 dB│ │ Sync …  Trig   │ │            │ │            │ │ DC                 ▮▮ │
 └───────┘ └────────────────┘ └────────────┘ └────────────┘ └───────────────────────┘
```

- Input panel 4 4 58 161: **Listen** (dial 8 6, 0 … 100 % = 0 … 8 slots, default 35 %), **Sens** (dial
  8 58, dB), label "Gain" 8 128, **In Gain** (LCD 8 147, dB).
- A's Voices, Scope and Perform panels 62 px to the right; the Reverb panel is gone; Out is two columns:
  Damping, Output, Run, DC at x 728; **Mix**, **Blend** (dials) and **Follow** (toggle) at x 782; the
  meter at 838.
- Voices display `tg_d_voices.js` (a fork of A's `tg_voices.ts`): an **In** band (4 px, face y 30 – 33)
  under the two table bands, brightness = the guest slot under each column; a read head past slot 8
  drops into the In band in its colour, past 16 it parks at the edge; the bars are 62 px instead of 68
  (gestures are mapped onto A's geometry, so editing is A's); on the Freq and Amp pages, while Listen is
  up, a dashed **In** zone line shows above which bar value a voice reads the input (A's ∅ line
  otherwise). Label "In" at 70 27; the Edit Channel tab is 56 px high (70 41) beside the shorter bars.
- Scope display `tg_d_scope.js` (a fork of A's `tg_scope.ts`): the footer shows the real read positions
  (with Listen, not clipped at 8); in NET every read past slot 8 points at the top node, drawn as **In**
  (filled by the guest slots' mean level) once Listen is up, A's ∅ at Listen 0.
- Sync menus: "Man" without a note name; Trig is the only manual trigger (no MIDI in an audio effect).
- Push banks: Main (Listen, Sens, Mix, Blend, Damping, Output, Macro X, Macro Y; buttons Follow, Run, DC
  Block, Trig), Shape, and A's six per-voice banks.

## Tests

**Host test** (`test/host/run_d.sh`, 35 checks, all pass) [measured: host]. Stimuli are generated into
`build/tg/host-d/stim/` (never committed, never played): white noise ±0.5, a click-and-burst loop at
120 BPM (kick, snare, hats; bar 3 without kick; −21.6 dBFS RMS, peak −1.9), silence, a 0 dBFS square.

| Check | Result |
|---|---|
| **Null test** of the neutral setting (Listen 0, Blend 0, Follow 0, Mix 1): D's out3 vs A's out3 (A at `rvmix 0`, `boost 0`) | **bit-identical** (max \|diff\| = 0) in all 6 pairs: defaults with noise and with silence, tone with the loop at +24 dB, rhythm with the 0 dBFS square at +48 dB (bounded at ±16 inside), every value at the top with X/Y in the Freq Read corner (reads far past slot 8) with noise at +24 dB, rhythm with sync voices and the transport running |
| Silence in, Follow on (default state; and Blend 1) | output peak −240 dBFS (exact zero); guest slots 0 |
| The loop stops at 4 s (default state) | −6.2 dBFS peak while it plays, −130 dBFS after 7.5 s |
| Extremes: +24 dB noise / square / loop, Listen 100 %, Blend 0 and 1, every value at the top, 44.1 / 96 kHz, every dial jumping | finite; peaks 0.9872 … 0.9990, i.e. inside the output ceiling (never on the safety clip) |
| Guest slots follow the loop (Listen 100 %) | envelope correlation input → guest slots 0.88; at Listen 0 they hold exactly 0 |
| Listen 100 % moves every read position in the state buffer | by 8.000 slots (max deviation 5e-7) |
| Does the input drive the network? Envelope correlation input → output, Follow off, Blend 0 | rhythm voices: Listen 0 −0.01, 35 % +0.31, 100 % **+0.53**; tone voices: +0.01, −0.06, **−0.54** (the input *ducks* audio-rate voices: a loud band drives the amplitude read towards 1, so A = 1 − a falls) |
| Mix 0 and Run off | the dry signal exactly (max \|diff\| 0) |
| Determinism, display buffers bound / unbound | equal sample for sample |
| Levels (default state, the loop, after 1 s) | default (Mix 50 %): −26.2 dBFS RMS, peak −5.6; wet only, Blend 0: −26.2 / −3.6; Blend 1: −25.9 / −6.9; tone voices: −19.0 / −2.9 |
| Cost: 60 s at 48 kHz | 1.20 s rendered (A with its reverb: 1.42 s) |

**Node tests** (`js/test/tg_d_guest.test.ts`, 10 tests, pass): the 64-frame decoder, head placement,
the In zone line (read + Listen = 8 within 1e-6), D's bar geometry against A's gestures, the NET top
node, and both D bundles run in a vm (every page and view at Listen 0 / 4 / 8; a drag on D's bars sends
A's values on outlet 0 and once on outlet 1 at mouse-up; a press in the In band only selects), the redraw
keys, and a tick that repaints only on a change (also when only the guest slots change).

**Shell** (`scripts/check_shell_d.py`, OK): an audio effect (`ampf … aaaa`, project type `aaaa`;
maxdiff reads it as "Audio Effect Device"), plugin~ outlets 0 / 1 → gen~ inlets 4 / 5 and nowhere else,
65 automatable + 3 stored-only parameters with ranges, defaults, rects, scales (Listen × 0.08, Mix and
Blend × 0.01) and info texts, every gen~ Param driven, no MIDI objects, Push banks, the device project
lists all 8 runtime files.

**Smoke test in standalone Max 9.2.1** (`test/smoke_d/run_smoke_d.sh`, passes) [measured: smoke]: the
saved `tg D.amxd` boxes with plugin~ replaced by noise bursts (2 Hz, 0.4 peak) and plugout~ by a
recording: **0 console errors** from the patch's load on; gen~ compiled with 6 inlets and writes
`---tgstate` (64 frames; the read positions carry Listen's 2.8 slots) and `---tgscope` (4096 non-zero
values); both displays loaded as `tg_d_voices.js` / `tg_d_scope.js`, all painters present; the 5 s render
is finite, peak −5.7 dBFS, RMS −26.4 dBFS, and differs from the input.

**Preview** (`test/preview/render_preview_d.py`; the face is read from `tg D.amxd` itself, so Damping is
drawn with the shell's exponent 6 as in A's preview; the real bundles draw): `build/tg/preview-d/tg-d-{dark,light}[-freq-listen60|-amp-net-listen100|-band-listen0][@2x].png`.

## Could the effect container be verified?

**Partly.** Verified offline: the file starts from Live's own `Max Audio Effect.amxd` (its header
`aaaa`, its project `amxdtype` 1633771873 = `aaaa`, its plugin~ and plugout~ boxes), maxdiff reads it as
an Audio Effect Device, and standalone Max loads the device's boxes with a clean console. **Not
verified:** that Live loads `tg D.amxd` as an audio effect, that plugin~ delivers the track's audio
there, and the bundled Max 9.1.5 (gencheck green for 9.1.5 is a static check). Those are [open] for the
first load in Live.

## What nobody has heard yet

Everything that matters: whether Listen around 30 % entrains the network to a groove; whether the
default state is musical on a real loop (rhythm-range voices may be too sparse or too clicky); the
balance of wet and dry at Mix 50 % (the wet sits about 4.5 dB below the loop); Blend's eight-band chop;
whether Follow's 300 ms release breathes well; the ducking of audio-rate voices at high Listen (a
measured effect, unheard); Sens's default −50 dB on quiet tracks.

## Decisions (builder D, unattended)

- **D1 Reverb and Boost leave the engine.** The brief drops the Reverb panel; the engine drops the
  reverb too: an effect sits in a chain that has its own reverb (and a send); A's Boost (+9 dB shelves)
  only made sense before A's stereo normaliser, which D replaces; the reverb's 12.8 MB per instance and
  its CPU buy nothing on a track where it cannot be set. The `.gendsp` is built from `gen/tg_d.genexpr`
  alone (no `require`). The null test compares with A at `rvmix 0`, `boost 0`, where A's out3 is the
  voice sum bit for bit.
- **D2 The guest slots fade in over the first slot of Listen** (`gn · min(Listen, 1)`). Without it a
  voice whose read position passes 8 at Listen 0 (A allows reads up to about 40 with X/Y and the curves)
  would hear the input although Listen is 0, and the neutral setting would not be A. Measured: the
  extreme null pair `n_ext_noise` = `a_ext`.
- **D3 A fixed gain replaces A's stereo normaliser** (it would lift an idle effect to full scale); A's
  saturator, DC blocker, Output and output ceiling stay.
- **D4 Two gains, not one** (the brief has one `k`): `KN = 0.25` for the voice sum, `KC = 1` for the
  carve, chosen from the host renders so that Blend 0 and Blend 1 sit at the same level with a drum loop
  (−26.2 and −25.9 dBFS RMS). With one gain the carve was 6 dB … 10 dB quieter.
- **D5 Run off = bypass:** Mix is multiplied by Run's 20 ms ramp, so Run off passes the dry signal (A:
  silence).
- **D6 The dry signal passes the output ceiling and the safety clip.** Below 0.96 it is bit for bit; a
  track that runs above 0 dBFS inside Live is bent by the ceiling's knee and clipped at ±1 even at Mix 0
  (the house rule "every output ends with the safety stage").
- **D7 In Gain is on the face** (the brief has the Param, not a control): Follow (envelope × 4) and the
  carve depend on the input level; the guest values do not (normalised), except below Sens. It is an LCD
  under the label "Gain" in the Input panel; **Follow moved to the Out panel** (x 782, y 128), next to
  Blend: it shapes the wet sound.
- **D8 Own scope display.** A's `tg_scope.js` decodes 48 frames and clips the read positions at 8: in NET
  every listening voice would point at ∅ ("decoupled"), the opposite of what happens. `tg_d_scope.ts`
  (a fork) draws the top node as "In" once Listen is up and shows the real positions in the footer.
- **D9 No MIDI.** Live gives an audio effect no MIDI; the notein chain is gone, voices on Man restart
  from Trig only, their Sync item is "Man".
- **D10 Defaults:** Listen 35 %, Blend 0, Mix 50 %, Follow on, Sens −50 dB, In Gain 0 dB, the voices of
  A's host-test rhythm set (FM 0 0.02 0.05 0.1 0.15 0.2 0.25 0.3; Band 0.8 0.45 0.6 0.5 0.7 0.55 0.75 0.65;
  Freq Read 0.2 0.9 0.4 0.7 0.1 0.6 0.3 0.8; Amp Read 0.5 0.3 0.8 0.1 0.6 0.9 0.2 0.4), Sync Off.
- **D11 The displays are forks** of A's `tg_voices.ts` / `tg_scope.ts` **round 2** (commit cd908cb, the
  rework after A's Live test: 20 fps, redraw only on a change key or `dirty`, `redrawNow()` /
  `invalidate()`, one reused decoded state, one path per colour); A's shared models are imported unchanged.
  D's redraw keys add what D draws: `guestVoicesKey` = A's key plus the guest slots (the In band), each
  head's band and pixel (a head that crosses from the table band into the In band changes the key even
  where A's key would see the same edge x) and Listen (the In zone line); `guestScopeKey` = the NET view's
  top node (∅ or In and its fill), on top of A's `scopeStateKey`, which D feeds with the real read
  positions (beyond 8). Node tests show a static state repaints nothing and a change of the guest slots
  alone repaints both displays.
- **D12 Shell round 3 of A** applies through the imported generator: `border 0` on both `v8ui` boxes
  (`check_shell_d.py` requires it, as A's does). A's Size / Decay custom unit does not apply (no reverb).

## Files

| File | What |
|---|---|
| `gen/tg_d.genexpr` → `tg_d.gendsp` | the engine |
| `js/src/guest_model.ts`, `tg_d_voices.ts`, `tg_d_scope.ts` → `tg_d_voices.js`, `tg_d_scope.js` | D's laws and the two displays |
| `js/test/tg_d_guest.test.ts` | Node tests |
| `scripts/bootstrap_shell_d.py`, `check_shell_d.py` | the shell generator (imports A's, never edits it) and its check |
| `tg D.amxd` | the shell (generated; the source of truth once the user edits it in Max) |
| `test/host/export_d.sh`, `render_d.cpp`, `run_d.sh`, `check_renders_d.py` | the host test (own export folder `build/tg/export-d/`; A's export copied to `build/tg/host-d/export-a/` for the null test) |
| `test/smoke_d/make_smoke_d.py`, `run_smoke_d.sh`, `check_smoke_d.py` | the minimal smoke test (uses A's probe and console checker, unchanged) |
| `test/preview/make_preview_d.mjs`, `render_preview_d.py` | the preview (uses A's rasteriser, unchanged) |

Shared files that need the lead (not changed by builder D): `js/test/entries.test.ts` asserts the exact
list of entries and fails on `tg_d_voices.ts`, `tg_d_scope.ts` (and B's / C's).
