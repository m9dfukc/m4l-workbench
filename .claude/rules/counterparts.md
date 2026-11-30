# Counterparts

Gemini (Google) is a second voice, not a worker. Claude keeps the main task. The
`gemini-counterpart` agent calls Gemini; no other caller.

- Consult Gemini before you fix a DSP, signal-flow, face/UI or port-interpretation direction in
  a design doc (`devices/*/docs/*-design.md`) or a decision list. Show the user where Gemini
  diverges before you write the decision down.
- Image judgments (spectrum plots from `m4l-analyze`, screenshots of our own devices) and code
  reviews go to Gemini only on request.
- **Reaktor ports (user, 2026-11-30): Gemini mainly cross-checks Claude.** Before decisions build
  on an inventory or a signal flow (`devices/*/docs/inventory.md`, `signal-flow.md`), Gemini checks
  Claude's reading against the original's material in `devices/*/reference/reaktor/` (ensemble
  files `.ens`/`.ism` as far as it can read them, screenshots) and the parser's dump in
  `tools/local/out/`.
- In `fresh-review`, a Gemini reviewer runs only on request (`fresh-review` §2).
- Always when the user asks for it ("frag Gemini", "Gemini review", "adversarial review", "hol
  eine zweite Meinung").
- The third-party Reaktor material (`devices/*/reference/reaktor/`) and the local-only parser
  (`tools/local/`, code and output) may go to Gemini (user, 2026-11-30); none of it goes into git.

Each call costs quota: Gemini runs on the weekly Google AI Pro quota, shared with the user's
other projects.

## Model

Gemini runs through the Antigravity CLI (`agy`), which picks the model unless the `gemini`
server in `.mcp.json` sets `AGY_MODEL` (and `AGY_EFFORT`). Gemini cannot run git,
`tools/check.sh` or other shell commands in its read-only turns.

## Weigh

Weigh every answer yourself. Tell the user where Gemini disagrees with you, and what you take
over or reject, with the reason. Gemini's claims about Max, gen~ or Live are [hypothesis] until a
refpage, gencheck or a test confirms them.
