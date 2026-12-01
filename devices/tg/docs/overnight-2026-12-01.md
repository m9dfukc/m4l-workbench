# tg — overnight run 2026-11-30 → 2026-12-01 (autonomous)

The user was away; Claude worked through the plan of the handoff
`docs/handoffs/2026-11-30-tg-overnight-autonomous.md` (local) on the branch `tg-overnight` without
asking questions. Every decision that would normally have been asked is in "Decisions" with its reason
and how to undo it. Evidence markers as in `AGENTS.md`.

## Morning summary

**State:** `tg A` is a complete instrument on the branch `tg-overnight` (not merged, not pushed, no
tags): engine with per-voice sync, MIDI triggers, the X/Y macro and the reverb, the face of `gui.md`
as a generated shell, README and CHANGELOG. It passes the offline chain, the host test (105 checks),
a smoke test in standalone Max and five rounds in Live through the test harness. **Nobody has heard
it.** Three experimental variants lie beside it. Everything below is [measured] only where the Tests
table gives a log.

**Before any sound: a limiter after the device and the monitor turned down.** The network is
chaotic, the default state starts with a near-full-scale swing, and D is an effect with feedback.

**What to load first** (folder `devices/tg/`, already a Place in Live's browser):

1. **`tg A.amxd`** on a MIDI track. It runs at once (Run is on). Draw in the bars (tab FM / Freq /
   Amp / Band), drag in the scope (the X/Y macro), turn Damping. Set a few voices to note values and
   start Live's transport; set one to "Man" and play its note (C … G = voices 1 … 8, A = all).
2. **`tg B.amxd`** ("Step"): press play. An eight-part pattern on the C overtone series; turn Step
   down to melt it back into A.
3. **`tg C.amxd`** ("Chord"): hold C2, add E2, G2, B2, release C2, roll the chord downwards.
4. **`tg D.amxd`** ("Guest", an audio effect): on a drum loop, turn Listen from 35 % to 100 %.

**What works** (logs in "Tests"):

- A, B, C and D load in Live 12 on its **bundled Max 9.1.5** with a clean console; Live's parameter
  lists match the devices; silent takes are healthy.
- Synced voices sit on Live's grid (a 1/4 voice restarts one sample after each beat, also in 6/8 and
  3/2); a MIDI note restarts a voice on Man about 3 ms after the note; the Sync menus flash.
- The face draws as designed at 1× in the light theme; both displays follow the engine.
- The reverb's tail is bounded at every setting; with Mix 0 and Boost off the engine equals the
  earlier v0.1 renders sample for sample.
- Each variant has a neutral setting that equals A bit for bit, so what you hear beyond that is the
  idea.

**What is untested or open:**

- **The sound of everything**, and with it the decisions Q1–Q4 below (sync reset, Boost, default
  Output, the reverb's shelf shape). No A/B against Reaktor was possible (its audio stayed off).
- Mouse gestures in Live: drawing bars, the X/Y drag, undo after a bar edit (check 13). The harness
  could not click (a dialog would have needed an answer).
- The dark theme and the NET view in Live (check 17, half), Push (check 19), count-in and loop
  jumps (check 18), frozen copies of A and the variants in one Set (check 21).
- **CPU:** the displays add about 9 points of a core to Live's process (down from 23), and the
  device adds about 30 points even out of view while Live's meter shows 5 %: whether that is the
  Max host itself is not measured (an empty Max Instrument as the baseline).
- C: Live lit only one of four nodes at first when playback started inside a held chord; the
  device itself takes four simultaneous notes. C's notes arrive 1.3–6.7 ms after their position
  (the allocator runs in the low-priority thread).
- **Live used its bundled Max 9.1.5**, not the standalone Max that `AGENTS.md` names for
  development (Q5). Nothing was changed.

**Where the decisions are:** N1–N15 below (each with how to undo it), the builders' own in
`variant-b.md` / `variant-c.md` / `variant-d.md`, the reverb's RV1–RV18 in `reverb.md` §10, sync in
`port-decisions.md` §9. Two development switches for the A/B sit in the patching view of `tg A.amxd`:
`boost 0 / 1` and `xsyncfm 0 / 1 / 2`.

**What was driven on this machine:** Reaktor (read-only, audio off, nothing saved; 49 local
screenshots), standalone Max (exports, smoke and profile runs with the NonRealTime driver, each quit
by itself; one stuck instance of a smoke run was ended by its test agent), Live (five harness
sittings on the harness's empty Set between 01:03 and 01:53, quit through the harness each time;
`devices/tg` was added to Live's Places by the harness's installer; device captures without clicks,
no audio played). Gemini: three consults (reverb cross-check and direction in one, sync direction);
the final image check was not run (Claude judged the Live captures; one call saved).

**Not done:** merge into `main`, push, a release, a freeze (none was asked for).

## Decisions

| # | Question | Options | Choice | Reason | Undo |
|---|---|---|---|---|---|
| N1 | Device file and runtime names | `tg.amxd` (TODO) · `tg A.amxd` (handoff, the user's B/C/D naming) | **`tg A.amxd`**; runtime files `tg.gendsp`, `tg_*.js`; variants `tg B.amxd` + `tgb.gendsp`, `tgb_*.js` and so on | the user named the variants "tg b / c / d, a is the device designed here" | rename the `.amxd`; nothing is released, Long Names are unaffected |
| N2 | The engine's parameter contract (so DSP and shell can be built in parallel) | let each agent pick · fix names up front | **Fixed up front**, table below; the tempo/transport inlets are defined by the engine work in `docs/engine-interface.md` | the shell generator and the displays need the names before the engine is finished | rename in `gen/tg.genexpr` and `scripts/bootstrap_shell.py` together |
| N3 | Order and parallel work | strictly serial · parallel where files differ | **Parallel:** Reaktor research (owns Reaktor), engine additions (own `gen/`, own standalone Max), displays and painters (own `js/src/`); then reverb DSP, shell generator, tests, variants. The lead commits; subagents never commit | the mandate asks for delegation and parallel work; the three first jobs touch different files | — |
| N4 | Loop tick minute | `*/30` · off the half hours | `7,37 * * * *` (still every 30 min) | the scheduler asks to stay off :00/:30 | — |
| N5 | Reverb port direction (`reverb.md`, "Port decisions"; topology corrected by N12) | copy the structure 1:1 incl. the 1e-4 constant · structure-matched with safety changes | **Structure-matched:** two mono loops (3 modulated allpasses → wet tap → loop delay → gain → cut shelves), the original's formulas for delay times, diffusion, decay and Daub; **not** taken over: the 1e-4 DC constant (it builds a DC offset in the loop); added: loop gain below 1, a soft clip in the feedback, diffusion ≤ 0.75 | no renders possible tonight (Reaktor's audio stays off); the additions only act where the original could run away | `gen/tg_reverb.genexpr` |
| N6 | Gemini's divergences on the reverb (session `b1f820aa`) | — | **Taken over:** shelves as cascaded first-order cut shelves that never exceed unity (Claude had proposed a band split, which can ripple above 0 dB inside the loop); the reverb's smoothers as 100 ms linear ramps; allpass form with the read before the write; Slow Random as held noise through a one-pole. **To verify from the dump** (the DSP agent does it): Gemini reads the Hi Shelf corners as L = 5274 Hz, R = 2093 Hz, the opposite of `reverb.md` §5. **Treated as [hypothesis]:** "GenExpr forbids `Delay`/`History` in functions, no nested `require` on 9.1.5" (settled by gen-pitfalls and gencheck). Gemini confirmed claims 1–3 and 5–7 of the cross-check (topology, delay formula and k order, decay, Daub, Mix, Boost, the X/Y corner-to-Mult wiring) | `counterparts.md`: weigh, verify | — |
| N7 | Boost (the original's two fixed +9 dB shelves before the reverb; G9 left it to an A/B) | drop · always on · switchable | gen~ Param **`boost`, default 1 (as the original)**, not on the face and not a Live parameter | the reverb is taken over as "part of the sound" and Boost shapes what goes into it; a normaliser follows, so the level stays; the A/B needs ears | set the default to 0 in `gen/tg.genexpr` |
| N8 | What a sync pulse resets. In the original a pulse resets only the slow oscillator, which is heard at or below 1 Hz FM; above that (a 1/4 note at 120 BPM is already about 2 Hz) pulses, Trig and MIDI triggers are inaudible | as the original · only Trig / MIDI pulses also reset the fast oscillator · every pulse resets both | **`xsyncfm` three-way (0 original, 1 Trig/MIDI only, 2 all), default 2:** every pulse resets the voice's oscillator in both ranges, so synced voices phase-lock to Live's grid and Trig / MIDI notes are heard at any FM setting. **Gemini diverges** (session `c41b9c16`): it would default to 1 and soften the reset with a ~2 ms crossfade, because fast grid pulses on an audio-rate voice turn into buzz and each click makes the peak normaliser duck the voice. Taken over: the three-way switch. Not taken over for now: the softened reset (cannot be judged without ears; the hard reset and the ducking may well be the interesting part) | the face gives Trig, MIDI notes and the sync flash a prominent place (G6, G7); with the original's behaviour they do nothing audible for most settings; 1/4, 1/8, 1/16 at usual tempi lie between 1 and 20 Hz, where a grid lock is what a Live user expects. To judge by ear | `xsyncfm` default in `gen/tg.genexpr` (Param, not on the face) |
| N9 | Engine decisions taken by the engine work (`port-decisions.md` §9) | — | transport stopped = no pulses, synced voices keep their tempo-derived FM value; the two sync choices whose pulse rate did not fit their label in the original (1/32T, 1/32) follow the label; X/Y factor `1 + (d_centre − d_k)` (exactly 1 at the centre, 5e-6 from the original's `1.5 − d_k`), ramped 100 ms; scope ring every 16 samples at 48 kHz; `tgstate` frames 45–47 = scope interval, tempo, playing | host-tested; the transport behaviour of the original while stopped is not measured | `port-decisions.md` §9 |
| N10 | Which three variants | the ideas agent proposed eight (`variants-ideas.md`) | **B = Step** (each voice samples its modulators on its own note value: an eight-part pattern in a scale on Live's grid), **C = Chord** (MIDI notes switch the eight nodes on: the chord is the FM patch), **D = Guest** (audio effect: the track's audio takes the other half of the table). Fallbacks: Orbit, Memory | they differ most in *use* (pattern machine, keyboard instrument, effect) and each has a neutral setting that null-tests against A | delete the variant's files |
| N11 | Variant file names and where builders work | `tgb_*` and one worktree each (handoff) · `tg_b_*` in the main tree | **`tg_b_*` / `tg_c_*` / `tg_d_*`, main tree, disjoint files** | `tools/js-build.mjs` builds only `tg_*` entries; a worktree lacks the untracked toolchain (`node_modules`, exports, caches), and standalone Max has to be used one at a time anyway | — |
| N12 | The reverb's topology and how its library reaches Max | — | **One cross-coupled loop (a figure of eight), not two mono loops:** the reverb agent found in the dump that L's feedback goes through the 2093 Hz damper into R's input sum and R's through the 5274 Hz damper into L's (this settles the L/R shelf question of N6: Gemini and the first reading were each half right). Entries N5 and the 00:14 / 00:16 log lines still describe the first reading. **Library delivery:** the `.genexpr → .gendsp` step inlines `require`d libraries from `gen/lib/`, so the device stays one self-contained `.gendsp` | whether a frozen device carries a `require`d `.genexpr` is unknown; nested `require` fails on 9.1.x | flat copy of the library next to the `.gendsp` |
| N13 | Reverb defaults | — | Size 12, Decay 36, Mod 0.5, Mix 30 %, Lo Cut 0, Hi Cut 6 (`reverb.md` §10) | no snapshot values in the dumps; the modelled decay is about 2.6 × the RT formula (2.5 s at Decay 36) | the `REVERB` table in `scripts/bootstrap_shell.py` and the Param defaults |
| N14 | The default state touched the safety clip (found by the smoke test). Cause: the eight identical default voices swing from one polarity to the other after 0.34 s, and the DC blocker after the saturator can double such a swing | leave it to the safety clip · lower the default Output · an output ceiling | **Output ceiling after the gain:** identity below ±0.96, a knee that stays below ±1 above (`port-decisions.md` §3.9); default Output stays at the face's −6 dB | the safety clip is a last resort, not part of the sound; the regression renders stay sample-identical below the knee. The start swing itself remains as a rounded near-full-scale transient: whether the default Output should be −12 dB is a listening decision | remove `oceil` in `gen/tg.genexpr` |
| N15 | Reverb feedback limiter threshold | 4096 (phase 1) · 2^20 | **2^20** | the engine drives the loop to about 534 within 4 s (the level before the normaliser is large by design); a drone at Decay 120 would have reached 4096 in normal use, and the limiter must not colour that | the constant in `gen/lib/tg_reverb.genexpr` |

### N2 — engine contract (gen~ `Param` names; the shell sends `<name> <value>`)

| Face (`gui.md` §3) | gen~ Param | Range, default |
|---|---|---|
| k FM · k Freq Read · k Amp Read · k Band | `fm1..8` · `fr1..8` · `ar1..8` · `bd1..8` | 0 … 1, 0.5 (as built) |
| k Level | `lvl1..8` | 0 … 1, 1 (as built) |
| k Sync | `sync1..8` | integer 0 … 15 in the face's order (0 = 1/32T … 13 = 4/1, 14 = Off, 15 = Man), default 14 |
| Macro X, Macro Y | `macx`, `macy` | 0 … 0.7, 0.35355 (replace `mult1..4`) |
| FM Curve, Read Curve | `power`, `alt` | 0 … 1, 0.504 (as built) |
| Sync Length | `synclen` | integer 0 … 6 (×8 ×4 ×2 ×1 ×½ ×¼ ×⅛), default 3 |
| Sync Phase | `syncphase` | −1 … 1, 0 |
| Trig, MIDI pitch classes | `trg1..8` | a counter per voice: any change of the value fires that voice's sync pulse if the voice is on Man; the shell bumps one counter for C … G and all eight for A and Trig |
| Damping, Output, Run, DC Block | `damping`, `outdb`, `on`, `dcblock` | as built |
| Reverb Size, Decay, Mod, Mix, Lo Cut, Hi Cut | `rvsize`, `rvdecay`, `rvmod`, `rvmix`, `rvlocut`, `rvhicut` | the original's panel ranges until the reverb port fixes them (`reverb.md`) |
| (not on the face) | `xorder`, `xfclip` | as built |
| Display buffers | gen~ `Buffer tgstate`, `Buffer tgscope`, bound by the shell to `---tgstate`, `---tgscope` | layout in `gui.md` §4 |

## Stage log

Newest last. A wake-up reads this first. Times from the system clock and the commit times.

| When (CET) | Stage | What | Result | Commit |
|---|---|---|---|---|
| 11-30 23:58 | 0 Setup | branch `tg-overnight` from `main` `3dfb552`; this document; loop job every 30 min | done | (with stage 1) |
| 12-01 00:00 | 1 + 2b–d + 3a started | three background subagents: **R** Reaktor research (X/Y law first, then the reverb → `docs/reverb.md`, `signal-flow.md` §5), **E** engine additions (sync, MIDI trig, X/Y, display buffers → `gen/tg.genexpr`, `docs/engine-interface.md`, host test; owns standalone Max), **S1** displays and painters (`js/src/`, preview) | running | |
| 12-01 00:12 | 3b started | tick 1: R, E, S1 still running (X/Y law already in `signal-flow.md` §5, `engine-interface.md` written, `reverb.md` growing); started **S2** shell generator (`scripts/bootstrap_shell.py`, `check_shell.py`, `tg A.amxd`; does not start Max) | running | |
| 12-01 00:14 | 1 research done | **R finished:** Reaktor was open with TG-1S, audio off ("Off 48000"); navigation and reading only, nothing saved, no panel control touched, no incidents; 49 screenshots in `tools/local/out/tg/captures-reverb/` (local). X/Y law in `signal-flow.md` §5 (`Mult_k = 1.5 − d_k`, corner distance with c = 0.7071; the IC scaling onto 0.5 … 1.5 is [hypothesis]); `reverb.md` new (two mono loops: 3 allpass diffusers → wet tap → loop delay → gain → shelves; pitch-scaled Size/Decay; Daub LFOs; Boost shelves); `inventory.md` corrected (types 261, 340, 342, 418, 453). Started the **Gemini consult** (Mode 5 on `reverb.md` and the X/Y law, Mode 1 on the reverb port direction, one call) | Gemini running; E, S1, S2 running | |
| 12-01 00:16 | 1 Gemini consult done | Mode 5: six of seven claims confirmed, one contradicted (Hi Shelf corners L/R swapped in `reverb.md` §5, to verify); Mode 1: divergences in N6. Started **V** reverb DSP agent, phase 1 (library `gen/tg_reverb.genexpr`, standalone wrapper, numpy reference, port decisions in `reverb.md`); phase 2 (integration into `tg.genexpr`, host test) waits for E | V phase 1, E, S1, S2 running | |
| 12-01 00:17 | 3a displays done | **S1 finished:** `js/src/` (2 displays, 5 painters, pure models), 27 Node tests pass, Pillow preview in `build/tg/preview/` (looked at `tg-dark@2x.png`: matches the approved mock-up), `docs/shell-interface.md`; root `package.json` got `build:tg` / `test:tg` / `typecheck:tg`. Deviations from `gui.md` in "Open questions" (S1–S5). Nothing run in Max yet | done [code] | `cb6107e` (research), `131b88b` (displays) |
| 12-01 00:19 | 2b–d engine done | **E finished:** sync (4 inlets: `plugphasor~`, and `plugsync~` beats / playing / samples per beat through `sig~`), Man + `trg1..8`, Macro X/Y, `tgstate` / `tgscope`; gencheck 9.1.5 + 9.2.0 clean, C++ export, host test 84 checks pass; `tools/check.sh tg` OK (lead, 00:18). Decisions N8, N9. Max quit, workspace restored. Started the Gemini Mode 1 consult owed on `port-decisions.md` §9 (sync) | done [measured: host] | (next commit) |
| 12-01 00:21 | 2 sync consult | **Gemini Mode 1 on the sync direction:** confirms the reading of the original (pulses reach only the slow oscillator; Sync Length scales only the tempo-derived FM value); **contradicts one point:** Sync Phase is wired to the oscillator's reset phase, not to the pulse timing; names three timing traps (negative beats, time-signature denominators, stale beat values). Engine agent **E resumed** for: three-way `xsyncfm` (N8), Sync Phase as reset phase after checking the dump, the guards. Ideas agent for B/C/D started early (reads documents only) | E round 2, V phase 1, S2, ideas running | `dc941cd` (engine) |
| 12-01 00:23 | 3b shell done | **S2 finished:** `scripts/bootstrap_shell.py`, `scripts/check_shell.py`, generated `tg A.amxd` (224 boxes, 393 cords, 68 parameters, 8 Push banks, both displays wired per `shell-interface.md`, tempo/transport per `engine-interface.md`), `docs/shell.md` (what only a load can show); offline chain passes (`--no-write`). Gaps filled by S2 in "Open questions" (S6–S9). Started **T** smoke-test agent, phase 1 (writes `test/smoke/`, does not start Max) | done [code] | `f1377cd` |
| 12-01 00:24 | 2 engine round 2 done | **E finished round 2:** `xsyncfm` three-way, default 2; Sync Phase confirmed as the reset phase (dump line 642; the engine already did this, documents clarified); guards: beats counted from the ramp's wraps while the beat value stands still, negative positions on the same grid; consult recorded in `port-decisions.md` §9.6. Export fresh, host test 91 checks pass, `tools/check.sh tg` OK. Open for Live: time signatures with a denominator other than 4, `plugphasor~` during a count-in | done [measured: host] | (this commit) |
| 12-01 00:32 | 5 ideas, 4 smoke | **Ideas agent finished** (`variants-ideas.md`, 8 ideas, builder briefs; picks in N10, `68b2de0`). **T phase 1 finished** (`test/smoke/`: test patch from the saved `tg A.amxd`, probe script, checker, runner); **T phase 2 started** (runs standalone Max; owns it until it reports). V phase 1 still running | T phase 2, V phase 1 running | |
| 12-01 00:42 | tick 2 | T phase 2 (smoke run in standalone Max) and V phase 1 (reverb library, numpy reference) still running; nothing to route | running | |
| 12-01 00:44 | 2a reverb phase 1 done | **V finished phase 1:** `gen/lib/tg_reverb.genexpr` (branch-free, `Data` rings, no `History`/`Delay` in functions), numpy reference and a line-by-line cross-check (0 difference in 5 scenarios), all 32 parameter corners finite at 44.1 / 48 / 96 kHz, tails fall everywhere, port decisions RV1–RV18 in `reverb.md` §10; topology corrected (N12). **V phase 2 started:** integration into `tg.genexpr`, inlining in the `.gendsp` step, host test; shares standalone Max with T (each checks that no Max runs) | V phase 2, T phase 2 running | |
| 12-01 00:54 | 4 smoke test done | **T finished:** `test/smoke/run_smoke.sh` runs `tg A.amxd`'s patcher in standalone Max (NonRealTime, no sound) in about 20 s and passes every item twice in a row; no shell bug found. One engine finding: the default state touches the safety clip (33 samples at ±1 in 5 s at Output −6 dB), routed to V. Max quit, driver Core Audio, workspace restored | done [measured: smoke] | (this commit) |
| 12-01 01:00 | 2a reverb done | **V finished phase 2:** reverb in the engine (`require("tg_reverb")`, six Params + `boost`, `Data` ring 12.8 MB), `tools/gen_inline.py` + `tools/check.sh` inline `gen/lib/` libraries into the `.gendsp` (`aliasing.gendsp` byte-identical), output ceiling (N14); export on Max 9.2.1, host test 105 checks pass; `tools/check.sh tg` and `aliasing` OK (lead, 01:00). S2 round 2 done (`38c076c`: reverb defaults and units, `boost` / `xsyncfm` switches in the patching view) | done [measured: host] | (this commit) |
| 12-01 01:03 | 4 Live + 5 variants started | five background agents: **H** Live harness for `tg A` (re-runs the smoke test first; holds the Max/Live lock `build/max.lock` during its Live sitting), **B / C / D** variant builders (Step, Chord, Guest; own files `*_b*` / `*_c*` / `*_d*`, exports and smoke runs with the lock), **Doc** README + CHANGELOG + README images. If a wake-up finds none of them running and no result logged, restart the missing one from its brief in the handoff §5 and `variants-ideas.md` §10 | running | `ebb7870` (reverb in the engine) |
| 12-01 01:16 | 4 Live test of A done | **H finished** (`docs/live-test-2026-12-01.md`): smoke re-run OK (default render peak 0.949, 0 clipped samples); Live harness 01:03–01:13, ten loads on the empty Set, **Live ran its bundled Max 9.1.5** (so this was also the first load on stock Live's Max): console clean for tg, 65 / 65 visible parameters match, ten silent takes healthy, synced voices on the grid, check 14 shown, 6/8 and 3/2 behave like 4/4. Findings routed: displays cost about 23 % of a core (S1 round 2), Size/Decay decimals and a black frame around the voices display (S2 round 3). Live quit through the harness, lock released. Harness uses: device captures without clicks (logged in the live-test file); no clicks | done [measured: Live] | (this commit) |
| 12-01 01:23 | 4 fixes after the Live test | S2 round 3 (`a3e14ff`: Size/Decay without decimals, `border 0` on the `v8ui` boxes) and S1 round 2 (`cd908cb`: displays redraw only on change, 20 fps, batched fills, 47 Node tests) committed. **H resumed** for a short Live re-check of A (CPU before/after, captures). **D finished its first pass** (engine, displays, effect shell, host test 35 checks, null test against A bit-identical, smoke run in Max clean; not committed yet) and was resumed to port the display changes; B and C still building and told to port the same | H round 2, B, C, D running | |
| 12-01 01:26 | 4 Live re-check done | **H round 2** (01:23–01:26, HEAD `cd908cb`, bundled Max 9.1.5): console clean, 65 / 65 parameters, regression take as round 1; Size / Decay read "12" / "36", the frame around the voices display is gone; **display cost about 18 points of a core instead of about 23** (Live process, tg in view; idle with Run off) — less than hoped: with Run on the network always moves, so both displays repaint at 20 fps. A third display round (profile each display's paint time in standalone Max, then cut) is queued after the variants. Dark theme stays [open] (no clicks). Live quit, lock released | done [measured: Live] | (this commit) |
| 12-01 01:27 | 5 variants B and D built | **B "Step"** (`ff2b17e`): `gen/tg_b.genexpr`, `tg B.amxd`, host test 91 / 91, null test against A exact in 18 scenarios, smoke run in Max clean. **D "Guest"** (`c55d9fb`): `gen/tg_d.genexpr`, own displays, Audio Effect shell `tg D.amxd`, host test 35 checks, null test exact in 6 pairs, smoke run clean. Both carry the shell round 3 and display round 2 changes. `tools/check.sh --no-write tg` OK (lead, 01:27). Previews looked at (`build/tg/preview-b/`, `preview-d/`). Neither loaded in Live yet. **C "Chord" still building** | C running | `ff2b17e`, `c55d9fb` |
| 12-01 01:33 | 5 Live loads of B and D done | **H round 3** (01:28–01:31, HEAD `590c441`, bundled Max 9.1.5): B and D load with a clean console, parameters match, faces right; B's take changes on the grid (spectral flux after the step times 2.7 × the flux between them, A about 1.0); D loads as an Audio Effect, silence in gives exact silence, with tg A in front as a silent source the output follows Listen; A + B and A + D in one Set give no collision message. Tool gap: `check-instrument.mjs` has no source option for effects (root TODO). Live quit, lock released | done [measured: Live] | (this commit) |
| 12-01 01:33 | 5 variant C built | **C "Chord"** (`10d2208`): `gen/tg_c.genexpr`, three displays (Ratio page, Note row, scope footer), shell `tg C.amxd` 918 px, host test (Drone equals A bit for bit in 11 scenarios, tuning within 0.001 cent), smoke run in Max 12 / 12; preview looked at. `tools/check.sh --no-write tg` OK (lead). **H round 4** started (first Live load of C with MIDI notes). **S1 round 3** started (profiles paint time of the displays in standalone Max, cuts what the numbers support, ports into the forks of C and D) | H round 4, S1 round 3 running | `10d2208` |
| 12-01 01:37 | 5 Live load of C done | **H round 4** (HEAD `10d2208`, bundled Max 9.1.5): C loads with a clean console, 59 / 59 visible parameters, face right, no notes = exact zero, tuning within about 1 cent, chord healthy. **Two behaviour problems routed to the C builder (round 2):** `poly 8 1` rotates the nodes, so the same chord gets a different FM chain depending on history (fix: lowest-free-node allocator); Drone loads with the Ratio bars at 0.28, not A's 0.5 (document). Also: decimals on Glide / Attack; starting playback inside a held chord lit one node of four (open). Live quit, lock released | C round 2, S1 round 3 running | (this commit) |
| 12-01 01:42 | tick 5; C round 2, TODO files | **C round 2 done** (`26d6472`: `v8` lowest-free-node allocator instead of `poly 8 1`, units, Drone note; smoke 15 / 15; not re-loaded in Live yet). **TODO files updated** by a bookkeeping agent (root `TODO.md`, `devices/tg/TODO.md`; new checks 18–21). S1 round 3 still running (holds the Max lock for its paint profile). Remaining after S1: Live re-check of A and C, a sweep of stale statements (CHANGELOG, `shell.md`, `reverb.md`, `variant-c.md` C10), the morning summary | S1 round 3 running | (this commit) |
| 12-01 01:49 | 4 display round 3 done | **S1 round 3** (`bc9b80e`): paint profile in standalone Max (`test/paintprof/`, `docs/display-cost.md`): both display scripts together about 55 ms per second in the busy state, was 112 (voices 10 fps for engine changes, scope 15 fps with every other ring frame, rectangles for the bars); ported into the forks of C and D; 58 Node tests; `tools/check.sh --no-write tg` OK (lead). **H round 5** started (final Live re-check of A, B, C, D); **Doc round 2** started (sweep of stale statements). Then: morning summary, final commit, stop the loop | H round 5, Doc round 2 running | `bc9b80e` |
| 12-01 01:53 | 4 + 5 final Live re-check | **H round 5** (01:49–01:53, runtime files of `bc9b80e`, bundled Max 9.1.5): A, B, C, D load with clean consoles, parameters match, takes healthy; A's displays now add about 9 points of a core (23 → 18 → 9); C's chord lands on nodes 1–4 after earlier notes (allocation fixed), units right, note onsets 1.3–6.7 ms after their positions; D silence in = zero out. Open: about 30 points out of view against Live's 5 % meter; Live's note chase into C. Live quit, lock released | done [measured: Live] | |
| 12-01 01:55 | 6 Morning report | Doc round 2 (`1680aee`), final numbers into README / CHANGELOG / TODO, morning summary written, `tools/check.sh tg` and `aliasing` OK (lead, 01:55), final commit, loop stopped | **finished** | (final commit) |

## Tests

| When | What | Result | Reference |
|---|---|---|---|
| 12-01 00:19 / 00:24 | Host test of the engine export (standalone Max export → C++ → renders): regression against v0.1 (13 unchanged scenarios sample-identical), sync lock at 120 / 90 BPM and 48 / 44.1 kHz within ±1 sample, re-lock after a position jump, loops, tempo change, stop/restart, Man fires once per `trg` change, X/Y factors exact at the centre and within 1e-7 of the law at the corners, buffer writes do not change the audio | 84 / 84, after round 2 (three-way `xsyncfm`, stale-beat and count-in cases) 91 / 91, with the reverb 105 / 105 pass [measured] (reverb: defaults deterministic, tail falls every half second with silence in, decay 2.95 s at the defaults, holds without growing at Decay 120, extremes finite at 44.1 / 48 / 96 kHz; Mix 0 + `boost` 0 equals the v0.1 renders sample for sample; default state peaks at 0.979, nothing above 0.999; 60 s at 48 kHz render in 1.42 s with the reverb, 1.02 s without) | `build/tg/log/host-run.log` (local) |
| 12-01 01:03–01:13 | **Live harness, `tg A.amxd` on the harness's empty Set, Live 12 with its bundled Max 9.1.5** (`docs/live-test-2026-12-01.md`): loads without errors (per load only the two info lines `skipping UDP receive` / `skipping OSCQuery`); 65 of 65 visible parameters match the `.amxd` in name, range, enum entries, default and order (the 3 stored-only ones are not listed by Live); ten silent takes finite, not silent, peak ≤ −4.8 dBFS, DC below 0.001 (default: peak −9.3 / −10.7 dBFS, rms −15.9 dBFS); **sync:** a voice on 1/4 at 120 BPM repeats exactly every 24000 samples (r = 0.999) and its reset sits one sample after the beat in 15 of 15 periods; 1/16: period right, phase not provable from the take; 6/8 and 3/2 as 4/4 (`plugphasor~` and `plugsync~` count quarters); a MIDI note from Live restarts a voice on Man about 3 ms after the note; **face at 1×, light theme:** Tiny dials, "1/32T" in the 34-px menus, ♯, bars, bands, oscillator strip and the X/Y factor follow the live state, the scope moves; **check 14 shown** (setting `tricolor` repaints the Sync menu: the outline appears on 1/4, 1/8, 1/16); **CPU:** DSP about 5 % on Live's meter, the displays about 23 % of one core in the Live process while visible. Not reached: clicks and drags (check 13), dark theme and the NET view (check 17 partly), Push, `plugsync~` while stopped, count-in, loop jumps | pass, findings routed [measured] | `build/tg/live/01` … `10` (`result.json`, takes), `08-face/` (captures, `cpu.txt`), `testlog/tg/2026-12-01.md` (all local) |
| 12-01 01:49–01:53 | Final Live re-check (`docs/live-test-2026-12-01.md` "Round 5"): A, B, C, D consoles clean; A 65 / 65 parameters, default take as round 1 (peak −9.3 dBFS, spectrum within 0.38 dB); Live process CPU with tg A in view and running 79–81 → 72–75 → 65–68 % (rounds 1 / 2 / 5), out of view 55–58 / 45–56 / 54–60 %, no tg 12–41 %: the displays' share about 23 → 18 → 9 points; C: four simultaneous note-ons after earlier notes land on nodes 1–4, onset 1.3–6.7 ms after the note position (mean 4.4 ms; A's Man trigger about 3.3 ms), 59 / 59 parameters; B 68 / 68; D 65 / 65, silence in = exact zero | pass [measured] | `build/tg/live/15-final/`, `testlog/tg/2026-12-01.md` (local) |
| 12-01 01:38–01:48 | Paint profile of the displays in standalone Max 9.2.1 (`devices/tg/test/paintprof/run_paintprof.sh`; 400 captured engine states replayed at 20 per second, time inside `paint()`): voices display 46.0 → 15.4 ms per second in the busy state (35.5 → 14.3 default), scope 66.0 → 39.4 (56.0 → 37.2); ticks (buffer reads, change keys) below 0.05 ms | −51 % together [measured] | `build/tg/paintprof/` (local), `docs/display-cost.md` |
| 12-01 01:34–01:35 | Live load of **`tg C.amxd`** (`docs/live-test-2026-12-01.md` "Round 4"): console clean also after notes, 59 / 59 visible parameters, face right; no notes in Poly = exact zero; MIDI 48 → 130.89 Hz (+1 cent), MIDI 36 → 65.46 Hz (+1.3 cent); C E G B chord healthy, take peak −3.9 dBFS; after note-off the level falls about 22 dB in 0.8 s (the reverb tail at Mix 30 % dominates, the dry envelope is not isolated); Drone sounds without notes but 14.4 dB from A's default spectrum (Ratio bars load at 0.28); **node allocation rotates** (same chord on other nodes after earlier notes) | loads; two behaviour problems [measured] | `build/tg/live/14-c/` (local) |
| 12-01 01:28–01:31 | Live loads of the variants (`docs/live-test-2026-12-01.md` "Round 3"): **`tg B.amxd`** instrument, console clean, 68 / 68 parameters, face right at 1×, take with the transport at 120 BPM peak −4.9 dBFS, rms −14.9 dBFS, spectral flux right after the voices' step times 2.71 × the flux between them (shifted-grid controls 0.78–1.35; tg A about 1.0), 5.23 × on the quarter notes; **`tg D.amxd`** loads as an Audio Effect alone and after tg A, console clean, 65 / 65 visible parameters, silence in = exactly zero out, with tg A in front Listen 0 → 100 % raises rms from −25.8 to −19.3 dBFS and changes the spectrum by 3.55 dB (1.34 dB between two Listen 0 takes); A + B on two tracks and A + D on one: no console line. Not tried: D on an audio track with a clip (Library content was out of bounds); frozen copies | pass [measured] | `build/tg/live/12-b/`, `13-d/`, `testlog/tg/2026-12-01.md` (local) |
| 12-01 01:23–01:26 | Live re-check of `tg A` after the display and shell fixes: console clean, parameters 65 / 65, regression take peak −9.3 dBFS, rms −15.9 dBFS; CPU of the Live process (`ps`, round 1 → 2): tg in view with transport running 79–81 → 72–75 %, stopped 79–81 → 70–73 %, out of view 55–58 → 45–56 %, Run off 50–52 %, no tg 13–41 % (noisy baseline) | pass; display cost still high [measured] | `build/tg/live/11-recheck/` (local), `docs/live-test-2026-12-01.md` "Round 2" |
| 12-01 01:06 | Smoke test re-run with the reverb and shell round 2: console 0 errors, 782 / 782 cords, default render peak 0.949 with 0 samples on the clip | pass [measured] | `build/tg/smoke/summary.txt` |
| 12-01 00:38–00:50 | Smoke test of the shell in standalone Max (`devices/tg/test/smoke/run_smoke.sh`; `live.*` host, tempo sync, mouse and looks are out of its reach): console clean from the patch load on; gen~ compiles and writes `tgstate` (48 × 1) and `tgscope` (2048 × 2); both `v8ui` scripts and the five painters load; all 775 cords present after load; `live.thisdevice` init makes 47 of 47 banged controls output; Edit Channel shows exactly the selected Value row; Trig = one `trg` message and one pulse per voice; MIDI (fed after `notein`): C … G restart their voice, A all eight, other pitch classes and note-offs nothing; default render finite, rms −16.6 dBFS, **peak 1.000 with 33 clipped samples** (engine, open) | pass, one finding [measured] | `build/tg/smoke/summary.txt`, `run.log`, `Max.log` (local) |
| 12-01 00:17 | Node tests of the display models and built scripts (edit maths, fold law, hit-testing, ring decoding, write policy) | 27 / 27 pass [measured] | `tools/check.sh tg`, step "ts" |

## Open questions for the user

*(things that need ears or taste, each with the recommendation already applied)*

- **Q1 Sync reset (N8):** every sync pulse hard-resets the voice's oscillator in both ranges
  (`xsyncfm` 2). The original resets only the slow one (0); Gemini would take 1 (only Trig / MIDI) and
  soften the reset. Switch in the patching view of `tg A.amxd` ("xsyncfm 0 / 1 / 2").
- **Q2 Boost (N7):** on, as the original (+9 dB shelves at 500 Hz and 2 kHz before the reverb).
  Switch in the patching view ("boost 0 / 1").
- **Q3 Default Output (N14):** −6 dB as on the face; the default state starts with a near-full-scale
  swing (rounded by the new ceiling). −12 dB would give it real headroom.
- **Q4 Reverb by ear** (`reverb.md` §12): shelf shape first (damping and Boost), then the slow-random
  depth, the LFO phase step, the allpass sign; no A/B against Reaktor was possible (its audio was off).

- **Q6 Display frame rates:** voices 10 fps for engine changes, scope 15 fps with a sparser trail
  (`display-cost.md`): cheap enough, lively enough? Both take an `fps` message.
- **Q7 Variant C's allocator** runs in JavaScript (lowest free node; notes arrive a few ms later
  than with `poly`): tight enough to play? A native version would need standard Max objects.
- **Q5 Live's Max:** Live used its **bundled Max 9.1.5** tonight, while `AGENTS.md` says development
  runs the standalone Max in Live (Settings → File & Folder → Max Application). Nothing was changed;
  good news is that tg loads and runs on 9.1.5.

Display deviations from `gui.md` (applied; say if one should go back):

- **S1 Scope persistence:** dots fade by age over the newest 1200 ring frames (about 50 ms) instead of
  an offscreen image faded per frame (that path is untested in Max; `persist` lowers the cost).
- **S2 Footer:** shows the Level too ("L 0.90", G3) and drops the word "reads" first when short.
- **S3 Dial arcs:** the muted blue of the approved renders (`gui.md` §2's text says neutral grey);
  only Damping uses the theme accent.
- **S4 Sync flash:** the unused colour attribute is `tricolor`; `tg_voices` produces the flash
  messages from the state buffer (check 14 decides whether the menu repaints).
- **S5 Double-click** sets 0.5 in all three edit modes, not only in Draw.

Shell gaps filled by the generator (applied):

- **S6 Meter:** two mono `live.meter~`, 6 px each, in the 14-px stereo rect (a stereo `live.meter~`
  box is unverified).
- **S7 Damping scale:** Live has no true exponential dial; exponent 6 puts 23 ms / 230 ms / 2.3 s at
  about 31 / 46 / 68 % of the travel.
- **S8 Panels:** a static 7 % black fill, not a theme colour.
- **S9 Value rows** are switched by `thispatcher` show/hide messages.

## Variants B / C / D

Experiments on copies of A's engine; none has been listened to. Each has its own document with the
decisions its builder took. Limiter after the device, monitor down.

### tg B "Step" — the network on Live's grid (`docs/variant-b.md`)

- **Idea:** every voice samples its two modulators on its own Sync note value and holds them until
  the next step, with the held frequency quantised to a scale: the drone becomes an eight-part
  pattern locked to Live.
- **Changed:** engine copy `gen/tg_b.genexpr` (held reads, `Step` amount, seven scales and Root,
  Glide, Pluck = a decay on the audible output); face 918 px with a third Perform column (Step,
  Pluck; Scale, Root, Glide on the bottom line); A's displays unchanged.
- **Try:** press play in Live: an eight-part pattern on the C overtone series. Turn Step down to melt
  it into A's drone, Pluck to about 300 ms for plucks, play G on the keyboard for the bass voice.
- **Tested:** Step 0 equals A sample for sample (18 scenarios); held pitch on the scale within
  0.0001 cent; host test 91 / 91; smoke run in standalone Max clean [measured: host, smoke]. In Live
  with the transport running the sound changes on the grid (spectral flux after the step times
  2.7 × the flux between them; A about 1.0) [measured: Live round 3].
- **Builder's decisions:** `xsyncfm` loads as 1 here (with 2 the patterns collapse into short loops);
  Pluck is Off by default (otherwise silence with the transport stopped); the decay is called
  "Pluck" because the reverb has a "Decay".

### tg C "Chord" — the network under the fingers (`docs/variant-c.md`)

- **Idea:** MIDI notes switch the eight nodes on; a node without a note writes silence into the
  table. One key is a plain tone, every further key adds a modulator, and the order of the keys
  decides who modulates whom: the chord is the FM patch.
- **Changed:** engine copy `gen/tg_c.genexpr` (note and gate per node through `poly 8 1`, ratio
  steps on the FM channel, FM and AM depth, attack / release, pitch bend, key-tracked band-pass, a
  fixed gain instead of the output normaliser); modes Poly, Stack (one key plays all eight, with
  glide) and Drone (= A); face 918 px with a Ratio page, a Note row in place of Sync, Attack /
  Release / Velocity in the Out panel.
- **Try:** hold C2, add E2, G2 and B2, release C2, then roll the same chord downwards and listen to
  the colour change.
- **Tested:** Drone equals A bit for bit (11 scenarios); pitch within 0.001 cent at 48 and
  44.1 kHz; 1 / 2 / 3 / 4 keys give 2 / 15 / 31 / 57 partials; eight notes at full velocity stay
  below the clip; smoke run in standalone Max 12 / 12 [measured: host, smoke].
- **In Live** (rounds 4 and 5): loads clean, no notes = exact silence, tuning within about 1 cent;
  round 4 found that `poly 8 1` rotates the nodes, so a `v8` allocator (lowest free node) replaced
  it and round 5 confirmed the chord on nodes 1–4 [measured: Live]. Drone uses the Ratio bars as A's
  FM values (they load at 0.28; 0.5 gives A's default).
- **Builder's decisions:** one parameter beyond the brief (Velocity); 16 decisions in the document.

### tg D "Guest" — the network as an audio effect (`docs/variant-d.md`)

- **Idea:** an audio effect: eight band-passed slices of the track's audio take the other half of
  the table, and one dial, Listen, moves every voice's read heads from the other voices to the input.
- **Changed:** engine copy `gen/tg_d.genexpr` with two audio inlets (Listen, Sens, Gain, Follow,
  Blend, Mix); no reverb and no Boost (an effect chain has its own; saves 12.8 MB); fixed gains
  instead of the output normaliser; own displays with an "In" band; Audio Effect shell; no MIDI.
- **Try:** on a drum loop, press play and turn Listen slowly from 35 % to 100 %: the read heads drop
  into the "In" band and the loop starts bending and gating the network. Then Blend and Mix to 100 %
  for the eight-band chop.
- **Tested:** the neutral setting equals A's voice sum bit for bit (6 pairs); silence in with Follow
  gives exact silence; +24 dB input stays below the safety clip; host test 35 checks; smoke run in
  standalone Max clean [measured: host, smoke]. In Live (bundled Max 9.1.5) it loads as an Audio
  Effect and, with tg A in front as a silent source, its output follows Listen [measured: Live
  round 3]. Not tried: on an audio track with a clip.
