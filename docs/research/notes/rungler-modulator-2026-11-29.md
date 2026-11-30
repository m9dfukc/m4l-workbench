# A Rungler as modulation source for `aliasing`: does it fit, does it add anything, is it audible?

Date: 2026-11-29. Research only; nothing was built, no Max, no Live, no audio.

**Question (user):** give `devices/aliasing/` a touch of its own that the Reaktor original does not
have: a **Rungler** (Rob Hordijk; Benjolin, Blippoo Box) as a modulation source, with the device's
write and read oscillators as the Rungler's clock and data inputs, its stepped output modulating the
write rate, the read rate and possibly the filters. (1) Does this make sense architecturally?
(2) Does it add value or duplicate existing modulation? (3) Would it be audible, and when not?

Evidence markers as in `CLAUDE.md`. Bracketed letters such as [H2] point to the Sources list at the
end; `genexpr:N` means `devices/aliasing/gen/aliasing.genexpr`, line N (state of commit 5cfb595).
One extra marker: **[hypothesis: scratch]** = a conclusion supported by a throwaway simulation run
in this session (pure Python, one voice of the core, no Tone chain; model in §3.5). The scripts
were not kept, so these numbers are indications, not measurements of the device.

Not repeated here: the method for comparing chaotic renders (`devices/aliasing/docs/shapes-study.md`
§1), why a tenth of a semitone decides the table pattern (`devices/aliasing/docs/table-behaviour.md`
§6), Push banks (`push-compatibility-2026-11-25.md` §2), S&H / Wander LFO ideas from Auto Filter
(`live-auto-filter-2026-11-24.md` §2, §4). No earlier note covers Rungler, Benjolin or shift registers.

## Summary

- **Premise check.** Write and read *are* two free-running oscillators in the sense a Rungler needs:
  per voice two naive phasors with their own rates [code: genexpr:507–518]. But three things differ
  from the picture behind the idea: **notes never set a pitch** (no key tracking at all; README
  "Notes do not set the pitch"), the **write oscillator is never heard** (it is a head position) and
  in the device's own signature regime it runs at kHz to above Nyquist, and the device **already
  feeds audio-rate signals back into both pointer rates** (matrix sources Voice, Neighbour, Read
  Osc) and already has per-voice **S&H and smooth-random LFOs** and a write-clocked random write
  shape [code].
- **What a Rungler is** [sourced: H1, H2]: a short CMOS shift register clocked by one oscillator,
  data from the other; in the Benjolin an 8-stage 4021 clocked by oscillator 2's pulse, data =
  oscillator 1's pulse XOR the last stage, the last three stages (Q6–Q8) into a 3-bit DAC, the
  8-level "rungler CV" fed back to both oscillator frequencies and the filter cutoff. Hordijk:
  "somewhere halfway between a plain S&H and a shiftregister-based pseudorandom generator".
- **(1) Architecture: yes, it fits** [hypothesis]. The taps exist, the pitch targets take
  unsmoothed per-sample sums, state per voice goes into `Data` like the LFOs, the cost per voice is
  a few arithmetic operations. The natural mapping is the Benjolin's: **write = clock, read =
  data**; it only yields patterns while the clock is sub-audio (write in Sync mode or below about
  −45 st), which is *not* where the device's known sounds live.
- **(2) Value: partial overlap** [hypothesis: scratch]. By long-term spectrum a Rungler on a pointer
  rate was indistinguishable from a random S&H at the same clock and depth (excess 0.0–0.6 dB, below
  a Read Spread nudge). What is new is temporal and structural: a stepped source clocked by a
  pointer (also above the LFOs' 20 Hz, also tempo-synced), derived from the pointers' relation
  instead of a random generator (so Resync and note-on can reproduce it), and, only with a
  recirculation ("loop") mode, repeating 8/16-step patterns.
- **(3) Audible: yes in the pattern regime, masked or mere noise elsewhere** [hypothesis: scratch].
  With a sub-audio or low-audio clock and depth ≥ 30 % the effect on Read Pitch was as large as a
  change of write shape (excess 6.1–7.7 dB against 2.7–7.4 dB between Ramp and the other shapes);
  on Write Pitch 5.4–6.2 dB with the write pointer at 32.7 Hz but only 0.4–1.9 dB at 8 Hz; at
  unison 1.3–2.9 dB; in the alias regime (write 16 kHz, read 46 Hz) it vanished on Read Pitch
  (0.3–0.4 dB) and stayed on Write Pitch (2.2–2.3 dB). With the write pointer as clock in that
  regime the output steps 14 000 times per second: noise.
- **Recommendation:** do not build it yet. Run the offline experiment of §5 first (a patched copy of
  the existing gen~ export that puts the Rungler on the Read Osc matrix row: no Max run, no shell
  change). If it passes, build the Benjolin-style small form (three depths + Clock + Loop, §4
  option 3) **after** the face decision of t5, not a ninth matrix row.
- **Name and design** [sourced/open]: Hordijk coined "rungler" and published the Benjolin schematic
  himself on a public DIY forum; no licence text is attached, and he asked that nobody supply kits
  without his authorisation. Free software uses both names with credit (GPL, CC0, MIT). Who holds
  his rights since his death in 2022, and whether either name is a registered mark, was not found.

## 1. The device as it is (Part A)

### 1.1 Write and read "oscillators"

- **Per voice, two naive phasors.** `phw`, `phr` in `Data ph` (64-bit), advanced by
  `mtof(note)/samplerate` and wrapped [code: genexpr:186, 507–518]. Five voices in one gen~
  (`NV = 5`, genexpr:229, loop 451–691).
- **Rates.** Hz mode: note = 60 + Pitch (−64 … +130) + Fine (±1) + Transpose (±48)
  [code: genexpr:79, 103, 107, 113, 310–311], i.e. 6.5 Hz … 477 kHz from the Pitch dial alone and
  0.38 Hz … 8 MHz with Fine and Transpose; anything above fs/2 aliases, deliberately (R20). At
  48 kHz, Pitch +78 st is Nyquist, Pitch −45 st is 20 Hz. Sync mode: note value × N ÷ D × Sync Rate
  at Live's tempo (genexpr:309–311), at 120 BPM from 0.0001 Hz to 65.5 kHz; the default synced
  value (1/16, ×1) is **8 Hz**. Pitches are smoothed over 15 ms, but the matrix sum is added
  *after* the smoothing, per sample (genexpr:303, 312–313, 509–510): a stepped source produces
  instant rate jumps.
- **Voices differ only on the read side:** Read Spread shifts the read notes by
  −0.8, −0.4, 0, +0.4, +0.8 st at the default 2 st (genexpr:509); the write rate is the same for all
  five unless modulated. The middle voice has write = read exactly at the init state.
- **No MIDI pitch.** Gate Drone/MIDI only opens the gate; a note-on restarts the pointers in MIDI
  mode; velocity and mod wheel are sources (genexpr:273–279; `devices/aliasing/README.md` lines
  47–49). The question "does the pattern move with every key" has no object: there is no key
  tracking.
- **What is heard.** The read phase is the data written at the write position and the address read
  back; output `2·T[φr] − 1` (genexpr:538, 557–580). The read rate is the audible fundamental; the
  write pointer is only a head position. Design decision D13 already refused "Write Osc" as a mod
  source: "mostly ultrasonic, duplicates the LFOs when slow" (`docs/v0.3-design.md`, D13).
- **Taps available today** [code]: stored phases `phw`, `phr` (genexpr:491–492), the write wrap
  flag `ww = (phw + incw) >= 1` (genexpr:522, used to step the Noise shape), shaped write position
  `xs`, read shape `rd`, burst flag `inburst` (genexpr:538–553). There is no read wrap flag, but
  it is one comparison. Note: for a pointer above fs/2 `ww` is true in most samples and above fs in
  every sample, so it is no clean clock there; a half-cycle bit (`ph >= 0.5`) with an edge test
  gives the *aliased* pointer frequency instead, at most fs/2 [hypothesis].

### 1.2 Existing modulation

Matrix: 8 sources × 9 targets, 72 depth Params, per voice and per sample
[code: genexpr:136–164, 333–416, 497–505; D36].

| Source | Nature | Rungler-relevant |
|---|---|---|
| LFO 1, LFO 2 | per voice, 0.01–20 Hz or synced, rate spread, retrigger Off/Note/Bar; shapes Sine, Tri, Saw, Square, **S&H**, **smooth Random** (genexpr:61–71, 122–135, 456–485) | stepped random exists, per voice, tempo-syncable; random values from a Park-Miller generator per voice, never reset (genexpr:56–59, 267–269, 467–479) |
| Env | follower on the device's own sum, a feedback loop by construction (genexpr:732–739) | — |
| Velocity, Mod Wheel | global | — |
| Voice, Neighbour | raw core signal of the own / next voice, one sample late (genexpr:489–490, 692–696) | audio-rate feedback into the rates exists |
| Read Osc | naive read shape, bipolar, from the stored phase (genexpr:491–494) | a pointer tap as source exists; the Rungler would be computed at the same place |

Targets: Write Pitch, Read Pitch (cubic, 24 st × depth³), Write Sym, Write gate (threshold 0.5 with
hysteresis), Read Spread, Size, Band Center (±4 oct), Res Freq (±3 oct), Output (D26;
genexpr:336–407, 556, 560–565, 590, 660, 675). Also stepped and pointer-clocked already: the
**Noise write shape** draws a new random position at every write wrap (genexpr:520–531, D29).

So: stepped (yes), random (yes), sample-and-hold (yes), cross-modulation between the pointers (yes:
Read Osc → Write Pitch) and through the table (Voice → either pitch). **Not** present: a stepped
value clocked by a pointer, a value derived from the *relation* of the two pointers, memory of
earlier steps, or any repeating pattern.

### 1.3 Filters and tone

Per voice: Drive → Band (coupled HP + LP, TPT SVF, coefficients recomputed every sample) →
Resonator (feedback comb) (genexpr:583–672). Modulatable at signal rate today: **Band Center**
(matrix, plus audio-rate FM from the core, genexpr:590–591) and **Res Freq** (genexpr:660). Band
Width, resonance, Drive and comb feedback left the matrix in v0.3b (D36). Band frequencies are
clamped to 10 Hz … 0.45 fs, the comb to 20 … 5000 Hz.

### 1.4 Resync and restarts

`wrs` / `rrs` set the stored phase to 0 for all voices: at load, on the Sync button, on a note-on in
MIDI mode, at transport start (synced pointers) and, with Resync 1–8 bars, on those bars for Hz
pointers too (genexpr:278–293, 491–492; commit 5cfb595). The host test asserts that with a frozen
table and Resync 1 consecutive bars are the same signal (`test/host/run.sh` scenario 7d,
`check_renders.py:137–143`) [measured: testlog t9-auto per `devices/aliasing/TODO.md`]. That test passes with an
empty matrix; the LFOs' random state is **not** reset by any restart, so S&H modulation is not
reproducible from bar to bar today [code].

Consequence for a shift register [hypothesis]: it is deterministic, so resetting it to a fixed
non-zero seed together with `wrs`/`rrs` keeps "bars are equal" (frozen table) even with Rungler
feedback on, which the random LFO shapes cannot offer. Without a reset its state carries over and
the property is lost. With writing on, the table carries state across restarts anyway.

### 1.5 Constraints

- **Safety stage** stays the last thing (genexpr:776–778); the limiter sits before it. Stepped
  jumps of Band Center at high resonance will ping; that is level the limiter and clip already
  catch [hypothesis].
- **CPU.** A Rungler is a comparison, an edge test and a few multiplies per voice and sample, next
  to two `mtof`, two `tan`, a `pow`, about eight `exp2` and some sixty `peek`/`poke` per voice
  today [code: op count]. The device's CPU reading in Live is still open (`devices/aliasing/TODO.md`, v0.4).
- **Parameters and faces.** 140 gen Params, 137 automatable, both faces identical in parameters
  (`README.md` "Two faces"). A ninth matrix source means 9 more parameters and a layout change in
  both faces: face A's Mod page holds 8 source columns, face B's strip holds eight 39-px cells on an
  80-px pitch that ends at x 787 of 800 (`docs/mockup-v0.3b/layout-b.md`). One face is dropped
  after test t5 (`CLAUDE.md` Status), so UI built now is built twice.
- **Push.** The bank proposal for v0.4 relies on "9 targets × 8 sources — the matrix maps exactly
  onto Push banks" (`push-compatibility-2026-11-25.md`, "What aliasing needs" §A, line 339). A ninth source breaks that
  fit; a small separate section costs one bank.
- **GenExpr rules** (`.claude/rules/gen.md`): Gen has logical `and`/`or`/`xor`/`not` but no bitwise
  operators or shifts [sourced: local Gen refpage list,
  `/Applications/Max.app/Contents/Resources/C74/packages/Gen/docs/refpages/common/`], so the
  register is arithmetic on a number (`reg = (2·reg + bit) mod 256`, level = `floor(reg / 32)`);
  functions cannot see `Data`; no branches inside functions used for poke values (file header,
  genexpr:37–38); must pass gencheck for 9.1.5 and 9.2.0. A chaotic loop will amplify the constant
  folding differences between the two Max versions that the rule warns about [hypothesis].

## 2. The Rungler (Part B)

### 2.1 Hordijk's own description

- **Purpose and definition** [sourced: H2, post "What the $#%$ is a rungler?", 2009-11-14]: "The
  purpose of the rungler is to create short stepped patterns of variable length and speed." It is
  "somewhere halfway between a plain S&H and a shiftregister-based pseudorandom generator", "needs
  two frequency sources to work", and is "basically a CMOS shift register clocked by one oscillator
  and receiving its data input from the other oscillator".
- **DAC** [sourced: H2]: "in the Benjolin the last 3 stages of the shift register for a 3 bit code
  that is fed into a 3 bit DA converter. This DA eight level output voltage is fed back to the
  oscillator frequency control inputs." He calls the waveform a "stepped havoc wave".
- **XOR** [sourced: H2]: "In the Benjolin design the data input for the shiftregister is not just
  the pulse from the second oscillator but the XOR of this pulse and the last bit of the shift
  register (inspired on the pseudorandom generator)."
- **Length and variants** [sourced: H2]: "The shiftregister used should not be too long, four to
  eight stages already does a perfect job. Some CMOS shiftregisters can recirculate, which would
  hold the pattern." First experiments "back in 1980 I think".
- **Behaviour** [sourced: H2]: "The rungler will try to find a balanced state. […] when a balanced
  state is just slightly disturbed it can be noted that it takes a little time to find the next
  balanced state, with noticeable bifurcations […] a new balanced state is defined by the exact
  position of the control knobs plus the previous state it was in."
- **Digital versions** [sourced: H2]: "Imho a rungler circuit works best in an analog electronics
  implementation. […] I did digital implementations, but they can't beat the 'organic behaviour' of
  the analog versions. But this is just personal taste..."
- **Blippoo Box paper** [sourced: H1, p. 39]: "The stepped modulation signals are created by using
  two very short single-bit clocked delay lines. […] For one delay line the data comes from the
  square wave of one oscillator and the clock input from the square wave of the other oscillator.
  For the second delay line the clock and data inputs are reversed. Then three consecutive bit
  outputs on each delay line are used to create two 3-bit digital signals that are converted to two
  analog signals, each with seven possible output levels and sort of a Gaussian statistical
  distribution." The name: "I came up with the name 'rungler,' which is a fantasy word that I happen
  to like." The paper names no register length, no XOR and does not mention the Benjolin.
- **Chaos, in his words** [sourced: H1, pp. 36–38, 43]: interesting systems produce "many different
  patterns of a limited length, the repetition rate producing either an audio waveform or a pattern
  that is perceived as a rhythm"; a bifurcation lowers a pitched pattern "by one octave or an
  integer multiple of octaves"; a small parameter change causes a transition of "apparently random
  values" until the system is "caught into another repeating pattern"; "The two cross-modulation
  amounts are the two parameters that in essence define the behavior"; many chaotic functions he
  tried first had only a small chaotic region and otherwise sat "idle in silence".
- **Oscillators** [sourced: H1 p. 39; H2]: Blippoo: triangle + square, "about 20 octaves", maximum
  about 12 kHz, the low half of the knob range is LFO range, no pitch quantising ("the purpose of
  the Blippoo Box is not to produce melodies"). Benjolin: "Frequency control range spans some 18
  octaves"; the SSM2164 oscillators are, he says, not exact enough to track a keyboard.

### 2.2 The Benjolin schematic

`BenjolinSchematic.pdf`, attached by Hordijk to [H2], 4 pages, read as images [sourced: H2, p. 1, 2, 4]:

| Item | Schematic |
|---|---|
| Shift register | U4, **4021B** (8-stage static shift register) |
| Clock | pin 10 CLK ← net `P2` (pulse of oscillator 2). The 4021 shifts "synchronously with the positive transition of the clock line" and offers Q outputs only "from stages 6 and 7" besides stage 8 [sourced: D] |
| Data | pin 11 DS ← output of U6.A, net `XOR`; U6.A with transistor T1 combines `P1` (pulse of oscillator 1) with **Q8** (pin 3): the "controllable unity gain/minus unity gain amplifier" of [H2] |
| Loop switch | none in this schematic: the XOR is always in the path |
| DAC | Q6 (pin 2), Q7 (pin 12), Q8 (pin 3) through a 30k/15k ladder into U6.D → net `RUNCV`; Q8 sits at the op-amp end, i.e. is the most significant bit (my reading of p. 2; [O] line 48 and [V] DAC mode 1 agree) |
| Feedback | `RUNCV` → one 10k pot per oscillator → 51k into each frequency CV summer (p. 1); `RUNCV` → pot → 51k into the filter CV summer, next to the oscillator-2 triangle "sweep" pot and the cutoff pot (p. 4) |
| Filter input | PWM (comparator of the two triangles) through 150k **plus `RUNCV` through 51k** (p. 4); [H2] filter notes: "To this PWM wave is added a bit of the stepped rungler wave" |

Note the wording in [H2] ("the pulse from the second oscillator") against the schematic (data from
`P1`, clock from `P2`): the schematic is unambiguous; "second" there reads as "the other".

### 2.3 Readable implementations, and where they disagree

Repositories as of 2026-11-29; commit hashes in the Sources list.

| | Clock | Data bit | Feedback into the register | DAC | Loop |
|---|---|---|---|---|---|
| Benjolin schematic [H2] | osc 2 pulse, rising edge | osc 1 pulse | XOR with Q8, always | Q6–Q8, binary, 8 levels | — |
| Blippoo paper [H1] | two registers, each clocked by one oscillator's square, data from the other's | square wave | not mentioned | "three consecutive bit outputs", **seven** levels, "sort of Gaussian" | — |
| VCV Venom Benjolin Oscillator [V] `src/BenjolinOsc.cpp` | osc 2 pulse through a Schmitt trigger, rising edge; **Double** = both edges (l. 188–189) | comparator on osc 1's **triangle** against a Pattern knob (l. 190–191) | XOR with bit 7; **Chaos**: XOR with bits 5 ⊕ 6 instead, threshold forced to 0 (l. 191) | default bits 1, 3, 6 (zero-based; the doc counts 2, 4, 7, chosen "to maximize the number of available Rungler patterns"); "Rob Hordijk's original design" bits 5, 6, 7 (doc: 6, 7, 8); weights 1, 2, 4 → ±5 V (l. 56, 194, 320–325) | Pattern fully left = 8-step loop, fully right = 16-step loop (doc) |
| HetrickCV Rungler [HC] `src/Rungler.cpp`, `src/DSP/HCVShiftRegister.h` | any clock input, Schmitt trigger (l. 114) | data input > Compare (l. 127) | switch Direct / XOR with the last stage (h l. 65–66) | stages 6–8 weighted 32/64/128 of 255 (h l. 83–86) | Write off = rotate (h l. 70–78) |
| SuperCollider, A. Olarte [O] `Benjolisc.scd` | `Latch` on osc 2's pulse (l. 39–46) | osc 1 pulse > 0.5 (l. 35) | XOR with `sh8` (l. 36–37) | **all eight** stages, weights 2⁻⁸ … 2⁻¹; the 3-bit line is commented out as "original circuit" (l. 48–51) | `loop` crossfades osc 1 with the DAC value (l. 34) — not a recirculation |
| Hemisphere RunglBook [HS] `HEM_RunglBook.ino` | digital in 1 (l. 33) | CV > threshold (l. 38) | **none** | low three bits and high three bits, 8 values each (l. 42–43) | gate = rotate (l. 36) |
| Pure Data Benjolin, D. Holzer [PD] | osc 2 ("LFO/Clock") | osc 1 ("VCO") | patch not read (README only) | — | adds a "Looping switch" |

- Agreement: 8 stages, rising-edge clock from oscillator 2, data from oscillator 1, a 3-bit code
  from the late stages. Everything else is a per-implementation choice: XOR or not, threshold on a
  pulse or on a triangle, which bits, a loop mode, double clocking.
- After Later Audio's Benjolin V2, "Rob Hordijk's latest revision of the classic Benjolin", lists
  "Two different steps modes (8/16 and 127)", "Double and single clock rate", "Externally
  clockable" [sourced: ALA]. Venom's module says it follows that version and explains the modes:
  data 0 keeps the recirculated bit (8-step loop), data 1 inverts it (16 steps, second half the
  mirror of the first), a 50 % input is "at its most chaotic" [sourced: V doc].
- A gen~ Rungler exists (Cycling '74 forum, jvkr, 2013, "[sharing is rungling] stepped havoc in
  gen~"), cross-coupled like the Blippoo Box after a conversation with Hordijk; the patch is a
  compressed clipboard blob and its code could not be read [sourced: C74, thread text only].
- Hordijk's Nord Modular workshop text, in the reposted copy [G2], has chapters on shift registers
  and evolving patterns; the word "rungler" does not occur in it (text search of the index page).
  His own G2 rungler notes were not found.

### 2.4 Names and rights: what is documented

- **Name.** "Rungler" is Hordijk's coinage [sourced: H1 p. 39]. "Benjolin" is his instrument,
  schematic published by him in the forum section "Rob Hordijk DIY Designs" on 2009-11-14, PCB
  layout "for the real DIY" on 2010-03-18 [sourced: H2, H3].
- **His conditions, as far as written down** [sourced: H3]: kits only at his workshops; "if anyone
  has the bright idea to start supplying kits without my authorization you can be sure that you
  will forever be haunted by the evil eye"; whoever wants to run workshops should contact him. No
  licence text accompanies the schematic PDF or his posts. A redrawn layout by another user carries
  "COPYRIGHT ROB HORDIJK COMMERCIAL USE NOT ALLOWED" — that user's words, not his [sourced: H2].
- **Later hardware.** After Later Audio sells the Benjolin V2 as his "latest revision" [sourced:
  ALA]; Venom's documentation says "created by After Later Audio in collaboration with Rob Hordijk"
  [sourced: V doc]. Derek Holzer describes the Benjolin as "available as an open hardware project
  online" [sourced: PD] — his characterisation, not a licence.
- **Free software using the names, with credit:** Venom "Benjolin Oscillator" (GPL-3.0-or-later),
  HetrickCV "Rungler" (CC0), Hemisphere "RunglBook" (MIT, "based on Rob Hordijk's rungler circuit"),
  the SuperCollider instrument "inspired from Rob Hordijk's Benjolin" [sourced: V, HC, HS, O]. None
  of them states a permission.
- **Hordijk died in 2022** (reported 2022-09-08, aged 64) [sourced: S].
- **[open]:** who holds his rights now; whether "Rungler" or "Benjolin" is a registered trade mark
  anywhere (no register was searched); whether the licensed builders have exclusive terms. For a
  public MIT repo the sources support no more than this: the principle is described by its author
  in a journal article and a public forum post, others use the name descriptively with credit, and
  nothing found forbids or permits it. A credit line ("Rungler: after Rob Hordijk") and, if the user
  wants no dependence on the name, a neutral parameter name are the two obvious choices; that is a
  decision for the user, not a finding.

## 3. Assessment (Part C)

### 3.1 Mapping

| Choice | What it does here | Marker |
|---|---|---|
| **Write = clock, read = data** (the Benjolin's roles: osc 2 "LFO/Clock", osc 1 "VCO") | The audible pointer is sampled by the inaudible one. Patterns need a slow write pointer: Sync mode (default 1/16 = 8 steps/s at 120 BPM, tempo-locked) or Hz Pitch below about −45 st. In the "scan" regime of the shapes study (write 32.7 Hz) it steps at 32.7 Hz. In the alias regime (write 16 kHz) it steps at audio rate | [code] for the rates, [hypothesis] for the reading |
| **Read = clock, write = data** | One step per read cycle: every period of the output is played at a different rate, a pattern of 8 or 16 periods, i.e. components at f_read/8, f_read/16 (Hordijk's "lowered by one octave or an integer multiple"). Works in the alias regime (46 steps/s) and at the init pitch (262 steps/s: a rough sub-tone, no rhythm) | [hypothesis] |
| **Per voice** (state in `Data`, like the LFOs) | Five different read rates give five different bit streams. On Read Pitch the five voices scatter by up to ±24 st × depth³: a cluster. The middle voice at init has write = read: its data bit never changes | [code], [hypothesis: scratch] for the last point (§3.5) |
| **One shared Rungler** (from the middle voice, one sample late) | The stack moves in parallel, Read Spread stays an interval. Simpler to hear, less "five machines" | [hypothesis] |
| **Tap** | the half-cycle bit of the stored phase (`ph >= 0.5`) for both; rising edge of the clock bit. Not the wrap flag (§1.1), not the shaped write position (Pulsar/Spike rest, Noise jumps) | [hypothesis] |

**Rates versus pitch.** In the Benjolin a step of the CV is a step in two oscillator pitches. Here:

- **Rungler → Read Pitch** is the same thing: the read rate is the audible fundamental, so this is
  a stepped melody or burble, and it also changes the slope of what gets written from then on
  [code: genexpr:509–512, 569–572].
- **Rungler → Write Pitch** has no pitch to move. The table stores the read phase at the write
  position, so the local content is set by the rate *ratio*; each step of the write rate lays down
  a stretch of table with a different slope or lattice, and those stretches stay until overwritten:
  the step sequence is frozen into the table as a patchwork, and Freeze keeps it
  [hypothesis, from genexpr:557–572]. Near simple fractions of fs, where "a tenth of a semitone
  decides the pattern" (`table-behaviour.md` §6), each of the eight levels selects a different
  texture even at small depth: 30 % is 0.65 st full scale, 0.19 st per level [code: cubic law].
  Away from those regions the same depth is a faint stepped detune.
- **Rungler → Band Center / Res Freq** acts after the core and is not masked by the table: stepped
  filter and comb pitches at the clock rate, ±4 and ±3 octaves at full depth [code: genexpr:590,
  660]. This is the destination where a slow pattern is most certain to be heard, and the
  Benjolin's own third destination [sourced: H2 schematic p. 4] [hypothesis for the audibility].

### 3.2 Audibility by regime

Rhythm below roughly 16–20 steps per second, roughness and sub-tones above, noise in the kHz range
(rule of thumb, no source fetched) [hypothesis].

| Regime (clock) | Reached with | Rungler output | Heard as |
|---|---|---|---|
| Sub-audio clock, audio data | write in Sync (1/16 … bars, ×N ÷D), or write Hz Pitch < −45 st; read pointer anywhere audible | 8-level steps at the clock rate | **pattern / melody**, tempo-locked in Sync |
| Low-audio clock (20–500 Hz) | read as clock at ordinary read pitches; write in the "scan"/"slow" regimes | patterns of 8–16 ticks → components at clock/8, clock/16 | sub-octave growl, a timbre |
| Audio-rate clock, slow data | write as clock in the alias regime | with XOR: about 14 000 level changes/s; without XOR: a delayed square at the read rate (278 changes/s at 46 Hz) | broadband FM noise, or a duplicate of Read Osc |
| Clock above fs/2 | write Pitch > +78 st at 48 kHz | aliased clock, fs-dependent | unpredictable; differs between 44.1 and 48 kHz like everything up there |
| Equal rates, phase-locked | init state, middle voice | with XOR a fixed 16-tick loop (61 ms at 261.6 Hz); without XOR a constant | a 16 Hz buzz, or nothing |

(Counts in rows 3 and 5: [hypothesis: scratch], §3.5.)

**Masked or inaudible when** [hypothesis]: depth below about 10–15 % (0.02–0.08 st full scale)
outside the fs-fraction regions; Read Pitch in the alias regime (scratch: 0.3–0.4 dB excess, inside
the tuning floor); a dense noisy table at large Size, where the core is already half above 4 kHz
(`table-behaviour.md` §4); any audio-rate Rungler on top of Voice / Read Osc feedback that is already
on. **Merely noise when** the clock is in the kHz range.

The device's best-known sound (write far above read) therefore puts the natural clock in the noise
regime; the Rungler's pattern regime asks for the opposite (write slow or synced). That is a real
tension with the idea as stated, though Sync mode resolves it neatly.

### 3.3 Added value against what exists

- **Overlaps:** LFO S&H → Write/Read Pitch is already a per-voice random stepped CV, tempo-syncable.
  Read Osc / Voice → pitch is already pointer-to-pointer feedback. The Noise shape is already a
  write-clocked random step. Spectrally the Rungler brought nothing a random S&H at the same clock
  did not (§3.5).
- **New:** (a) step clock = a pointer, so above 20 Hz and at × N ÷ D of the tempo, and moving with
  the pointer it modulates (the closed loop); (b) values from the two pointers' relation, no random
  generator: reproducible, Resync-able (§1.4); (c) memory: with recirculation, exact 8- or 16-step
  loops captured from the running pointers — the one thing no existing source can do.
- Without (c) the difference to "LFO S&H" is small in the pattern regime; with it the Rungler is a
  pattern source of its own. In the scratch runs the free-running Rungler did **not** fall into
  exact loops except at exact unison; its level sequence repeated only partly (best-lag match
  0.23–0.55 against 0.17–0.36 for random steps, on short sequences). Hordijk's remark on digital
  versions (§2.1) points the same way.

### 3.4 Risks

- **Pitched playability:** none to lose through key tracking (there is none), but Rungler → Read
  Pitch replaces a stable drone pitch by a step pattern; depth is the only control.
- **Voices diverging:** per-voice Runglers scatter the stack (§3.1).
- **Stuck states:** an all-zero register recirculating without new data stays zero; a phase-locked
  clock/data pair gives a constant (init, middle voice). Seed non-zero, keep the XOR.
- **Resync / note-on:** needs the reset of §1.4, otherwise the bar-equality property and
  note-to-note repeatability are lost. With it, MIDI-mode notes all start the same pattern.
- **Sample rate and Max version:** a chaotic loop will differ between 44.1 and 48 kHz and possibly
  between Max 9.1.5 and 9.2 (§1.5); the device already has the first property.
- **Parameters, faces, Push:** §1.5. **CPU:** negligible share [hypothesis].
- **Expectation:** the name promises the Benjolin's analog "organic" behaviour; a bit-exact digital
  loop of two ideal phasors is a different animal [sourced: H2 for his view; hypothesis for ours].

### 3.5 The scratch simulation (what the [hypothesis: scratch] items rest on)

One voice, 48 kHz, formulas of genexpr:509–518 and 569–580 (naive ramps, write shape Tri, Size 0.1,
floor write, raw read), Rungler = 8-bit register, bit = data half-cycle bit XOR Q8, level = top
three bits, value = level/3.5 − 1, pitch depth 24 st × d³. Comparison as in `shapes-study.md` §1
(Welch PSD 8192, LSD, ensembles over Transpose 0 … 0.012 st split in halves, excess over the floor)
but with 4 members instead of 6 and 2 s windows. "S&H" = uniformly random level at the same clock.

| Regime (clock) | Rungler > Read Pitch 30 % / 60 % | Rungler > Write Pitch 30 % / 60 % | Rungler vs S&H, same target and depth |
|---|---|---|---|
| unison, read +0.4 st (read) | 1.3 / 2.7 dB | 1.5 / 2.9 dB | 0.0–0.1 dB |
| alias, write 16 kHz, read 46 Hz (read) | 0.3 / 0.4 dB | 2.2 / 2.3 dB | 0.0 dB |
| scan, write 32.7 Hz, read 262 Hz (write) | 7.1 / 7.7 dB | 5.4 / 6.2 dB | 0.3–0.4 dB |
| slow write 8 Hz, read 262 Hz (write) | 6.1 / 6.2 dB | 0.4 / 1.9 dB | 0.2–0.6 dB |

Scale from the shapes study [measured there, §3.1 and §0]: Read Spread 2 → 2.5 costs 0.9 dB, a
Sym +0.1 nudge 1.1–1.7 dB, Ramp against each other write shape 2.7–7.4 dB. For comparison, Read Osc > Read Pitch 30 % gave
0.0–1.5 dB in the same runs. Limits: one voice, no Band/Resonator, no loop mode, short sequences,
long-term spectra only (they cannot see pattern order), nothing listened to.

## 4. Options, smallest first

1. **Nothing new, try it with what exists:** LFO 1 S&H, Sync, → Read Pitch / Band Center, plus Read
   Osc → Write Pitch. This is the baseline any Rungler has to beat [code].
2. **Loop for the S&H LFO shape** (hold and repeat the last 8/16 values): one parameter per LFO, no
   pointers involved. Gives repeating patterns without the Rungler and without its name
   [hypothesis].
3. **Small Benjolin-style section:** the Rungler with its three canonical destinations as three
   depths (→ Write, → Read, → Band Center), **Clock** (Write | Read) and **Loop** (Off | 8 | 16):
   five parameters, one Push bank, matrix and its bank fit untouched, register reset on restart.
   Matches what the user listed as destinations [hypothesis].
4. **Ninth matrix source "Rungler"** (the idea as stated): nine parameters plus Clock/Loop, new
   layouts for the matrix in both faces, the 9 × 8 Push fit gone; in return all nine targets
   (Size, Sym, the write gate …) [code for the costs].
5. **3 or 4 plus a clock divider** (÷2 … ÷4096) so the signature regime's fast pointers can drive
   patterns: one more parameter, removes the tension of §3.2 [hypothesis].
6. **A different "own touch" from the device's own physics:** the regime where the write rate sits
   just off a simple fraction of fs and the lattice drifts at a few Hz is this device's most
   particular behaviour (`table-behaviour.md` §6 proposes showing the drift and tuning relative to
   fs). A control that sets write pitch as "fraction of fs + beat in Hz" belongs to nobody else
   [hypothesis].

**Recommendation.** Run §5 before building anything. If it passes its criteria, build option 3
(with the divider of option 5 if the experiment shows the signature regime needs it), and only
after t5 has decided the face. Prefer the shared Rungler unless the experiment favours per voice.
If it fails criterion (b) — no better than S&H even with Loop — take option 2 or 6 instead.

**What would change this:** the user wanting the Rungler on targets beyond the three (→ option 4);
a listening test contradicting the spectral numbers in either direction; a CPU reading that leaves
no headroom; an answer on the name (§2.4) that makes a named feature unwelcome.

## 5. How to settle it cheaply, offline

No Max run is needed: a current gen~ C++ export exists locally (`build/aliasing/export/cpp/`,
2026-11-26 17:18, newer than `aliasing.gendsp` of 17:15) [measured: file dates], and the shapes
study already established the method of rendering from a **patched copy of the export** that never
touches the device's DSP (`test/shapes/shapes_study.py xpatch`, `test/shapes/run.sh`).

1. **Patch:** in a copy of `aliasing.cpp`, replace the one line that computes the Read Osc source
   (`t_sample ro = …`, export line 984) by a call to a small `aliasing_xrungler(v, phw, phr, wrs,
   rrs)` selected by an environment variable (as `ALIASING_XREAD` does): variants off (= Read Osc),
   Rungler with clock write / read, XOR on / off, Loop off / 8 / 16, per voice / shared, divider,
   and "S&H at the same clock" as control. The existing `mx_ro_*` Params then are the Rungler's
   nine depths; no Param is added.
2. **Render** with `test/host/render.cpp` (`--set`, `--at`, `--transport`, `--sync`, `--note`): the
   five pitch situations P1–P5 of the shapes study plus "write synced 1/16 at 120 BPM";
   targets Read Pitch, Write Pitch, Band Center (Band at 1 octave, resonance 70 %), Res Freq
   (Resonator on); depths 15, 30, 60 %; ensembles of 6 Transpose values as in the study.
3. **Measure**, per cell:
   - (a) **audible at all:** excess LSD over the ensemble floor against the unmodulated render
     (`m4l-analyze`'s Welch PSD, as in the study). Proposed reading, from the study's scale:
     **< 1 dB = not audible / masked**, 1–2.5 dB = a nuance, **> 2.5 dB (band > 3 dB) = clearly
     audible**.
   - (b) **more than S&H:** long-term spectra cannot show this (§3.5). Use a pattern measure on the
     output itself: frame-wise spectral centroid or f0 track at 4× the clock rate, then its
     autocorrelation at lags of 8 and 16 clock periods. Proposed criterion: peak **> 0.8** with
     Loop on and **< 0.3** for the S&H control = a repeating pattern that S&H cannot give; a
     free-running Rungler that stays below 0.5 everywhere counts as "S&H with another name".
   - (c) **noise check:** spectral flatness and energy above 4 kHz against the unmodulated render;
     a rise of flatness with no rise in (b) = merely noise.
   - (d) **determinism:** two identical renders null (`m4l-analyze --null`); with `--transport 120
     --set resync=1 --set wactive=0` consecutive bars equal, as in scenario 7d.
   - (e) table dumps (`--table`) for Rungler → Write Pitch, to see the frozen patchwork of §3.1.
4. **Audition files** as in the study (peak −18 dBFS, never played by Claude): the user listens to
   the three or four cells the numbers single out. "Audible" in the end is the user's ear, with a
   limiter after the player; the numbers only decide what is worth listening to.
5. Only if 1–4 are positive: a GenExpr version in a copy of the `.genexpr`, gencheck for both Max
   versions, and a fresh export (unattended standalone Max, after the user's confirmation, per
   `CLAUDE.md`) to confirm the patched-C++ results.

## 6. Not reached / open

- `hordijk-synths.info` ("The Rungler", 2015-03-19, linked from [MS]): DNS failure; whether it was
  Hordijk's own site is [open]. `web.archive.org` is blocked for this session's fetch tool, so the
  archived Epoch Modular page was not read.
- [H1] was read from an unofficial copy (the MUSE page is the publisher's listing, full text behind
  a paywall).
- Not read: the Pure Data patch itself, the gen~ patch in [C74], the VCV community threads,
  Hordijk's recorded talks (YouTube), Alberto de Campo's SuperCollider version mentioned in [C74],
  After Later Audio's manual. Mutable Instruments firmware was not searched for a Rungler.
- [open] for the user's ears: everything in §3.2; for the user's decision: the name (§2.4).

## Sources

Primary (Hordijk):

- [H1] Rob Hordijk, "The Blippoo Box: A Chaotic Electronic Music Instrument, Bent by Design",
  Leonardo Music Journal 19 (2009), pp. 35–43. Publisher listing: https://muse.jhu.edu/article/363697
  (paywalled, not fetched). Read in full (9 pages) from an unofficial copy:
  `https://ho4yo3.neocities.org/documents/Hordijk Rob (2009) The Blippoo Box - A Chaotic Electronic Music Instrument, Bent by Design.pdf`
- [H2] electro-music forum, "Benjolin schematics", thread started by Rob Hordijk 2009-11-14, with
  his posts on oscillators, "What the $#%$ is a rungler?", filter, headers:
  https://electro-music.org/forum/topic-38081.html (electro-music.com redirects there); attachment
  `BenjolinSchematic.pdf`: https://electro-music.org/forum/download.php?id=20221
- [H3] electro-music forum, "Benjolin PCB layout for the real DIY", Rob Hordijk 2010-03-18:
  https://electro-music.org/forum/topic-40834.html
- [G2] Reposted copy of Hordijk's Nord Modular workshop text (searched for "rungler": no hit):
  https://pedrotrotz.com/hordijk/soundSynthesisAndSoundDesign/index.html

Components and code:

- [D] Texas Instruments, CD4014B / CD4021B "CMOS 8-Stage Static Shift Registers", SCHS024C:
  https://www.ti.com/lit/ds/symlink/cd4021b.pdf
- [V] DaveBenham/VenomModules @ `4197265`, `src/BenjolinOsc.cpp` and `doc/Oscillators.md`
  ("Benjolin Oscillator"); "Licensed under GNU GPLv3" (file header), `plugin.json` GPL-3.0-or-later:
  https://github.com/DaveBenham/VenomModules/blob/41972657068ecd0096948955bb490c3bc8d3e64d/src/BenjolinOsc.cpp
- [HC] mhetrick/hetrickcv @ `45fb0ca`, `src/Rungler.cpp`, `src/DSP/HCVShiftRegister.h`; CC0 1.0
  (`LICENSE.txt`):
  https://github.com/mhetrick/hetrickcv/blob/45fb0cad6bdef8e48d3af4967cd4de8c92a90ed2/src/DSP/HCVShiftRegister.h
- [O] Alejandro Olarte, Hyppasus/supercollider-examples @ `9ed5b6a`, `Benjolisc.scd`:
  https://github.com/Hyppasus/supercollider-examples/blob/9ed5b6a541963ee8918a85490fc3e20e0e1e2b68/Benjolisc.scd
  ; thread https://scsynth.org/t/benjolin-inspired-instrument/1074 (20 posts, via `/t/1074.json`);
  M. Kjeldgaard's variant: https://gist.github.com/madskjeldgaard/67d286651b574565dedb8bd50b4c25f6
- [HS] Chysn/O_C-HemisphereSuite @ `893deeb`, `software/o_c_REV/HEM_RunglBook.ino` (MIT header) and
  wiki page RunglBook: https://github.com/Chysn/O_C-HemisphereSuite/wiki/RunglBook
- [PD] macumbista/benjolin @ `a350693`, `README.md` (Derek Holzer, Pure Data Benjolin):
  https://github.com/macumbista/benjolin
- [C74] Cycling '74 forum, "[sharing is rungling] stepped havoc in gen~" (jvkr; thread text only):
  https://cycling74.com/forums/sharing-is-rungling-stepped-havoc-in-gen

Builders, status, secondary:

- [ALA] After Later Audio, Benjolin V2 product page: https://www.afterlateraudio.com/products/benjolin-v2
- [S] Synthtopia, report of Hordijk's death, 2022-09-08: https://synthtopia.com/?p=131667
- [MS] modularsynthesis.com, "5U Benjolin Module" (a builder's page; used only for its links and the
  loop modification): https://modularsynthesis.com/hordijk/benjolin/benjolin.htm
- [W] sdiy.info wiki, "Rob Hordijk Rungler", "Rob Hordijk Benjolin" (secondary; link lists):
  https://sdiy.info/wiki/Rob_Hordijk_Rungler , https://sdiy.info/wiki/Rob_Hordijk_Benjolin

Local:

- `devices/aliasing/gen/aliasing.genexpr`, `devices/aliasing/docs/v0.3-design.md`,
  `signal-flow.md`, `table-behaviour.md`, `shapes-study.md`, `devices/aliasing/README.md`,
  `devices/aliasing/test/host/run.sh`, `check_renders.py`, `test/shapes/run.sh`,
  `shapes_study.py`, `docs/research/notes/push-compatibility-2026-11-25.md`, `devices/aliasing/TODO.md`,
  `.claude/rules/gen.md`.
- Gen operator refpages: `/Applications/Max.app/Contents/Resources/C74/packages/Gen/docs/refpages/`.
- Downloads and the two scratch scripts lived in the session scratchpad and were not kept.
