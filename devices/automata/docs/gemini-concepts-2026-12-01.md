# automaton — Gemini's independent concepts (2026-12-01)

Gemini's own five device concepts, asked for before any concept of ours existed (decision D6 in
`overnight-2026-12-01.md`). It had read `AGENTS.md`, the brief, `source-analysis.md` and the Tonemata
note; it had not seen the prior-art, architecture or resonator notes. Unedited apart from this
header. Everything below is **[hypothesis]** — above all the CPU percentages and op counts, which
Gemini did not measure.

Five distinct device concepts built around the directional copy-and-invert CA (`next = cur ? (sum >= surv || ref) : !ref`), its three visual states (white = dead, pure blue = stable alive, black = frontier), a 1:1 or 2× square window fitting Live's 169 px height, and a 4×4 MIDI-jumpable preset grid.

---

### 1. RASTER RACE — Audio-Clock Read/Write Wavetable Race
1. **Idea & sound:** The unfinished core of the web PoC promoted to audio rate inside `gen~`: a fractional-speed read phasor chases an incremental CA write head through a selectable ROI, producing harsh aliasing sweeps, harmonic comb drones, and rhythmic phase-tearing glitch.
2. **Cells → sound:** 128×128 double-buffered `Data` in `gen~` updates incrementally (`W` cells/sample). A stereo read phasor (R offset by `Width`) scans the ROI row-major at a floating-point increment (zero-order hold, no smoothing): alive = `+1`, dead = `-1`, or an `Edge` mode where black frontier cells fire `±1` spikes over `±0.25` blue/white ground.
3. **Engine & params (6):** 20 Hz DC blocker → resonant saturating SVF (`tanh` in feedback) → soft-clip safety stage. Params: `Tune` (scan pitch in semitones/Hz), `Race` (write/read speed ratio, fine vernier around 1.000×), `Rule` (8 diagonal keepers + 4 band/flood rules), `Cutoff`, `Res`, `Edge/Raw`.
4. **Square & mouse:** 128×128 px at 1:1 (zero Nyquist folding) in exact white/blue/black with ROI frame and live moving scan/tear hairlines. Drag ROI to shift material; corner-drag to change W×H row-carrier ratio; Alt-drag to erase/draw cells.
5. **Preset grid (4×4):** Stores ROI rect, `Tune`, `Race`, `Rule`, `Cutoff/Res`, `Edge`, and seed recipe (`dist`, `stripes`). Hard jump on next 16th/beat or immediate (MIDI C1–D#2); optional `Hold Grid` locks the living canvas across jumps so only rule/ROI/ratio snap.
6. **Pitch & time control:** Fractional read rate decouples musical pitch (`Tune`, semitone-quantized) from ROI geometry (harmonic/raster structure); `Race` locks to Live transport divisions (`plugsync~`) so write/read crossings tear rhythmically on the grid.
7. **Tech risk & CPU:** Incremental updates cost ~1–4 cells/sample (~20–80 ops/sample, <3% CPU), but uncapped `Race` spikes CPU and must be clamped (≤16 cells/sample). Main risk is blitting 128×128 3-colour pixels from `gen~` `Data` → shared `buffer~` → `v8ui`/`jit.pwindow` at 30 fps without UI stutter.
8. **Face (169 px H × ~410 px W):**
```text
+----------------+  +--- ENGINE ----------+  +--- 4x4 CUTS ---+
| 128x128 CA 1:1 |  | [Tune] [Race] [Rule]|  | [1][2][3][4]   |
|  [ROI + tear]  |  | [Cut ] [Res ] [Edge]|  | [5][6][7][8]   |
|                |  | (Run)(Seed)(HoldGrd)|  | [9][A][B][C]   |
| [wave strip  ] |  | Sync:1/16  MIDI:Cut |  | [D][E][F][G] Q |
+----------------+  +---------------------+  +----------------+
```

### 2. FRONTIER MODAL — Transition-Excited 16-Mode Resonator
1. **Idea & sound:** The CA is silent unless cells *change*—a 16-cell scan bar converts black-frontier births and deaths into sample-accurate impulses pinging a tuned modal bank, yielding glassy bells, woody polyrhythmic marimba clouds, and metallic clatter with natural rests.
2. **Cells → sound:** 64×64 CA in `gen~` steps on a transport-synced clock (1/32 to 1 bar, or free 0.5–80 Hz). A 16-cell scan bar reads one slice per step; each cell's XOR diff (`cur ^ prev`) emits `+1` (birth) or `-1` (death) into resonator mode `k = 0..15`, while orthogonal density lightly modulates per-mode damping.
3. **Engine & params (6):** 16 parallel 2-pole SVF resonators (stereo odd/even pan) + dry click blend + safety clipper. Params: `Pitch` (root note), `Ratio` (harmonic / stretched bell / 5th chord / membrane), `Decay` (10 ms–8 s), `Bright` (high-mode tilt), `Click` (dry Dirac mix), `Rate` (step division).
4. **Square & mouse:** 128×128 px (64×64 doubled 2×2) showing white/blue/black cells and a bright 16-segment scan bar whose firing cells flash. Drag bar position; rotate H/V/diagonal to cut across or along `refDir`; Alt-drag to draw/erase barriers that deflect noise fronts into the bar.
5. **Preset grid (4×4):** Stores `Pitch`, `Ratio`, `Decay`, `Bright`, `Rule`, bar pose, and `dist`. Hard jumps instantly re-tune the bank (chord/timbre snaps on MIDI C1–D#2); a `Choke/Ring` switch chooses between surgical dry cuts or letting old resonant tails ring through the cut.
6. **Pitch & time control:** Pitch is 100% locked to exact musical ratios regardless of CA chaos; step timing locks to Live's transport; blue floods produce zero transitions and therefore real musical **silence** instead of continuous drone fatigue.
7. **Tech risk & CPU:** 16 stereo-panned 2-pole resonators cost ~160 ops/sample (<2% CPU). Stepping 4,096 cells in one sample on a clock tick would spike a 64-sample vector (~80k ops), so updates must be spread across samples (64 cells/sample) and latched on the step boundary.
8. **Face (169 px H × ~410 px W):**
```text
+----------------+  +--- MODAL -----------+  +--- 4x4 CUTS ---+
| 64x64 CA (2x)  |  | [Ptch] [Rat ] [Decy]|  | [1][2][3][4]   |
|   ===bar===    |  | [Brgt] [Clck] [Rate]|  | [5][6][7][8]   |
|  (flash hits)  |  | (Run)(Seed)(Choke)  |  | [9][A][B][C]   |
| [16-mode peak] |  | Rule:↖6  Bar:Diag   |  | [D][E][F][G] Q |
+----------------+  +---------------------+  +----------------+
```

### 3. LATTICE FDN — CA Topology as a Live Waveguide Matrix
1. **Idea & sound:** An 8×8 ROI on the CA literally *is* the scattering matrix of an 8-line Feedback Delay Network, turning ordered rails into tuned hollow tubes and Karplus-Strong plucks, and speckled noise fronts into metallic dub-techno echo chambers.
2. **Cells → sound:** 64×64 CA steps at a synced or free rate. Inside an 8×8 ROI: the 64 binary cells set signed coupling weights (`1 → +1`, `0 → -1`, blended with a Householder orthogonal matrix and L2-normalized per row); live count per row picks quantized delay multipliers; black frontier births inside the ROI inject 1-sample excitation bursts into the 8 lines.
3. **Engine & params (6):** 8 interpolated delay lines (0.5–500 ms) in `gen~` with per-line one-pole LP damping, DC blockers, strict spectral-radius cap (<0.995), and safety clip. Params: `Time/Pitch` (scales delays from tuned 40–800 Hz waveguides to rhythmic echoes), `Feedback`, `Damp`, `Excite` (CA burst gain), `Matrix` (8 combs ↔ full CA cross-feed), `Clock`.
4. **Square & mouse:** 128×128 px (64×64 @ 2×) with an 8×8 subdivided ROI frame so the player reads the live routing matrix directly. Drag ROI from white/blue rails (pure pitched chords) onto noise coastlines (dense metallic wash); Alt-drag to carve/fill cells inside the matrix; click `Seed` to collapse wash back to a crisp chord.
5. **Preset grid (4×4):** Stores `Time/Pitch`, `Feedback`, `Damp`, `Matrix`, ROI position, `Rule`, and `dist`. A `Flush/Smear` mode makes MIDI jumps either clear all delay lines for dead-tight rhythmic cuts or pitch-bend the ringing tail into the new cavity.
6. **Pitch & time control:** Delay lengths snap either to a musical scale (harmonic/fifth/pentatonic waveguide) or to Live beat divisions (1/64–1/4); strict per-row energy normalization guarantees stability even during full CA chaos.
7. **Tech risk & CPU:** 8×8 matrix multiply + 8 interpolated delays is ~150 ops/sample (<2% CPU). Main risk is clicks/energy surges when binary matrix signs flip on a CA step; requires 2–5 ms per-coefficient smoothing (with 0 ms kept as an intentional glitch switch) and careful calibration of the Householder blend.
8. **Face (169 px H × ~410 px W):**
```text
+----------------+  +--- WAVEGUIDE -------+  +--- 4x4 CUTS ---+
| 64x64 CA (2x)  |  | [Time] [Fdbk] [Damp]|  | [1][2][3][4]   |
|    +------+    |  | [Exct] [Mtrx] [Clck]|  | [5][6][7][8]   |
|    |8x8ROI|    |  | (Scale|Sync)(Flush) |  | [9][A][B][C]   |
| [8-line meter] |  | (Run)(Seed) Rule:↖6 |  | [D][E][F][G] Q |
+----------------+  +---------------------+  +----------------+
```

### 4. BINARY IKEDA — Three-Cursor Microsound & Silence Machine
1. **Idea & sound:** The user's unbuilt "Event Layer" promoted into a complete Raster-Noton / Ikeda percussion and pulse instrument—three independent cursors turn frontier, stable, and edge states into surgical clicks, gated pure sine tones, and hard-panned binary noise bursts separated by real silence.
2. **Cells → sound:** 128×128 CA steps on a transport-locked clock (1/64T to 1/4, or free up to 200 Hz). Three 8×8 cursors read per step: **Cursor A (Black/Frontier)** fires 1–4 sample impulses when black count > `Thresh`; **Cursor B (Blue/Stable)** gates & octave-switches a pure sine when blue density crosses `Thresh`; **Cursor C (XOR Activity)** gates a raw 1-bit raster burst hard-panned by cursor L/R balance.
3. **Engine & params (6):** 3 parallel micro-engines in `gen~` (Click shaper with raw/high-Q ping; phase-reset pure Sine with 1 ms envelope; raw CA-bit Burst gate) → clean stereo bus + safety clip. Params: `Sub Pitch` (Hz/MIDI), `Thresh` (master silence↔density gate), `Clock`, `Click Tone` (1-sample Dirac ↔ resonant ping), `Burst Len` (0.5–180 ms), `Rule`.
4. **Square & mouse:** 128×128 px (1:1) white/blue/black canvas with 3 color-coded draggable 8×8 frames (A/B/C) that flash on trigger. Place A on a noisy front, B on a slow-breathing rail, C on a checkerboard; Alt-drag erases dead white voids to paint deliberate rests directly into the groove.
5. **Preset grid (4×4):** Stores the 3 cursor coordinates, `Thresh`, `Sub Pitch`, `Clock`, `Click Tone`, `Burst Len`, `Rule`, and optional re-seed. Instant MIDI cuts jump between stark sub-only bars, frantic click fills, and hard dead stops—zero smear, maximum rhythmic contrast.
6. **Pitch & time control:** Tight transport-locked step clock grooves cleanly against Live drums; `Sub Pitch` anchors harmony; `Thresh` gives one-knob control over **real silence**, fixing the #1 curse of CA instruments (relentless wall-of-sound).
7. **Tech risk & CPU:** Ultra-light DSP (<1% CPU); 128×128 CA stepped at ≤32 Hz spreads to ~11 cells/sample (<1.5% CPU). Main risk is keeping the 3 cursor flashes visibly phase-locked to audio across the `gen~` → `v8ui` boundary (solve via shared `buffer~` + signal-rate trigger meters).
8. **Face (169 px H × ~410 px W):**
```text
+----------------+  +--- IKEDA -----------+  +--- 4x4 CUTS ---+
| 128x128 CA 1:1 |  | [Sub ] [Thrs] [Clck]|  | [1][2][3][4]   |
|  [A]    [B]    |  | [Tone] [Brst] [Rule]|  | [5][6][7][8]   |
|       [C]      |  | (A:●)(B:●)(C:●) Mut |  | [9][A][B][C]   |
| [A|B|C trig ]  |  | (Run)(Seed)(Mute)   |  | [D][E][F][G] Q |
+----------------+  +---------------------+  +----------------+
```

### 5. SCAN-GRAINS — 2D Directional Micro-Granular & Pinged Formants
1. **Idea & sound:** A 2D directional cousin to Tonemata: four micro-playheads slice across the CA along or against the rule's travel vector, playing tiny windowed binary grains through a frontier-pinged dual formant filter for icy shards, stuttering vocal textures, and rhythmic static swarms.
2. **Cells → sound:** 128×128 CA in `gen~` runs at 0.2–60 gen/s (synced or free). Four overlapping grain voices spawn on `Grain Rate` (2–300 Hz or synced) inside an ROI; each scans a 16–256 cell 1D trajectory at angle `Scan Angle` (H, V, with-`refDir`, counter-`refDir`) at a pitch-controlled playback rate through a Hann/trapezoid window; black frontier crossings inside a grain ping a stereo dual-SVF.
3. **Engine & params (6):** 4-voice 2D binary grain reader in `gen~` → pingable stereo dual-bandpass SVF → light stereo allpass diffuser → safety clip. Params: `Pitch` (grain read speed in semitones), `Grain Rate` (Hz or synced), `Size/Shape` (16–256 cells + hard/soft window), `Angle` (scan direction), `Formant` (SVF freq + ping Q), `CA Rate`.
4. **Square & mouse:** 128×128 px (1:1) white/blue/black canvas with ROI box and 4 animated oriented scan-segments tracing active grains. Drag ROI; drag angle ring to sweep `Angle` from parallel-to-rails (tonal) to cross-cutting (noisy); Alt-erase cuts white holes that rhythmically mute passing grains.
5. **Preset grid (4×4):** Stores all 6 params + `Rule` + ROI. Default hard jump for razor cuts, plus an optional `Morph` glide on continuous params (`Pitch`, `Formant`, `Grain Rate`) via `pattrstorage` `interp` while `Rule` and `Angle` step cleanly.
6. **Pitch & time control:** `Pitch` tunes grain playback in exact semitones; `Grain Rate` syncs to Live subdivisions for rhythmic chops or runs audio-rate for formant tones; `Angle` turns the artwork's directional anisotropy into an immediate timbral macro.
7. **Tech risk & CPU:** 4 angled 2D grain readers + dual SVF + incremental 128×128 CA runs ~2.5–4% CPU. Main risk is UI/parameter bloat (slipping toward Tonemata's 17 controls + 10 modulators inside a 169 px strip) and jittery grain trajectory rendering in `v8ui`.
8. **Face (169 px H × ~410 px W):**
```text
+----------------+  +--- GRAINS ----------+  +--- 4x4 CUTS ---+
| 128x128 CA 1:1 |  | [Ptch] [GRat] [Size]|  | [1][2][3][4]   |
|  [/ / ROI \ \] |  | [Angl] [Form] [CARt]|  | [5][6][7][8]   |
|  (4 scan rays) |  | (Run)(Seed)(Morph)  |  | [9][A][B][C]   |
| [grain density]|  | Rule:↖6   MIDI:Cut  |  | [D][E][F][G] Q |
+----------------+  +---------------------+  +----------------+
```

---

### Rankings & Recommendation
- **(a) Originality (most → least):** 1. **Lattice FDN** (CA ROI as live acoustic scattering matrix) · 2. **Raster Race** (audio-rate 2D directional CA read/write race) · 3. **Binary Ikeda** (3-state microsound cursors with engineered silence) · 4. **Frontier Modal** (XOR-diff impulses into tuned resonators) · 5. **Scan-Grains** (closest to Tonemata, though 2D directional slicing improves it).
- **(b) Musical usefulness (most → least):** 1. **Binary Ikeda** (instant groove, real silence, anchors tracks immediately) · 2. **Frontier Modal** (exact harmony + rhythmic clarity + wide palette) · 3. **Lattice FDN** (plucks, metallic percussion, synced dub chambers) · 4. **Scan-Grains** (strong textures/chops, less punchy) · 5. **Raster Race** (iconic raw character, hardest to sit in a mix without carving).
- **(c) Build risk (lowest → highest):** 1. **Binary Ikeda** · 2. **Frontier Modal** · 3. **Raster Race** · 4. **Lattice FDN** (matrix stability & anti-click smoothing) · 5. **Scan-Grains** (4 angled readers + UI scope creep).

**Build first: Binary Ikeda (#4).** It has the lowest DSP risk (<2.5% total CPU) and highest day-one musical payoff, while de-risking the exact shared platform every other concept needs: an incremental 128×128 `gen~` CA kernel, a 1:1 3-colour square display in `v8ui` via `buffer~` and the 4×4 `pattrstorage` + MIDI-note hard-cut grid (including the undo-grouping probe). Once that chassis works, swapping or adding engines is pure GenExpr.

**Strongest combination: Raster Race (#1) + Frontier Modal (#2).** One 128×128 `gen~` CA feeds a `Raw ↔ Modal` crossfade/parallel engine: the ROI runs the raw audio-clock read/write race (honoring the user's binary PoC aesthetic), while black-frontier transitions inside the same ROI simultaneously ping the tuned 16-mode resonator bank (giving instant pitch, harmonic comb drones, and rhythmic breathing room). One 4×4 preset grid can then hard-cut seamlessly between brutal binary aliasing noise, pure glassy pitched chords, and hybrid glitch-resonances—answering both halves of the brief without feeling bolted together.
