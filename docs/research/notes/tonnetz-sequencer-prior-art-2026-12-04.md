# Tonnetz sequencer prior art, 2026-12-04

Scope: what exists that uses a Tonnetz, harmonic table or isomorphic lattice to *sequence* or generate MIDI.
Method: web search (US, standard mode, one to three queries per topic), then the primary page, repo, manual or
paper where it could be fetched. A "free" verdict means "nothing found in these searches", not proof.

Markers: [sourced] = page or paper read, URL given. [snippet] = only a search-result summary seen, page not read.
[derived] = my own maths or reasoning, not from a source. [hypothesis] = judgement. [open] = not checked.

Already settled elsewhere, not repeated here:

- Tonnetz, harmonic table, Wicki-Hayden as layouts, and the idea of a CA on a Tonnetz lattice:
  `docs/research/notes/impulse-excited-resonators-and-raw-bit-audio-2026-12-01.md` (around line 350).
- CA sound prior art, including the first mention of "Cellular Au-Tonnetz":
  `docs/research/notes/cellular-automata-sound-prior-art-2026-12-01.md` (around line 186).
- Round-robin voice splitters and the "hocket" naming:
  `docs/research/notes/hocket-prior-art-2026-12-03.md`.
- Our concept Lasso (closed loop over five families of parallel lines; a crossing moves that family's voice one
  rung): `devices/hocket/docs/concepts/lasso.md`.

## 0. Correction to an earlier note

The CA note says "NIME 2026 mentions a Cellular Au-Tonnetz". More exactly:

- "Cellular Au-Tonnetz: A Unified Audio-Visual MIDI Generator Using Tonnetz, Cellular Automata, and IoT" is a
  **2025 paper** by Tom Didiot-Cook, EvoMUSART 2025, Springer LNCS 15611, pp. 51-65, DOI 10.1007/978-3-031-90167-6_4.
  [sourced] https://api.crossref.org/works/10.1007%2F978-3-031-90167-6_4
- The **NIME 2026** paper "nOdes" only *uses* it. Each orb's orientation picks one of twelve pitch classes; the
  active pitch classes become "the harmonic material of Cellular Au-Tonnetz, an external generative sound-and-light
  system that uses Tonnetz geometry and cellular automata to produce evolving MIDI patterns and synchronised LED
  visualisations". [sourced] https://nime.org/proceedings/2026/nime2026_105.pdf
- The Springer abstract (seen as a search summary) says: Tonnetz approach, CA and embedded electronics; real-time
  sync of sound and light; scales and chord progressions; web control for several units. [snippet]
  https://link.springer.com/chapter/10.1007/978-3-031-90167-6_4
- A later Organised Sound article says audio and LED are parallel projections of the same evolving CA state.
  [snippet] https://www.cambridge.org/core/journals/organised-sound/article/abs/evaluating-media-equality-in-generative-audiovisual-composition-using-modality-constraint-and-replaybased-reveal/459A9F011A047EC0D5889A2F8D0154EE
- **Not read:** the full text (Springer paywall; the fetch was redirected to a login). So what moves on the lattice,
  how time works and whether it outputs chords or voices is [open]. Its keywords on the EvoMUSART index include
  "Tonnetz", "Cellular Automata", "Chordal Embedding". [snippet] https://evomusart-index.dei.uc.pt/keywords/753
  Next step if it matters: get the PDF through a library or ask the author.

## 1. What exists: Tonnetz and harmonic-table tools that sequence or generate

### 1.1 Neo-Riemannian walkers (chord moves on the lattice)

| Item | What moves | Time | Steering | Output |
|---|---|---|---|---|
| **Oedipa** (im9), M4L free v0.1.1, VST3/AU/CLAP v0.1.3 macOS, $19 | The current triad. Each step applies P, L or R | Host steps. A cyclic program of 1-8 cells, each cell = P, L, R, hold or rest. Cell length in bars. Rhythm modes: legato, onbeat, offbeat, syncopated, turing (shift register) | Start chord by clicking a triangle or by playing notes. Program, jitter (random op per step), seed, rate | Chords (close, spread, drop2, optional 7th). An ARP switch plays the notes one at a time. Walk is deterministic for a seed, so scrubbing gives the same output |
| **inboil** Tonnetz generator (platform and author unclear) | The current chord | Each clock tick advances the walk. RATE 1-64 ticks per transform. Rhythm: all, legato, offbeat, onbeat, syncopated | Start triangle, ordered transform list that loops, anchors (reset points). **Drag across triangles to draw a path; the path becomes the transform list** | Chords (close, spread, drop2). Notes go to chosen tracks (merge, replace, fill). Compound ops PL, PR, LR, PLR exist |
| **Noise Engineering Tonnetz Sequent**, Eurorack 8HP, discontinued | The current triad | No clock. Each gate on P, L or R fires the move. Tune, mode (six pairs of triad types), transpose, "group" offset of PLR | Gates, buttons, Home gate | Three separate 1 V/oct CVs: root, third, fifth. One 20 ms gate on any transform. Manual does not say whether the three outputs stay sorted by role after a move |
| **Cherry Audio F_TONNTZ** (Voltage Modular) | A position on a hex grid (axial q, r); the triangle around it is the chord | CLK rising edge = one step. Reset to centre | Engine, bias, tension, probability, inertia, burst, memory of visited nodes; click a node | CV1-3 = root, third, fifth. NOTE output for strum. Gate, accent on harmonic change |
| **Southpole Riemann** and **Sanguine Beleth** (VCV Rack) | Chord from a cursor position on a Tonnetz-like torus | Not read | Per-volt fifth input, transpose, voicing | Chord generator; Beleth is based on Riemann. Riemann is Rack 1 only |
| **VCV forum patch** (April 2026) | Chord | A trigger sequencer fires P, R, L in turn | Reset trigger | Poly chord |
| **ts-tonnetz** (TypeScript, in Topos and Ziffers live coding) | Chords through functions | Live-coding patterns | Code | Chords; 60+ functions, cycles, graphs; pre-alpha |

Sources:

- Oedipa: https://github.com/im9/oedipa , https://im9-site.pages.dev/products/oedipa/ , https://www.maxforlive.com/library/device/15164/oedipa [sourced; the maxforlive page itself returned 403, so it is known from the search summary only]
- inboil: https://inboil-site.pages.dev/docs/scene/generators/tonnetz/ [sourced]
- Tonnetz Sequent: https://noiseengineering.us/manuals/tonnetz-sequent/ , https://noiseengineering.us/products/tonnetz-sequent/ [sourced]. Dated 2015-2016 by https://www.matrixsynth.com/2015/10/tonnetz-sequent-as-modulation-source.html and https://www.matrixsynth.com/2016/12/voltlife-tonnetz-sequent-for-tonal.html [snippet]
- F_TONNTZ: https://store.cherryaudio.com/modules/f-tonntz [sourced]
- Riemann and Beleth: https://community.vcvrack.com/t/first-neo-riemannian-generative-patch/25783 [sourced], https://community.vcvrack.com/t/sanguine-modules-development/24458 [snippet], https://git.kx.studio/VCVRack/Rack/raw/commit/0135b09423032fc74a380a5420b0affcbbf8e94e/vst2_bin/plugins/Southpole/README.md [snippet; says Riemann was inspired by the Tonnetz Sequent]
- ts-tonnetz: https://edelveart.github.io/blog/forging-a-live-coding-tonnetz-library-in-typescript [sourced]

Reading: every one of these moves **one chord** by **discrete operations on a clock**. Time comes from the clock,
not from the lattice geometry. Only Oedipa has a rhythm engine of its own (modes, turing). Only inboil has a
drawn path, and the drawing is turned into a list of ops; the path's shape and length carry no time.

### 1.2 Place-and-play tools (lattice as instrument, with recording)

- **Z_TENNOT_IU** (qwolilowp, browser, LGPL, last push Dec 2020): a touch instrument on a harmonic-table / Euler
  layout. A square plays one note, a "belt" between two squares plays two, the encircled triangle plays three. A
  moving finger makes a "trajectory". Its **sequencer loops the recorded touches and paths** and sends MIDI by
  itself; each step has delay, mute and order. Output is MPE-like: one channel per sounding note (up to three per
  touch). [sourced] https://raw.githubusercontent.com/qwolilowp/Z_TENNOT_IU/master/README.md , listing:
  https://awesome.ecosyste.ms/projects/github.com%2Fqwolilowp%2Fz_tennot_iu
  Time = the recorded play, not the geometry.
- **Tonnetz Pro** (browser DAW built around Euler's Tonnetz): chords played on the lattice are recorded and
  "exploded" into single MIDI notes in a piano roll; arpeggiator; MIDI clock master or slave. No path function.
  [sourced] https://cyberchriz.github.io/musictools/
- **Touch Tonnetz** (iOS): plays chords and shows their P, L, R neighbours; a progression builder was mentioned by a
  third party. No MIDI or path feature confirmed. [snippet] https://apps.apple.com/app/id1176422445
- **TonnetzViz**: receives MIDI and draws it on a Tonnetz. No generation, no MIDI out. [sourced]
  https://github.com/cifkao/tonnetz-viz
- **The Tonnetz Environment** (IRCAM, web, teaching): interactive lattice manipulation; mentions the enumeration of
  Hamiltonian paths and cycles in the Tonnetz as a research problem. [sourced] https://www.scitepress.org/Papers/2021/105326/105326.pdf

### 1.3 Max, bach and CA on a Tonnetz

- **bach.tonnetz** (Max object in the bach library) shows a Tonnetz centred on a pitch, built from two intervals.
  Nodes are selected by mouse or by messages (cents, note names, pitch classes, lattice coordinates). Translations and
  rotations of a selection are possible. Each node can carry a velocity. It supports microtones and just
  intonation. **The paper's own example** is a patch with a **2-D CA (a hexagonal Game of Life) on a Tonnetz, the
  result recorded into a bach.roll**. [sourced] L. Bigo, D. Ghisi, A. Spicher, M. Andreatta, "Spatial
  Transformations in Simplicial Chord Spaces", ICMC|SMC 2014, section 6.2 and Fig. 10:
  https://speech.di.uoa.gr/ICMC-SMC-2014/images/VOL_2/1112.pdf
  So a CA on a Tonnetz that writes MIDI-like notes is **at least from 2014**.
- The same paper models a *piece* as a **trajectory** through a chord complex and applies spatial transformations
  (translation, rotation, reflection) to the trajectory to get a transformed piece. That is analysis-first, not a
  live sequencer. [sourced] same URL, sections 4-5.
- A Cycling '74 forum thread asks for exactly "a dot moves across a Tonnetz; the triangle that contains the dot gives
  the three MIDI notes" for an organ piece, finds bach.tonnetz's logic different, and gets one answer (build it with
  lcd/mgraphics and coll). No finished tool. [sourced] https://cycling74.com/forums/tonnetz-navigation-midi
- **Tonnetz Automata**, a 2014 Wolfram Summer School proposal: map a CA or Turing machine onto a Tonnetz for chords
  and melodies; melody lives in a fibre (circle or line) over the chord space. Future tense, no results. [sourced]
  https://education.wolfram.com/summer-school/alumni/2014/josefsson

### 1.4 Harmonic-table sequencers (hex lattice, not always a Tonnetz walk)

The harmonic table is the Tonnetz as a hex grid, so these count. Three neighbouring cells around a vertex are a
triad.

- **Elysium** (Mac, free, MIDI only): 17 x 12 honeycomb in harmonic-table layout. **Playheads** run in a direction,
  one cell per beat; cell tokens: generate, note, rebound, absorb, split, spin. A note token plays when a playhead
  enters. Single notes; chords come from several playheads. [sourced] https://github.com/MMI/elysium ,
  https://cdm.link/alternative-sequencers-elysium-generative-mac-app-and-the-joy-of-hex/ [snippet]
- **Hexcel** (Reaktor, harmonic table, "launch in a direction and travel"): [snippet] https://www.adsrsounds.com/reaktor-tutorials/hexcel-hex-based-midi-generator-free-download/ ;
  the page itself had no mechanics. **reacTogon** (iPad, Mark Burton; tokens, arpeggio chains on a hex grid)
  inspired Elysium: https://cdm.link/music-on-the-game-grid-interactive-arpeggiators-al-jazari-reactogon/ [sourced, thin]. **Exagord** (open source, PyPortMidi, harmonic-table hexagons): https://github.com/frasten/exagord [snippet]
- **Hex** (Dynamic Tonality, Max standalone): MIDI sequencer on isomorphic layouts including Wicki. [snippet, no URL for the app itself; found through the search list that also holds https://cdm.link/?p=4733]

All of these move **points (agents) over single-note cells**. None is a Tonnetz *chord walk* with voice identity.

### 1.5 Neighbours that are not Tonnetz but share a mechanism

- **Polygonal Sequencer** (M4L): you draw a closed polygon; a playhead runs round it; **each vertex is a note**; in
  multi mode the turn angle at a vertex gives the scale-step interval. Time = position on the perimeter, synced to
  Live. [sourced] https://itp.eliasjarzombek.com/mixd-polygonal-sequencer/
- **Midinous**: points on a grid joined by paths; the distance between points sets the time between events; MIDI
  notes and CC, logic gates. [sourced] https://midi.org/innovation-award/midinous
- **Circular Sequencer** (M4L, Michael Reichmann 2023): agents move along circle, square, triangle, eight or sine
  paths over a variable grid; a tile triggers its note when an agent reaches it. [sourced]
  https://cycling74.com/projects/circular-sequencer
- **Cellular-automaton MIDI sequencers**, e.g. cellseq (Rust, Game of Life): [snippet] https://github.com/huboles/cellseq . Covered further in the CA note.

## 2. Neo-Riemannian walks, CA on a Tonnetz, paths, rhythm

- **PLR as a sequencer:** Oedipa, inboil, Tonnetz Sequent, F_TONNTZ, the VCV patch (all 1.1). The op list is
  the score; the clock is the rhythm.
- **Random walks:** Nguyen and Tsabary propose a parameterised random walk on a space of chords with a learned
  distance; any chord is reachable from any other if the step size is large enough; a composer used plain PLR
  random walks in an opera. [sourced] https://zenodo.org/records/7088389 (PDF read through the Zenodo file link)
  They build a concatenative generator from a corpus, not a lattice sequencer.
- **CA on a Tonnetz:** bach.tonnetz Game of Life (2014), Tonnetz Automata (2014, proposal), Cellular Au-Tonnetz
  (2025). See 0 and 1.3. How the Cellular Au-Tonnetz CA maps cells to chords is [open].
- **Drawn paths:** inboil (drag over triangles gives an op list); Z_TENNOT_IU (recorded finger paths replayed);
  bach.tonnetz and HexaChord (trajectories as analysis objects). None uses a *closed* path or the path's geometry
  as the rhythm.
- **Rhythm from the lattice:** no tool found where the rhythm comes from the lattice itself (edge crossings, path
  length, distance). Searches for "edge crossing", "Euclidean" and "polyrhythm" with Tonnetz returned only the
  clock-driven tools above. The nearest mechanism is Midinous (distance = time) and the Polygonal Sequencer
  (perimeter position = time), neither on a Tonnetz. [snippet] searches; absence is not proof.
- **Hamiltonian cycles of the Tonnetz** appear as a research problem (Cannas and Andreatta 2018, cited in the
  Tonnetz Environment paper). No instrument found that plays one. [sourced as a mention only]

## 3. Voice leading of a Tonnetz walk

Facts:

- Each of P, L, R moves **one** note of a triad: P moves the third by a semitone, L moves the root (major) or the
  fifth (minor) by a semitone, R moves the fifth (major) or the root (minor) by a whole tone. Two triads that share
  two notes are linked this way. [sourced] https://en.wikipedia.org/wiki/Neo-Riemannian_theory
  The Tonnetz Sequent manual lists the same moves. [sourced] https://noiseengineering.us/manuals/tonnetz-sequent/
- On the lattice: two triangles that share an edge share two pitches. [sourced] same Wikipedia page.
- Tymoczko argues the link between PLR and smooth voice leading is only approximate. [sourced, as reported on
  that Wikipedia page]. His orbifold model measures smoothness by voice-leading size, not common tones.
  [snippet] https://physicstoday.aip.org/news/good-music-unfolds-in-small-steps
- Cohn's work gives the cycles: hexatonic cycles from alternating PL, octatonic from PR, Weitzmann regions.
  [snippet] https://arxiv.org/pdf/1805.11087.pdf ; Cohn 1997 "Neo-Riemannian operations, parsimonious trichords":
  https://music.arts.uci.edu/abauer/201_2018/downloads/Cohn_Neo-Riemannian%20Operations97.pdf [not read]

Derived by me, [derived] (hand-checked on C major):

- Alternating P and L closes after **6** triads, P and R after **8**, L and R after **24** (all triads).
- The three edge directions of the triangular lattice are the three ops: crossing the fifth edge = P, the major-third
  edge = R, the minor-third edge = L. So a path through triangles is a PLR word, and the edge it crosses names the
  voice that moves.
- On the *unwrapped* (non-octave-reduced) lattice, each voice sits at a lattice vertex, so a **closed** path brings
  every voice back to its exact starting pitch. On the pitch-class torus the same holds for pitch classes.

How tools make voices:

- The hardware and VCV tools give **three outputs by chord role** (root, third, fifth): Tonnetz Sequent, F_TONNTZ.
  A user can send one output alone to a synth and get a melody; no source describes this, it is my inference.
  [hypothesis] Whether the output of a *moved* voice keeps its role or the voices are re-sorted is not stated in
  either source. [open]
- Oedipa has ARP (chord as block or one note at a time), no per-voice routing found. [sourced, thin]
- Z_TENNOT_IU sends each touched note on its own MIDI channel (MPE-like). [sourced]
- Tonnetz Pro explodes a chord into separate overlapping MIDI notes in the piano roll. [sourced]
- **I found no tool that exploits the "one voice moves per edge" fact as a design principle**: that is, sends the
  three voices to separate MIDI channels or lanes and plays only the voice that moved, so a walk becomes a melody
  of single steps. [snippet] absence, many searches, no hit.

## 4. "A closed loop over a lattice; where the loop crosses a line, a note happens"

- No tool found that does this on any lattice, Tonnetz or not. Searches for "closed loop playhead crosses grid
  lines triggers note" and "draw a curve over a grid, intersections trigger notes" returned only vertex-triggered
  or cell-triggered tools. [snippet]
- Nearest:
  - Polygonal Sequencer: closed drawn shape, but the note happens at **vertices** (corners), not at crossings of
    lines. 1.5.
  - Midinous: paths between points, time = distance. 1.5.
  - Circular Sequencer: agent on a closed path, a note when it enters a **tile**. 1.5.
  - Elysium: playhead enters a **cell**. 1.4.
  - The classic grid sequencers (cell state, step per column) trigger on cells, not on line crossings.
- Our Lasso concept (closed loop, five line families, a crossing moves that family's voice) therefore has no direct
  prior art in what was searched. [hypothesis from absence]
- Lasso's families are free lines. On a Tonnetz the **three line families are fixed by the lattice itself**
  (fifth, major third, minor third edges, 3 above), and a crossing already has a harmonic meaning (P, L or R).
  I found nobody who joins the two. [hypothesis]

## 5. Free ground

What nobody seems to do (from the searches above). Sureness is for "nobody does it", not for "it would sound good".

1. **A closed loop drawn over the real triangular Tonnetz, each edge crossing = one P/L/R flip = one note of the
   voice that moved.** Time comes from the geometry (distance along the loop), not from a clock of ops. Sure:
   about 80 %. Nearest: inboil (drawn path, clock time), Polygonal Sequencer (closed shape, vertices).
2. **The "one voice moves per edge" fact as a routing rule:** three voices to three outputs (channels, lanes, or
   three note streams), and only the moving voice sounds a new note, so a walk reads as three interleaved
   melodies of 1-2 semitone steps. Sure: about 75 %. Nearest: Tonnetz Sequent and F_TONNTZ (three CVs, but they
   output every note on every move); Z_TENNOT_IU (channel per note).
3. **Loop closure as a guarantee:** a closed loop on the lattice returns all three voices exactly to the start
   (the Lasso property, on a Tonnetz, derived in 3). Used as a design rule (a "loop" is musically a cycle, every
   voice returns). Sure: about 70 %. The related fixed cycles (6 hexatonic, 8 octatonic) exist in libraries
   (npm `tonnetz`, https://socket.dev/npm/package/tonnetz [snippet]) but not as drawable loops.
4. **Rhythm from crossing density:** a loop that crosses edges of one family more often gives more of that voice.
   Rhythm per voice from geometry. Sure: about 70 %. Nearest: Midinous (distance = time).
5. **Several loops or agents on one Tonnetz as a polyphonic texture** (two or three walkers, each owning a voice or
   a family). Elysium has several playheads, but on single-note cells, not on triangles. Sure: about 60 %.
6. **A loop that can be deformed while it plays** (drag the loop and the chord region changes; "place is harmony,
   shape is rhythm"). Sure: about 65 %. Nothing found with a live-editable path on a lattice.
7. **A Tonnetz walk with real voice identity in MIDI** (MPE-like per-voice channels, per-voice slide or glide on
   the semitone move). Z_TENNOT_IU is the only one with a channel per note. Sure: about 55 %, the "glide on the
   moving voice" part is [hypothesis].
8. **Edge-flip rhythms by Euclid-style rules** (rhythm of ops = rhythm of voices). No hit in the Tonnetz searches.
   Sure: about 50 %; Euclid rhythms are common in other sequencers, so the combination is likely tried
   somewhere unsearched.
9. **The Cellular Au-Tonnetz overlap:** the CA direction is not free (bach.tonnetz 2014, Cellular Au-Tonnetz 2025).
   If we want a CA on the lattice, we must read that paper first. Sure that it is *taken*: 90 %.

Not free (so skip as a selling point): PLR step sequencers with a cyclic op list (Oedipa, Tonnetz Sequent,
F_TONNTZ, inboil, VCV patches); a drawn path that becomes an op list (inboil); a Game of Life on a Tonnetz
(bach.tonnetz); a recorded-path looper on a harmonic table (Z_TENNOT_IU); agents on a harmonic-table hex grid
(Elysium).

## 6. Not found or not read

- No Pure Data, norns, SuperCollider or Strudel Tonnetz sequencer turned up. [snippet]
- No Ableton Push or Launchpad Tonnetz layout was checked. [open]
- Full text of Cellular Au-Tonnetz (see 0), Touch Tonnetz's manual, Hexcel's manual, Riemann's current code, the
  maxforlive.com Oedipa page (403) were not read.
- Search was US-only and standard mode; small hobby tools on itch.io, GitHub or forums can be missed. A GitHub
  topic page exists: https://www.github.com/topics/tonnetz [snippet, not walked].
