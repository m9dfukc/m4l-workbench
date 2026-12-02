# TODO — automaton

Start here for work on this device. The workbench's own items are in the root
[`TODO.md`](../../TODO.md). Status first, then open items, then open checks in Max/Live, then the done
log. Evidence markers as in `AGENTS.md`.

## Status (2026-12-02)

- **Research only; no device yet.** An instrument built on the user's cellular automaton (the web
  artwork `cellular-automaton-generator`): a square window with the simulation, sound from a readout
  window that the player drags and resizes, and a grid of slots to jump between. The overnight run
  of 2026-12-01 produced research notes, twelve concepts, offline models of nine engines (106
  renders, local), face mock-ups and a first GenExpr sketch. Nothing is committed, nothing ran in
  Max or Live, nobody has listened.
- **Name: "Automata Ten"** (user, 2026-12-02), licence MIT like the other devices. The folder is
  still `devices/automata/` (the branch's name); folder and file names are an open question.
- **Read:** [`docs/research-report.md`](docs/research-report.md) (the consolidated report), then
  [`docs/overnight-2026-12-01.md`](docs/overnight-2026-12-01.md) (decisions taken without the user,
  recommendations, questions Q1–Q14).
- **Evaluation started (2026-12-02):** [`docs/evaluation-2026-12-02.md`](docs/evaluation-2026-12-02.md)
  holds the user's reactions (U1–U12) and decisions (V1–V6): the first sketch is the **raw** readout
  on the user's own rule, the picture always square and at full resolution (160×160 cells, 1 px
  each), no grey levels, palettes blue/black/white, black/white or blue/white, a limiter at the
  output, mapping after Ableton's standard. On it: model rounds 3 and 3b
  (`docs/prototypes-round3.md`) and face round r1 (`docs/face-r1-2026-12-02.md`).
- **Next:** the user's choice between the framed and the borderless field and among the r1 faces,
  then the remaining questions (Q4, Q5, Q7–Q12, Q14).

## Next

- [ ] **1. Evaluation with the user** (Q1–Q14 in `docs/overnight-2026-12-01.md`): the first version
      (recommended: a lean "Weaver" — raw readout and struck resonator bank on one window, a Gate,
      4×4 slots), the rule family, the name, the licence, the face.
- [ ] **2. Decide by ear** what the models cannot: whether four strikes per generation, the Gate's
      law and the raw / struck balance are right; whether the read/write race stays as a noise
      option; whether the periodic foreign rules deserve a device of their own.
- [ ] **3. A chassis probe in Live** before the engine is built out: the 160-px square with a 32×32
      grid, the window drag, the automaton kernel in gen~, slot recall by note (the checks C1–C10 of
      `docs/research/notes/m4l-cellular-automaton-engine-and-display-2026-12-01.md` and S1–S11 of
      `docs/engine-sketch.md`; they get check numbers when this starts).
- [ ] **4. A design document** (`docs/automaton-design.md`) once 1–3 are answered; Gemini checks the
      DSP and face directions before they are written down (`.claude/rules/counterparts.md`).

## Open checks in Max/Live

None numbered yet (decision D12 in `docs/overnight-2026-12-01.md`).

## Done

- 2026-12-01/02: the overnight research run (`docs/overnight-2026-12-01.md`, run log).
