# tg — overnight run 2026-11-30 → 2026-12-01 (autonomous)

The user was away; Claude worked through the plan of the handoff
`docs/handoffs/2026-11-30-tg-overnight-autonomous.md` (local) on the branch `tg-overnight` without
asking questions. Every decision that would normally have been asked is in "Decisions" with its reason
and how to undo it. Evidence markers as in `AGENTS.md`.

## Morning summary

*(written last)*

## Decisions

| # | Question | Options | Choice | Reason | Undo |
|---|---|---|---|---|---|
| N1 | Device file and runtime names | `tg.amxd` (TODO) · `tg A.amxd` (handoff, the user's B/C/D naming) | **`tg A.amxd`**; runtime files `tg.gendsp`, `tg_*.js`; variants `tg B.amxd` + `tgb.gendsp`, `tgb_*.js` and so on | the user named the variants "tg b / c / d, a is the device designed here" | rename the `.amxd`; nothing is released, Long Names are unaffected |
| N2 | The engine's parameter contract (so DSP and shell can be built in parallel) | let each agent pick · fix names up front | **Fixed up front**, table below; the tempo/transport inlets are defined by the engine work in `docs/engine-interface.md` | the shell generator and the displays need the names before the engine is finished | rename in `gen/tg.genexpr` and `scripts/bootstrap_shell.py` together |
| N3 | Order and parallel work | strictly serial · parallel where files differ | **Parallel:** Reaktor research (owns Reaktor), engine additions (own `gen/`, own standalone Max), displays and painters (own `js/src/`); then reverb DSP, shell generator, tests, variants. The lead commits; subagents never commit | the mandate asks for delegation and parallel work; the three first jobs touch different files | — |
| N4 | Loop tick minute | `*/30` · off the half hours | `7,37 * * * *` (still every 30 min) | the scheduler asks to stay off :00/:30 | — |
| N5 | Reverb port direction (`reverb.md`, "Port decisions") | copy the structure 1:1 incl. the 1e-4 constant · structure-matched with safety changes | **Structure-matched:** two mono loops (3 modulated allpasses → wet tap → loop delay → gain → cut shelves), the original's formulas for delay times, diffusion, decay and Daub; **not** taken over: the 1e-4 DC constant (it builds a DC offset in the loop); added: loop gain below 1, a soft clip in the feedback, diffusion ≤ 0.75 | no renders possible tonight (Reaktor's audio stays off); the additions only act where the original could run away | `gen/tg_reverb.genexpr` |
| N6 | Gemini's divergences on the reverb (session `b1f820aa`) | — | **Taken over:** shelves as cascaded first-order cut shelves that never exceed unity (Claude had proposed a band split, which can ripple above 0 dB inside the loop); the reverb's smoothers as 100 ms linear ramps; allpass form with the read before the write; Slow Random as held noise through a one-pole. **To verify from the dump** (the DSP agent does it): Gemini reads the Hi Shelf corners as L = 5274 Hz, R = 2093 Hz, the opposite of `reverb.md` §5. **Treated as [hypothesis]:** "GenExpr forbids `Delay`/`History` in functions, no nested `require` on 9.1.5" (settled by gen-pitfalls and gencheck). Gemini confirmed claims 1–3 and 5–7 of the cross-check (topology, delay formula and k order, decay, Daub, Mix, Boost, the X/Y corner-to-Mult wiring) | `counterparts.md`: weigh, verify | — |
| N7 | Boost (the original's two fixed +9 dB shelves before the reverb; G9 left it to an A/B) | drop · always on · switchable | gen~ Param **`boost`, default 1 (as the original)**, not on the face and not a Live parameter | the reverb is taken over as "part of the sound" and Boost shapes what goes into it; a normaliser follows, so the level stays; the A/B needs ears | set the default to 0 in `gen/tg.genexpr` |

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

Newest last. A wake-up reads this first.

| When (CET) | Stage | What | Result | Commit |
|---|---|---|---|---|
| 11-30 23:58 | 0 Setup | branch `tg-overnight` from `main` `3dfb552`; this document; loop job every 30 min | done | (with stage 1) |
| 12-01 00:05 | 1 + 2b–d + 3a started | three background subagents: **R** Reaktor research (X/Y law first, then the reverb → `docs/reverb.md`, `signal-flow.md` §5), **E** engine additions (sync, MIDI trig, X/Y, display buffers → `gen/tg.genexpr`, `docs/engine-interface.md`, host test; owns standalone Max), **S1** displays and painters (`js/src/`, preview) | running | |
| 12-01 00:14 | 3b started | tick 1: R, E, S1 still running (X/Y law already in `signal-flow.md` §5, `engine-interface.md` written, `reverb.md` growing); started **S2** shell generator (`scripts/bootstrap_shell.py`, `check_shell.py`, `tg A.amxd`; does not start Max) | running | |
| 12-01 00:22 | 1 research done | **R finished:** Reaktor was open with TG-1S, audio off ("Off 48000"); navigation and reading only, nothing saved, no panel control touched, no incidents; 49 screenshots in `tools/local/out/tg/captures-reverb/` (local). X/Y law in `signal-flow.md` §5 (`Mult_k = 1.5 − d_k`, corner distance with c = 0.7071; the IC scaling onto 0.5 … 1.5 is [hypothesis]); `reverb.md` new (two mono loops: 3 allpass diffusers → wet tap → loop delay → gain → shelves; pitch-scaled Size/Decay; Daub LFOs; Boost shelves); `inventory.md` corrected (types 261, 340, 342, 418, 453). Started the **Gemini consult** (Mode 5 on `reverb.md` and the X/Y law, Mode 1 on the reverb port direction, one call) | Gemini running; E, S1, S2 running | |
| 12-01 00:30 | 1 Gemini consult done | Mode 5: six of seven claims confirmed, one contradicted (Hi Shelf corners L/R swapped in `reverb.md` §5, to verify); Mode 1: divergences in N6. Started **V** reverb DSP agent, phase 1 (library `gen/tg_reverb.genexpr`, standalone wrapper, numpy reference, port decisions in `reverb.md`); phase 2 (integration into `tg.genexpr`, host test) waits for E | V phase 1, E, S1, S2 running | |

## Tests

*(offline, Max, Live, with log references)*

## Open questions for the user

*(things that need ears or taste, each with the recommendation already applied)*

## Variants B / C / D

*(idea, what changed, how to try it)*
