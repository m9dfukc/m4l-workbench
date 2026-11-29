# CLAUDE.md — m4l-workbench

@AGENTS.md

## Claude tooling

Project facts, decisions and hard constraints live in `AGENTS.md`, shared with Gemini. This file
holds only what is specific to Claude Code. Do not restate `AGENTS.md` here.

| Home | Holds |
|---|---|
| `AGENTS.md` | Project facts, decisions, safety rules, conventions — for every agent |
| `CLAUDE.md` | The `AGENTS.md` import and Claude Code's tooling (this section) |
| `.claude/rules/*.md` | With `paths`: constraints for the matched files (load automatically); without: always |
| `.claude/skills/` | Procedures, loaded on demand (also visible to Antigravity via `.agents/skills`) |
| `.claude/agents/` | `fresh-reviewer` (fresh-review only), `gemini-counterpart` (the only caller of Gemini) |
| `.claude/settings.json` | Permissions, sandbox, enabled MCP servers |

- **max-gen-helper** is installed as a Claude Code plugin: skill `gen-pitfalls` + a guard hook.
  The scripts use the vendored gencheck, so the checks do not depend on the plugin.
- **Shell stays at the repo root** (avoids permission prompts). max-gen-helper's guard hook
  asks the user whenever a command that writes files names a Max file (`.amxd .maxpat .gendsp
  .genexpr .gen …`, "codebox") outside the session's *current* cwd or in a place it cannot
  resolve. So: no bare `cd` into a subfolder (use `(cd x && …)` or absolute paths), Max-file
  paths written literally rather than via `$VAR`, Max files edited with Edit/Write.
- **Gemini** runs as the project MCP server `gemini` (`.mcp.json`, `m9dfukc/antigravity-mcp`
  over the Antigravity CLI `agy`, read-only turns). The `gemini-counterpart` agent is the only
  intended caller; settings do not enforce this. `.claude/rules/counterparts.md` says when to
  consult Gemini.
