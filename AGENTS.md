# Socrate — Coding Agent Instructions

Socrate is a local-first structured learning workspace. Any coding agent (Claude Code, Codex, Cursor, Gemini CLI, OpenCode) can run Socrate and build complete, link-verified learning plans **unattended** using its own model and web search—no LLM API key required.

## Primary Skill
Read and follow [`skills/socrate-learning-plan/SKILL.md`](./skills/socrate-learning-plan/SKILL.md) (mirrored in `.agents/skills/`, `.claude/skills/`, and `.cursor/skills/` via `pnpm skills:sync`). Outside this repo, install it with `npx skills add yogeshsuryag/socrate`; step 0 of the skill explains how to locate or clone the Socrate checkout.

## Non-Interactive CLI (`pnpm socrate <command>`)
All commands print JSON to stdout and return proper exit codes (`0` ok, `1` runtime/usage error, `2` validation or link-verification failure). Commands work whether or not the server is running and share `data/socrate-data.json`.

- `pnpm socrate setup` / `pnpm socrate doctor` — verify Node/deps/build; run `pnpm install` first on a fresh copy; `setup` builds if missing.
- `pnpm socrate start [--port 3456]` — start Socrate in the background (idempotent) and print `url` and `appUrl`.
- `pnpm socrate stop` / `pnpm socrate status` — stop or inspect the background server.
- `pnpm socrate schema` — print the `LearningPlan` JSON schema.
- `pnpm socrate validate <file>` — validate schema and internal `topicId` / `prerequisites` integrity.
- `pnpm socrate verify-links <file> [--write]` — verify YouTube videos via oEmbed and readings via HTTP + frame headers; `--write` updates `embeddable` flags in place.
- `pnpm socrate import <file> [--verify-links]` — validate and import into `data/socrate-data.json` (open browser tabs live-sync via SSE `/api/events`).
- `pnpm socrate list` / `pnpm socrate get <planId>` — inspect stored plans.
- `pnpm socrate notes <planId>` / `pnpm socrate add-note <planId> --content "..." [--topic <id>] [--resource <id>] [--timestamp 10:42]`
- `pnpm socrate progress <planId> [--topic <id> --done] [--resource <id> --status completed] [--srs <id> --quality good]`
