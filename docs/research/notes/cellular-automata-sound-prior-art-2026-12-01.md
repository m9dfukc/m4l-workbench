# Cellular automata as sound generators and music controllers: prior art (2026-12-01)

Date: 2026-12-01 · Research only: nothing was built, nothing was run in Max or Live, nothing was heard.
Device context: *automaton* (`devices/automata/`, working name): a square window showing a 2-D cellular
automaton (CA); sound comes from a region-of-interest (ROI) slice or the whole grid, either **raw** (cell
states turned into audio directly) or as an **impulse / trigger source** for something else (resonator,
delay network, pinged filters). It is to be an original design, not a clone.

**Evidence markers** as in `AGENTS.md`, plus:
- **[sourced]**: the page was read through the fetch tool (which summarises) or the PDF text was extracted
  with `pdftotext`; the bracketed ID points to the Sources list at the end.
- **[sourced: snippet]**: the fact comes from a search engine's summary of a page that could not be opened
  (maxforlive.com and conwaylife.com answer the fetch tool with HTTP 403) or was not opened. Weaker.
- **[sourced: local]**: the Max 9.2.1 installation (`/Applications/Max.app/Contents/Resources/…`).
- **[not found]**: searched for (queries named where useful), no source found. Not proof of absence.
- **[unverified]**: one secondary source only, and the vendor's own page does not confirm it.

No sound example was listened to. "Sounds like" below always means "the source says it sounds like".

Not repeated here (cited instead):
- `tonemata-and-preset-grids-2026-12-01.md` §1 (Tonemata by kentaro: 1-D CA granular noise generator,
  VST3/AU, its parameter chapters) and §2 (ToneMatrix, Otomata, Newscool, Seq is Life in one line each),
  §3–4 (preset / snapshot grids, the device's second pillar).
- `devices/automata/docs/source-analysis.md` (the user's own 2-D CA web project the device starts from).

## Questions

A. Academic and historical CA sound work: what was mapped to what, how it sounded, what was weak.
B. Instruments and plug-ins that use CAs. C. Max / Max for Live specifically: is there any M4L device that
sonifies a CA at audio rate, or uses it to excite resonators? D. Which rule families have temporal
behaviour that suits sound. Then: a taxonomy of mappings, and where the open ground lies.

## Summary

1. **The field is old and mostly symbolic.** From Beyls (1980s) and Millen (1990) to the 2020s, the large
   majority of CA music maps cells to **notes on a pitch set** (MIDI sequencing). Burraston et al. said
   so already in 2004: "the majority of work so far has been conducted in the domain of note sequencing
   alone" [sourced: B04]. The products confirm it: Newscool, glitchDS, zellen, Seq is Life, Game of Live,
   Ouroboros Automata, 23volts Cells, Nervous Squirrel Conway's Game, ZOA, Quincy, Cellular Beats,
   less concepts, CA-MIDI, NLC Cellular Automata, Music Thing's CA card are all trigger / note sources (§2, §3).
2. **Sound synthesis from CAs exists, but in a few distinct, mostly academic lines:** the **1-D lattice
   as a self-modifying waveform** (Chareyron's LASy 1990, Gravner & Johnson's coupled map lattices 2018,
   Morimoto 2010), **cell groups as grain parameters** (Miranda's Chaosynth, 1990s; DuBois's Wolframatic
   Max example 2002), **cells as partial or filter gains** (Comajuncosas 1998, DAFx 1999, Pluggo's
   Harmonic Filter, Csound `cell` + `pvstencil`, the casynth plug-in), and **state histograms as
   spectrograms** (Serquera & Miranda's Histogram Mapping Synthesis, 2008–2014) (§1.2).
3. **The 2-D problem is named in the literature:** a 2-D lattice has "no natural way to cut the
   configuration into one-dimensional ribbons" to make a sample stream, so the authors who synthesise
   waveforms stay with 1-D lattices [sourced: GJ18]. Every audio-rate CA synthesis found is 1-D or
   uses a statistic of the 2-D grid. **A 2-D CA read along a path at audio rate was not found** [not found].
4. **Max for Live:** about a dozen CA devices were found; all but two are MIDI / modulation sources.
   The exceptions are **gd-CAringmod** (a "cellular automata oscillator" as ring-modulation carrier; how
   the CA becomes a waveform is not documented) and **Audio Automata** (2012, CA + buffer shuffler,
   listing only). Cycling '74's old **Pluggo Harmonic Filter** (25 band-passes gated by a CA) is the only
   CA filter bank in the Max ecosystem found. **No M4L or other device was found that uses cell births /
   deaths as excitation impulses for resonators, waveguides or a delay network** [not found] (§3).
5. **Worn out:** Game-of-Life step sequencer on a scale; 8-bit elementary-CA gate patterns; CA as a
   slow modulation source; CA triggering effects on incoming audio (Audio Damage Automaton, 2008).
   **Open:** audio-rate 2-D reading through a movable ROI "pickup", CA events as exciters for a tuned
   resonator field, excitable-media and cyclic CAs (periodic by nature) as pitched sources, and a rate
   control that crosses from rhythm into pitch (§6).
6. **Name collision:** **Audio Damage "Automaton"** (2008, VST/AU) is a *CA-driven buffer effect*, i.e.
   the same name in the same niche. Near misses: Ouroboros "Automata" (VCV), NLC "Cellular Automata"
   (Eurorack), "Audio Automata" (M4L), Ultomaton, Tonemata, Cognitive Automata Synthesizer (§7).

## 1. Academic and historical work (A)

### 1.1 Composition and MIDI mapping (the symbolic line)

| Work | CA | Mapping | Notes / weakness | Src |
|---|---|---|---|---|
| **Peter Beyls**, 1980 (exhibition), ICMC 1989 "The Musical Universe of Cellular Automata", 1991 | 1-D and 2-D, time-dependent rules, rule feedback; 1991: three coupled 8×8 2-D CAs, the first fed by gesture, the second tunable by Langton's λ, the third emits MIDI | MIDI channel = cell index mod channel count; durations from a decision tree over cell value; root note user-set | "one of the first examples of a CA music system", later sponsored by Atari and Yamaha; a **λ knob as performer control** is already here | [sourced: B04] |
| **Dale Millen**, CAM, ICMC 1990/1992 | 1-D (k=2, r=2, all 2^32 rules), 2-D Life, 3-D Life, ≤100 cells | results mapped to pitch (from a user pitch set) and duration | Mac program; "arbitrary mapping of musically related pitch values" | [sourced: B04] |
| **Hunt, Kirk, Orton**, York "Cellular Automata Workstation", ICMC 1991 | 1-D, rule / neighbourhood / size adjustable live | active cell → pitch; pitch mask mutes cells; CA cut into blocks → **data streams for parametric control** of electroacoustic and MIDI instruments | later papers cite it as an early CA-based granular / synthesis attempt; that link is second-hand | [sourced: B04], [sourced: snippet: OHK] |
| **Eduardo Miranda**, CAMUS (1993), CAMUS 3D (1999) | 2-D Game of Life + Demon Cyclic Space (3-D in CAMUS 3D) | live cell (x, y) = the two **intervals of a three-note group** above a reference note; cells played column by column; neighbour states → a timing template; the Demon Cyclic Space cell's state → MIDI channel (instrument) | aims "beyond simplistic mapping of CA onto musical notes"; still a note generator | [sourced: B04] |
| **Andrew Martin**, ANU 1994/1996 | 24×24 reaction-diffusion (two morphogens) | rows scanned left→right, top→bottom ("self-modifying repetition"); concentrations and second derivatives → tempo, duration, onset, velocity, note from a set; later a **Max drum machine** version | the only continuous-state system in the 2004 survey | [sourced: B04] |
| **Bilotta et al.**, Harmony Seeker, 2000–2002 | 1-D CAs bred by a genetic algorithm | "musification codes": local (CA as piano roll), global (entropy measures), mixed | Burraston et al.: limited by its consonance fitness, "does not encourage newer mapping methodologies or alternative sound domains, especially those using non-pitched sounds" | [sourced: B04] |
| Softstep (Algorithmic Arts), FractMus 2000 | Life, HiLife, 1-D (Softstep); 1-D up to 512 cells ×16 (FractMus) | MIDI matrices / pitch sequencing | tools, mapping left to the user | [sourced: B04] |
| **Iannis Xenakis**, *Horos* (1986), reused in *Ata* (1987) | 1-D CA, class 3 after Wolfram's 1984 article | cells strung along pitch over **sieved pitches** (bars 10, 14–18): harmonic progressions and timbre combinations for orchestra | Xenakis edited notes by hand, so a branch of the automaton dies out; Solomos calls the use "limited" and *bricolage* | [sourced: snippet: XS, XH] |
| **Wolfram**, *NKS* note p. 869 (2002); **WolframTones** (2005) | elementary and other 1-D CAs (16 systems at launch) | NKS: each cell a piano key, a row a chord. WolframTones: a block of contiguous black cells at one height → one note; "take a swath through the pattern and tip it on its side"; music-theory "dressing", 300+ scales, style presets | Paul Lansky: aping conventional styles "actually limits the musical merit" | [sourced: NKS], [sourced: snippet: WT1, WT2, WT3] |
| **Burraston & Edmonds**, review, *Digital Creativity* 16(3):165–185 (2005); Burraston PhD thesis, UTS 2006 | survey | applications in "structural composition, MIDI sequencing and sound synthesis/modification" | full text closed access; thesis restricted, only front matter public. Thesis claim: **chaotic behaviour dominates rule space** | [sourced: BE05, BT06] |
| **Burraston**, "Variety, Pattern and Isomorphism" (c. 2005) | 1-D | not a system: maps CA rules onto **synth modules** — rule 204 (identity) ≅ buffer, rules 170/240 (shift) ≅ step sequencer, rule 51 ≅ inverter, chaotic rules ≅ noise / random waveforms; "binary cell output will give a 0 or 1 of varying pulsewidths" | the one source that treats a CA cell output directly as a **pulse wave** | [sourced: BV] |
| **Ogawa & Kuhara**, "Life Game Orchestra", NIME 2009 | Life | cell patterns translated into musical scales | interactive composition | [sourced: snippet: NIME09] |
| Zareei, Carnegie, Kapur, *Noise Square* (NIME) | CA | physical sonification through a mechatronic sound sculpture | not digital audio | [sourced: snippet: NS] |
| **Lugo & Alatriste-Contreras**, arXiv 2411.19844 (2024, *Complex Systems* 2025) | 2-D CA whose rules are melodic / harmonic intervals | notes | theory paper, mapping details only in the PDF | [sourced: LA24] |

### 1.2 Sound synthesis and processing (the audio line)

**Chareyron, LASy (Linear Automata Synthesis), 1988 / 1990.** ICMC 1988 "Sound Synthesis and Processing
by Means of Linear Cellular Automata"; CMJ 14(4):25–41, 1990, "Digital Synthesis of Self-Modifying
Waveforms by Means of Linear Automata" (a 1994 mailing-list summary gives the title with "Cellular
Automata") [sourced: GJ18, MM94]. **The wavetable is the automaton:** a stored waveform is a 1-D array of
cells, a totalistic rule with a small neighbourhood and **many states** computes the next generation into a
second array, the arrays swap, and the table is played while it rewrites itself; rules are precomputed
into lookup tables, so synthesis is a fast lookup loop. McMahon's summary: "closely related to the
Karplus-Strong plucked-string algorithm"; 2–3 real-time voices on a Mac II with a Digidesign board;
Chareyron reportedly got the sound he wanted about half the time [sourced: MM94]. Weakness: 1-D only;
linear rules are essentially a smoothing filter (Karplus–Strong), the nonlinear space is "mentioned only
in passing" [sourced: GJ18]. No recordings were found [not found].

**Gravner & Johnson, "Coupled Map Lattices as Musical Instruments", CMJ 42(2):22–34, 2018** [sourced:
GJ18]. A 1-D lattice of n = 50–400 continuous cells, x(t+1, i) = (1−ε)·f(x(t, i)) + ε/2·[f(x(t, i+1)) +
f(x(t, i−1))], periodic boundary. **Every cell of every generation is one sample**, in lattice order, so the
audio stream is x₀(0) … x₀(n−1), x₁(0) …. From random initial values (noise) many rules settle to an
equilibrium that is "a sustained tone" whose pitch is set by the lattice size (example: lattice 50,
temporal period 2, 44.1 kHz → 441 Hz). The linear map *is* Karplus–Strong; the **circle map** gives the
most interesting results (chaotic, periodic, almost periodic, synchronisation, interacting particles) and a
"metastable strange attractor, which produces an evolving sound reminiscent of drone music". They call
their method "a natural extension of LASy" and argue that 2-D lattices cannot be read into one sample
stream without an arbitrary choice ("there is no natural way to 'cut the configuration into one-dimensional
ribbons'"), so 2-D attempts (Life, voter models, HMS) map statistics instead. They also cite Stefanakis,
Abel & Bergner (CMJ 39(3), 2015), ODE synthesis that outputs "one signal per time step, as a single
function of all variables" — which loses spatial organisation. Sound examples are on the CMJ site.

**Morimoto, 2010.** SuperCollider Symposium talk "Hacking Cellular Automata: An Approach to Sound
Synthesis" and GA2010 poster "Exploring the Rule Space of Cellular Automaton in Sound Synthesis": "one of
the simplest CA system", "timbral variations of **self-modifying waveforms**", implemented as a
SuperCollider plug-in [sourced: YM10]. Mapping details are not in the poster [not found].

**Hagan, *mitosis* (2025), SPLASH/FARM 2025.** 1-D binary CA rule sets as a model for **1-bit audio
synthesis**; the abstract does not say how cells become samples [sourced: KH25].

**Miranda, Chaosynth (ChaOs = "Chemical Oscillator"), 1991–1995.** Leonardo 28(4):297–300 (1995)
"Granular Synthesis of Sounds by Means of a Cellular Automaton"; Organised Sound 2001 "Categorising
Complex Dynamic Sounds" (Miranda, Correa, Wright); book chapter "Cellular Automata Music: From Sound
Synthesis to Musical Forms" in *Evolutionary Computer Music*, Springer 2007, pp. 170–193 [sourced: GJ18,
CS1, MC07]. A neuron-like multi-state CA (quiescent / polarised / burned cells, "resistances" r1, r2 and a
capacitance k). Mapping [sourced: CS2]: each state has a frequency; the grid is divided into groups, one
group per oscillator; **each oscillator's frequency = the mean frequency of its group's states**; at every
CA iteration all oscillators sound together as one **grain** (additive sines; amplitudes are set by the user,
not by the CA); event length = iterations × grain duration (100 × 30 ms = 3 s). Example: 400 cells,
16 oscillators of 25 cells; up to 40 states, 25 oscillators, 1000×1000 cells. Sound: a random start gives a
wide frequency spread that settles into an oscillatory cycle, "compared to acoustic instruments" moving from
a noisy attack to a steady tone; results "resemble flowing water, bird calls, and insects"; clock speed
changes the speed of the gurgling. Weakness: the CA controls only frequency and duration; the later HMS
work frames CA synthesis as suffering from unpredictability and poor control [sourced: ST12].

**Serquera & Miranda, Histogram Mapping Synthesis (HMS), 2008–2014.** ICMC 2008 "Spectral Synthesis and
Control with Cellular Automata"; EvoApplications 2010 (multitype voter model); ICMC 2011; CMJ 38(4):38–52
(2014); Serquera's PhD thesis "Sound Synthesis with Cellular Automata", Plymouth 2012 [sourced: HMS1, ST12;
sourced: snippet: HMS2]. A variant of Gerhard & Schuster's **hodge-podge machine** (and a voter model);
per generation the **histogram of cell states** is taken; the state-value axis maps to frequency, the
probability axis to spectral magnitude, the sequence of histograms is a **spectrogram**, which is rendered
to sound. The mapping rests on resemblances "discovered between the components of the histogram sequences
and the spectral components of the sounds"; the thesis claims "predictable, controllable" timbres, some
imitating acoustic sounds. Weakness for us: it throws the geometry away (only the state distribution
counts), and it is offline / analysis-heavy.

**Vaidhyanathan, Minai, Helmuth, DAFx 1999**, "A System for Granular Processing of Sound using Cellular
Automata" (SGI Indy) [sourced: DX99]. A **32-cell 1-D CA** (r = 1, any of the 256 rules, ends forced to 0);
the input sound is copied 32 times, each copy runs through one **2nd-order IIR band filter** whose gain the
corresponding cell switches; the CA steps every T; grains are recombined. **CA = filter-bank gains on
incoming audio.** The paper deals "with sampled sounds only and not synthesis of sound grains".

**Comajuncosas, Csound, 1998** (Csound Journal winter 1999) [sourced: JC98]. A 1-D CA with four states per
cell; **cell states are the amplitudes of an oscillator bank**, one oscillator per cell (128 oscillators).
Results described: a "fast moving microtonal (quarter-tone) cluster", a "robotic voice" with "some annoying
clicks", an inharmonic "metallic cloud" that is a "rich and evolving texture". The clicks are the classic
weakness of switching partials on and off at the CA rate.

**Csound `cell` opcode** (Gleb Rogozinsky, 2011, from Gabriel Maldonado's `vcella`): 1-D binary CA into a
table; the manual's example uses the row as a **spectral mask** (`pvstencil`) on analysed white noise, i.e.
cells = FFT-bin gates [sourced: CSC].

**Scanned synthesis** (Verplank, Mathews, Shaw; Interval Research 1998–99; ICMC 2000) is not a CA but the
closest frame for "slow 2-D dynamics, audio-rate read-out": a slowly evolving simulated object (a mass-spring
string or net, moving at haptic rates) is **scanned along a path at audio rate as a dynamic wavetable**;
public implementation: Csound `scanu` / `scans` by Paris Smaragdis [sourced: SS1, SS2]. Wave-terrain
synthesis (an orbit over a 2-D function) is the static relative. **No source combining wave-terrain or
scanned synthesis with a CA was found** (query "wave terrain synthesis cellular automata", "game of life
grid read as wavetable") [not found].

**Reaction-diffusion and continuous CAs as audio.** Martin used R-D for MIDI (above). An Organised Sound
article on R-D for algorithmic composition (*cicada*) notes that R-D "has been proposed for use in sound
synthesis (Sherstinsky 1994)" [sourced: snippet: RD]. For **Lenia, SmoothLife, Gray–Scott at audio rate no
sonification source was found** [not found]; a 2025 web demo sonifies a *neural* CA only through the grid's
**mean and variance** driving a synth [sourced: NCA]. Coupled map lattices (GJ18) are the continuous-state
case that *has* been made to sound.

**"Game of Life as excitation for a physical model / resonator"**: [not found] (queries: "cellular automaton
excitation physical model resonator", "game of life impulses Karplus"). The only physical-model link in the
literature is the inverse one: a linear CA/CML *is* a Karplus–Strong string [sourced: GJ18, MM94].

**Other post-2015 work.** Tavares et al., "Alloy Sounds", DAFx 2021: **probabilistic CA blending two audio
tracks** into non-repeating textures ("seldom explored in the music domain") [sourced: snippet: AS21]. NIME
2026 mentions a "Cellular Au-Tonnetz" (Tonnetz + CA → MIDI and light) [sourced: snippet: NIME26]. A broader
search of NIME / ICMC / DAFx 2018–2025 found no audio-rate 2-D CA synthesis paper [not found].

## 2. Instruments, plug-ins, hardware (B)

### 2.1 Plug-ins and apps

| Product | Type | CA → sound | Status / weakness | Src |
|---|---|---|---|---|
| **Audio Damage Automaton** (2008, VST/AU, $49.99) | effect on incoming audio | a CA sequencer grid; the user places **trigger points**; when the evolving pattern covers one, the effect assigned to it fires: **Stutter** (buffer repeat of very short slices), **Modulate** (self-modulating ring mod), **Bitcrush** (with "error"), **Replicate** (Replicant-style beat slicing); MIDI learn, automation | "great … very novel, but quite tricky to master"; later described as legacy / free [snippet] | [sourced: AD1; snippet: AD2, AD3] |
| **Newscool** (Reaktor factory library) | Life sequencer + 8-voice synth | Life board loops ("loops back on itself rather than cascading off into oblivion"); each dot's colour = one of **8 parabolic-wave tone generators**, pitch per generator set in a bar chart (4 octaves), not by row; Sens = trigger amount; X/Y wrap | the canonical CA sequencer of the 2000s | [sourced: NC] |
| **glitchDS** (Bret Truchan, 2008, Nintendo DS homebrew; later glitch-sequencer for desktop) | sample trigger sequencer | 32-step pattern from a Life seed; "after 32 mutations, the sequence starts over"; trigger points; 6 samples | | [sourced: snippet: GD] |
| **Otomata** (Batuhan Bozkurt, 2011, Flash) | note toy, 9×9 | not a classic CA: cells move up/right/down/left; a **wall hit** plays a pitch set by the hit position and reverses the cell; meeting a cell turns it clockwise; "(practically) never repeating" | see tonemata note §2 | [sourced: OT] |
| **Tonemata** (kentaro, 2026, VST3/AU) | 1-D CA granular noise generator | cells gate granular noise grains and pulses | see `tonemata-and-preset-grids-2026-12-01.md` §1 | — |
| **casynth** (infamousPlugins, LV2, Linux) | additive synth | **16 harmonics, one cell each**, on a ring (top harmonic neighbours the fundamental); elementary rule set bitwise / hex / random; `CELL_LIFE` = generation time in beats; `INIT_CELLS` = seed per note | the cleanest "cells = partials" product | [sourced: CA] |
| **Qcell** (ConcreteFX, Win32 VST) | synth | "cellular automata based synth"; mapping undocumented; a user: "great for making really harsh sounds" | | [sourced: QC] |
| **Cognitive Automata Synthesizer** (SWARM.AUDIO.DSP, VST3) | modular-style synth | 2-D rules (Life, others) **rewrite a 16×16 patch matrix** ("real-time self-patching"); a sequencer mode (16 steps, scale-quantised); 1-D rules 30/90/110/150 as scrolling modulation | CA as patch-cable switcher, not as signal | [sourced: CAS] |
| **Cellular Synthesizer** (iOS, AUv3) | synth | a CA "universe" whose generations modulate pitch, pan, volume, diode clipping, filter, echo; notes come from an ordinary sequencer | modulation only | [sourced: CSY] |
| ZOA, Quincy, Cellular Beats (iOS) | MIDI sequencers | Game of Life → melody / harmony / rhythm | | [sourced: snippet: IOS] |
| Våld Labs **Ravik** (2026) | performance synth | its sequencer "can use cellular automata as a starting point for patterns" | | [sourced: snippet: RV] |
| Xfer **SHRUB** (2026, free VST3 / M-VAVE FM-1) | wavetable synth | one third-party page says "RULE tables that generate frames using cellular automata" | the developer's page and two news posts do not mention it | **[unverified]** [SH] |

**Live coding.** No built-in CA function was found in Sonic Pi, TidalCycles or Strudel; users write rule 30 /
rule 73 generators in user code (Sonic Pi forum, a gist) [sourced: snippet: LC] / [not found] for built-ins.

**Major brands** (Arturia, Elektron, Polyend, Teenage Engineering, Novation, Sugar Bytes, Sonic Charge,
Critter & Guitari): no CA feature found [not found]. Bram Bos: no CA app found [not found].

### 2.2 Eurorack, VCV Rack, norns, other hardware

| Product | CA → output | Src |
|---|---|---|
| **Nonlinearcircuits Cellular Automata** (12 HP, CMOS + op-amps, no MCU) | 16 cells, **rules 90 and 150**; clock steps it; seed inputs feed the four corner cells; a gate out per cell + 3 CV outs | [sourced: snippet: NLC] |
| Music Thing Workshop Computer, card 19 "CA sequencer" | 4×4 cells, rules 90 / 150, inspired by NLC | [sourced: snippet: MTC] |
| **Nervous Squirrel Conway's Game** (2023, ~£420) | Life on an 8×8 LED grid with **64 jacks, one per cell**: trigger per clock or gate while alive; MIDI-to-trigger mode | [sourced: snippet: NSQ] |
| O_C Hemisphere "Conway's Game of Life" applet (retired) | Life as a modulation source | [sourced: snippet: HEM] |
| monome Teletype (Ezra Buchla's 1-D CA op) | elementary CA in Teletype scripts; the basis of *less concepts* | [sourced: LC20] |
| VCV: 23volts **Cells**; Ouroboros **Automata**; AlgoritmArte **CyclicCA**; **AuntyLangtons**; qwelk **Chaos** | Life sequencer on a tick; Life trigger / CV sequencer; cyclic CA as visual + random CV; Langton's ant sequencer; 1-D Life-style | [sourced: snippet: VCV] |
| VCV: Sonus Dept. **Semiramis / Cellular Noise** (2018) | "cellular automata VCO/LFO" (noise / oscillator / LFO); how the CA becomes a wave is not in any page read | [sourced: SEM] |
| ModularGrid "CellularAutomaton" | a DIY concept: CV-controlled waveshape voice + Life pattern sequencer | [sourced: snippet: MG] |
| **norns: zellen** (Sarweiler, inactive) | Life on the grid; play modes *reborn* (every born or reborn cell), *born*, *ghost* (dying cells, own pitch offset); order up / down / random / drunken; Crow CV, Just Friends, MIDI | [sourced: ZE] |
| Love Hultén **Evoboxx** (2019) | Life drives a synth; visual properties → synth settings ("hue determines waveform, saturation the envelope") | [sourced: snippet: EV] |
| Cornell ECE 5760 FPGA project (2011) | up to 160×120 Life cells; up to three **scan bars**; when a bar reaches a row the **live-cell count** of that row selects a pentatonic pitch for an FM voice | [sourced: CU] |
| Audifly (Stony Brook) | Life grid, columns = scale degrees, **live cells per column = amplitude** of that pitch | [sourced: AU] |

The norns script "less concepts" (Dan Derks) was named in the brief; only the M4L version was confirmed
[not found for norns].

## 3. Max and Max for Live (C)

### 3.1 What ships with Max

- **`jit.conway`**: "Performs Conway's Game of Life (a cellular automata function) on incoming 1- or 4-plane
  character matrices"; attributes `birthmark` (value of newborn cells), `deathmask` ("dead-to-live cell
  mask"), `lifemask` ("keep-alive mask"), `neighborhood` ("neighbor selection mask"), i.e. any Life-like
  B/S rule on a chosen neighbourhood [sourced: local `jit-ref/jit.conway.maxref.xml`]. Jitter matrices are
  scheduler-rate, not audio-rate.
- **`jit.linden`**: Lindenmayer string expansion [sourced: local].
- **Example "Wolframatic"** (R. Luke DuBois, 2002): 1-D Wolfram CAs computed with `jit.linden` on an
  800-cell row, drawn into a matrix, and **realised as sound through a granular subpatch** (`poly~ grainer~
  64`, each grain a `cycle~` with `mtof` pitch and `curve~` envelope); a subpatch is called "xenakis_anyone?"
  [sourced: local `Examples/jitter-examples/other/Wolframatic/`].
- **Example "Cellular"** (jvkr): totalistic 2-D rules via `jit.convolve` on a 128×128 float matrix with
  presets of kernel weights [sourced: local `Examples/jitter-examples/other/3rd_Party/Cellular.maxpat`].
- **Pluggo "Harmonic Filter"** (now in the Pluggo for Live collection): "consists of 25 bandpass filters,
  and a cellular automata algorithm to control them" [sourced: PLG].
- **Building Max Devices pack** (Live Suite): "Game of Live", a Life sequencer; Ableton's tutorial adds
  MIDI output and Push banks [sourced: snippet: GOL].
- RNBO: no CA example or object found [not found]. Burraston wrote "One Dimensional Cellular Automata Musical
  Experiments with Max" (ACMC 2005; reference only) [sourced: BV]. Dobrian's Max cookbook has a page
  "Oscillators controlled by cellular automata" (title only; TLS error on fetch) [sourced: snippet: DOB].

### 3.2 Max for Live devices found

maxforlive.com refuses the fetch tool (403), so descriptions there come from search snippets. **The list is
not exhaustive.**

| Device | Author, year | CA → sound | Rate | Src |
|---|---|---|---|---|
| **less concepts** | Dan Derks, 2020 (Cycling '74 tutorial) | 1-D elementary CA, 8-bit state, rule 0–255, seed 0–255, wrapped edges; the iterating number clamped to MIDI ranges and its **bits → gates**; modes "laurie" (chord voicing), "olafur" (scale from chord shapes) | control | [sourced: LC20] |
| **zb.cellular** | 2011 | CA on chords (vertical) or sequences (horizontal) | MIDI | [sourced: snippet: ZB] |
| **Seq is Life** | Taito Otani | Life step sequencer | MIDI | [sourced: snippet: SIL] |
| **CA-MIDI FREE** | Hayes | MIDI patterns from CA rule numbers | MIDI | [sourced: snippet: CAM] |
| **Game of Live** | Ableton (Building Max Devices) | Life sequencer | MIDI | [sourced: snippet: GOL] |
| **Cellular Mod** | Iris Devices | "9 bit cellular automata system", 256 rule sets, as **modulation** signals | control | [sourced: snippet: IRIS] |
| **Cellular Degradation** | Dillon Bastan with Carlo Cattano, 2021, free | grid **columns = stereo voices, rows = each voice's tone-generator parameters**; FM / AM / sample lookup, SVF, delay, feedback, cross-mod; "intended to be used with modulators" | CA = parameter modulation of audio-rate generators | [sourced: CD1; snippet: CD2] |
| **Ultomaton** | Benjamin Vanesser, 2019 | Life triggers events that change effect parameters on a live acoustic input; standalone; an M4L variant drives Live parameters | control | [sourced: ULT] |
| Conway Audio Reactive Game of Life | Sad1ks | audio → Life visuals (the reverse direction) | — | [sourced: snippet: CAR] |
| MAX4LIFE ("Chasing LIFE on MAX") | Max 7 project | music from a 24×24 Life grid | MIDI | [sourced: snippet: C4L] |
| **Audio Automata** | iainives, 2012 | "combines a cellular automaton with a buffer shuffler" | audio effect | [sourced: snippet: AA] |
| **gd-CAringmod** | asteriskVT; Pluggo c. 2004, M4L 2023, sold since 2024 | an "autonomous oscillator capable of evolving over time" built on a CA **ring-modulates** L and R separately; controls named inconsistently ("Cell Pattern", "Generation Speed", "Rate", "Density") | **audio** (mechanism undocumented) | [sourced: GDR] |

**Answer to C:** one M4L device uses a CA as an **audio-rate signal** (gd-CAringmod, as a ring-mod carrier,
mechanism not published); one shuffles a buffer by CA (Audio Automata); one modulates a synth's parameters
(Cellular Degradation). **No M4L device was found that reads cells as samples / wavetable, that maps cells
to partials or a filter bank, or that uses CA events to excite resonators** [not found].

## 4. Rule families and their temporal behaviour (D)

What matters for sound is the long-run behaviour: a rule that freezes or dies gives silence or a drone, a
periodic one gives pitch or rhythm, a chaotic one gives noise, travelling structures give events.

| Family | Rule / notation | Long-run behaviour | Sound relevance | Src |
|---|---|---|---|---|
| Wolfram classes (1-D elementary, k=2, r=1, 256 rules) | rule number 0–255 | I: homogeneous / fixed; II: periodic structures; III: chaotic, aperiodic; IV: localised structures moving in space and time (rule 110) | class II = loops / pitch; III = noise (rule 30 is a PRNG); IV = events. Burraston: chaotic rules dominate rule space; Langton's λ as a "virtual tuning knob" through the classes, with caveats | [sourced: B04, BV; snippet: R30] |
| Totalistic / many-state 1-D (LASy) | small neighbourhood, many states | depends on rule; linear = smoothing (decaying tone) | the only family proven as a self-modifying wavetable | [sourced: MM94, GJ18] |
| **Life** | B3/S23 | "highly complex behavior"; random soups settle into still lifes, blinkers (period 2), gliders, then mostly freeze | the default; on a finite grid it tends to die down to period-2/3 debris (needs reseeding) [hypothesis, common knowledge; cf. Newscool's loop] | [sourced: LL] |
| HighLife | B36/S23 | like Life plus a small replicator | | [sourced: LL] |
| Seeds | B2/S | every live cell dies each step; most patterns "grow explosively and chaotically" | dense noise / bursts | [sourced: LL] |
| Day & Night | B3678/S34678 | symmetric under on/off inversion; complex | inversion-symmetric: no bias to empty | [sourced: LL] |
| Maze / Mazectric | B3/S12345, B3/S1234 | explodes, then **crystallises into static maze walls**; no spaceships | freezes: good for stable "timbres", not events | [sourced: snippet: MZ] |
| Anneal | B4678/S35678 | on/off symmetric; boundaries shrink like curve-shortening flow | slow coarsening: long glides | [sourced: LL] |
| Life without Death | B3/S012345678 | cells never die; chaotic growth + ladders | monotone fill | [sourced: LL] |
| 2×2, 34 Life, Morley (Move) | B36/S125, B34/S34, B368/S245 | high-period oscillators, small gliders; 34 Life explodes on large patterns | | [sourced: LL] |
| Replicator | B1357/S1357 | every pattern becomes copies of itself | XOR-like, very regular | [sourced: LL] |
| **Generations** | B/S/C with C states (dying / refractory states) | refractory states give directed motion | trails = decays, natural envelopes [hypothesis] | [sourced: snippet: GEN] |
| **Brian's Brain** | B2/S/C3 (on, dying, off) | "almost every pattern … is a spaceship", rakes, chaotic explosions with diagonal waves; never settles in practice | constant traffic of events: a good impulse source [hypothesis] | [sourced: BB] |
| Star Wars | B2/S345/C4 | gliders, still lifes | | [sourced: snippet: GEN] |
| **Cyclic CA** (Griffeath; Dewdney 1989 "demons") | n states, a cell advances when ≥ threshold neighbours hold its successor | random → consuming blocks → **"demons" emitting spiral waves**; settles into **repeating cycles of period n** (or n+1); intermediate thresholds give "turbulence" | **periodic by construction**: each cell is an oscillator with period n generations [hypothesis for audio] | [sourced: CY] |
| **Greenberg–Hastings** (1978) | resting / excited / refractory, excite if ≥1 neighbour excited | excitable medium; **spiral waves**; with certain 2×2 seeds every cell cycles 0-1-2 forever, otherwise it dies to rest | persistent periodic sources only with defects; otherwise a burst that dies: like a struck object [hypothesis] | [sourced: GH] |
| Larger than Life (Evans) | range r, birth / survival intervals (Bugs: r = 5, S34–58, B34–45) | "bugs" glide; continuum limit → RealLife | smoother blobs | [sourced: snippet: LTL] |
| **Lenia** (Chan 2018/19) | continuous space, time, state; kernel + growth function | 400+ "species" in 18 families: self-propelled, resilient, oscillating lifeforms | continuous state = usable directly as amplitude; heavy (convolution) | [sourced: LE] |
| SmoothLife (Rafler 2011) | continuous generalisation of Life | gliders, smooth blobs | | [sourced: SL] |
| Probabilistic / stochastic CA | rule applied with probability | non-repeating | used for audio blending (Alloy Sounds) | [sourced: snippet: AS21] |
| **Critters** (Toffoli & Margolus 1987) | Margolus 2×2 block rule, **reversible** | random fields stay unstructured; gliders that cannot annihilate; live-cell count conserved (alternating with dead) | **conserves energy**: no decay to silence, no explosion [hypothesis for audio] | [sourced: CR] |
| Langton's ant / turmites | agent on a grid | ~10 000 steps of chaos, then a **"highway" of period 104** | an emergent loop | [sourced: LA] |
| Abelian sandpile (Bak, Tang, Wiesenfeld 1987) | topple at 4 grains | self-organised criticality, avalanches, 1/f noise | avalanche = burst of impulses with heavy-tailed sizes | [sourced: SP] |
| Forest fire (Drossel & Schwabl 1992) | tree / burning / empty, growth p, lightning f | self-organised criticality; fire fronts | rare large bursts | [sourced: FF] |
| Gray–Scott reaction-diffusion | two chemicals, feed F, kill k | spots, stripes, splitting, damped oscillation, moving localised patterns | continuous, slow; expensive | [sourced: GS] |
| Coupled map lattices (Kaneko) | continuous state, map f + diffusive coupling | equilibria (tones), chaos, chimera-like mixtures | proven audio source in 1-D | [sourced: GJ18] |

## 5. Mapping taxonomy

"How common" counts what this survey found; it is an indication, not a census.

| # | Mapping | Examples | Strengths | Weaknesses | How common |
|---|---|---|---|---|---|
| 1 | **Cell = note / trigger on a pitch grid** (x = step or pitch, y = pitch or voice) | Newscool, glitchDS, zellen, Seq is Life, Game of Live, Ouroboros, 23volts, Nervous Squirrel, ZOA, Quincy, CAMUS, Millen, Life Game Orchestra, WolframTones, NKS chords | legible, musical, easy | worn out; Life on a scale quickly sounds random or dies; consonance filtering (Bilotta critique) | **very common** (15+) |
| 2 | **1-D row bits = number / gate pattern** | less concepts, Teletype, NLC CA, Music Thing card, CA-MIDI, Cellular Mod, FractMus | cheap, hardware-friendly, rules 90/150 give fractal rhythms | small state, quickly periodic; MIDI only | **common** |
| 3 | **Agent / collision events** | Otomata, AuntyLangtons, Langton's-ant toys | playful, readable | not really a CA; tends to cycle | common in toys |
| 4 | **Global statistic → modulation** (population, row count, mean / variance, column count) | Cornell FPGA (row count → pitch), Audifly (column count → amplitude), NCA demo (mean, variance), Cellular Synthesizer, Cellular Degradation (rows → params), Martin (morphogen values) | robust, one number is easy to scale | throws geometry away; slow | **common** |
| 5 | **Cells = partials of an additive spectrum** | Comajuncosas (128 osc), casynth (16 harmonics), Audifly, NKS chords, Chaosynth (cell groups → partial frequencies) | direct, the picture is the spectrum | clicks when partials switch; static spectra between generations | **uncommon** (5) |
| 6 | **Cells = filter-bank gains / spectral mask on input or noise** | DAFx 1999 (32 IIR bands), Pluggo Harmonic Filter (25 band-passes), Csound `cell` + `pvstencil` | works on any input; the CA "plays" a resonator bank | gating = clicks; bands fixed | **rare** (3) |
| 7 | **State histogram → spectrogram** | HMS (Serquera & Miranda) | controllable, analysed mapping | geometry ignored; offline | **rare** (academic) |
| 8 | **Cell groups / rows → grain parameters** | Chaosynth, Wolframatic, Tonemata, Hunt/Kirk/Orton | rich, organic ("flowing water, insects") | the CA only sets frequency / duration; amplitude manual | **uncommon** |
| 9 | **1-D lattice = the waveform itself** (every cell a sample, self-modifying wavetable) | LASy, coupled map lattices, Morimoto, *mitosis* (1-bit), Cellular Noise (probably) | truly raw; pitch from lattice length; Karplus–Strong-like decay | 1-D only; aliasing / noise with binary cells; hard to control | **rare** |
| 10 | **2-D grid read along a path at audio rate** (scanned / wave-terrain style; ROI as pickup) | none found (scanned synthesis does it with a mass-spring net, not a CA) | uses the geometry the user sees; path = timbre control | binary cells → harsh square waves unless smoothed; path choice "arbitrary" (GJ18) | **not found** |
| 11 | **Cell output as pulse / 1-bit stream** | Burraston's isomorphism ("0 or 1 of varying pulsewidths"), *mitosis* | the "rungler"-like digital grit | noise unless periodic rules | **rare** |
| 12 | **CA triggers processing of incoming audio** (stutter, slice, bitcrush, effect params) | Audio Damage Automaton, Audio Automata, Ultomaton, glitchDS samples | works on any material | the CA is only a sequencer; Automaton "tricky to master" | **uncommon** |
| 13 | **CA as audio-rate carrier / modulator** | gd-CAringmod, Semiramis Cellular Noise (VCO/LFO) | raw digital colour | undocumented | **rare** |
| 14 | **Probabilistic CA as cross-fade / blend map between sources** | Alloy Sounds (DAFx 2021) | non-repeating textures | academic | **rare** |
| 15 | **CA as patch / routing matrix** | Cognitive Automata Synthesizer, Beyls' coupled CAs | structural surprise | hard to hear the CA | **rare** |
| 16 | **CA events (births, deaths, collisions) as excitation impulses into resonators / modal bank / waveguides / delay taps** | **none found** | position → resonator pitch / damping makes the picture audible as a "struck surface"; births are natural transients | needs density control (Seeds / Brian's Brain = thousands of events per second) | **not found** |
| 17 | **CA as delay-tap or feedback-gain matrix** | none found | spatial echoes that follow the pattern | stability (feedback) | **not found** |
| 18 | **Excitable / cyclic CA cells as oscillators** (each cell's state cycle at audio-rate generations = a pitch) | none found (cyclic CA used only as CV in VCV CyclicCA) | periodic by construction → pitched, spirals → phase patterns | needs ≥ hundreds of generations per second | **not found** |

## 6. Open ground for *automaton*

1. **A 2-D grid read at audio rate through a movable ROI "pickup"** (a line, ring or spiral path inside
   the square, played as a wavetable that rewrites itself every generation) was not found anywhere, in or
   outside M4L. GJ18 states the difficulty (no natural order in 2-D) — which a user-chosen path answers;
   scanned synthesis is the precedent for "slow object, audio-rate path". **[sourced: gap — §1.2, §5 row 10]**
2. **CA events as exciters for a resonator field** (each birth / death is an impulse into a resonator whose
   pitch / decay follows the cell's x / y or the ROI) was not found in papers, plug-ins, Eurorack or M4L.
   The literature only has the converse (linear CA = Karplus–Strong). **[sourced: gap — §1.2, §3.2, §5 row 16]**
3. **In M4L specifically, every CA device found is MIDI or modulation except one ring modulator and one
   buffer shuffler**; raw cell→sample synthesis, cells→partials and cells→filter bank are all absent in
   M4L (Harmonic Filter is an old Pluggo). **[sourced: gap — §3.2]**
4. **Excitable-media and cyclic CAs as pitched sources.** Their long-run behaviour is periodic by
   construction (cyclic CA: period n; Greenberg–Hastings: 0-1-2 cycles around defects) and spirals give
   ordered phase patterns, whereas Life dies down and Seeds is noise. No audio use was found.
   **[sourced: behaviour §4; audio use: hypothesis]**
5. **A rate control that crosses from rhythm into pitch.** Sequencer CAs step at clock rates; LASy / CMLs
   step at audio rate; nothing found spans both with one control, so that a pattern heard as a rhythm at
   8 generations/s becomes a timbre at 800/s. **[hypothesis, supported by the split in §5 rows 1–2 vs 9]**
6. **Rule families with built-in decay or conservation.** Generations rules (refractory trails) and
   Brian's Brain give envelopes and constant event traffic; Critters conserves its live-cell count (no
   silence, no explosion). Products use Life (or 1-D rules 30/90/110/150) almost exclusively.
   **[sourced: §4, §2; usefulness: hypothesis]**
7. **Rule interpolation as a timbre knob.** Beyls used Langton's λ as a live control in 1991, Burraston
   proposes "variety" to sample rule space; no synth exposes a continuous rule morph (λ, or probabilistic
   mixing of two rules). **[sourced: B04, BV; product gap: not found]**
8. **Closing the loop: audio seeding the grid.** Audio Damage Automaton and Ultomaton apply a CA to input
   audio, but the CA does not listen; a ChucK example seeds Life from a microphone waveform (visual only).
   An input that writes cells (onsets → births) while the CA excites resonators was not found.
   **[sourced: AD1, ULT; snippet: CHK; combination: hypothesis]**
9. **Click-free raw CA sound is an unsolved product problem.** Every partial / filter / sample mapping
   that switches binary cells reports or implies clicks (Comajuncosas: "annoying clicks"; binary
   waveforms alias). Smoothing (continuous-state rules, slewed gains, band-limited readout) is where a
   careful device could stand out. **[sourced: JC98; generalisation: hypothesis]**

## 7. Name collisions for "Automaton"

| Name | What | Collision | Src |
|---|---|---|---|
| **Automaton** (Audio Damage, 2008, VST/AU) | CA-driven buffer / stutter / bitcrush / ring-mod effect | **exact name, same niche** (CA + audio effect); legacy but still listed on KVR | AD1, AD2 |
| **Automata** (Ouroboros Industries, VCV Rack) | Life trigger / CV sequencer | near | VCV |
| **Cellular Automata** (Nonlinearcircuits, Eurorack) | 16-cell gate generator | descriptive | NLC |
| **Audio Automata** (M4L, 2012) | CA + buffer shuffler | near, same platform | AA |
| **Ultomaton** (2019) | Life-driven effects processor, M4L variant | near | ULT |
| **Tonemata** (kentaro, 2026) | 1-D CA granular noise | near | tonemata note |
| Cognitive Automata Synthesizer, Cellular Automaton Synth (casynth), CellularAutomaton (ModularGrid) | see §2 | descriptive | CAS, CA, MG |

"Automaton" alone is a generic English word, but in this niche Audio Damage owns the exact product name for
a CA audio effect. A trademark search was not done [not found].

## Sources

Academic and historical:
- [B04] Burraston, Edmonds, Livingstone, Miranda, "Cellular Automata in MIDI based Computer Music", ICMC
  2004 (scanned PDF, text via `pdftotext`): https://opus.lib.uts.edu.au/bitstream/10453/6862/1/2004001187.pdf
- [BE05] Burraston & Edmonds, *Digital Creativity* 16(3), 2005, abstract: https://opus.lib.uts.edu.au/handle/10453/1010
  ; a copy is linked at https://web2.qatar.cmu.edu/~gdicaro/15382/additional/generative-music-ca-review.pdf (connection refused)
- [BT06] Burraston, *Generative music and cellular automata*, PhD UTS 2006 (restricted): https://opus.lib.uts.edu.au/handle/10453/60573
- [BV] Burraston, "Variety, Pattern and Isomorphism" (PDF text via `pdftotext`): https://opus.lib.uts.edu.au/bitstream/10453/7298/1/2005003223.pdf
- [OHK] Orton, Hunt, Kirk, ICMC 1991 (dblp): https://dblp.dagstuhl.de/rec/conf/icmc/OrtonHK91.html
- [XS] Solomos, Xenakis colloquium paper: https://cicm.univ-paris8.fr/ColloqueXenakis/papers/Solomos.pdf ;
  [XH] Hoffmann dictionary entry: https://iannis-xenakis.org/en/?p=3700 ; work record: https://brahms.ircam.fr/work/horos
- [NKS] Wolfram, *A New Kind of Science*, note p. 869: https://wolframscience.com/nksonline/page-869a/
- [WT1] https://mathworld.wolfram.com/news/2005-09-12/wolframtones/ ; [WT2] https://writings.stephenwolfram.com/2011/06/music-mathematica-and-the-computational-universe/ ;
  [WT3] https://www.bioedonline.org/news/nature-news-archive/making-music-numbers-online/
- [NIME09] https://nime.org/papers/ (Ogawa & Kuhara 2009, DOI 10.5281/zenodo.1177647); [NS] https://www.karmetik.com/labs/publications/ ;
  [NIME26] https://nime.org/proceedings/2026/nime2026_105.pdf
- [LA24] Lugo & Alatriste-Contreras: https://arxiv.org/abs/2411.19844
- [MM94] J. McMahon, EMUSIC-L summary of Chareyron 1990 (1994): https://sources.debian.org/data/main/p/pd-maxlib/1.6.0-1/manual/automata.txt
- [GJ18] Gravner & Johnson, "Coupled Map Lattices as Musical Instruments", CMJ 42(2), 2018 (PDF text via `pdftotext`): https://math.ucdavis.edu/~gravner/hidden/clanki/CMJ_2018.pdf
- [YM10] Morimoto, GA2010 poster (PDF text via `pdftotext`): https://generativeart.com/on/cic/GA2010/b15.pdf
- [KH25] Hagan, *mitosis*, SPLASH/FARM 2025: https://2025.splashcon.org/details/splash-2025-farm/19/Cellular-Automata-as-a-Model-For-1-bit-Synthesis-in-Mitosis
- [CS1] Miranda, Correa, Wright, Organised Sound 2001: https://www.cambridge.org/core/journals/organised-sound/article/abs/categorising-complex-dynamic-sounds/CB345F69F2F0D74BA0CC555917A7193F
- [CS2] Chaosynth project page, "The mapping technique" (no author / date on page): https://www.oocities.org/siliconvalley/network/6537/ChaosWeb/section4.html
- [MC07] Miranda 2007 chapter record: https://researchportal.plymouth.ac.uk/en/publications/cellular-automata-music-from-sound-synthesis-to-musical-forms/
- [HMS1] Serquera & Miranda, CMJ 38(4) 2014: https://muse.jhu.edu/article/564255/pdf ; ICMC 2008 record:
  https://researchportal.plymouth.ac.uk/en/publications/spectral-synthesis-and-control-with-cellular-automata/ ;
  [HMS2] ICMC 2008 PDF (403): https://quod.lib.umich.edu/cache//b/b/p/bbp2372.2008.135/bbp2372.2008.135.pdf
- [ST12] Serquera, PhD thesis record (abstract): https://pearl.plymouth.ac.uk/foahb-theses-other/325
- [DX99] Vaidhyanathan, Minai, Helmuth, DAFx 1999 (PDF text via `pdftotext`): https://www.dafx.de/paper-archive/1999/vaidhyanathan.pdf
- [JC98] Comajuncosas, Csound Journal winter 1999: https://csoundjournal.com/ezine/winter1999/synthesis/index.html
- [CSC] Csound manual, `cell`: https://csound.com/docs/manual/cell.html
- [SS1] Scanned synthesis: https://en.wikipedia.org/wiki/Scanned_synthesis ; https://researchr.org/publication/VerplankMS00/bibtex ;
  [SS2] Csound scanned opcodes paper (ICSC 2022): https://csound.com/icsc2022/proceedings/Scanned%20Synthesis%20Then%20&%20Now%20%E2%80%93%20The%20Design%20and%20Enhancement%20of%20Csound%E2%80%99s%20Scanned%20Opcodes.pdf
- [RD] Organised Sound, reaction-diffusion for algorithmic composition: https://www.cambridge.org/core/journals/organised-sound/article/reactiondiffusion-systems-for-algorithmic-composition/A57A2F7A6C459983C474E7E4894971E1
- [NCA] B. Woo, "Sonification of Neural CA", 2025: https://klinikaudio.github.io/applications,/cellular/automata/2025/04/13/sonification-of-neural-ca.html
- [AS21] Tavares et al., "Alloy Sounds", DAFx 2021: https://dafx.de/paper-archive/details/nQqNJJrxkuZv5nOFlDoaHw

Products:
- [AD1] CDM, 2008-09-15: https://cdm.link/2008/09/15/audio-damage-automaton-is-here-artificial-life-driven-stuttering-effects-plug-in/ ;
  [AD2] KVR: https://www.kvraudio.com/product/automaton-by-audio-damage ; MusicRadar review: https://musicradar.com/reviews/tech/audio-damage-automaton-182552 ;
  [AD3] https://chilloutwithbeats.com/en/audiodamage-automaton-intro/
- [NC] Newscool: https://alijamieson.co.uk/2016/05/25/reaktors-newscool/ ; https://native-instruments.com/en/reaktor-community/reaktor-user-library/entry/show/10649
- [GD] glitchDS: https://cdm.link/2008/05/28/glitchds-free-cellular-automaton-music-sequencer/
- [OT] Otomata: https://www.vice.com/en/article/ezakgz/online-music-toy-otomata-creates-beautiful-ambient-sounds
- [CA] casynth: https://ssj71.github.io/infamousPlugins/plugs.html ; [QC] Qcell: https://plugins4free.com/plugin/1959 ;
  [CAS] https://swarmaudiodsp.com/plugins/cognitiveautomatasynthesizer ; [CSY] https://apps.apple.com/us/app/-/id6455370670 ;
  [IOS] https://apps.apple.com/app/id1581881354 , https://apps.apple.com/us/app/quincy/id886034888 , https://apps.apple.com/us/app/cellular-beats/id6450444675 ;
  [RV] https://bedroomproducersblog.com/2026/11/29/vald-labs-ravik/ ; [SH] https://dawplugins.net/vst-plugins/instruments/synthesizer/shrub/ vs https://shrub.audio and
  https://www.synthtopia.com/content/2026/11/15/steve-dudas-shrub-brings-serum-wavetable-synthesizer-to-the-m-vave-fm-1/ ;
  [LC] https://in-thread.sonic-pi.net/t/elementary-cellular-automata/6064 , https://gist.github.com/tomekr/e614656861592bb93e98523ec2ad4e3a
- [NLC] https://modulargrid.net/e/nonlinearcircuits-cellular-automata ; [MTC] http://computer.musicthing.co.uk/programs/19-ca-sequencer/ ;
  [NSQ] https://cdm.link/2023/06/conways-game-of-life-eurorack/ , https://modulargrid.net/e/nervous-squirrel-conway-s-game ;
  [HEM] https://www.github.com/Chysn/O_C-HemisphereSuite/wiki/Conways's-Game-of-Life-(Retired) ;
  [VCV] https://github.com/23volts/23volts-vcv , https://community.vcvrack.com/t/ouroboros-industries-development-thread-looking-for-testers-new-modules-automata-warp/22234?page=3 ,
  https://community.vcvrack.com/t/algoritmarte-cyclicca-cyclic-cellular-automata-simulator/12300 , https://github.com/64MM4-KN1F3/AuntyLangtons-FREE-V2 ,
  https://community.vcvrack.com/t/life-ants-and-brain-just-tossing-an-idea/1194/20 ;
  [SEM] https://library.vcvrack.com/Semiramis/Cellularnoise , https://www.kvraudio.com/product/semiramis-by-sonus-dept ;
  [MG] https://modulargrid.net/e/other-unknown-cellularautomaton ; [ZE] https://github.com/sarweiler/zellen (mirror read: https://github.imc.re/sarweiler/zellen) ;
  [EV] https://newatlas.com/love-hulten-evoboxx/60473/ ; [CU] https://people.ece.cornell.edu/land/courses/ece5760/FinalProjects/f2011/lba36_wl336/lba36_wl336/index.html ;
  [AU] https://www3.cs.stonybrook.edu/~richard/audifly ; [CHK] https://chuck.stanford.edu/chugl/examples/deep/game-of-life.ck (search snippet)

Max / Max for Live:
- Local: `/Applications/Max.app/Contents/Resources/C74/docs/refpages/jit-ref/jit.conway.maxref.xml`, `jit.linden.maxref.xml`;
  `/Applications/Max.app/Contents/Resources/Examples/jitter-examples/other/Wolframatic/` and `…/other/3rd_Party/Cellular.maxpat`.
- [PLG] Pluggo for Live: https://docs.cycling74.com/max5/vignettes/core/live_resources_pluggo.html
- [GOL] https://www.ableton.com/en/instructions/adding-midi-output-to-push-game-of-live/ ; https://www.ableton.com/en/packs/building-max-devices/
- [DOB] https://music.arts.uci.edu/dobrian/maxcookbook/oscillators-controlled-cellular-automata (not opened: TLS error)
- [LC20] Derks, "Algorithms in Motion" (2020-04-28): https://cycling74.com/tutorials/algorithms-less-concepts-max-for-live-device-cellular-automata ;
  device: https://maxforlive.com/library/device.php?id=6167
- [ZB] https://maxforlive.com/library/device.php?id=836 ; [SIL] https://github.com/Taito-Otani/seqIsLife ;
  [CAM] https://www.maxforlive.com/library/device/10138/ca-midi-free ; [IRIS] https://irisdevices.gumroad.com/l/cellularmod
- [CD1] https://synthanatomy.com/2021/02/dillon-bastan-free-m4l-synths-swarmalators-t-cellular-degradation-made-for-sonic-explorers.html ;
  [CD2] https://maxforlive.com/library/device/6997/cellular-degradation , https://isotonikstudios.com/?p=738978
- [ULT] https://cycling74.com/projects/ultomaton ; [CAR] https://lame.buanzo.org/max4live_blog/crafting-visuals-with-conway-audio-reactive-game-of-life-in-ableton-live.html ;
  [C4L] https://cycling74.com/project/chasing-life-on-max ; [AA] https://maxforlive.com/library/device/1064/audio-automata ;
  [GDR] https://lame.buanzo.org/max4live_blog/bringing-cellular-automata-oscillation-to-ableton-live.html , https://www.maxforlive.com/library/device.php?id=10614

Rule families:
- [LL] https://en.wikipedia.org/wiki/Life-like_cellular_automaton ; [MZ] https://conwaylife.njohnston.ca/wiki/OCA:Maze (snippet; conwaylife.com 403) ;
  [GEN] https://golly.sourceforge.io/Help/Algorithms/Generations.html , https://quuxplusone.github.io/blog/2020/06/29/star-wars-ca ;
  [BB] https://en.wikipedia.org/wiki/Brian%27s_Brain ; [CY] https://en.wikipedia.org/wiki/Cyclic_cellular_automaton ;
  [GH] https://en.wikipedia.org/wiki/Greenberg%E2%80%93Hastings_cellular_automaton ; [LTL] https://golly.sourceforge.io/Help/Algorithms/Larger_than_Life.html ;
  [LE] https://arxiv.org/abs/1812.05433 ; [SL] https://arxiv.org/abs/1111.1567 ; [CR] https://en.wikipedia.org/wiki/Critters_(cellular_automaton) ;
  [LA] https://en.wikipedia.org/wiki/Langton%27s_ant ; [SP] https://en.wikipedia.org/wiki/Abelian_sandpile_model ;
  [FF] https://en.wikipedia.org/wiki/Forest-fire_model ; [GS] https://mrob.com/pub/comp/xmorphia/ ; [R30] https://en.wikipedia.org/wiki/Rule_30
