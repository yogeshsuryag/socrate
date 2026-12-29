# Cairn — Coding Agent Instructions

Cairn is a local-first structured learning workspace. Any coding agent (Claude Code, Codex, Cursor, Gemini CLI, OpenCode) can run Cairn and build complete, link-verified learning plans **unattended** using its own model and web search—no LLM API key required.

## Primary Skill
Read and follow [`skills/cairn-learning-plan/SKILL.md`](./skills/cairn-learning-plan/SKILL.md) (mirrored in `.agents/skills/`, `.claude/skills/`, and `.cursor/skills/` via `pnpm skills:sync`).

## Non-Interactive CLI (`pnpm cairn <command>`)
All commands print JSON to stdout and return proper exit codes (`0` ok, `1` runtime/usage error, `2` validation or link-verification failure). Commands work whether or not the server is running and share `data/cairn-data.json`.

- `pnpm cairn setup` / `pnpm cairn doctor` — verify Node/deps/build; run `pnpm install` first on a fresh copy; `setup` builds if missing.
- `pnpm cairn start [--port 3456]` — start Cairn in the background (idempotent) and print `url` and `appUrl`.
- `pnpm cairn stop` / `pnpm cairn status` — stop or inspect the background server.
- `pnpm cairn schema` — print the `LearningPlan` JSON schema.
- `pnpm cairn validate <file>` — validate schema and internal `topicId` / `prerequisites` integrity.
- `pnpm cairn verify-links <file> [--write]` — verify YouTube videos via oEmbed and readings via HTTP + frame headers; `--write` updates `embeddable` flags in place.
- `pnpm cairn import <file> [--verify-links]` — validate and import into `data/cairn-data.json` (open browser tabs live-sync via SSE `/api/events`).
- `pnpm cairn list` / `pnpm cairn get <planId>` — inspect stored plans.
- `pnpm cairn notes <planId>` / `pnpm cairn add-note <planId> --content "..." [--topic <id>] [--resource <id>] [--timestamp 10:42]`
- `pnpm cairn progress <planId> [--topic <id> --done] [--resource <id> --status completed] [--srs <id> --quality good]`
