# tg — signal flow of the original (TG-1S v1.1)

Derived from the parser's wiring (`inventory.md` has the sources, the module type table and the
control ranges). Every wire below is **[observed: parser]**; a module name with *?* is a type
hypothesis from `inventory.md` §2, and every formula that depends on one is a **[hypothesis]** until
the capture list C3–C7 or a render confirms it. The oscillators, crossfades, filter, peak detector,
stereo pan and To Voice modules of a voice were confirmed by the remote-control probe screenshots
(`inventory.md`, "[observed: probe]"); module behaviour (crossfade clipping, filter response) is still
to be measured.

Units: Reaktor pitch in semitones (69 = 440 Hz), `Exp(P) = 440 · 2^((P − 69)/12)` Hz (pitch → Hz,
not eᴾ); levels in dB.
"ev" = event, "au" = audio. Control rate 400 Hz (saved).

## 1. Overview

One instrument with **8 voices**, no MIDI: every voice runs all the time. A voice is one
"Parlaball" tone generator: an oscillator whose base pitch is far below hearing (P = −300) and whose
frequency comes almost entirely from **linear FM**. The FM amount is scaled by a sample that the voice
reads from a table into which **every voice writes its own output** (`crossvoice`): the eight voices
modulate each other through that shared table. A band-pass and a peak normaliser follow; the voices
are panned (pan position modulated by the table reads), summed, boosted, reverberated, normalised
again and sent out. At low FM frequencies the network produces rhythms rather than tones (the author's
displays convert the FM value into a "predicted BPM"), and an optional per-voice **tempo sync** locks
those rhythms to the host tempo.

Four per-voice **control channels** (`poly ch`, values drawn or randomised per voice and stored per
snapshot) set, per voice: where it reads in the two tables (channels 1, 2), its FM frequency (channel
3) and its band-pass pitch (channel 4). Everything else on the panel is UI around that: randomisers,
an XY that gates four randomators, reset gestures, displays.

```mermaid
flowchart LR
  subgraph CTRL["control (ev), per voice V = 1..8"]
    PC["poly ch: channels c1..c4<br/>per-voice values × Mult1..4"]
    AD["adapter: frx = 8·corr(c1, ALT)<br/>arx = 8·corr'(c2, ALT)<br/>fm = Exp(216·corr(c3, POWER) − 80)<br/>sm = 216·c4 − 80"]
    BS["BPMSync: sel(V) 0..15<br/>FMbpm from tempo × length × division<br/>Sync = clock[sel]"]
    PC --> AD
    AD -->|fm| BS
  end
  subgraph VOICE["one voice (au)"]
    FT["FreqTable (shared by all voices)<br/>read at frx"]
    AT["AmpTable (never written)<br/>read at arx"]
    XF["F = Crossfade(f; FMOut, 0)<br/>A = Crossfade(a; 1, 0)"]
    OSC["Par Sync / Par FM<br/>P = −300, F, A, (Snc, Ph)"]
    BP["2-Pole Filter, BP<br/>P = sm, Res = 0.66"]
    NRM["inf norm: x / PeakDetect(Rel 60)"]
    AMP["× Amp[V]"]
    PAN["Stereo Pan (pos = f + a)"]
    FT -->|f| XF
    AT -->|a| XF
    XF --> OSC --> BP --> NRM --> AMP
    AMP -->|"write at V − 1"| FT
    AMP --> PAN
    FT -->|f| PAN
    AT -->|a| PAN
  end
  AD -->|frx, smoothed| FT
  AD -->|arx, smoothed| AT
  AD -->|sm| BP
  BS -->|FMOut| XF
  BS -->|Sync| OSC
  PAN --> VC["Σ voices (2 voice combiners)"]
  VC --> BO["Boost: shelves? 500 Hz / 2 kHz, +9"] --> RV["R60L Reverb (Mix)"] --> IN2["inf norm (stereo)"] --> OUT["Out: saturator, Level dB, Mute → Out 1/2"]
  FT -.->|"f, a per voice"| XY["XYOut → ensemble outs 3..16"]
```

## 2. Per voice, formulas

`V` = voice index (1..8), `Vcs` = 8 (Voice Info outputs 0 and 1).

### Control channels (`poly ch`, top level)

```
c_k(V) = Array_k(V) · Mult_k            k = 1..4                                     [ev]
```

`Array_k` are four per-voice value arrays (type 464, *Snap Value Array?*) written by the editor
(draw, drag, randomise, per-channel random buttons) and recalled per snapshot; `Mult_k` are the four
top-level knobs (0.5..1.5), themselves moved by randomators 1–4 through ICs (§5).

### `adapter` (TG8)

```
corr(x, s)   = Crossfade(X = s; x⁴, √√x)      shape s: ALT for c1, c2; POWER for c3     [ev]
corr'(x, s)  = Crossfade(X = s; √√x, x⁴)      channel 2: the two curves swapped         [ev]
frx = Vcs · corr(c1, ALT)                    FreqTable read position, 0..8 for c1 ≤ 1   [ev]
arx = Vcs · corr'(c2, ALT)                   AmpTable read position                     [ev]
fm  = Exp(216 · corr(c3, POWER) − 80)        Hz: P −80..136 → 0.08 Hz .. 21 kHz         [ev]
sm  = 216 · c4 − 80                          band-pass pitch, semitones (no curve)      [ev]
```

The "corr" reading needs 127 = square root and 158 = crossfade (C3). The adapter's second output
`dly = 1000 / fm` (a period in ms) is unconnected.

### `BPMSync` and `BPM Selector` (tempo sync per voice)

```
sel(V)  = Σ_k ToVoice(k, knob_k)              knob "1".."8", 0..15, one per voice         [ev]
FMbpm   = Scale(T · 60 · len · div[sel])     T from type 455 (tempo?), len = SyncLength
                                              0..6 → ×8, ×4, ×2, ×1, ×0.5, ×0.25, ×0.125,
                                              div = 96, 48, 24, 12, 6, 3, 1.5, 32, 16, 8, 4, 2, 1, 0.5
Scale(x) = 0.0805 + (x − 40.3855) · (1.1092 − 0.0805) / (545.567 − 40.3855)              [ev]
FMOut   = Compare?(sel, 13) ? FMbpm : fm      selector between the two                    [ev]
Sync    = clock_sel  (14 modules of type 240, clock? — each stores a pair (384, 12) … (4, 2)
          after its record; meaning [open]),
          or TrigManualSync for sel = 15
```

`Scale` is the inverse of the display macro that turns an FM value into a "predicted BPM": the author
measured that FM values 0.0805..1.1092 give 40..546 BPM rhythms. The direction of the comparison
(which side of 13 means "synced") is [open] (C3: type 124).

### `tg parlaball` and `crossvoice` (audio)

```
f   = FreqTable.read(RX = smooth(frx))        smoother 452?, property 500             [au]
a   = AmpTable.read(RX = smooth(arx))                                                  [au]
F   = Crossfade(X = f; FMOut, 0)              = FMOut · (1 − f) if linear and unclipped [au]
A   = Crossfade(X = a; 1, 0)                  = 1 − a                                  [au]
osc_sync = ParSync(P = −300, F, A, Snc = Sync, Ph = SyncPhase)
osc_free = ParFM(P = −300, F, A)          Reaktor marks F with its feedback "Z" (probe)
osc = Selector(Compare?(FMOut, 1); osc_sync, osc_free)    "OldNewParaSwitch"          [au]
bp  = TwoPole(P = sm, F = —, Res = 0.66, In = osc).BP                                  [au]
y   = bp / pk,  pk = PeakDetect(Rel = 60, bp)  "inf norm"                              [au]
      pk[n] = max(|bp[n]|, pk[n−1] · e^(−1/(τ·SR))),  τ = 10^(Rel/20) ms = 1 s at Rel 60
      (attack 0, 2.3 s to fall to 1/10: module info text, probe 17:28)
s   = y · Amp[V]                              Amp1..8 sent to their voice by To Voice  [au]
FreqTable.write(WX = V − 1, In = s, W = 1)    every sample                             [au]
(L, R) = StereoPan(Pan = f + a, In = s)  → voice combiners                             [au]
```

**The limiter/compressor in the feedback and its "damping time" shape the sound most** (user,
2026-11-30, from rebuilding parts of the ensemble). In the wiring the only dynamics stage inside the
loop is the per-voice "inf norm" (`y = bp / PeakDetect(Rel = 60, bp)`): its output, after `Amp[V]`, is what
the voice writes into the FreqTable. The probe confirmed it is a **Peak Detect.** with Rel = 60 and no
further Properties (probe 17:27/17:28): a peak normaliser with zero attack that lets the gain recover
over about 2.3 s (to −20 dB), i.e. a slow limiter that holds every voice at full scale. That the
user's "damping time" is this Rel value is the likely reading [hypothesis; ask the user].

P = −300 puts the oscillator at about 0 Hz, so its frequency is F: the FM value (or the tempo-derived
value) scaled by `1 − f`, where `f` is a sample of another voice's output (or a blend of two
neighbouring voices, if the table interpolates: C4). Hard sync resets the oscillator on the clock
events when tempo sync is selected.

### Output (instrument level, after the voice combiners)

```
Boost:   per channel LowShelf?(P = Hz→P(500), 9, ·) → HighShelf?(P = Hz→P(2000), 9, ·)   [au]
Reverb:  R60L (Diffuser? chains + modulated delay taps, shelving damping), Mix knob   [au]
Norm:    x / OnePole_LP(PeakDetect(Rel = 60, x))   per channel                                 [au]
Out:     Saturator(x) · smooth(dB(Level) · Mute) → Out 1, Out 2   (452?, property 20) [au]
XYOut:   for k = 1..8: X_k = Sat(f)·0.5 from voice k, Y_k = Sat(a)·0.5 → outs 3..16
         (X1/Y1 are wired to instrument outputs that go nowhere; X8/Y8 read voice 1)
```

## 3. Rate crossings (event → audio)

| Crossing | Where | How |
|---|---|---|
| frx, arx → table RX | `crossvoice` | smoother 452? (event in, audio out) |
| fm → BPMSync → F | `tg parlaball` | smoother 452? on `fm`; FMOut itself is an event into the crossfade (implicit hold) |
| sm → filter P | `tg parlaball` | implicit hold (no smoother) — steps audible when c4 jumps |
| Amp[V] → × | `tg parlaball` | implicit hold |
| Sync → oscillator Snc | `tg parlaball` | event into an audio sync input |
| Level, Mute → out | `Out` | smoother 452? |

## 4. Table read/write pair and feedback

| Table | Write | Read | Rates |
|---|---|---|---|
| FreqTable | every voice, slot V − 1, its own output `s`, W = 1 | every voice, at `frx` (0..8) | write au, read pointer au (smoothed ev) |
| AmpTable | none | every voice, at `arx` | read only |

The FreqTable is a **feedback loop across voices without an explicit delay module**: voice j's
output is written, voice k reads it and its oscillator's FM follows. Whether a read sees this
sample's write or the previous one depends on Reaktor's module sorting and on the order voices are
processed in [open] → C7. Reaktor places its automatic one-sample delay (the "Z" marker) at Par FM's F
input [observed: probe 17:31]; where the loop through Par Sync is broken is not visible yet. A port has to fix this order on purpose (all eight voices in one place,
explicit one-sample delay), not inherit it from `poly~`.

## 5. Control layer (UI, no DSP)

- **Randomisers** (`Random`): buttons draw new values for POWER, ALT and the six reverb knobs through
  ICs; "all" also triggers the per-channel random buttons in `poly ch`.
- **XY → Mult knobs (the "play it live" path)**: the X/Y knobs (0..0.7) feed `4-corNer xY`, which
  computes the distance of the point from each corner (√ of a sum of squares); each distance goes
  through a "0-1 to 1-0" macro (Selector?/crossfade with 1 and 0), an event smoother 453? (property
  200) and a Router opened by the randomator's on button, then by IC into Mult 1..4 (corner output
  "4" → randomator 1 → Mult 1, … "1" → randomator 4 → Mult 4). **Nothing is randomised on this
  path:** the eventSmoother inside each randomator (with the Core cell and the speed knob) has its
  output unconnected [observed: parser; found by the Gemini cross-check 2026-11-30]. How a corner
  distance maps onto the Mult range 0.5..1.5 (IC values are not scaled) is [open].
- **Reset**: recalling a snapshot (Snapshot module → IC) or pressing reset puts X/Y at the centre,
  which brings the Mult knobs back to 1 (info text of the reset button).
- **poly ch editor**: a Mouse Area over two XY views (EDIT, CH SEL) edits the per-voice values of the
  selected channel (modes randomise, draw, drag).
- **Displays**: per-voice numeric readouts (FM, band-pass, read positions, BPM, predicted BPM),
  oscillator XY, sync lamps.

### Dead or odd wiring (as stored)

[observed: parser; the first four found by the Gemini cross-check 2026-11-30]

- randoMators: eventSmoother outputs unconnected (above), so the four speed knobs and the four Core
  cells do nothing.
- `Random`: a ninth "Rnd 0...1" behind a Separator without input feeds an IC send `tg` without
  target; a chain 458? → 400? → 462? ends in a sink.
- Reverb `phases`: the four `Mod` macros pass their LFO sync along a chain; the last one routes its
  LFO to its main output instead of its sync output.
- `DataView`: the per-voice "predicted BPM" scale macros have their outputs unconnected.
- Top level: a Separator without input → Hold → IC send to the Random "all" button.
- `adapter`: the `dly` output (1000 / fm, ms) is unconnected.

## 6. Port-relevant summary

1. The sound is a **coupled network of 8 FM oscillators**: per-voice parameters are static between
   edits, all motion comes from the cross-voice table feedback, the tempo sync and the XY → Mult
   path. The dynamics stage in the loop and its damping time are decisive (user, 2026-11-30): match
   it by measurement first.
2. **Cross-voice order** (who reads whom, in which sample) is the critical unknown for a faithful port
   (§4); in Max it argues for one gen~ that runs all eight voices.
3. Confirmed by the probe: Par Sync / Par FM, Crossfade, 2-Pole Filter, Peak Detect (release law),
   Stereo Pan. Still to settle: oscillator mode, crossfade behaviour for X outside 0..1, smoother 452
   (times), table interpolation and the AmpTable contents, the shelves in Boost.
4. The AmpTable is read but never written: either the amplitude path is effectively constant
   (`A = 1`) or the table holds data the parser cannot see (C4).
5. The tempo sync, the randomisers, the per-voice editor, the XY → Mult path and the 16-channel X/Y
   outputs are separable layers: candidates for "keep / simplify / drop" in the port decisions.
6. Part of the stored patch is dead (§5): what the original *does* is less than what it *contains*.
