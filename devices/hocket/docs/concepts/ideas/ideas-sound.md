# Ideas, lens: sound (2026-12-03)

Four ideas for Hocket, two ideas that were dropped, and one recommendation at the end.

**How the numbers were made.** Each idea has a Python sketch in `build/hocket/ideas-sound/<name>.py`. It writes
an 8 second stereo WAV (48 kHz, peak −6 dBFS) and a `.json` with the numbers. Nothing was played or listened to,
so every statement about how something *sounds* is a [hypothesis]. Run one with
`UV_CACHE_DIR=.uv-cache uv run --project tools python build/hocket/ideas-sound/<name>.py`.

**CPU.** `build/hocket/ideas-sound/cpu.c` is a plain C loop of each idea's inner core, 8 voices, run on this
machine. These are [measured] lower bounds. gen~ will be slower; 3 to 5 times is a guess [hypothesis].

**Words used below.**
- *cent*: 1/100 of a semitone. Below about 5 cents nobody hears an error.
- *partial*: one of the pure tones a sound is made of.
- *root*: the base note that all other pitches are counted from.
- *handover*: the moment one voice stops and the next one takes over.

| | Baseline | Carry | Kerf | Tacet |
|---|---|---|---|---|
| In one line | a note is the distance between two voices | a note's energy travels to the mirror voice | one strip of cuts is bar, melody and wave | all play all notes; only one does not cancel |
| What is shared out | one note, between two voices | one portion of energy | one fixed length (16 cells) | silence |
| Pitch error, worst [measured] | 0.0003 cents | 0.006 cents | 0.00001 cents | 0.0005 cents |
| C core, one CPU core [measured] | 0.09 % | 0.17 % | 0.14 % | 0.20 % |
| Works as MIDI sequencer | fully | fully | mostly | only half |

The pitch errors are this small because no pitch is ever computed from sound. Every pitch is a fixed number.

---

## 1. Baseline — a note is the distance between two voices

**The idea.** Voices sit on a ruler, at whole-number positions, for example 0, 4, 9, 12. One voice alone makes no
note (only a faint breath, see below). Two voices together make one note. The note's pitch is the **distance** between them: positions 4 and 9 give
distance 5, so the 5th harmonic of the root. Radio telescopes work like this: two antennas, and the distance
between them is called the *baseline*. (The pun on bass line is welcome.)

The positions are chosen so that **every pair has a different distance** (a *Golomb ruler*). So every pair owns
exactly one note, and no note belongs to one voice. That is a hocket where the sharing cannot be cheated.

**Synthesis.**
```
phi  = wrap(phi + root/sr)                         one phase for everything
a[i] = slide(gate[i], 4 ms, linear)                one gate per voice
X = sum a[i]*cos(2pi*g[i]*phi)    Y = sum a[i]*sin(2pi*g[i]*phi)
A = sum a[i]
I = (X*X + Y*Y) / max(A,1)^2                       0..1, the brightness of a light pattern
y = pow(I, P) * clip(A-1, 0, 1) - mean             P = 1..8 is the "sharpness"; the mean is removed
out = y*env + 0.07*a[i]*sin(2pi*(24+g[i])*phi) panned per voice     "breath": shows who is singing
```
With two voices, `I = cos²(pi*d*phi)`. Raised to the power P it has **exactly P partials** of the note `d*root`.
So P is a brightness control with a hard upper limit, and no filter is needed.

**Why it is stable and in tune.** Everything comes from one phase. Every partial is a whole multiple of the root.
There is no feedback. The note can never exceed 1, because `I` is always between 0 and 1.

**Which pitches.** The distances are harmonics of the root. Ruler `0 4 9 12` gives 3 4 5 8 9 12, over a C root:
G C E C D G, a pentatonic scale. The sketch counted the rulers whose distances are all different and use only the
factors 2, 3 and 5: 80 with four marks (up to 24) and 102 with five marks (up to 60) [measured]. With five marks
there are ten notes. These are pure intervals: a pure third is 14 cents flatter than on a piano. For playing with
tempered instruments, a second mode **Equal** gives each sounding pair its own oscillator, snapped to Live's scale (not in the sketch).

**Rhythm and melody from the same rule.** The score is a list of *entries*: which voice comes in on this step.
Each voice stays until two more have come in. So at every moment two voices sound: the one that is about to
leave and the one that has just come in. **The note is the jump from the old voice to the new one.**
- The same voice twice = distance 0 = a rest. Nobody has to program rests.
- *Hold 3* instead of 2: three voices overlap, so three pairs sound: a chord.
- Every step is an exact handover: one voice enters, one leaves, one stays to carry the link.
- The melody is in no part. A part only says "now me".

**From the bar down to the cycle** [hypothesis, not in the sketch]. The same formula can also run once per bar:
`env *= I(phi_bar)`. A note with distance 5 then also pulses 5 times per bar. The ratio is heard as pitch
and as rhythm.

**The face.** 600 × 169 px. Each row is one step of the pattern. A row shows the real light pattern of the pair that
sounds, over one cycle of the root. The number of stripes **is** the harmonic number. Pure black and white, 1 px edges.
```
 0    4         9      12                       16        20        24     root A1
 |    |         |      |                                                   ruler: drag a mark
 o    o         o      o                                                   filled = sounds now
 +------------------------------------------------------------------------+
 |#####         #########         #########        #########          ####| 1  0 to 4: 4 stripes
 |####       #######       #######        #######       #######       ####| 2  4 to 9: 5 stripes
 |                                                                        | 3  9 to 9: rest (same voice twice)
 |######            ############            ############            ######| 4  9 to 12: 3 stripes
 |##   ###   ###  ###    ##    ##    ##    ###   ###  ####   ##    ###   #| 5  12 to 0: 12 stripes  <- now: inverted
 |#####         #########         #########        #########          ####| 6  0 to 4: 4 stripes
 |... 16 rows, 6 px each = 96 px                                          |
 +------------------------------------------------------------------------+
 voices   1 2 3 3 4 1 2 ... (first voice only opens the pattern)     Hold 2   Sharp 4   Root A1   Equal off
```

**Three gestures.**
1. *Tap voices 1–4* (pads or keys C D E F). No pad has a pitch; only the move from pad to pad has one. Tap the same pad again for a rest.
2. *Drag a mark on the ruler.* All notes that include this voice change together; the others stay. A mark that would make two equal distances is skipped.
3. *Turn Sharp* while playing: from a soft sine to a hard buzz, with all harmonics in tune.

**MIDI version.** For each entry: `note = root + round(12*log2(distance))`, sent on the channel of the **entering** voice.
The note ends when the pair ends. Two synths can also share a note: the older voice sends the note, the new voice
sends the accent. The line hops between synths, and the pitch depends on who sang before. Pitch bend can send the pure tuning.

**CPU and aliasing.** 0.09 % of a core in C [measured]. Highest partial = `P * d * root`; limit P to
`20000 / (d*root)`. Energy outside the wanted harmonics: −136 dB for P = 1, 2, 4 and 6 [measured].

**Measured** (`baseline.json`; ruler 0 4 9 12, roots A1 G1 C2 A1, bar 3 with Hold 3, bar 4 with P = 6):

| What | Value |
|---|---|
| Pitch error, steady pairs | at most 0.00001 cents |
| Pitch error, single notes in the piece | median 0.00002, worst 0.0003 cents |
| One voice alone, without the breath | 4e-16, so silent |
| Raw peak before normalising | 1.00 (bounded by design) |
| Spectral centre per bar: lowest / middle / highest, Hz | 212/512/1320, 210/321/868, 328/596/870, 436/690/942 |

**Worst risk.** Two voices give only a handful of notes, and with P = 1 the note is a plain sine. If the breath is too
quiet, nobody hears *who* sings, and it becomes an ordinary arpeggio. The second risk is the 14 cents between pure and
tempered thirds next to other instruments.

**How new is it?** Golomb rulers are known from antenna layouts
([Wikipedia](https://en.wikipedia.org/wiki/Golomb_ruler)) [sourced]. Difference tones and ring modulation are old. One
search found no synthesizer where two voices' distance is the pitch and where the rests come out of the same rule. That
proves little, so call it "not found yet" [open].

---

## 2. Carry — a note's energy travels through the row of voices

**The idea.** Eight voices stand in a row, tuned to a scale. You strike voice 1. Its energy spreads to the neighbours
and arrives **completely** at voice 8, exactly on a beat you choose. Then it travels back. On the way, the energy is
shared by several voices, so the single note opens into a chord and closes again into a note. The total is always
the same (apart from the fade-out you set): what one voice loses, the others gain. Striking voice 3 sends the energy to voice 6, its mirror image. So the
row answers each note with its mirrored note, on the grid.

**Synthesis.**
```
row of L voices, transfer time T steps:
  coupling between voice k and k+1 (k = 1..L-1):  c[k] = 0.5*sqrt(k*(L-k)) * pi/T
  state b[0..7]; per tick of 60 samples:  b = U*b*damp,  U = exp(A*tick)   A antisymmetric: A[k-1][k] = -c, A[k][k-1] = +c
  strike voice v with force f:  b[v] += f
audio:
  envelope of voice v = |b[v]|  (smoothed 5 ms)          bowed sound
  on each grid step: pluck voice v with velocity b[v]^2  if it is above 0.12
```
`b[v]²` is voice v's *share of the energy*. For one strike the shares add up to 1, times the fade-out. The matrix U only rotates
the state, so the energy can't grow. There is no delay line and no audio feedback.

**Why it is stable and in tune.** Voice v plays its own fixed note. The state only changes loudness. The amplitude
is the absolute value of b, so no pitch can drift. The movement ends exactly on the grid, because U is computed from T.

**Rhythm and melody from the same rule.** A chain of 8 split into 3 + 5 has two rows. Each row bounces at its own
speed (T = its length in 1/16 notes). So the cut positions decide the polyrhythm **and** which notes answer each other.

**The face.** 520 × 169 px. Time runs left to right; each row is a voice; blackness is its energy share (drawn as
thickness, 1 px steps). The picture shows the last two bars scrolling past; the right edge is now.
```
 voice                                                            T 8
  8 | ......-=##=-.....          .-=##=-..         |##  now
  7 | .....-=###=-....  ...      -=###=-.          |#
  6 | ....-=##=-.......          ..-=##=-          |
  5 | ...-=##=-....   a wall --  ============ (drag up or down: splits the row)
  4 | ..-=##=-.....          .-=##=-.              |
  3 | .-=##=-......   .-=##=-..                    |
  2 | -=##=-.......                                |
  1 | ##=-.........                                |
    | strike: click a row     Turn: click "<<"     | Damp   Bow/Pluck   Scale
```

**Three gestures.**
1. *Click a row* to strike that voice. It answers in its mirror voice T steps later.
2. *Drag a wall* between two rows. The row splits into pieces with their own mirror axis and speed. Energy stays where it is.
3. *Press Turn.* Every second voice's sign flips (`b[k] *= (-1)^k`). The movement then runs backwards: everything spread out comes back, like a retrograde of the last bar. With the fade-out on, it comes back quieter.

**MIDI version.** Each step, send a note-on on channel v for every voice with `b[v]² >= 0.12`, velocity = `|b|*127`.
Eight synths can so carry one note together. Strikes come from a keyboard
or from a pattern.

**CPU and aliasing.** 0.17 % of a core in C [measured], with 6 partials per voice. All partials are added sines,
so nothing can alias, if the highest (6 × note) stays below 20 kHz.

**Measured** (`carry.json`, minor pentatonic from D3, T = the row length):

| What | Value |
|---|---|
| Arrival of the energy in the mirror voice | 1.000000 for all 8 start voices |
| Drift of the energy, double precision, 400 bars | 1.1e-10 dB |
| Drift, float32, 4 bars | 0.00009 dB |
| Turn after 11 steps, error of the returned state (no fade-out) | 1e-13 |
| Pitch error per voice, measured on each voice alone | at most 0.0013 (8 s) and 0.0065 cents (per bar) |
| Plucked voices per step, bar 1 (one strike) | 1 2 3 3 4 3 3 2 1 2 2 3 2 1 2 1 |
| Same, bars 3 and 4 (row split 3 + 3 + 2, four strikes) | 2 to 7 |
| Spectral centre per bar, Hz: lowest / middle / highest | 156/263/620, 212/279/511, 203/281/653, 200/250/457 |
| Raw peak before normalising | 5.9 (the output must be scaled down by about 6) |

Found while measuring: a pitch check on the *mix* showed 12 cents error on one voice. It was the neighbour's sidebands,
because that voice was almost silent. The fix was to measure each voice alone; the table uses that.

**Worst risk.** The bloom in the middle is a chord of 4 voices, not a hocket. With several strikes up to 7 voices sound. It must be
focused (higher velocity threshold, or shorter rows of 2 to 3). Also, the plain 8-note row may sound like an up-down arpeggio. Cuts
and Turn are what make it more.

**How new is it?** The couplings are known from physics as *perfect state transfer*
([Christandl et al.](https://arxiv.org/abs/quant-ph/0411020)) [sourced]. One search found only a sonification of
many-body quantum systems ([arXiv 2505.11159](https://arxiv.org/pdf/2505.11159)), not an instrument. Coupled
pendulums and sympathetic strings are the nearest older ideas. The Turn gesture is like a Hahn echo [hypothesis].

---

## 3. Kerf — one strip of cuts is bar, melody and wave

**The idea.** A strip has 16 cells. You cut it into pieces. The pieces' lengths do three jobs at once:
- **bar**: a piece of 3 cells is a note of 3 steps;
- **melody**: a short piece is high, a long piece low. A piece of n cells sounds at 1/n of the highest pitch, like the pipes of a pan flute;
- **wave**: one cycle of the sound has the same cuts; each piece is one lobe, as wide as the piece is long.

The pieces always add up to 16. Make one piece longer and its neighbour gets shorter. So the strip always fills the bar and
the cycle exactly, and the pitch never moves. *Kerf* is the cut a saw makes.

**Synthesis.**
```
f     = TOP / length(i)                       note i, i = piece; TOP is the pitch of a one-cell piece
x     = wrap(f*time) * 16                     position in the cycle, 0..16
piece = the piece that holds x
lobe  = sign(piece) * sin^2(pi*(x - start(piece))/length(piece))     zero and flat at every cut
out   = env * sum over pieces ( (piece == owner ? 2.6 : 1) * lobe, panned per piece )
env   = rise 2 ms * linear fall * zero at the end of the piece
```
In the bar, the owner's lobe is louder than the others in every cycle. Which voice owns the note is therefore heard in the
timbre (an accent that lives inside the waveform), not only in the pitch. A voice muted takes its note out of the bar *and* its
lobe out of every cycle.

**Why it is stable and in tune.** `f` is fixed per note and the cycle has exactly 16 cells. Each note starts at the
zero of the wave and fades to zero at its end. The level at the handovers is −50 dB [measured], so clicks are unlikely.

**Rhythm and pitch from the same rule.** That is the idea: they are the same list of lengths. Changing a cut
changes the rhythm, the melody and the timbre together.

**The face.** 480 × 169 px. The strip is drawn once as the bar (edit here) and once as the
wave (follows). The sounding piece is filled black in both rows.
```
 cell   1   2   3   4   5   6   7   8   9   10  11  12  13  14  15  16
 bar  |     3     | 1 |   2   |   2   | 1 |     3     |   2   |   2   |   drag a line
 note |    D4     |A5 |  A4   |  A4   |A5 |    D4     |  A4   |  A4   |   (Top A5; 880/3 = 293 Hz)
 wave  .-"""""-.       .-"-.           .-.               .-"-.
      /         \     /     \         /   \             /     \          one cycle, same cuts,
                 \   /       \       /     \           /       \         one lobe per voice,
                  "-"         "-._.-"       "-._____.-"         "-._.-    up and down in turn
       voice 1     2     3       4     5        6        7       8
 Swap   Rotate   Cells 16   Top A5                        sounding piece: filled
```

**Three gestures.**
1. *Drag a cut.* Left piece shorter, right piece longer, the total stays 16.
2. *Swap two pieces* (drag one onto another): reorders rhythm, melody, wave.
3. *Rotate the strip:* the bar starts at another cell. The cycle starts at another lobe, so the phase changes but the pitch does not.

**MIDI version.** Channel = piece number. Note = TOP/length rounded to the nearest semitone (or sent with pitch bend).
Length in steps = piece length. Velocity comes from the voice's level. The lobe inside the cycle is not sent, so
the MIDI version loses the timbre part.

**CPU and aliasing.** 0.14 % of a core in C at 4× oversampling with a 64-tap filter [measured]. Short lobes hold
very high partials, and those alias. At 880 Hz the unwanted energy is −35 dB without oversampling and −70 dB with 4×
and a 255-tap filter, as in the sketch [measured]. The 64-tap filter of the C test is cheaper and will be a bit worse.

**Measured** (`kerf.json`, cuts per bar: `4 4 4 4`, `3 3 2 3 3 2`, `3 1 2 2 1 3 2 2`, `2 1 2 4 1 3 1 2`):

| What | Value |
|---|---|
| Pitch error, read on the strongest harmonic | median 0.0000009, worst 0.00001 cents |
| Spectral centre per bar, Hz: lowest / middle / highest | 467/478/890, 878/891/1596, 1032/1861/4624, 679/1826/4847 |
| Level at the cuts, largest of both sides | −49.7 dB |
| Strongest harmonic per note | 2 in bar 1, 3 in bar 2, 4 in bars 3 and 4 |
| Raw peak before normalising | 2.3 |

**Worst risk.** The pitch you hear can be a harmonic, not the root. In bar 1 the strip is symmetric, so only the even
harmonics exist, and the second one is the strongest; the note sounds an octave higher than it is written. In bar 2 the third
harmonic is the strongest. A mix with a plain sine at the written root would fix the pitch, but would make the cuts
less audible. This is the idea's real weakness, and the answer is not yet known.

**How new is it?** GENDYN by Xenakis builds a wave from segments that change duration and amplitude, but the
number of segments is fixed and lengths are free
([SuperCollider Gendy1 help](https://sources.debian.org/src/supercollider/1%3A3.13.0%2Brepack-1/HelpSource/Classes/Gendy1.schelp))
[sourced]. The rhythm-as-waveform link is older (Stockhausen). The "one fixed sum for rhythm, melody and wave" step is the new
part; whether it is audible as one is [hypothesis].

---

## 4. Tacet — everyone always plays; the silence is shared out

**The idea.** Eight voices each play **all** eight notes, all the time. Only one note is heard, because the others
cancel. The sign of each voice (plus or minus) is a fixed pattern over the steps. Added together, all notes except the one
for that step cancel exactly: the silence is made by all voices together. *Tacet* means "is silent" in a score.

The eight notes are the corners of a cube. Moving along an edge of the cube is an interval (A, B or C), and one
letter at a time changes the note. The melody is a walk over the cube's corners, written as a row of the letters A, B and C
(`.` = hold). There are three hands, one for each letter. The note is the corner where all three hands stand. Each hand
toggles its own interval up or down.

**Synthesis.**
```
G(theta) = [[c, s], [s, -c]]        theta = Share, 0..45 deg
R = G ⊗ G ⊗ G                        8x8, orthogonal; theta 0: identity, theta 45: Hadamard signs +-
v[r]  = R[r][corner] * sum over m ( R[r][m] * osc[m] )      one row of matrix, all notes at once
sum over r of v[r] = osc[corner]     exactly, at every Share
pan   = linear, voice r at place x[r]:  L+R = the melody;  L-R = side
```
With theta = 45 degrees, the Side of the mix carries the three neighbours of the current note at −4.9, −10.9 and −16.9 dB
relative to the note (measured below). The Mid (mono sum) has the melody only.

**Why it is stable and in tune.** Each voice is a set of fixed tones. A step is a handover of the melody from one
note to the next, done as a 6 ms cross-fade. There is no feedback.

**Rhythm and melody from the same rule.** Each letter is a hand. Hands with different periods, all notes as a cube: the
melody is the point where the three hands meet, and nobody plays it. The pattern `A B A C A B A C` (the ruler sequence)
means each hand moves on its own level: A on every 2nd step, B on every 4th, C on every 8th. Never two hands at
once, so the hands themselves hocket.

**The face.** 560 × 169 px. The 8 by 8 sign grid (a Hadamard picture) is the hero. Columns are notes, rows are voices;
a filled cell is plus, an empty one is minus. Column of the current note inverted.
```
 notes        D3 F3 G3 A3 D4 F4 G4 A4
 voice 1     | #  #  #  #  #  #  #  #      (all plus: never flips)
 voice 2     | #  .  #  .  #  .  #  .      A-hand
 voice 3     | #  #  .  .  #  #  .  .      B-hand
 voice 4     | #  .  .  #  #  .  .  #      A and B
 voice 5..8  | ... the product of the hands
 letters      A  B  A  C  A  B  A  C       (the score; drag a letter to another step)
 Share  0 ... 45      Spread   Colour      Mono switch
```

**Three gestures.**
1. *Tap a letter* in the score: that hand moves on that step, the note jumps by its interval.
2. *Turn Share* from 0 to 45 degrees: the melody stays the same, the space around it opens.
3. *Mono switch*: the wide chord disappears and one line remains.

**MIDI version.** Only half of it works. Each hand sends a note on its own channel, on the steps it moves. The cancelling cannot
be sent as MIDI. So the MIDI version is a simple "which hand moved" sequencer; the sound idea is lost.

**CPU and aliasing.** 0.20 % of a core in C [measured]. It only adds sines, so there is no aliasing if 4 × note < 20 kHz. The wave
in the sketch has 4 partials.

**Measured** (`tacet.json`):

| What | Value |
|---|---|
| Mono sum minus the wanted note, largest difference (before Colour) | −301 dB, so exact |
| Pitch error | median 0.00008, worst 0.0005 cents |
| Neighbours in the Side, Share 45, hands A / B / C | −10.9 / −16.9 / −4.9 dB |
| Mono sum with Colour 1: 3rd partial of the neighbours against the note's own 3rd partial, hands A / B / C | −10.9 / −16.9 / −4.9 dB |
| Handover | 144 samples (3 ms) after the grid line, in every case (half of a 6 ms fade) |
| Spectral centre per bar, Hz: lowest / middle / highest | 193/290/579, 193/387/579, 193/287/579, 193/344/590 |
| Raw peak before normalising | 1.44 |

Found: Share moves notes in the stereo field but does not touch the mono sum at all. **Colour** was added for that. It
gives each voice a different level for its upper partials, so these no longer cancel fully. Then each note carries
overtones of its three neighbours, in mono too.

**Worst risk.** In mono and on one speaker it is an ordinary melody. The idea only exists in stereo. Colour is the
weak version of an answer. The chord also comes from fixed signs, so it may feel like a steady pad instead of a hocket.

**How new is it?** Walsh functions have been used to build waveforms since the 1970s
([Hutchins paper, PureData forum copy](https://forum.puredata.info/uploads/files/1563565760992-hutchins_paper_2.pdf)) [sourced],
and Hadamard matrices have been used to build rhythms
([Yust](https://sites.bu.edu/jyust/files/2022/09/hadamard.pdf)) [sourced]. The step "the sign decides which note
remains" was not found in one search [open].

---

## Dropped ideas

**Residue.** Steps and partials numbered mod a prime (a voice = a class of numbers). The same pattern in bar and in wave. Dropped:
the steps don't fit a 4/4 bar (17 steps), and there is nothing to play beyond picking the prime. Also, in the
test with p = 13 and 4 voices, two pairs of voices have exactly the same brightness (centre at 3.86, 2.18, 3.86 and 2.18
harmonics) [measured, `residue_killed.py`], so they don't sound different enough. (With p = 17 and 8 voices they are 2.18 to
4.81, which is better, but still nothing to play.)

**Lacuna ("the one that rests is the melody").** Seven voices always play, one rests and is heard as the note
missing. Dropped: the missing voice changes the total level by only 0.6 dB (10·log10(8/7) = 0.58) [calculated], and it
needs a standing chord, which the brief forbids (no drone).

## Recommendation

Build **Baseline** first. Its rule is the purest hocket: no voice has a note of its own, and the pattern's rests come
out of the rule. The face is the sound itself, in black and white at 1 px. The pitch is exact and the CPU is the
lowest. The MIDI version is complete. Carry is the second choice: better picture and gestures, but the chord bloom must
be focused first. Kerf has the strongest "one thing, three levels" idea but its pitch problem is unsolved. Tacet
needs stereo speakers; it is the weakest as an instrument on its own.
