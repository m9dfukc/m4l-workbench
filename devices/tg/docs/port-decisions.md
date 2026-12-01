# tg — port decisions (v0.1)

`reaktor-port` step 3: rate, precision, interpolation and layer per signal path of the v0.1 engine.
The basis is `inventory.md` and `signal-flow.md`; the scope is grilling round 2 (`TODO.md`, Done).
Decided with the user on 2026-11-30 in grilling round 3 (Q1–Q10, "alle ja"), after a Gemini Mode 1
consult on the DSP direction (§8); round 4 (after the first host test) added the DC blocker switch. "(proposal)" marks details Claude filled in under a decided
branch: open to review, not separately decided. Evidence markers as in `AGENTS.md`; formulas of the
original are cited from `signal-flow.md` §2 and carry its markers.

## 0. Direction and scope

| # | Decision | Source |
|---|---|---|
| D1 | **A behaviour-matched engine.** The port reproduces what shapes the coupled network: Reaktor's processing order, the two "Z" delays, the smoother law, the normaliser law and the table semantics. It does not emulate float32 arithmetic or the 400 Hz control rate. It is compared with renders **statistically** (spectra, rhythm rates, envelopes), never by a sample null: the network is chaotic | round 2 Q6, round 3 |
| D2 | **v0.1 scope:** the 8-voice engine (Par oscillators driven by linear FM, the cross-voice table, crossfades, 2-pole band-pass, peak normaliser with its release as a parameter, stereo pan), the four per-voice channels as 4 × 8 values, the four Mult knobs, POWER and ALT, per-voice level, the output stage. Free-running instrument with On/Off, no MIDI notes | round 2 Q3–Q5 |
| D3 | **Not in v0.1:** the randomisers (v0.2); Boost, reverb and the per-voice X/Y outputs dropped for now; no internal 2× oversampling (§5; since r3 the AA switch, r4 three steps with 2× by default, §5). **Changed 2026-11-30 (user, face round 2):** per-voice tempo sync (sync choice, Sync Length, Sync Phase, the manual trigger) and the X/Y macro over the four Mults are **v0.1**; their DSP was built on 2026-12-01 (§9). **Changed again 2026-11-30 (user, face round):** the R60L reverb comes back (it acts as the instrument's resonance body); studied and ported in a round of its own | round 2 Q3, round 3 Q7, face round 2 |

## 1. Layers

| Layer | Holds | Notes |
|---|---|---|
| **gen~** (`gen/tg.genexpr` → `tg.gendsp`) | The whole DSP: the adapter math per voice, the smoothers, the table, the 8 voices, pan and sum, the output chain, the safety stage | One gen~ runs all eight voices per sample in a fixed loop; per-voice state in `Data`. No `poly~`, no `mc`: the cross-voice order must be explicit (round 2 Q6) |
| **Shell** (`tg.amxd`, instrument) | `live.*` parameters → gen~ `Param`s, `plugout~`; no audio input, MIDI ignored | Face and parameter visibility are a later design step (`gui.md`, Gemini consult on the face then) |
| **v8** | Later: the per-voice editor (draw, drag) and any display | Never audio, never timing |

The adapter math (`corr` curves, `frx`, `arx`, `fm`, `sm`) runs **in gen~**, per voice, so the
exported C++ host test covers the complete mapping from parameter values to sound. Per-voice values
are picked in the voice loop with `selector(v, …)` from the 8 Params of each channel (proposal;
a generated unrolled file is the fallback if the loop form costs too much).

## 2. Processing order per sample (round 3 Q1)

Reaktor's module sorting (`signal-flow.md` §4, [observed: capture 17:43–17:48]) is reproduced with
the voices looped inside each step. This refines round 2 Q6: every voice still reads the table state
of the previous sample in the default mode, and the two "Z" delays sit where Reaktor puts them.

```
// sample n; T = the shared table (64 entries) as left by sample n−1
step A, for v = 1..8                                   Reaktor sort 1–13
    smoothers: frx[v], arx[v], fmo[v]                   fmo = FMOut: S500(fm), or the tempo value (§9.1)
    a[v]   = T.read(arx[v])                             sort 6: sees sample n−1
    A[v]   = xf(a[v])                                   sort 7: 1 − a, X clipped to 0..1 (§3.4)
    oscF   = ParFM(phase advanced by Fz[v], A[v])       sort 8: "Z" at F, i.e. F of sample n−1
    osc    = fmo[v] > 1 ? oscF : oscSz[v]               sort 4, 9: "Z" at the switch's input 0
    bp     = svf_bp(osc, sm[v])                         sort 10
    y      = bp / max(pk[v], 1e-30), pk updated first   sort 11, 12
    s[v]   = y · Level[v]                               sort 13
step B, the table (sort 14), development switch xorder:
    0  read f[v] = T.read(frx[v]) for all v, then write T[v−1] = clip(s[v], −1, 1) for all v   default
    1  write all, then read all
    2  per voice: write T[v−1], then read f[v]
step C, for v = 1..8                                   sort 15, 16
    F        = fmo[v] · xf(f[v]);  Fz[v] = F
    oscSz[v] = ParSync(phase advanced by F, A[v])       a sync pulse sets the phase instead (§9.1)
pan and sum (sort 59–61): p = clip(f[v] + a[v], −1, 1); L += s[v]·(1 − p); R += s[v]·(1 + p)
```

Resulting loop lengths [code, once written; derived here from the order above]:

| Loop | FMOut > 1 Hz (Par FM) | FMOut ≤ 1 Hz (Par Sync) |
|---|---|---|
| amplitude (`s → a → A → osc → s`) | 1 sample | 2 samples |
| frequency (`s → f → F → osc → s`) | 2 samples (xorder 0), 1 (xorder 1) | 2 (xorder 0), 1 (xorder 1) |

xorder 2 gives 1 or 2 samples depending on whether the slot read belongs to a voice before or after
the reader. **Which mode Reaktor runs is [open]:** probe M1 in `renders.md` records it directly. The
switch is a development `Param`; once M1 decides, the mode becomes fixed code and the Param goes.
Gemini expects mode 2 (a polyphonic module stepping its voices with write-then-read inside) and calls
the 1/2-sample difference inaudible [hypothesis, both]; the default stays mode 0, the order-independent
reading of round 2 Q6, until M1.

## 3. Per path

### 3.1 Control values and the adapter

| Path | Decision |
|---|---|
| Rate | **(c) update on change.** gen~ `Param`s take new values at message time. No control-rate emulation: in v0.1 no LFO or event modulator feeds the engine, only edits and automation |
| Formulas | As the original (`signal-flow.md` §2): `c_k(V) = value_k(V) · Mult_k`; `frx = 8 · corr(c1, ALT)`, `arx = 8 · corr'(c2, ALT)`, `fm = Exp(216 · corr(c3, POWER) − 80)`, `sm = 216 · c4 − 80`; `corr(x, s) = (1 − s) · x⁴ + s · x^(1/4)`, `corr'` with the two curves swapped |
| Range beyond c = 1 | Kept (round 3 Q8): with Mult > 1, `c` reaches 1.5, so read positions reach 40.5 (§3.3) and `fm` leaves the audio range (P up to ≈ 1000 st). The oscillator then aliases like the original (§3.5); `fm` pitch is clamped at 250 st only to keep the arithmetic finite. `sm` is clamped by the filter (§3.6) |
| Precision | 64-bit |

### 3.2 Smoothers

| Path | Decision |
|---|---|
| `frx`, `arx`, `fm` | Per voice, **linear ramp of fixed duration 500 ms** (Reaktor Smoother 452, [observed: capture 17:44, 17:47]). A new target starts a new 500 ms ramp from the current value [hypothesis]; at load and at reset the smoother jumps to its target [hypothesis]. Module check M6 optional |
| `sm` (filter pitch), `Level 1–8` | **Unsmoothed**, as in the original (implicit event hold, `signal-flow.md` §3); steps land at vector boundaries in Max instead of control-rate ticks in Reaktor |
| Output level, On | 20 ms linear ramp (the original's `Out` smoother, [observed: capture 17:52]) |

### 3.3 The table

| Path | Decision |
|---|---|
| Storage | One `Data` of **64 entries, 64-bit**, shared by all voices (the AmpTable is a second read head on the FreqTable's data, `inventory.md` §5) |
| Initial state | **All 0** (round 3 Q3): Reaktor's Default value; the original's stored contents (Backup With Structure) are third-party data and arbitrary, so they are not copied. The network starts by itself: with `f = a = 0` every voice runs at `F = FMOut`, `A = 1` |
| Write | Slot `V − 1`, every sample, value clipped to −1 … 1 (table Min/Max) |
| Read | Explicit linear interpolation between neighbouring entries, position clipped to 0 … 63 (Interpolation X, Clip, Index units, [observed: capture 17:43]); written out in code, not left to `peek` defaults |
| Entries 8–63 | Never written, so they stay 0. Read positions beyond 7 occur when Mult 1 or 2 is above 1 (up to 40.5): such a voice **decouples** (`f = 0` → `F = FMOut`; `a = 0` → `A = 1`); between 7 and 8 it blends voice 8's output with 0. The original holds old stored values there instead (deviation, §7) |
| Order | §2 (xorder) |

### 3.4 Crossfades

| Path | Decision |
|---|---|
| `F = Crossfade(X = f; FMOut, 0)`, `A = Crossfade(X = a; 1, 0)` | Linear (Curve Linear, [observed: capture 17:47]), **X clipped to 0 … 1** (round 3 Q2) [hypothesis] until readout N1 (`renders.md`). Clipped, the coupling is one-sided: only positive table values lower F and A (`F ∈ [0, FMOut]`, `A ∈ [0, 1]`); unclipped they would span `[0, 2·FMOut]` and `[0, 2]`. A development switch keeps both until N1 |

### 3.5 Oscillators and the switch

| Path | Decision |
|---|---|
| Waveform | Parabolic, `y = A · 4x(1 − |x|)` over a phase `x ∈ [−1, 1)` that starts at 0 (sine-like, rising) [hypothesis] until module render M2 |
| Anti-aliasing | None, like the original (Par oscillators have no mode, [observed: capture 17:47]); the parabola's harmonics fall as 1/n³ |
| Frequency | `Exp(−300) + F` Hz (P = −300, about 2.4·10⁻⁷ Hz, kept for exactness); phase `x = wrap(x + 2·(Exp(−300) + F)/SR, −1, 1)` (round 3 Q8: `wrap` taken from Gemini). F far above SR aliases like a wrapping phase; at F/SR ≈ 300 a double still keeps about 44 bits of the increment |
| Increment and output order | Increment, then output [hypothesis] (M2 shows the first samples) |
| Two oscillators | Both per voice, as in the original: Par FM (fed `Fz`, sort 8) and Par Sync (fed this sample's F, output delayed one sample to the switch, sort 16 → 9). Without sync pulses they produce the same tone one sample apart; keeping both costs little and gives the 1/2-sample amplitude loops of §2 and the v0.2 sync path |
| Switch | `OldNewParaSwitch`: Par FM when FMOut > 1 Hz, else Par Sync ([observed: capture 17:46]; ">" read from the port name, readout N2) |
| Phases at init and reset | 0 (round 3 Q8: no per-voice offset; the per-voice parameters break the symmetry, as in the original) |

### 3.6 Band-pass

| Path | Decision |
|---|---|
| Implementation | **TPT state-variable filter** (Zavalishin), band-pass output scaled by `k` to unity peak; `k = 2 − 2·Res`, Res 0.66 fixed (Q ≈ 1.47) after the Multi 2-Pole law `Q ≅ 1/(2 − 2·Res)` [sourced for that module, hypothesis for 304] |
| Cutoff | `fc = 440 · 2^((sm − 69)/12)` Hz, unsmoothed, clamped to ≤ 0.49 · SR (Reaktor's behaviour above Nyquist is [open], M3) |
| Gain | The BP's absolute gain does not matter: the normaliser follows. Shape, Q and phase do |
| Precision | 64-bit states. Max's audio thread flushes denormals; the exported C++ host test applies `fixdenorm` to the two states |
| Check | Module render M3 (noise through the 2-Pole at several P, incl. above Nyquist): fit fc law and Q |

### 3.7 The peak normaliser ("inf norm") and Damping

| Path | Decision |
|---|---|
| Law | `pk = max(|bp|, pk · e^(−1/(τ·SR)))`, `τ = 10^(Rel/20)` ms; `y = bp / max(pk, 1e-30)` ([observed: probe 17:28] info text: attack 0, 2.3 s to 1/10 at Rel 60). So `|y| ≤ 1` by construction; the floor only guards 0/0 at start. Module render M4 confirms the law |
| Floor | **1e-30** (round 3 Q8), not Gemini's 1e-5: the rhythmic sounds come from sub-Hz oscillators whose band-passed output is very quiet (clicks at the parabola's corners) and which the normaliser lifts to full scale; a floor at −100 dB would silence them. [measured: host test 2026-11-30, `test/host/run.sh`, scenario `rhythm` (FM about
0.08 … 8 Hz): the sum of the eight voice outputs before the output normaliser lies at −4.5 dB re one
full-scale voice, so the slow voices are normalised to full scale.] That a −100 dB floor would cut them
stays a [hypothesis] (an estimate gives a band-passed level of about 3·10⁻⁵ for the slowest voice). In
64-bit the rounding noise lies far below those signals |
| **Damping** | A global parameter (round 3 Q4, the user's "damping time"): the normaliser's release, shown as the **time to −20 dB, 2.3 ms … 23 s** (Rel 0 … 80, exponential), **default 2.3 s** (Rel 60, the original's constant). Short settings turn the slow limiter into a waveshaper |

### 3.8 Level, pan, sum

| Path | Decision |
|---|---|
| Per-voice level | `s = y · Level[V]`, 0 … 1, default 1 (the original's Amp faders: Min 0, Max 1, Default 1, step 0.01, [observed: probe 17:30]), unsmoothed |
| Pan | Stereo Pan, Curve Linear ([observed: capture 17:48]): `p = clip(f + a, −1, 1)`, `L = s · (1 − p)`, `R = s · (1 + p)`. The info text gives centre L = R = In and hard left L = Max · In; "Max" is read as 2 for the linear curve, and the clip of `f + a` (range −2 … 2) is assumed [hypothesis, both] until readout N4 |
| Sum | Plain sum of the 8 voices (the voice combiners) |

### 3.9 Output stage (round 3 Q6)

The original's chain after the voice combiners, without Boost and reverb:

| Stage | Decision |
|---|---|
| Stereo normaliser | Per channel `x / LP1(PeakDetect(Rel 60, x))`, the one-pole low-pass at P = 0 (about 8.18 Hz, its P input is unconnected), floor 1e-30. It keeps the output at full scale whatever the voice levels; per-voice levels set the balance (as in the original) |
| Saturator | `y = x − x·|x|/8` for `|x| ≤ 4`, `±2` beyond: the simplest curve that meets the info text (soft, output ±2 for inputs beyond ±4, [observed: capture 17:52]) [hypothesis] until module render M5 |
| DC blocker | **On/off switch, default on** (round 4 Q1): a one-pole high-pass at 5 Hz per channel after the saturator, `y = x − x[n−1] + R·y[n−1]`. It always runs; the switch crossfades over 20 ms, so switching does not click. Reason: the original's design produces DC (the voices are panned by their own signal, and the normaliser turns very slow signals into a plateau): up to 0.875 at the output with every value at 0 [measured: host test `ext_lo_dc0`], ±0.09 in the default state. The original has no blocker (its Boost even lifts the lows); off keeps that behaviour [measured: `ext_lo_dc0` 0.875, `ext_lo` with the blocker 0.0000] |
| Output level | **−48 … 0 dB** (the original: −48 … +6), default −6 dB (proposal), 20 ms ramp |
| On | §4 |
| Output ceiling | **After the Output gain, before the safety stage** (2026-12-01): the identity up to ±0.96, then a knee `0.96 + 0.04·e/(e + 0.04)` (e = the excess) that approaches ±1 and never reaches it. Below 0.96 a sample passes bit for bit. **Cause:** the smoke test of the shell's default state found 33 samples on the ±1 safety clip at Output −6 dB. The host test reproduces it [measured: host, the same values: peak 1.0000, 45 samples on the clip, at 0.348 s]: in the default state the eight identical voices hold one polarity for 0.34 s and then swing to the other; the DC blocker, which sits after the saturator, turns a swing between the two polarities into up to twice the saturator's level, so the point after the gain can reach `4·g` (2.0 at −6 dB), not the saturator's `2·g` (which is 1.002 at −6 dB, itself just above full scale). The engine before Boost and reverb reaches 0.9036 at that moment; Boost alone 0.876; the reverb's wet signal (the allpasses' step response) adds about 10 %, enough for the clip. Nothing bypasses the normaliser, and its slow divisor (a one-pole at 8 Hz) is only part of it: with the DC blocker off the same start peaks at 0.79. The dry engine sat on the clip in other states too (`rhythm` 19 samples, the `sfm` renders 148). **Fix:** the ceiling, for every state and every Output value; the default state now peaks at 0.979 and 0.46 after its first second [measured: host: no render above 0.99896]. The start swing itself stays (it is the default state's own onset); a lower default Output would give it headroom (−12 dB puts `4·g` at 1) [open: the user's ears] |
| Safety | `fixnan` → `fixdenorm` → `clip(−1, 1)` (`.claude/rules/gen.md`); kept or removed deliberately before a release. The engine itself is bounded: table values and `y` lie in ±1, `F` in `[0, 2·FMOut]`, the TPT filter is stable for every `g > 0` |

## 4. On/Off (round 3 Q5)

- **On** (default on): its rising edge **resets the engine** to the initial state (table 0, phases 0,
  filter and peak states 0, smoothers at their targets) and fades in over 20 ms. The same settings
  then give the same trajectory after every switch-on, so exports are reproducible. The engine has
  no randomness of its own.
- **Off** fades out over 20 ms; then the voice loop idles (no CPU for the engine).
- At device load the engine starts from the same initial state.

## 5. Sample rate (round 3 Q7)

Host sample rate; everything derived from `samplerate`, state re-initialised when it changes. The
loops are one or two samples long, so the sound depends on the rate, as in the original. No internal
2× in v0.1: the user's "Reaktor with 2× oversampling" case is compared by running Live at 96 kHz. A 2×
switch can come later if the A/B asks for it. **r3 (user, 2026-12-01): AA** (`aa`, the face's AA in Run's
place): steps A–C run twice per host sample at `esr = 2 sr`, a 47-tap half-band FIR brings the voice sum
back to the host rate; pulses, transport, X/Y, Boost, reverb and the output stage stay at the host rate;
a switch keeps the voices' state and dips the voice sum over 10 ms each way; up to 96 kHz; AA off is the
r2 engine bit for bit [measured: host test, `face-r3-2026-12-01.md` S6]. **r4 (user, 2026-12-01): AA in three steps,
default 2×** (`aa` 0 Off, 1 2×, 2 4×): at 4× the voices run four sub-steps per host sample; a 23-tap half-band
stage brings them to 2×, then the 47-tap stage to the host rate. 4× goes beyond the original's options (its
2× is the reference); it is offered because the user heard AA make a large difference. 4× up to 48 kHz
(above it acts as 2×). Off and 2× stay r3's engine bit for bit [measured: host test, 118 / 118 r3 renders equal, `face-r4-2026-12-01.md`].

## 6. Parameters (v0.1)

Names are working names (proposal); the face design may rename them and decides which are
automatable or stored only.
**Superseded by `gui.md` §3 (2026-11-30)** for names and visibility: the four Mult parameters are
dropped (Macro X / Macro Y act on the channels inside gen~, `gui.md` §6); sync, X/Y and the reverb join.

| Parameter | Range | Default | gen~ Param |
|---|---|---|---|
| Freq Read 1 … 8 (channel 1) | 0 … 1 | 0.5 | per-voice value, c1 |
| Amp Read 1 … 8 (channel 2) | 0 … 1 | 0.5 | c2 |
| FM 1 … 8 (channel 3) | 0 … 1 | 0.5 | c3 |
| Band 1 … 8 (channel 4) | 0 … 1 | 0.5 | c4 |
| Mult 1 … 4 | 0.5 … 1.5 | 1 | one per channel |
| Power (FM curve) | 0 … 1 | 0.504 | POWER |
| Alt (read curve) | 0 … 1 | 0.504 | ALT |
| Level 1 … 8 | 0 … 1 | 1 | per-voice level |
| Damping | 2.3 ms … 23 s | 2.3 s | Rel 0 … 80 |
| Output | −48 … 0 dB | −6 dB | output level |
| On | off / on | on | |
| DC Block | off / on | on | DC blocker after the saturator (§3.9) |

Development only (removed once the probes decide): `xorder` (0/1/2, §2), `xfclip` (on/off, §3.4).
gen~'s `out3` is a test tap for the host test (the voice sum before the output normaliser); the shell
leaves it unconnected.

## 7. Deviations by design

For `deviations.md` once listening tests start:

- 64-bit arithmetic and storage instead of float32; parameter steps at vector boundaries instead of
  400 Hz control ticks (D1).
- Table starts at 0; entries 8–63 stay 0 instead of the original's stored values (§3.3).
- Own TPT band-pass, own saturator curve, both fitted by measurement (§3.6, §3.9).
- Output level up to 0 dB instead of +6 dB, followed by an output ceiling (a knee from ±0.96 towards
  ±1) and the safety clip (§3.9).
- A DC blocker after the saturator, on by default; off = the original's behaviour (§3.9).
- On resets the engine; the original keeps running from its stored state (§4).
- X/Y outputs and randomisers not in v0.1 (D3); tempo sync, the X/Y macro, Boost and the reverb are
  back (D3; the reverb's own deviations: `reverb.md` §12).
- Sync, the manual trigger, X/Y and the display buffers: their deviations are listed in §9.
- Still open, decided by the probes: the table step's mode (§2), the crossfade clip (§3.4), the pan
  clip (§3.8).

## 8. Gemini consult (Mode 1, 2026-11-30)

Gemini agreed with the direction, the layer, the order with both "Z" delays and the switchable table
step, the zero table, the crossfade clip as default, the filter, the pan and the sample-rate choice.
Weighed and decided with the user (round 3 Q8):

| Gemini's point | Taken over? | Reason |
|---|---|---|
| Floor the normalisers at 1e-5 or 1e-4 so that underflow noise is not lifted to full scale | **No** | It would silence the rhythmic voices, whose band-passed output is that quiet by design (§3.7) |
| Seed the oscillator phases with small per-voice offsets at reset | **No** | Not needed: per-voice parameters break the symmetry as in the original; the start click is covered by On's 20 ms fade-in |
| Phase with `wrap(…, −1, 1)` | **Yes** | Cleaner than `frac`, handles any increment |
| Clamp F to ≤ SR (or fm to ≤ 140 st) | **No** | It would cut the original's region c3 · Mult3 > 1 (MHz FM that aliases); in 64-bit the increment keeps about 44 bits there, not noise |
| Reaktor most likely runs table mode 2; 1 vs 2 samples inaudible | Noted | [hypothesis]; probe M1 decides |

## 9. Sync, trigger, X/Y and the display buffers (2026-12-01)

Built in the overnight run of 2026-12-01 (`overnight-2026-12-01.md`, contract N2, decisions N8, N9)
without the user: every choice below is Claude's, **not yet decided by the user**. Gemini was
consulted on it afterwards (Mode 1, session `c41b9c16`; §9.6 weighs its points). The interface for the
shell and the displays is `engine-interface.md`. "[measured: host]" = the host test of the C++ export,
`test/host/run.sh`, 2026-12-01, 91 checks passed (log `build/tg/log/host-run.log`, local); nothing
here has run in Max's audio thread or in Live.

### 9.1 Per-voice sync (the original's `BPMSync`, `signal-flow.md` §2)

| Item | Decision | Evidence, deviation |
|---|---|---|
| Choices | `sync1..8` = 0 … 15 in the face's order: 0 … 13 note values 1/32T 1/16T 1/8T 1/4T 1/2T 1/1T 1/32 1/16 1/8 1/4 1/2 1/1 2/1 4/1, 14 Off, 15 Man. The same order as the original's Selector inputs. **Superseded by face-r2 (§9.7):** 0 … 21, dotted values at 14 … 19, Off 20, Man 21 | [observed: parser] for the order |
| What a note value does | Two things, as in the original: (1) **FMOut** becomes the tempo-derived value `Scale(BPM · len · div)` instead of the smoothed free `fm`, as an unsmoothed step (r4, `face-r4-2026-12-01.md` F5: leaving the grid, by Sync On or the menu, glides back to the free value over 500 ms); (2) the voice's **sync pulses** reset the syncable oscillator (Par Sync) to Sync Phase | [observed: parser, capture] for both; [measured: host `syncosc`]: at 120 BPM, 1/1, Sync Length ×½ the oscillator runs at 0.24262 Hz and is at Sync Phase after each pulse |
| `div` and the pulse rate | One table, pulses per quarter note `ppb` = 12 6 3 1.5 0.75 0.375 8 4 2 1 0.5 0.25 0.125 0.0625, and `div = 8 · ppb` (96 48 24 12 6 3 64 32 16 8 4 2 1 0.5) | **Deviation** in two choices, where the original contradicts its own labels (`signal-flow.md` §2): choice 0 "1/32T" pulses at 1/32T here (the original: 1/16T, with `div` 96 = 1/32T; a Sync Pulse cannot be that short in Reaktor), and choice 6 "1/32" uses `div` 64 (the original: 1.5, which fits 2/1T and makes the oscillator 43 times too slow). Undo: `ppbt` entry 0 → 6, and a `div` of its own for choice 6 |
| `Scale` | `0.0805 + (x − 40.3855) · (1.1092 − 0.0805) / (545.567 − 40.3855)`, not clipped | [observed: parser], the constants of `BPMToFMFreq` |
| Sync Length | `synclen` 0 … 6 = ×8 ×4 ×2 ×1 ×½ ×¼ ×⅛ scales `x`, so the FM value of every note-value voice; it does **not** change the pulse rate (the original's Sync Pulse rates are fixed properties) | [observed: parser] |
| Sync Phase | `syncphase` −1 … 1 is the **phase a pulse resets the oscillator to** (whichever oscillator the pulse resets), in the oscillator's own phase unit (−1 … 1 = one cycle, 0 = rising zero crossing, 0.5 = the positive peak). It never moves the pulses in time | [observed: parser]: the knob `SyncPhase` (−1 … 1) is wired to Par Sync's Ph input and to nothing else (`tg1s-net.txt` line 642), also Gemini's reading. [hypothesis]: the unit of Ph (module render M2 can show it) |
| The pulse | On its sample, Par Sync's phase is set to Sync Phase instead of being advanced (step C, sort 16); the pulse's Duration does not matter (only its rising edge resets) | [hypothesis] for "set instead of advance" |
| **What a pulse resets** (`xsyncfm`, decision N8) | In the original the switch (`OldNewParaSwitch`) plays Par Sync only while FMOut ≤ 1 Hz and the free Par FM above, and Par FM has no sync input: sync, Trig and MIDI triggers are heard only at or below 1 Hz (at 120 BPM with Sync Length ×1 that is 1/2 and longer; 1/4 gives 1.95 Hz). The development Param `xsyncfm` chooses: **0** = as the original; **1** = a pulse of a voice on Man (Trig, MIDI) also resets Par FM, a note-value pulse does not; **2** = every pulse resets both oscillators. **Default 2** (lead, N8): synced voices lock to Live's grid and triggers are heard at any FM value. The reset is hard (the phase jumps to Sync Phase in one sample). **Superseded by r5** (the row below): default 1, the face's Hard Sync gives 2, and Par FM's resets are declicked by `syncsoft` | [observed: capture 17:46] for the switch. [measured: host `sfm`, `mfm`]: with 0 neither Sync Phase nor a trigger changes a sample above 1 Hz; with 1 only the Man trigger does, from its sample on; with 2 both do. **Deviation** from the original at 1 and 2. To be judged by ear |
| **r5 (user, by ear, 2026-12-01):** default **1** (grid pulses as the original) | The offline renders with 2 clicked at every pulse (+10 … +12.5 dB of high-frequency energy in the 3 ms after it), 0 did not; the user heard 0 as clearly better (the scenes had no Man voice, so 1 sounded as 0). Gemini: with 0 a MIDI trigger on Man is silent above 1 Hz FMOut; the user took 1. The face's **Hard Sync** (Off / On → 1 / 2) brings the hard reset of the grid back on demand; 0 stays a development value (`face-r4-2026-12-01.md` F10) |
| **r5: the fast oscillator's resets declicked** (`syncsoft` 1 ms) | Switch-and-ramp: the reset stays on the pulse's sample, the jump fades over about 1 ms; Par Sync stays hard (its step is the rhythm). The user chose 1 ms of 0 / 0.5 / 1 / 3 ms by ear; a deviation from the original only where Hard Sync (also ours) or a Man trigger resets Par FM |
| Tempo | From `plugsync~`'s samples per beat (in4), clamped to 20 … 999 BPM, 120 until Live reports one; unsmoothed, like the original's Tempo Info event | [code]; [hypothesis] for Live's side |
| Song position | `pos = round(in2 − in1) + in1`: whole beats from `plugsync~`'s message-rate beat position, the fraction from `plugphasor~`'s sample-accurate ramp. While in2 brings no new value, the whole beats are counted on from the ramp's wraps, so in2 may stand still for any time [measured: host `synchold`, 0.8 beat]; a new in2 value may lag by up to half a beat. Negative positions (a count-in) are on the same grid [measured: host `syncneg`, with a ramp that is the fraction above the next lower whole beat]. A pulse fires where `pos` crosses a multiple of the note's length; so the pulses follow the **song position**, and a voice is on the grid again right after a jump or a loop | [measured: host]: pulse periods = the note values within ±1 sample at 120 and 90 BPM, 48 and 44.1 kHz; after a jump to beat 33.3 the next 1/4 pulse falls on beat 34 exactly; loops of 4 and 3 beats, a tempo change. **Deviation in kind**: Reaktor's Sync Pulse follows its clock, whose behaviour at jumps is not known |
| Jumps | A jump (backwards, or more than 1/8 beat in a sample, or the transport's start) fires a pulse only if it lands on a grid point, within two signal vectors after it (the message-rate values may be that late) and with in2 agreeing within 0.05 beat; never twice within two vectors; a position that stands still while Live reports "playing" fires once, at the start | [measured: host], also with in2 … in4 one vector late: then the pulse at a start or a loop wrap comes up to two vectors late, nothing is lost or doubled in the tested cases (`syncfreeze` for the standing position). Known gaps [code]: a jump that in2 reports late can give one false or one missing pulse (crossings are not checked against in2, so that a standing in2 does no harm); a stop that in3 reports late, within 0.05 beat after a beat, can give one false pulse |
| **Transport stopped** | **No pulses; note-value voices keep running at the tempo-derived FM value.** Reason: this is what the original does: its 14 Sync Pulse modules follow the clock and stand still with it [hypothesis: Reaktor's documented behaviour, not measured], while Tempo Info keeps reporting the tempo, so the rhythm goes on unsynchronised. An internal free-running clock would add pulses the original never has | [measured: host `syncstop`] for the port |
| Off and Man | FMOut = the smoothed free `fm`. Off: no pulses. Man: pulses from the trigger (§9.2), with the transport running or not | [observed: parser] (input 14 unconnected, input 15 TrigManualSync) |

### 9.2 Manual trigger and the sync-reset counter

| Item | Decision | Evidence, deviation |
|---|---|---|
| Trigger | `trg1..8` are counters (0 … 65535): any change of `trgk` fires one sync pulse of voice k **if it is on Man**; the value means nothing. The shell bumps one counter for a MIDI pitch class C … G and all eight for A and for Trig (`gui.md` §7). On the reset's own sample a change is swallowed | [measured: host `man`]: one pulse per change, on the first sample of the vector after the message; voices on a note value or Off do not react. **Deviation**: the original has one button for all voices (TrigManualSync); per-voice triggers are the face's MIDI mapping |
| Why counters | A gen~ Param holds a value, not an event: a counter turns "something happened" into a change the per-sample code sees exactly once, however the message is timed | — |
| Sync-reset counter | Per voice, +1 on every pulse (note value or Man), wraps after 65535, kept over an engine reset; written to `tgstate` 36 – 43 for the sync flash (`gui.md` §4.3) | [measured: host]: the counters equal the number of pulses on `out4` |
| `out4` | Test tap: the pulses of a sample as a bit mask (sample-exact, for the host test); the shell leaves it unconnected | — |

### 9.3 Macro X / Y (the original's `4-corNer xY` → Mult 1 … 4, `signal-flow.md` §5)

| Item | Decision | Evidence, deviation |
|---|---|---|
| Law | `factor_k = 1 + (d_c − d_k)`, `d_k` = the distance of (X, Y) from channel k's corner of a square of side c = 0.7071: channel 1 Freq Read (0, 0), 2 Amp Read (0, c), 3 FM (c, c), 4 Band (c, 0); `d_c` = √2 · 0.35355 = 0.4999952, the distance at the centre | The original's `Mult_k = 1.5 − d_k` [observed: parser + captures; the IC scaling in it is a hypothesis, `signal-flow.md` §5] with 1.5 replaced by 1 + d_c: **deviation** of 5·10⁻⁶, so that the centre gives exactly 1 without a step in the law. [measured: host]: the factors at the four corners match the law within 10⁻⁷ and the original's table within 5·10⁻⁵ |
| Centre | Within 10⁻⁶ of (0.35355, 0.35355) all four factors are exactly 1 (Live sends 32-bit floats: 0.35354999) | [measured: host]: the 13 scenarios whose settings did not change equal the v0.1 renders (with `mult1..4` = 1) sample for sample, and the centre sent as a 32-bit float sounds exactly like the default |
| Range | Factors 0.51 … 1.5 (the faders reach 0.7, not the corner 0.7071) | as the original |
| Smoothing | Each factor follows its target as a **100 ms linear ramp per sample** (the original: an event smoother of 100 ms that steps every 2.5 ms); after it `frx`, `arx` and `fm` pass their 500 ms smoothers, the band-pass pitch follows the 100 ms ramp directly | [observed: capture 000228] for the 100 ms; **deviation**: no 2.5 ms steps. [measured: host `xy_move`]: linear, 100 ms |
| Not ported | The Mult faders' step size 0.01 (whether the original quantises the factors is open); the four link switches (`on_k`): all on (`gui.md` G4); the Mult knobs themselves (no parameters) | [open] / decided in `gui.md` |
| Display | The four smoothed factors go to `tgstate` 32 – 35 (order Freq Read, Amp Read, FM, Band) | [measured: host] |

### 9.4 Display buffers

| Item | Decision | Evidence |
|---|---|---|
| `tgstate` | 48 frames, 1 channel (r3: the shell sizes 49 frames for the L/R ring's index, `engine-interface.md` §5), written every 64 samples (750 Hz at 48 kHz), also while Run is off; layout in `engine-interface.md` §5.1 (`gui.md` §4 plus four frames at the end: scope interval, tempo, playing; 45 – 47 were unused) | [measured: host]: `frx` and `arx` in frames 16 – 31 equal the adapter formulas within 3·10⁻⁷ (32-bit) |
| `tgscope` | 2 channels × 2048 frames (r3: 4 in the shell, channels 2 and 3 the L/R ring, `engine-interface.md` §5), 8 frames (voice 1 … 8: f, a) every D samples; **D = 16 at 48 kHz**, scaled with the sample rate (`SCOPE_D48` in `tg.genexpr`): 3000 points per voice and second, the ring spans 85 ms. Reason: at 30 fps a display frame is 33 ms; D = 4 would keep only 21 ms in the ring, D = 16 gives 100 new points per voice and frame, enough for a 130-px plot. Check 16 (`gui.md` §10) decides | [measured: host]: D = 16 at 48 kHz, 32 at 96 kHz |
| What the scope shows | The raw table reads f and a (−1 … 1), before the crossfades' clip, as the original's X/Y outputs take them (there after a saturator and × 0.5) | [code] |
| No influence on the audio | The buffers are written only, after everything else of the sample | [measured: host]: `init`, `tone` and `sync120` rendered with the buffers bound and unbound are equal sample for sample |
| Storage | `buffer~` holds 32-bit floats: counters and indices stay exact (below 2²⁴) | [sourced: `.claude/rules/gen.md`] |

### 9.5 Open after this round

- ~~Everything above in Max and Live: the gen~ compiles there, the buffer attributes bind~~: Live's
  bundled Max 9.1.5 compiles and runs the engine, the displays draw its live state, and with the
  transport running a voice on 1/4 resets one sample after every beat (15 of 15) [measured: Live harness
  2026-12-01, `live-test-2026-12-01.md` §2]. Still open: the `plugsync~` cases below.
- For the user, by ear: ~~`xsyncfm` (default 2; 1 and 0 to compare) and whether the hard reset should
  be softened (§9.6)~~: decided in r5 (§9.1: default 1, Hard Sync for 2, `syncsoft` 1 ms); the two corrected sync choices (§9.1); the Sync Phase unit; whether the
  transport's stop should keep pulses running.
- Timing in Live: ~~**time signatures with a denominator other than 4**~~: in **6/8 and 3/2**
  `plugphasor~` and `plugsync~` both count quarter notes, and a 1/4 voice resets one sample after every
  quarter as in 4/4 [measured: Live harness 2026-12-01, `live-test-2026-12-01.md` §2.4]; other
  signatures untested (no guard). Still [open]: negative positions: that
  `plugphasor~`'s ramp is the fraction above the next lower beat during a count-in. How late and how
  often `plugsync~` reports (the engine tolerates a standing in2, a lag below half a beat, and two
  vectors at a start or a jump).

### 9.6 Gemini consult (Mode 1, 2026-12-01, session `c41b9c16`)

On §9.1 – §9.3, after the build. Gemini confirmed the reading of the original: pulses reach only the
slow oscillator, Sync Length scales only the tempo-derived FM value. Weighed (lead, decision N8;
Gemini's claims about Live's objects stay [hypothesis]):

| Gemini's point | Taken over? | Reason |
|---|---|---|
| Make "what a pulse resets" a three-way choice (original · Trig/MIDI only · all) | **Yes** | `xsyncfm` 0 / 1 / 2 (§9.1) |
| Default to 1 (only Trig/MIDI reset the fast oscillator): fast grid pulses on an audio-rate voice turn into buzz, and each click makes the peak normaliser duck the voice | **No, default 2** (superseded by r5: default 1, §9.1) | The face gives sync a prominent place and a Live user expects 1/4 … 1/16 (1 … 20 Hz at usual tempi) to lock to the grid; the ducking may be the interesting part. Judged by ear in the morning; 1 is one Param away |
| Soften the reset with a crossfade of about 2 ms | **Not for now** (r5: a switch-and-ramp of 1 ms on Par FM's resets, `syncsoft`, §9.1) | Cannot be judged without ears; the hard reset is the original's kind of reset (Par Sync) and stays for v0.1 |
| Sync Phase is the oscillator's reset phase (Ph), not a shift of the pulse position | **Yes, and already so** | The dump confirms it (`tg1s-net.txt` line 642); the engine never shifted pulses. §9.1 and `engine-interface.md` now say it in these words |
| An optional shift of the pulse position | **No** | Not in the original; no control for it on the face |
| Timing traps: negative beats before 1.1.1, time-signature denominators, in2 stale for more than a quarter beat | **Guards where cheap** | Negative positions and a standing in2 (dead reckoning from the ramp's wraps) are handled and tested in the host; the denominator question is answered for 6/8 and 3/2 in Live: no position error [measured: Live harness 2026-12-01] (§9.5) |

### 9.7 Addendum face-r2 (2026-12-01): dotted values and the reverb switch

Decision R1 of `face-r2-2026-12-01.md` (autonomous run, not yet decided by the user). "[measured: host]"
= `test/host/run.sh` of the face-r2 run, 132 checks passed after the fix E7 below (log
`build/tg/log/host-run.log`, local).

| Item | Decision | Evidence, deviation |
|---|---|---|
| Choices | `sync1..8` = 0 … 21: 0 … 13 as §9.1, **14 … 19 = 1/32D 1/16D 1/8D 1/4D 1/2D 1/1D**, 20 = Off, 21 = Man (were 14, 15); default 20 | **Addition**: the original has no dotted values. [measured: host] `params.txt`: default 20, range 0 … 21 |
| Dotted pulse grid | Length 1.5 × the straight value: pulses where the song position crosses a multiple of 1.5 × the straight length, with the same jump, loop and stop rules as §9.1. The table holds pulses per beat as numerator / denominator (dotted: 16 8 4 2 1 0.5 over 3), so `pos · num` stays exact and the only rounding is the division | [measured: host `dot120`, `dot90`, `dot120_44`, `dotjump`, `dotloop3`]: every pulse on the grid, periods 1.5 × the straight value within ±1 sample at 120 and 90 BPM, 48 and 44.1 kHz |
| Dotted FM value | The same rule as the other note values: `div = 8 · ppb` with ppb = 2/3 of the straight value's (1/4D: 0.667 pulses per beat, `div` 5.33), into `BPMToFMFreq` | [measured: host `dotosc`]: 1/1D at 120 BPM, Sync Length ×½: 0.16117 Hz (1/1: 0.24262 Hz); 5621 logged oscillator values within 3·10⁻⁸ of the prediction |
| Off and Man | Unchanged in meaning, at 20 and 21; a `trg` change fires a voice on 21, not on 20 | [measured: host `man`, `mfm`, `sync120`, `dot120`] |
| Reverb switch `rvon` | 0 / 1, default 1. Off: a **30 ms linear crossfade** to the dry path (the `rvmix` 0 path: the voice sum after Boost), then the reverb is skipped (no CPU) and its tail is lost; on: it restarts empty (the reset of Run), its input fades in over 50 ms and its output over 30 ms (E7 below). A switch back on within the fade-out does not restart it. Run's reset jumps the crossfade | **Addition** (the original's reverb has no switch). Why 30 ms: the reverb can be the whole sound (Mix 1), so this is a full-level crossfade; 30 ms covers a full cycle of anything above 33 Hz and stays below the ~50 ms where a toggle feels late; linear because the two paths are correlated. [measured: host `rv_off`, `rv_sw`, `rv_on4`, `rv_sw03`]: rvon 0 = the rvmix 0 path sample for sample; the fade lasts 30.0 ms and adds no step (0.93 × the signal's own largest step and second difference; a hard switch gives 134 ×); a switch-on equals a reverb that never ran; Run's restart with rvon 0 repeats exactly |
| Switch-on burst (E7, found in Live round 6) | A start by `rvon` fades the reverb's **input** in over **50 ms** (smoothstep of a linear ramp) after the reset; until that fade is done the dry path adds the reverb's missing dry share (`cos(π/2 · Mix) · (1 − fade) · dry`), so the dry level moves smoothly and only the wet part fills in from silence. Run's reset has no input fade (the voices start from silence themselves), so `rvon` 1 throughout stays the previous engine bit for bit | **Cause [measured]**: the empty reverb received the running voice sum as a step; its diffusers (whose direct path passes the high band undamped) and the loop spread the step's broadband energy over ≈ 0.5 s: in the host render at Mix 1 the share above 4 kHz in the first 0.1 s was +28 dB over a reverb that was on throughout (Mix 0.6: +23 dB), falling to +5 dB by 0.5 s. The reverb's reference model (`test/reverb/reverb_ref.py`, the dry voice sum as input) shows the same with Boost off (so not the Boost filters' restart) and none with the input faded in over 30, 50 or 100 ms. **After [measured: host `rv_on1`, `rv_on06`, `rv_on1t`]**: every 0.1 s window of the first 0.5 s within +2.0 dB of the steady render, largest step ≤ 1.10 ×. Why 50 ms: 30 ms already removes the burst in the model; 50 ms leaves margin for a loud, dense input and is still short against the reverb's own build-up (its first delays are 27–65 ms) |
| Boost with the reverb off | A copy of the library's Boost (same expressions, own state) runs always in `tg.genexpr` and is the dry path; `boost` keeps its own switch. The library `gen/lib/tg_reverb.genexpr` is unchanged, so `tg_b.gendsp` and `tg_d.gendsp` stay byte-identical (R2) | [measured: host `rv_off_b0`]: rvon 0 with boost 0 = the dry engine. Undo: split a Boost function out of the library once B and D no longer share it |
| Cost | rvon 0: 60 s of tone render in 1.15 s, with the reverb 1.50 s (the engine before the reverb: 1.02 s; the rest is the Boost copy and the switch) | [measured: host, development machine] |
| Unchanged | With `rvon` 1 every render of the engine before R1 (118 renders, taps, pulse lists and buffer dumps of the earlier scenarios, Off / Man moved to 20 / 21) is equal sample for sample | [measured: host, against `build/tg/host-r1-ref/`] |
