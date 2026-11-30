# tg — signal flow of the original (TG-1S v1.1)

Derived from the parser's wiring (`inventory.md` has the sources, the module type table and the
control ranges). Every wire below is **[observed: parser]**; a module name with *?* is a type
hypothesis from `inventory.md` §2, and every formula that depends on one is a **[hypothesis]** until
a capture or a render confirms it. The oscillators, crossfades, filter, peak detector, stereo pan and
To Voice modules of a voice were confirmed by the remote-control probe; the capture session
(2026-11-30, 17:42–17:54, `inventory.md` "[observed: capture]") added the table Properties, the
smoother times, the remaining module types of the voice, sync and output paths, and Reaktor's module
sorting (§4). Module behaviour (crossfade outside 0..1, filter response) is still to be measured.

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
    AT["AmpTable (second read head<br/>on the FreqTable's data), read at arx"]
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
  VC --> BO["Boost: Lo/Hi Shelf EQ 500 Hz / 2 kHz, +9 dB"] --> RV["R60L Reverb (Mix)"] --> IN2["inf norm (stereo)"] --> OUT["Out: saturator, Level dB, Mute → Out 1/2"]
  FT -.->|"f, a per voice"| XY["XYOut → ensemble outs 3..16"]
```

## 2. Per voice, formulas

`V` = voice index (1..8), `Vcs` = 8 (Voice Info outputs 0 and 1).

### Control channels (`poly ch`, top level)

```
c_k(V) = Array_k(V) · Mult_k            k = 1..4                                     [ev]
```

`Array_k` are four polyphonic Snap Value modules (type 464, one value per voice, 0..1, default 0.5
[observed: capture 17:52]) written by the editor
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

The "corr" reading holds: 127 is a Square Root module and the blend an event Crossfade [observed:
capture 17:51, `adapter-corr1-structure`]. The adapter's second output `dly = 1000 / fm` (a period in
ms) is unconnected.

### `BPMSync` and `BPM Selector` (tempo sync per voice)

```
sel(V)  = Σ_k ToVoice(k, knob_k)              knob "1".."8", 0..15, one per voice         [ev]
FMbpm   = Scale(T · 60 · len · div[sel])     T = Tempo Info (beats/s), len = SyncLength
                                              0..6 → ×8, ×4, ×2, ×1, ×0.5, ×0.25, ×0.125,
                                              div = 96, 48, 24, 12, 6, 3, 1.5, 32, 16, 8, 4, 2, 1, 0.5
Scale(x) = 0.0805 + (x − 40.3855) · (1.1092 − 0.0805) / (545.567 − 40.3855)              [ev]
FMOut   = (sel ≤ 13) ? FMbpm : S500(fm)       Compare "<=" → audio Selector Pos           [au]
Sync    = SyncPulse[sel] for sel 0..13; sel 14: no pulses (input unconnected);
          sel 15: TrigManualSync                                                         [ev]
```

[observed: capture 17:48/17:49, `bpmsync-structure`, `bpm-selector-structure`, `syncpls240-in*`]
FMOut is **audio**: the Selector in `BPMSync` has sort number 3 (§4), its input 0 is the smoothed `fm`
(Smoother 452, 500 ms) and input 1 the event `FMbpm`, which therefore steps without smoothing. The
Compare (A = sel, B = 13) drives Pos from its "<=" output, so sel 0..13 selects the tempo-derived value
and 14/15 the free `fm`.

The 14 Sync Pulse modules (Rate / Duration, in the order of the Selector inputs 0..13):

| sel | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Rate | 1/16T | 1/16T | 1/8T | 1/4T | 1/2T | 1/1T | 1/32 | 1/16 | 1/8 | 1/4 | 1/2 | 1/1 | 2/1 | 4/1 |
| Duration | 1/32T | 1/32 | 1/32 | 1/32 | 1/32 | 1/32 | 1/32 | 1/32 | 1/32 | 1/8 | 1/8 | 1/8 | 1/8 | 1/8 |
| div | 96 | 48 | 24 | 12 | 6 | 3 | 1.5 | 32 | 16 | 8 | 4 | 2 | 1 | 0.5 |

For sel 1–5 and 7–13, `div` = 8 × the pulses per quarter note (1/16T = 6 per quarter → 48, 1/4 = 1 →
8, …). sel 0 and 6 break the rule: `div` 96 and 1.5 fit 1/32T and 2/1T, the pulses run at 1/16T and
1/32, and the first SyncTime text entry reads "1/32T" [observed: capture 17:49]. So for these two
choices the FM rhythm and the sync pulses disagree (2× and 1/43×) — a slip in the original or a
deliberate choice [hypothesis; a port decision].

`Scale` is the inverse of the display macro that turns an FM value into a "predicted BPM": the author
measured that FM values 0.0805..1.1092 give 40..546 BPM rhythms.

### `tg parlaball` and `crossvoice` (audio)

```
f   = Table.read(RX = S500(frx))              linear interpolation, clipped to 0..63    [au]
a   = Table.read(RX = S500(arx))              the same table data (AmpTable = 2nd head) [au]
F   = Crossfade(X = f; FMOut, 0)              linear; = FMOut · (1 − f) if unclipped    [au]
A   = Crossfade(X = a; 1, 0)                  linear; = 1 − a if unclipped              [au]
osc_sync = ParSync(P = −300, F, A, Snc = Sync, Ph = SyncPhase)
osc_free = ParFM(P = −300, F[n−1], A)     Reaktor's "Z" at F: reads last sample's F
osc = (FMOut > 1) ? osc_free : osc_sync[n−1]    "OldNewParaSwitch": Compare ">" → Selector
                                              Pos; "Z" at the Selector's input 0         [au]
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
over about 2.3 s (to −20 dB), i.e. a slow limiter that holds every voice at full scale. The user's
"damping time" **is this Rel value** (user, 2026-11-30); the user wants it as a parameter of its own in
the port (`port-decisions.md` §3.7, "Damping").

P = −300 puts the oscillator at about 0 Hz, so its frequency is F: the FM value (or the tempo-derived
value) scaled by `1 − f`, where `f` is a sample of another voice's output, or a linear blend of two
neighbouring voices when the smoothed read position lies between two slots (X interpolation,
[observed: capture 17:43]); the amplitude `A = 1 − a` follows a second read of the same table. The
read positions glide: 452 is an audio Smoother that turns every step of `frx`, `arx` and `fm` into a
500 ms linear ramp [observed: capture 17:44/17:47]. Hard sync resets the oscillator on the clock
pulses when tempo sync is selected.

`OldNewParaSwitch` [observed: capture 17:46]: a Compare (A = FMOut, B = 1) feeds its ">" output to the
Pos of a Selector (Curve Linear, two inputs); input 0 ("NewPara") is Par Sync, input 1 ("OrigPara") is
Par FM. So above 1 Hz the voice runs the free Par FM, at or below 1 Hz (the rhythmic range, and every
tempo-synced value, 0.08..1.11) the syncable Par Sync. With Pos only 0 or 1 the Linear curve never
blends the two. (That ">" outputs 1 for A > B is read from the port name [hypothesis].)

### Output (instrument level, after the voice combiners)

```
Boost:   per channel LoShelfEQ(P = Log(500), +9 dB) → HiShelfEQ(P = Log(2000), +9 dB)    [au]
Reverb:  R60L (Diffuser? chains + modulated delay taps, shelving damping), Mix knob   [au]
Norm:    x / OnePole_LP(P = 0, PeakDetect(Rel = 60, x))   per channel (P unconnected)       [au]
Out:     Saturator(x) · S20(Exp_dB(Level) · Mute) → Out 1, Out 2                        [au]
XYOut:   for k = 1..8: X_k = Sat(f)·0.5 from voice k, Y_k = Sat(a)·0.5 → outs 3..16
         (X1/Y1 are wired to instrument outputs that go nowhere; X8/Y8 read voice 1)
```

## 3. Rate crossings (event → audio)

| Crossing | Where | How |
|---|---|---|
| frx, arx → table RX | `crossvoice` | Smoother 452, 500 ms linear ramp (event in, audio out) |
| fm → BPMSync → F | `tg parlaball`, `BPMSync` | Smoother 452, 500 ms, on `fm`; the tempo-derived `FMbpm` enters the audio Selector as an event (implicit hold, no ramp) |
| sm → filter P | `tg parlaball` | implicit hold (no smoother) — steps audible when c4 jumps |
| Amp[V] → × | `tg parlaball` | implicit hold |
| Sync → oscillator Snc | `tg parlaball` | event into an audio sync input |
| Level, Mute → out | `Out` | Smoother 452, 20 ms |

[observed: capture 17:44, 17:47, 17:52] for the smoother types and times.

## 4. Table read/write pair and feedback

| Table | Write | Read | Rates |
|---|---|---|---|
| FreqTable | every voice, slot V − 1, its own output `s`, W = 1 | every voice, at `frx` (0..8) | write au, read pointer au (smoothed ev) |
| AmpTable | none of its own: it shares the FreqTable's data (`inventory.md` §5) | every voice, at `arx` | read only |

The table is a **feedback loop across voices without an explicit delay module**: voice j's output is
written, voice k reads it and its oscillator's FM and amplitude follow.

### Processing order (Reaktor's module sorting)

[observed: capture 17:43–17:53] With *Show Module Sorting* on, Reaktor numbers the audio modules of the
instrument in processing order (event modules carry no number). The numbers form one sequence across
all macros:

| # | Module | Macro | Signal |
|---|---|---|---|
| 1 | Smoother 500 ms | `crossvoice` | frx → FreqTable RX |
| 2 | Smoother 500 ms | `tg parlaball` | fm |
| 3 | Selector | `BPMSync` | FMOut |
| 4 | Compare (FMOut vs 1) | `OldNewParaSwitch` | Pos |
| 5 | Smoother 500 ms | `crossvoice` | arx → AmpTable RX |
| 6 | **AmpTable** read | `crossvoice` | a |
| 7 | Crossfade | `tg parlaball` | A |
| 8 | Par FM, **"Z" at F** | `tg parlaball` | osc_free |
| 9 | Selector, **"Z" at input 0** (Par Sync) | `OldNewParaSwitch` | osc |
| 10 | 2-Pole Filter | `tg parlaball` | bp |
| 11, 12 | Peak Detect, Divide | `inf norm` | y |
| 13 | Multiply by Amp[V] | `tg parlaball` | s |
| 14 | **FreqTable** write (slot V − 1) and read (frx) | `crossvoice` | f |
| 15 | Crossfade | `tg parlaball` | F |
| 16 | Par Sync | `tg parlaball` | osc_sync |
| 56, 57 | XY display; Out level smoother | instrument, `Out` | |
| 59, 60 | Add f + a, Stereo Pan | `tg parlaball` | L, R |
| 61 / 71 | Voice Combiner L / R | instrument | |
| 62, 63 / 72, 73 | Lo Shelf, Hi Shelf L / R | `Boost` | |
| 94–96 / 100–102 | Peak Detect, 1-Pole LP, Divide L / R | stereo `inf norm` | |
| 97–99 / 103–105 | Saturator, Multiply, Meter L / R | `Out` | |
| 106, 107 | Out 1, Out 2 | ensemble | |

17–55, 58, 64–70 and 74–93 lie in the reverb, `XYOut` and displays (not read). The two "Z" markers sit
exactly where a later module feeds an earlier one: 15 → 8 (F into Par FM) and 16 → 9 (Par Sync into
the switch). That settles where the loops are broken.

**Consequences for the loops** (per sample n; assuming Reaktor runs each module for all 8 voices
before the next module [hypothesis]):

- **Amplitude path:** `a` is read at step 6, before the write at step 14, so it sees every voice's
  `s[n−1]`: `s[n−1] → a[n] → A[n] → osc[n] → s[n]`, a loop of exactly one sample, independent of the
  voice order, while Par FM runs (FMOut > 1 Hz). At or below 1 Hz the switch takes Par Sync (step 16)
  through its "Z", so `A[n]` reaches the filter at `n + 1`: two samples.
- **Frequency path:** `f` is read at step 14 in the same module that writes. Then F (15) and Par Sync
  (16) follow in the same sample, but both oscillators reach the filter only in the next sample
  (Par FM through the "Z" at F, Par Sync through the "Z" at the switch). If the read sees this
  sample's writes, the loop is one sample (`s[n] → f[n] → osc[n+1] → s[n+1]`); if it sees the
  previous sample's, two. Which one, and whether it differs between voices processed before and
  after the reader, is not visible in Reaktor [open] → render comparison.

The port reproduces this order on purpose in one gen~ (grilling round 2 Q6, refined in round 3 Q1):
the voices loop inside each step, both "Z" delays sit where Reaktor puts them, and the table step is
switchable until probe M1 (`renders.md`) shows which case Reaktor runs (`port-decisions.md` §2). Its
default, reads see the previous sample, gives a two-sample frequency loop.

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
   path. The dynamics stage in the loop and its damping time (= the Peak Detect's Rel, user) are
   decisive (user, 2026-11-30): match it by measurement first, and expose Rel as a parameter.
   The loops are one or two samples long (§4), so the sound depends on the sample rate: the user
   plays the original at 48 kHz and sometimes with Reaktor's 2× oversampling (user, 2026-11-30), so
   reference renders need both rates.
2. **Cross-voice order**: Reaktor's module sorting is now known (§4). The amplitude path is a
   one-sample loop; the frequency path is one or two samples depending on whether the table read sees
   the same sample's writes, which only a render comparison can tell. In Max it argues for one gen~
   that runs all eight voices (grilling Q6).
3. Confirmed by the probe and the captures: Par Sync / Par FM (no oscillator mode to choose), linear
   Crossfades, 2-Pole Filter (no mode), Peak Detect (release law), linear Stereo Pan, 500 ms smoothers
   on both read positions and on `fm`, the table (64 entries, linear interpolation, clip), the Boost
   shelves (+9 dB at 500 Hz and 2 kHz). Still to measure: crossfade behaviour for X outside 0..1, the
   filter's response at Res 0.66, the same-sample question above.
4. The AmpTable shares the FreqTable's data: the amplitude path is live (`A = 1 − a`, `a` another
   read of the voices' outputs), not constant. Every voice is modulated in frequency and amplitude by
   two reads of one 8-slot ring of voice outputs.
5. The tempo sync, the randomisers, the per-voice editor, the XY → Mult path and the 16-channel X/Y
   outputs are separable layers: candidates for "keep / simplify / drop" in the port decisions.
6. Part of the stored patch is dead (§5): what the original *does* is less than what it *contains*.
