# Hocket prior art, 2026-12-03

Scope: web search (US, standard mode), one to two queries per mechanism. A "free" verdict means
"nothing found in these searches", not proof. Evidence markers: [sourced] = link; [hypothesis] = my judgement;
[open] = not checked. Verdicts: free / partly taken / well known.

## 14. Existing "hocket" instruments (naming and distance; read first)

All found (no VCV Rack, norns, Reaktor, iOS or Bitwig item named "hocket" turned up):

- **Hocket / Hocket II (ricoL), M4L, free.** One device splits the notes of one MIDI track into single-note
  events for up to 8 other channels; modes: forward, backward, random, pendulum, note repeat, analog shift
  register; inspired by the Korg MONO/POLY. [sourced]
  https://maxforlive.com/library/device/6431/hocket , https://www.maxforlive.com/library/device.php?id=6431 ,
  https://ricola.gumroad.com/l/hocket , https://scrapbox.io/ushiwaka/Hocket_%E2%85%A1
- **MachineRoom STP16, Eurorack.** 16-step trigger sequencer; each step has a 3-way switch (A / off / B), so one
  step sounds one of two channels ("hocketing"). Marketed with the word. [sourced]
  https://cdm.link/2024/02/machineroom-sequencer/ , https://cdm.link/tag/hocketing ,
  https://modulargrid.net/e/machineroom-stp16
- **Rhythm Necklace (Meara O'Reilly, Sam Tarakajian), iOS.** Geometric rhythm sequencer by a composer who wrote
  "Hockets for Two Voices"; not shown to be hocket-specific. [sourced, weak]
  https://daily.bandcamp.com/the-merch-table/composer-meara-oreilly-brings-hockets-into-the-future
- Round-robin voice splitters without the name: MIDI Note Splitter, 4 Voice Splitter, PolyMind v2, Pie Plate
  (Analog Dessert). [sourced] https://forum.ableton.com/viewtopic.php?p=1752106 (list in the search result of
  maxforlive.com ids 4849, 4973, 2192)
- Gamelan kotekan in code (interlocking, not called hocket): gamelan-sequencer (PyPI), pipilan (npm). [sourced]
  https://pypi.org/project/gamelan-sequencer/1.1.6/ , https://npmjs.com/package/pipilan

**Verdict: the word "Hocket" is taken in M4L (ricoL, exact name, free, same platform) and loosely in Eurorack.**
What both do NOT do: they only hand notes round to voices (round-robin) or let the user flip a 3-way switch per
step. Neither has a generating structure that makes the interlocking itself (a score with a rule). Naming risk:
a Max for Live device called plain "Hocket" collides with ricoL's; a distinct title or subtitle is advisable.
(The repo folder `devices/hocket/` can stay.) [hypothesis]

## 1. Celtic / mirror-curve knot as a score
Closest: Dave Soldier, generates Celtic knots from oscillations and pairs them with a score; the NIME 2024
paper on knots and computer music (PDF could not be read here, [open]). Many generators draw knots; none found
that make strands voices with over = sound, under = rest, or edit crossings into walls.
https://davesoldier.com/CelticKnotwork.html , https://nime.org/proceedings/2024/nime2024_32.pdf ,
https://arxiv.org/pdf/1106.3784 (mirror curves) [sourced]
**Verdict: free** (knot drawing is well known; the sequencer use found nowhere). Not done by Soldier: crossing
state as rest/sound, interactive wall edit with split/merge of threads.

## 2. Disjoint covering systems / perfect tilings / Vuza canons
Closest: Tom Johnson's perfect rhythmic tilings (Tilework for Piano) and the Haskell library hmt, which searches
perfect tilings; Vuza canons computed in research code (SAT, ILP, modulo-p). No Erdős covering-system link to
music found. No playable instrument found. [sourced]
https://editions75.com/texts/Perfect_Rhythmic_Tilings.pdf , https://hackage.haskell.org/package/hmt-0.20/docs/src/Music.Theory.Tiling.Canon.html ,
https://arxiv.org/pdf/2112.05249 , https://arxiv.org/pdf/1505.06930
**Verdict: partly taken** (the maths and offline search tools exist). hmt does not: be an instrument, play in
real time, split a voice into 2 or 3 on the fly, or show it. The covering-system framing (residue classes with
a split rule) is free.

## 3. Marey / stringline train graph as sequencer
Only visualisation tools found (Marey Graph Generator, jTrainGraph, String Charter 2); one 2008 paper sonifies
the landscape seen from a train, not the timetable. [sourced]
https://courses.isds.tugraz.at/ivis/surveys/ss2025/ivis-ss2025-g3-survey-string-charts.pdf ,
https://www.cp.jku.at/research/papers/Pohle_etal_ACMMM_2008.pdf
**Verdict: free.** Closest work draws the graph only; it has no sound, no single-track conflict as rhythm shift.

## 4. Lozenge tilings / Gelfand-Tsetlin as non-crossing voices
Only mathematics found (random lozenge tilings, interlaced patterns); no music at all. Nearest musical neighbour:
braid groups / topology of voice-leading (voices as strands, crossing-free). [sourced]
https://arxiv.org/pdf/1202.3901 , https://arxiv.org/pdf/1309.0687
**Verdict: free.** The braid-topology paper does not use interlacing arrays or tilings and is not an instrument.

## 5. Siteswap as rhythm / hocket sequencer
Closest: Sophia Renz (Univ. Mainz), siteswap patterns translated to rhythm loops for synth/sampler; a CVUT 2023
juggling simulator with OSC/MIDI output. Juggling Lab generates patterns. [sourced]
https://www.musikwissenschaft.uni-mainz.de/files/2025/05/Poster_RenzSophia.pdf ,
https://dcgi.fel.cvut.cz/wp-content/wpallimport-dist/publications/pdf/publications-2023-leischner-cgit-juggling-paper.pdf ,
https://jugglinglab.org/html/ssgenerator.html
**Verdict: partly taken.** Renz maps throws to a loop; it is not shown as a multi-hand interlocking-voice engine
(hands = voices, throw = note length with exclusion), not a playable device (poster only).

## 6. Occlusion: layered strips with windows, front-most sounds
Nothing found. Layer sequencers exist (NI Sequis, Circular) but layers blend, they do not occlude. [sourced]
https://www.native-instruments.com/ni-tech-manuals/sequis-manual/en/layers
**Verdict: free** (one weak search; [open] for graphics-inspired art pieces).

## 7. Folding paper (crease pattern as folded melody)
Closest: Foldsong (music computed from a fold's crease pattern, mechanism not verified); JooYoun Paek's Zoonori
and Fold Loud (physical folds as switches). [sourced]
https://t.me/s/thefoldsong , https://old.rhizome.org/editorial/2010/jul/30/fold-loud-2007-jooyoun-paek
**Verdict: partly taken** (folding to music exists as concept and sensor art). Not done: layer = voice with
alternating retrograde from the real stack order of a fold.

## 8. Beckett-Gray code
No "Beckett" Gray code in music found. Gray codes exist as modular modules and in chord work: Squinky Labs Gray
code module in VCV (each bit a gate), Chris Korda's BalaGray (balanced Gray codes for chord sequences),
minimal-change morphologies paper. [sourced]
https://patchstorage.com/passing-a-gray-day-away/ , https://victimofleisure.github.io/balagray/granular_harmony_balanced_gray.pdf
**Verdict: partly taken for plain Gray codes; Beckett-Gray (stack/queue rule: longest-present leaves first)
is free.** Existing work does not use the entering/leaving-queue constraint, nor assign it to voices.

## 9. Apportionment / voting / weighted fair queueing; balanced words
No music use of Sainte-Laguë, d'Hondt or fair queueing found. A paper on apportionment sequences links fair
queueing to d'Hondt and Adams sequences (scheduling only). Schillinger permutation techniques exist but are
another thing. [sourced] https://arxiv.org/pdf/2512.20686v2 , https://en.wikipedia.com/wiki/Divisor_method
**Verdict: free** for rhythm allocation. (Balanced words relate to Euclidean rhythms: known, so avoid as core. [hypothesis])

## 10. Frog-chorus anti-phase; gap-filling players
Frog models are biology (Aihara et al., anti-synchronisation of Japanese tree frogs), no music device found.
Gap logic in Eurorack: divkid divskip (inverse output), Metropolix (complementary tracks), Vostok Sigma, MachineRoom
STP16 (A/B exclusive). [sourced]
https://www.nal.ics.es.osaka-u.ac.jp/achievements/annual_report/web2018/paper/i-aihara18rsos-FrogModel.pdf ,
https://www.perfectcircuit.com/m2e/divkid-divskip.html
**Verdict: partly taken for fixed inverse gates; free for a coupled-oscillator "listens and avoids" player.**
Divskip and similar invert one pattern; none make several agents that adapt phase by a rule.

## 11. Sorting networks as voice-exchange score
Only sonified sorting (Ryan Compton videos, Make article) and general sonification guides. No Batcher or
Knuth diagram as score. [sourced]
https://makezine.com/article/technology/computers-mobile/musical-sorting-algorithms
**Verdict: partly taken** for "sorting sounds"; the network as a voice-exchange score is free.

## 12. Spectral hocket; audio-rate hocket / Trautonium
Spectral: Grisey, Partiels (each partial to one instrument; "additive instrumental synthesis"). Trautonium:
Doepfer A-113 / Mixtur-Trautonium: output = master divided by integer 1..24, up to four mixed;
Subharchord. [sourced]
https://en.wikipedia.org/wiki/Partiels , https://doepfer.de/traut/traut_e.htm , https://doepfer.de/a113.htm
**Verdict: spectral hocket well known as a composition technique; the Trautonium divider is well known as
hardware.** Not found anywhere: dealing the cycles of one pulse train out to voices so each voice is f/n and the
sum is the full tone (the relation is mine, [hypothesis]; the dividers in the A-113 are independent, not a
dealing partition that sums back to the source).

## 13. Weaving drafts, knitting, kolam / sona, kotekan
Weaving: draft read as binary matrix, shaft = note (pik-potsdam blog; Woven Symphony; Estonian draft-to-music-box;
Live Loom, ICLC 2020). Kolam/sona: Demaine et al. (maths of sona), slippery chicken uses kolam-rule L-systems.
Kotekan: gamelan-sequencer, pipilan. Knitting cables: nothing found. [sourced]
https://pik-potsdam.de/~pichler/blog/project/patterns , https://zenodo.org/records/3939176/files/paper94-iclc2020-liveloom.pdf ,
https://erikdemaine.org/papers/Sona_JMA/paper.pdf , https://michael-edwards.org/wp/?p=129
**Verdict: weaving draft = well known; kolam partly taken (only as L-system);
kotekan generators partly taken (code libraries); knitting cables free.** The hocket reading (every column
exactly one sounding thread, as in a twill) is not found. [hypothesis]

## Summary table

| # | Mechanism | Verdict |
|---|---|---|
| 1 | Mirror-curve knot score | free |
| 2 | Covering systems / tilings / Vuza | partly taken (maths only, no instrument) |
| 3 | Marey graph | free |
| 4 | Lozenge / Gelfand-Tsetlin | free |
| 5 | Siteswap | partly taken (Renz poster, CVUT sim) |
| 6 | Occlusion | free |
| 7 | Folding | partly taken |
| 8 | Beckett-Gray | free (plain Gray taken) |
| 9 | Apportionment | free |
| 10 | Anti-phase / gap filling | partly taken (fixed inverse) |
| 11 | Sorting networks | partly taken |
| 12 | Spectral / audio-rate hocket | well known (spectral, Trautonium); dealing-out of cycles free |
| 13 | Weaving / kolam / kotekan | weaving well known, rest partly taken |
| 14 | Named "hocket" | taken: Hocket II (M4L), STP16 (Eurorack) |
