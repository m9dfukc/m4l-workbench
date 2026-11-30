# aliasing — Rungler experiment (face R, branch `rungler`)

**Outcome (2026-11-29): the experiment won.** The user played it (t10: "mir gefällt die rungler variante
super") and decided that it stays as a device of its own, *Aliasing Rungler*. The Rungler now lives in
the shared `gen/aliasing.genexpr` (source key `rg`, Reset with a Sync interval, Change and Divide as mod
targets); the copy `gen/aliasing_r.genexpr`, the reuse of LFO 2's key `l2` and face b described below
are history. What changed after the experiment: [`v0.4-design.md`](v0.4-design.md) (D55–D59). The rest
of this file is the record of the experiment as it was built and tested.

Status at the experiment's end: built; loads and runs in Live 12.4.16 / Max 9.2.1 with a clean console
[measured: testlog 2026-11-29, t10-auto, harness]; played by the user in t10. Markers as in
`CLAUDE.md`; `[hypothesis: scratch]` = a throwaway Python model of the statements, not the device.

**Why.** The user wants the device to carry something of their own beyond the Reaktor original's
architecture: a Rungler (Rob Hordijk, Benjolin) with the write and the read pointer as its clock and
data. Research: [`rungler-modulator-2026-11-29.md`](../../../docs/research/notes/rungler-modulator-2026-11-29.md)
(what a Rungler is, where it overlaps with the existing sources, an offline experiment it proposes).
The user declined the offline experiment (2026-11-29: it has to be judged on the playing device) and
chose an experimental copy that gives up one LFO, so the device does not grow.

**What it is.** `Aliasing R.amxd` = face B with the page *Rungler* in the place of *LFO 2*, on its own
DSP copy `gen/aliasing_r.genexpr` (→ `aliasing_r.gendsp`). It loads next to A and B in one Set. The
released faces and `gen/aliasing.genexpr` are untouched: `bootstrap_shell.py --face b|hybrid` still
writes both shells byte for byte [measured: `cmp` against the committed files, 2026-11-29].

## Decisions (user, 2026-11-29, grilling Q1–Q8)

| # | Decision | From |
|---|---|---|
| G1 | **Per voice an 8-stage shift register**; the bit entering stage 1 is *data XOR stage 8*, always, as in the Benjolin schematic (research note §2.2). One Rungler per voice: the pointers are per voice, and Read Spread gives every voice its own ratio and so its own pattern. A shared Rungler would be a later switch | Q5, "stay with how the Rungler works in the Benjolin" |
| G2 | **Value:** stages 6–8 as a 3-bit number, stage 8 the most significant: 8 levels, −1 … +1, unsmoothed. It is the matrix source in LFO 2's place with all nine targets; Write Pitch and Read Pitch close the Benjolin's loop (the Rungler modulates the pointers that drive it), Band Center and Res Freq are the filter targets. No extra depth controls | Q3 |
| G3 | **Clock:** Write \| Read. One register step per cycle wrap of that pointer; the other pointer is the data | Q4 |
| G4 | **Divide:** ÷1 … ÷4096 in powers of two. In the device's best-known sound the write pointer runs in the kHz range; undivided the Rungler is then noise, not a pattern (research note §3.2) | Q4 |
| G5 | **Change** (bipolar, −100 … +100 %) instead of a Loop switch, built like the Benjolin's Loop Offset: it moves the threshold the data pointer's phase is compared with. 0 = half of each data cycle counts as 1 (the classic Rungler); +100 = never 1, the register recirculates: a loop of 8 steps; −100 = always 1, it recirculates inverted: 16 steps. **No noise source** (the Turing Machine variant was offered as a switch and declined): every value comes from the two pointers | Q6, Q7 |
| G6 | **Reset:** Off \| Note \| Bar sets the register to the voice's start pattern, `(37 + 71·v) mod 256` = 37, 108, 179, 250, 65, and clears the divider. Never an empty register: 0 or 255 would stay constant in the locked loop of 8. With Resync restarting the pointers on the same bar, the whole pattern repeats bar by bar, since nothing is random | Q8 |
| G7 | **Form:** a third shell in `devices/aliasing/` on a git branch, basis face B (LFO 2 has its own page there; this does not anticipate the face decision of t5). LFO 2 is the one given up: four controls for its seven. If the Rungler wins it moves into `gen/aliasing.genexpr`; if not, the branch goes | Q1, Q2, Q3 |
| G8 | Names: page and matrix row "Rungler", a credit line "after Rob Hordijk's Rungler" on the page. Whether a release may carry the name was open (research note §2.4); settled 2026-11-30: the name stays (`v0.4-design.md` D108) | Claude; user 2026-11-30 (D108) |

## How it is built [code]

`gen/aliasing_r.genexpr` is a copy of `gen/aliasing.genexpr`; `diff` shows the Rungler blocks and
nothing else.

- State per voice in `Data rnd`: channel 2 the register as an integer 0 … 255 (stage 1 = bit 0, stage
  8 = bit 7), channel 3 the divider's count (both were LFO 2's random values). `Data ph` channel 3
  (LFO 2's phase) is unused.
- Per sample and voice: the value `floor(reg / 32) / 3.5 − 1` is taken from the register **as the
  previous sample left it** (like the Voice and Neighbour sources), enters the matrix sums as `lv2`,
  the pointers advance, and only then the register steps: `tick` = cycle wrap of the clock pointer,
  every `2^rgdiv`-th tick shifts; `data` = the other pointer's new phase `>= 0.5 + 0.005 · rgchange`.
- Params: `rgclock`, `rgdiv`, `rgchange`, `rgreset` replace `l2mode`, `l2rate`, `l2note`, `l2phase`,
  `l2spread`, `l2shape`, `l2retrig`. The matrix Params keep their names `mx_l2_*` and the strip cells
  `mod_l2_*`, so the page script's source list is unchanged; only the labels say "Rungler".
- The random generator keeps LFO 2's draw in its chain (`sb`) but no longer steps on LFO 2's wraps:
  LFO 1's S&H / Random shapes and the Noise write shape draw the same kind of values at other moments
  than in B. With all Rungler depths at 0 and no random shape in use, R computes what B computes [code;
  not measured].
- Shell: `scripts/bootstrap_shell.py --face r` (`layout_b("r")`), page `rung`; `js/src/pages_model.ts`
  knows face `r`; `scripts/check_shell.py` checks each shell against its face's GenExpr.
- `tools/readme_params.py` leaves `Aliasing R.amxd` out of the README's parameter reference
  (`<!-- params-skip: … -->` in the README's developer part).

### Where it differs from the Benjolin

- **Clock edge:** the phasor's wrap, once per cycle, where the Benjolin shifts on the rising edge of
  oscillator 2's pulse: one step per cycle either way.
- **Data:** a ramp phase against a threshold = a pulse of variable width. In the Benjolin the Loop
  Offset mixes a DC level into the data signal ahead of the XOR [sourced: After Later Audio Benjolin V2
  manual and a builders' forum thread, from search summaries, not read in full]; which end of the
  hardware knob gives which loop was not checked. Here the sides follow the Turing Machine as the user
  remembers it (right = the loop of 8, left = the doubled loop).
- **Exact phasors:** two ideal pointers in a fixed ratio put the data pointer at the same few phases at
  every tick. Then Change acts as a switch, not gradually, and at the init state (write = read on the
  middle voice) that voice sits in an 8-step loop of its start pattern [hypothesis: scratch]. Hordijk
  preferred the analogue circuit's behaviour for this reason (research note §2.1).

## What the model showed [hypothesis: scratch]

One voice, 48 kHz, the statements above in Python, no table and no audio:

- Change +100: period 8; Change −100: period 16, all 8 levels; write = read, Change 0: period 8.
- Write 32.7 Hz as clock, read 262 Hz + 0.3 st, Change 0 … +90: no repetition within 2 s, all 8 levels.
- The same with Rungler > Read Pitch 60 %: still no repetition, all 8 levels (the loop does not lock up).

## Measured in Live (t10-auto, harness, silent takes) [measured: testlog 2026-11-29]

- R loads, the console is clean ("aliasing_pages: v0.3b ready, face r"), 134 parameters match the shell.
- Defaults: R against B 0.40 dB log-spectral distance; B against B (two runs) 0.47 dB. With the depths
  at 0, R is B as far as a long-term spectrum can tell.
- Write Pitch −36 (the write pointer clocks at 32.7 Hz), Rungler > Read Pitch 60 %: 4.52 dB against the
  same setting without the depth (for scale: the shapes study measured 2.7–7.4 dB between Ramp and the
  other write shapes).
- The same with Change +100: the output repeats with the period of 8 clock cycles (autocorrelation of
  a spectral-centroid track +0.58 at 8 steps, +0.54 at 16, −0.2 at 5 and 11); with Change 0 it does not
  (+0.04 at 8).

## Open — the test in Live [open]

1. ~~Does it load, compile and sound?~~ Yes, above.
2. ~~With all Rungler depths at 0: does R sound like B?~~ By spectrum yes, above; by ear with item 3.
3. The user's judgement, the point of the experiment: is the Rungler audible and worth it on Write
   Pitch, Read Pitch, Band Center, Res Freq; with a slow write pointer (Sync mode) and, through Divide,
   in the fast one; does Change behave like the Benjolin's Loop Offset; do Reset + Resync give a
   pattern that repeats by the bar?
4. CPU against B (the Rungler replaces an LFO, so no rise is expected [hypothesis]).
5. Before any merge: the name (G8), the bundled-Max round (9.1.5), a per-voice / shared switch if the
   five patterns together sound too diffuse.
