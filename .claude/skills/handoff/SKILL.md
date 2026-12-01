---
name: handoff
description: Compact the current conversation into a handoff document for another agent to pick up.
argument-hint: "What will the next session be used for?"
---

Write a handoff document summarising the current conversation so a fresh agent can continue the work. Save it as `docs/handoffs/<YYYY-MM-DD>-<topic>.md` in this repository (local only, gitignored; the newest file is the current one, never delete older ones).

Include a "suggested skills" section in the document, naming which skills the next agent should call the Skill tool for.

Do not duplicate content already captured in other artifacts (specs, plans, ADRs, issues, commits, diffs). Reference them by path or URL instead.

Redact any sensitive information, such as API keys, passwords, or personally identifiable information.

If the user passed arguments, treat them as a description of what the next session will focus on and tailor the doc accordingly.

## The start line for the next session

After saving the document, always end your reply with **one copy-and-paste line** the user can paste
as the first message of a new session (user, 2026-12-01):

- Write it in the **language of the current conversation** (only this line; the handoff document itself
  stays English, as every artifact).
- It names the handoff by its **repository-relative path** and tells the agent to read it (and the files
  it says to read first) and to continue from it.
- Add the **instructions the user gave for the next session**, and only those: e.g. a model or effort
  choice, autonomous work in a loop (`/loop`) or without questions, permissions the user granted for that
  session (commits, standalone Max, the Live harness), where to start, what to leave alone. Do not invent
  permissions the user did not grant.
- Put it in a fenced code block of its own (plain text, one line, no line breaks inside), so it can be
  copied in one go. If it would need to start with a slash command (`/loop …`), make that the start of
  the line.
