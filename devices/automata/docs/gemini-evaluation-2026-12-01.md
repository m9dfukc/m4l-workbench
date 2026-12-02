# automaton — Gemini's evaluation of the shortlist (2026-12-01)

Gemini's second answer: an adversarial reading of both concept sets (`concepts.md`,
`gemini-concepts-2026-12-01.md`) against the offline measurements (`prototypes.md`). Unedited apart
from this header and shortened link targets. Everything below is **[hypothesis]**: Gemini ran
nothing, and its CPU percentages and its claims about Live and Max behaviour are unverified. What
Claude takes over or rejects is in `overnight-2026-12-01.md`.

### 1. Where the two concept sets agree and differ

**Convergence (`Raster Race + Frontier Modal` vs. `Weaver = Pickup + Struck`):** Mostly the obvious reading of the brief—it literally asked for raw readout or impulse-to-resonator on an ROI, so both sides built A+B. What *is* genuinely validated by convergence is the shared chassis: `gen~` as CA source of truth, a single ROI driving both a direct bit-readout and a tuned modal bank, and 4×4 MIDI-cut pads (`C1–D#2`). What convergence hides is scope bloat: [concepts.md](concepts.md) admits `Weaver` swells to 14–16+ parameters and 688 px with two clashing pitch models; my [gemini-concepts-2026-12-01.md](gemini-concepts-2026-12-01.md) simply hand-waved that UI clash.

- **Take from Claude (missing in mine):**
  - **Continuous `Survival` via 4×4 Bayer ordered dither** ([concepts.md](concepts.md#L84-L96)): deterministic (Freeze/Export-safe) sweep across temporal classes. Needs listening/measurement, but the idea is strong.
  - **32×32 on 160 px (5-px cells)**: kills my uneditable 128×128 1-px grid and its `v8ui` blit risk.
  - **Recall mask & `Deck`'s Capture-as-seed**: cleanly replaces my ad-hoc per-concept toggles (`Hold Grid`, `Choke/Ring`, `Flush/Smear`) and turns CA age into repeatable one-shots.
  - **`Ghost` (twin-grid XOR difference cone)**: the most original idea across both sets; gives real silence *and* uses the user rule's directionality directly. Strong v2 mode.
- **Take from mine (missing in Claude):**
  - **Engineered silence via explicit gating (`Binary Ikeda`'s `Thresh`)**: Claude's `Pickup`/`Struck`/`Weaver` have 0–1% silence; continuous CA streams cause listener fatigue fast.
  - **Semantic use of the 3 visual states**: Claude treats blue/black/white mostly as display colours and reads only `alive` or `births`; separating frontier vs. stable-blue vs. activity makes the picture-to-sound link tighter.
  - **Drop from mine:** `Lattice FDN`, 3-cursor drag UX, and `Scan-Grains`.

---

### 2. What the measurements change — and where the reports overreach

**What the numbers in [prototypes.md](prototypes.md) kill or force to change:**
- **My `Raster Race` (drift ≈ 1.0) dies as a pitched engine:** `e1_race_d1002` and `e1_race_d075_strip` hit **0% pitched frames** (constant 8–11 kHz static, crest 3–4 dB). Collapse it into Claude's `Pickup` (slow table swap + 5 ms crossfade = 89% pitched).
- **My `Lattice FDN` (E6) dies:** 0% pitched, CA structure vanishes in diffusion, and 5 ms matrix crossfades act as unintended damping (−7.1 dB extra loss at 0.5 s).
- **E7 (additive/spectrum) dies:** 0.32 dB novelty (column counts average the CA out) and height resizing does nothing (0.47 oct).
- **Claude's `Struck` (E3) survives only with a density cap and `1/√cells` scaling:** uncompensated resizing swings level +3.4 dB/doubling (+13.4 dB total; `1/√cells` cuts residue to +0.5 dB), peaks hit +26 dBFS, and 55 births/gen on 16×16 (435 strikes/s at 8 gen/s) turns every tick into a dense chord cluster unless heavily thinned/capped.
- **My `Binary Ikeda` (E5) is validated on silence (46–76%),** *but* `e5` cheated with **offline full-render quantiles** (60%/80%) ([prototypes.md](prototypes.md#L58-L59)) and summed same-column clicks to +14 dBFS. A fixed live threshold won't automatically behave like that across rule/ROI changes.

**Conclusions the evidence does NOT carry (overreaches to reject):**
1. **Ranking E2 ("CA as oscillator") #1 in [prototypes.md](prototypes.md#L376) is a metrics mirage.** E2 had **no gesture render** (it reads the whole grid, ignoring the user's #1 fun remark). Its sky-high novelty (4.95–5.31 dB) is an artifact of measuring a **frequency sweep** (`N: 4800→8`) against fixed-pitch renders; at fixed `N`, a period-6/8 cyclic CA collapses into a 100% static periodic wave after <10 ms. Worse, `e2_sweep_*_probe` has a dull **85–166 Hz centroid**, `scan` fails completely (0% pitched) on fractional `N`, integer `N` steps by **204 cents** at the top (`N=8→9`), and CPU hits **650 ops/sample** (likely 20–35% core in `gen~`) for a *mono* buzz. Do not build the device around this.
2. **Ranking X1 (`orbit pickup`) #2 is over-extrapolated.** One static 110 Hz render with no gesture test; its 0 jumps/s and 100% pitch come from bilinear interpolation + 10 ms crossfade. It belongs as a `Path` option inside `Pickup`, not a rival #2 architecture.
3. **`concepts.md` and `prototypes.md` mismatch on defaults and skip key claims.** `concepts.md` bets on 32² (spacing 11) + Bayer-dithered `Survival`, yet `prototypes.md` never tested Bayer dither and ran gestures on 64² (spacing 11). Meanwhile [concepts.md](concepts.md#L84) itself found **`↘6` freezes on 32²**—the 8-keeper pool from 600² does not transfer blindly.
4. **`e4_lasy_raw` was overlooked:** 100% pitched, 7 kHz centroid, timbre rewritten 27.5×/s using the user's *own* copy-and-invert rule for **8 ops/sample**—yet the 2-D ROI→ring hookup was never prototyped.

---

### 3. The identity question

**Keep ONE rule family—the user's directional copy-and-invert—and do not add foreign rule families (no Life, Cyclic, GH, or Brian's Brain).** Adding Cyclic/GH turns the white/blue/black plaid artwork into generic multi-state spirals just to chase E2's pitch law, which fails the ROI-performance test anyway.

Get pitch, loops, and sparsity *inside* the user's family instead:
- **Pitch** comes from the readout (`Pickup` Key/Size) and tuned modal rows (`Struck`), which stay pitched even when 32² never repeats.
- **Controlled periodicity** comes from an optional **periodic reseed / `Loop` length** (restart seed every *K* generations, like Tonemata's `r-clock`) plus exposing all 64 rules (which already include freeze, period-2 blink, period-64 bands, and period-8/16 on 16²—`user NW6` on 16² even tracked pitch in E2 at 0.91 clarity).
- **Sparsity for `Struck`** comes from deterministic birth thinning + a hard per-tick strike cap (or filtering to *frontier* births only), not from importing Brian's Brain. If a cyclic `Demon` synth is ever wanted, make it a separate device.

---

### 4. Performance: one hand on the square (160 px, 5-px cells)

- **`Pickup` (Raw): 5/5 in `Key` mode, 4/5 in `Size` mode.** Move shifts material across rails/floods/fronts (>1 oct centroid); resize sweeps formant/brightness (2.8 oct in `Key`) or pitch (47–333 Hz in `Size`). *Frustration:* `Size` mode on 32² jumps wildly on small ROIs (4×4 = 3 kHz → 4×3 = 4 kHz in one cell) and bottoms out at 46.9 Hz; blue floods abruptly mute output via DC blocking.
- **`Struck` (Modal): 5/5 once level- and density-capped.** Move Y = transpose (4.3 oct range!), X = rhythm/material; resize H = chord span, W = strum/density. *Frustration:* 5-px vertical slips jump a scale degree if 32 rows span 5+ octaves; un-capped ROIs smear into static wash.
- **`Weaver` (hybrid): 5/5** if `Key` mode locks both engines together; frustrating if `Size` mode detunes Raw against Struck's scale.
- **`Ghost`: 3.5/5.** Moving ROI changes echo delay and pitch brilliantly, *but* dragging outside the narrow diagonal light-cone produces baffling silence unless the cone is brightly drawn and `Drops` is active.
- **`Demon` / E2 (2/5) & `Binary Ikeda` 3-cursor (2.5/5):** E2 ignores ROI resizing; dragging three fixed 8×8 boxes in 160 px is fiddly and gives up non-square resizing.

**Critique of the gesture spec ([concepts.md](concepts.md#L44-L69)):** The `v8ui → gen~` live path with mouse-up twin writes is right, but fix three concrete flaws:
1. **3-px edge hit band on 5-px cells is a frustration trap.** On a 2×2 or 3×3 ROI (10–15 px), 3-px bands swallow the interior. Make the interior *move-only*, give the 4 corners outward-biased 6–7 px resize handles, and lean on drag-outside rubber-banding for fast non-square cuts.
2. **Don't wrap during resize.** Wrapping an ROI across grid borders while resizing flips handles to the opposite side; clamp resize to `0..N` (and consider clamping move too—a bounded box feels physical).
3. **Kill `Alt-click` / `Alt-Shift-click` hidden shortcuts.** In Ableton Live, `Alt-click` is muscle memory for *reset parameter* (and double-click is too). Expose `Seed` and `Dice` as tiny explicit buttons; keep only `Cmd-drag` (pencil) and `Shift` (axis/aspect lock) as canvas modifiers.

---

### 5. The slot grid: `concepts.md` §4 vs. Tonemata (`mod-floe`)

**Right in `concepts.md` §4:** **4×4 (16 pads)** beats Tonemata's 7×7 in a 169-px strip and maps 1:1 to Push and `C1–D#2`. Storing slots in a `gen~` `buffer~` with 1/16 quantised hard cuts solves Live's undo flood and automation-override traps cleanly.

**Steal from Tonemata (`mod-floe`, [tonemata-and-preset-grids-2026-12-01.md](../../../docs/research/notes/tonemata-and-preset-grids-2026-12-01.md#L597-L607)):**
1. **`Scan` (Scaled Index, 0–100% across *occupied* slots only):** If you only stored 5 pads, modulating `Slot 1–16` wastes 11/16 of the range on empty slots. A `Scan` parameter makes Live's LFO/envelopes immediately musical.
2. **`Dice` (Random Trigger button):** Tonemata's real workflow loop is *randomize → like it → Shift-click a pad to save*. Filling 16 pads manually is slow; add a safe `Dice` (rule + ROI + sound) right next to the grid.

**Cut from v1 (too much):** Drop Variant B (XY Map), Variant C (Living Slots—gimmick), 38-px thumbnail pads (`Deck`), `Cmd-click` slot lock, and the 4-way Recall Mask on the face. In v1, **one toggle next to the grid suffices: `Seed` (Keep Grid / Restart Seed)**; `Sound + Rule + ROI` always recall together, `Output` is always excluded. Also resolve the **lying-dials hazard** ([concepts.md](concepts.md#L525-L529)): when MIDI recalls a slot without updating `live.*` twins, visibly dim/outline the active slot value (or show a small marker) so the player knows knobs are overridden.

---

### 6. Verdict

**Build v1: Lean `Weaver` (Raw `Pickup` + `Struck` Modal on one 32×32 user-rule ROI) with unified silence/density gating and 4×4 cuts.** Pure `Struck` loses the user's raw web PoC; pure `Pickup` risks harsh buzz and zero silence. Merging them behind shared macro controls delivers both halves of the brief inside **10 controls** beside the `[160×160 Square]` and `[4×4 Grid + Q / Seed / Dice]`:
1. **`Rate`** — CA clock (Synced 1/1–1/64T/D or Free 0.1–200 Hz; bottom = `Hold`)
2. **`Dir`** — 8 reference directions (Mixed edges fixed in v1)
3. **`Surv`** — 1.0–8.0 continuous (4×4 Bayer dithered)
4. **`Blend`** — `Raw` ↔ `Hybrid (Raw gated by births + Modal)` ↔ `Struck`
5. **`Pitch`** — Root note (MIDI C3+ transposes; leftmost detent = `Size` raw-PoC pitch)
6. **`Tuning`** — Scale / body preset (`Penta Min`, `Penta Maj`, `Harmonic`, `Bar`, `Membrane`)
7. **`Decay`** — Modal T60 (20 ms–6 s) *and* Raw LPG decay coupled
8. **`Tone`** — Raw SVF cutoff + Modal brightness tilt coupled
9. **`Gate`** — Unified silence/sparsity control (low = strict activity gate + sparse capped strikes with real silence; high = dense continuous texture; `1/√cells` fixed internally)
10. **`Output`** — Gain (−18 dB default) + meter *(with 4 tiny ROI `X Y W H` numboxes under/beside for MIDI/Push mapping)*

**Build v2:** Add **`Ghost` mode** (twin-grid difference cone reusing the same kernel + modal bank), **`Deck` Capture + `Loop` (periodic reseed every *K* gens), **`Scan`** (occupied-slot index), `Strum`, Raw `Path` (`Raster`/`Orbit`/`Edge`), and the 4-way Recall Mask.

**Leave out for good:** Foreign rule families (Life/Cyclic/GH/Brian's Brain), `Lattice FDN` (E6), additive/FFT spectrum (E7), drift≈1.0 read/write race, 2-D waveguide membrane, 7×7 mod-floe clone, XY Map, Living Slots, 600² grid.

**Top 3 risks most likely to disappoint — and cheapest pre-build experiments:**
1. **32² user rule sounds monotonous or muddy (chord soup in `Struck`, static buzz in `Pickup`).** *Experiment (15 min):* Listen to the existing WAVs (`e1_gesture_*`, `x1_orbit`, `e3_gesture_pent_grid_sqrt`, `e5_gesture_mix`), then extend `proto/` by ~20 lines to render 32² with Bayer-dithered `Surv`, a hard cap of 4–8 strikes/tick, and a keeper-rule audit on 32² (since `↘6` freezes on 32²). 
2. **Real silence fails without E5's offline quantile cheat.** *Experiment (15 min in Python):* Replace `e5`'s render quantiles with a causal running threshold (EMA of ROI activity/density) across 4 rules under `gesture_roi`; verify that dragging produces musical rests without sticking silent or always-on.
3. **160-px drag UX or M4L plumbing (9.1.5 compile / `v8ui` CPU / undo) feels bad.** *Experiment (1 hr bare `.amxd` probe):* Before writing the full synth, load a minimal patch in Live (9.1.5) with (a) the 160×160 `v8ui` 32² grid + corner-handle ROI drag + mouse-up `live.numbox` writes (tests C1, C2, C9) and (b) `gen~` spread kernel + 32 rotors + slot-buffer recall via MIDI notes (tests C4, T3).
