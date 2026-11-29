# Gemini (Antigravity) next to Claude in this workbench — 2026-11-29

Question (user): how to use Gemini / Antigravity in this repo — first as a companion to Claude,
later possibly to build whole devices; as an MCP server (as in the user's Wachstum project),
through Orca, or by a better way of combining two LLMs; what has to change in the repo.

Versions seen: Antigravity CLI `agy` 1.5.20 (local), Orca at commit `3623701` (main, 2026-11-29),
Claude Code docs as of 2026-11-29.

## 1. What exists already (user's Wachstum project)

- Project MCP server `gemini` = `github:m9dfukc/antigravity-mcp` pinned to `ec4b2aa…`, started by
  `npx`; tools `gemini`, `gemini-reply`, `gemini-review`, `gemini-result`, `gemini-cancel`
  [sourced: [README](https://github.com/m9dfukc/antigravity-mcp)].
  It spawns one `agy --input-format stream-json --output-format stream-json` per turn, resumes
  with `--conversation`, read-only by default (prompt prefix + one recovery turn on soft-denied
  actions), `writable: true` = `--sandbox --dangerously-skip-permissions`.
- A relay subagent `gemini-counterpart` (sonnet; Read, Glob, `mcp__gemini__*`) is the only caller;
  a rule `counterparts.md` says when to consult; `AGENTS.md` holds the shared facts, `CLAUDE.md`
  imports it with `@AGENTS.md`; `.agents/skills -> ../.claude/skills` [sourced: local read of the
  Wachstum repo].

## 2. Options compared

| Option | Good at | Cost / limits | Maturity |
|---|---|---|---|
| Own MCP over `agy -p` | Consult, review, image judgment from any Claude session | one process per turn; no permission round-trip | own code, in use |
| Orca orchestration worker `--agent antigravity` | whole tasks in their own worktree, task DAGs, ask/reply, merge back | agy-specific bugs below | Experimental [sourced: [orchestration.mdx](https://github.com/stablyai/orca/blob/main/docs/site/content/docs/cli/orchestration.mdx)] |
| ACP client (e.g. [acpx](https://github.com/openclaw/acpx) `acpx antigravity`) driven via Bash | persistent sessions, real permission requests, resume | extra dependency; Claude Code is no ACP client | pre-1.0 [sourced: [ACP clients](https://agentclientprotocol.com/get-started/clients)] |
| Plugin wrapping the CLI (pattern: [openai/codex-plugin-cc](https://github.com/openai/codex-plugin-cc)) | slash commands, background jobs | only unvetted community plugins for agy | community |
| Shared `AGENTS.md` + `.agents/skills` | same rules for both models, no runtime cost | path-scoped Claude rules need a pointer | standard, [agents.md](https://agents.md/) |

Verdict: MCP for the companion role now; Orca workers for building, once the agy bugs are fixed.

## 3. Facts the setup relies on

- **agy context:** reads `AGENTS.md` or `GEMINI.md`, `.agents/AGENTS.md`, `.agents/rules/*.md`
  (frontmatter `trigger`), from the start folder up to the repo root; limits 24 KB per file,
  20k tokens for all rules; never `CLAUDE.md` [sourced: [rules](https://antigravity.google/docs/rules/)].
  `.agents/` also holds `skills/<name>/SKILL.md`, `agents/`, `plugins/`, `hooks.json`,
  `mcp_config.json` [sourced: [customization-discovery](https://antigravity.google/docs/customization-discovery/)];
  user-global skills in `~/.agents/skills` since 1.5.16 [sourced: `agy changelog`].
- **Claude Code and AGENTS.md:** read natively since v2.1.277 only when no `CLAUDE.md` exists, or
  with `/config` → Project instructions `claude-md-and-agents-md`; `@AGENTS.md` in `CLAUDE.md`
  works always [sourced: [memory docs](https://code.claude.com/docs/en/memory)].
- **agy permissions / sandbox:** Deny → Ask → Allow; presets `request-review`,
  `proceed-in-sandbox`, `always-proceed`, `strict` [sourced: [permissions](https://antigravity.google/docs/permissions/)];
  macOS sandbox = Seatbelt, writes only in workspace and temp, network blocked by default
  [sourced: [sandbox](https://antigravity.google/docs/sandbox/)]; modes `default`,
  `accept-edits`, `auto`, `plan` [sourced: [modes](https://antigravity.google/docs/cli/modes/)].
- **agy plugins:** `agy plugin import claude` imports plugins from `~/.claude/plugins/`
  [sourced: [plugins](https://antigravity.google/docs/plugins/)] — a way to give Gemini
  max-gen-helper's `gen-pitfalls` skill [hypothesis: untested].
- **Orca and Antigravity:** setup, hooks (written to `~/.gemini/config/hooks.json`), status,
  account switching [sourced: [supported.mdx](https://github.com/stablyai/orca/blob/main/docs/site/content/docs/agents/supported.mdx),
  [antigravity.mdx](https://github.com/stablyai/orca/blob/main/docs/site/content/docs/agents/antigravity.mdx)];
  chat tabs run `agy acp`; Orca installs skills for Antigravity only globally
  (`~/.gemini/config/skills`) [sourced: Orca source `skill-install-providers.ts`].
  Locally `orca agent installed` lists `antigravity` [measured: 2026-11-29].
- **Open Orca issues for agy workers:** agy's sandbox blocks the `orca` CLI, so `ask`/`worker_done`
  can fail ([#46027](https://github.com/stablyai/orca/issues/46027)); no wake-up after `ask`
  ([#49035](https://github.com/stablyai/orca/issues/49035)); `send` stays queued
  ([#52322](https://github.com/stablyai/orca/issues/52322), [#46022](https://github.com/stablyai/orca/issues/46022),
  [#51722](https://github.com/stablyai/orca/issues/51722)); no extra directories for workers
  ([#47633](https://github.com/stablyai/orca/issues/47633)); model/effort flag problems
  ([#45701](https://github.com/stablyai/orca/issues/45701)); agy `auto`/`plan` not offered
  ([#41962](https://github.com/stablyai/orca/issues/41962)).

## 4. What this repo got (stage 1, 2026-11-29) [code]

- `AGENTS.md` (shared facts, new section "Agents in this repo": Claude lead, Gemini read-only,
  no Reaktor material for Gemini), `CLAUDE.md` = `@AGENTS.md` + Claude tooling.
- `.agents/skills -> ../.claude/skills`; `.mcp.json` with `gemini` (same pin as Wachstum);
  `.claude/settings.json`: `enabledMcpjsonServers`, allow `mcp__gemini__*` (not `gemini-cancel`).
- `.claude/agents/gemini-counterpart.md` (modes: consult, image judgment, code review, document
  review) and `.claude/rules/counterparts.md`; `fresh-review` §2: optional cross-model reviewer.

## 5. Audit of `antigravity-mcp` against agy 1.5.20 (2026-11-29)

`main` = the pinned `ec4b2aa` (2026-10-12, written against agy 1.3.x); agy changed from 1.4.9 to
1.5.20 since. Verdict: **works, update recommended** [measured: two `agy` probes with the
server's flags in an empty folder; source read at `server.js`].

- Still valid: every flag the server passes (`server.js:321-335`); event shapes (`init`
  `conversation_id`, `result` `status`/`response`, soft-deny = `SUCCESS` + empty `response` +
  `denied_actions`), so the recovery turn still fires. Upstream fixes that help without code
  changes: no false `ERROR` after retries (1.5.13), unknown `--conversation` now fails (1.5.20).
- **Risk:** since 1.5.7 the default Agent Mode is Auto, also for headless runs, and Auto approves
  workspace edits. Read-only turns pass no mode; the probe outside a git repo still denied the
  write, inside a repo [open]. Pin the mode per run.
- Outdated in the README: "no per-run flag" for permissions — `--settings` (session-only
  settings JSON) exists now.
- New flags worth using: `--settings` (mode + deny/allow rules per run), `--model`/`--effort` per
  call (`agy models` lists 27 ids), `--json-schema` (structured review findings, fixed for
  follow-ups in 1.5.8), `--disable-slash-commands`, `--add-dir`; `agy conversations clean`.
  `--mode plan` is no read-only mode (it turns answers into plans).
- Images: stdin takes text blocks only, but the agent's file viewer attaches an image whose path
  is in the prompt [hypothesis: untested]; WAV undocumented.
- Orca hooks (`~/.gemini/config/hooks.json`) load in MCP-spawned turns; if `ORCA_*` variables
  reach the child, they could report status under the parent pane [hypothesis].
- ACP backend: not now — many ACP fixes per release, a rewrite of the turn engine; revisit for
  image attachments or real approvals.

Priorities: should — pin `agentMode` + deny rules via `--settings` on read-only turns; fix the
README claims; per-call `model`/`effort`; strip `ORCA_*` from the child env;
`--disable-slash-commands`. Could — `--json-schema` for reviews, read-only git allow rules,
`finished_reason`/`usage` in snapshots, `addDirs`, a note on `conversations clean`.

## 6. Stage 2 (Gemini builds modules) — prerequisites

- Orca `worker-start --agent antigravity --worktree new-child`, Claude as coordinator and
  reviewer, the user tests in Live; the `.amxd` shell stays with the user whatever agent builds.
- `tools/check.sh` must run inside agy's sandbox: no network (pre-install `uv sync`,
  `pnpm install`), `UV_CACHE_DIR=.uv-cache`, Node from nvm on PATH [open: try once]. Seen in a
  fresh Orca worktree (2026-11-29): no `node_modules`, and the default Node v26 has no `pnpm`
  (only v24.12.0 has it, via corepack); `pnpm install --frozen-lockfile` under v24 → `check.sh` OK
  [measured].
- Hard limits enforced by agy deny rules, not only text: `open`, `afplay`, `osascript`, the Max
  runners (`tools/gen-export.sh`, `devices/*/test/*/run_*.sh`), `tools/live/`, git commit/push,
  writes to `devices/*/reference/reaktor/`. Whether such rules can be set per workspace or only
  in `~/.gemini/…` is [open].
- Wait for #49035 and #46027, or test terminal-mode workers first.
- Idea [hypothesis]: Gemini takes audio natively and could pre-screen NRT renders; whether `agy`
  can attach a WAV to a turn is unconfirmed. Listening stays with the user (`AGENTS.md`).
