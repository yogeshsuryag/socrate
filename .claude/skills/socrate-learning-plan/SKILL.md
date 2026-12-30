---
name: socrate-learning-plan
description: Unattended workflow for any coding agent (Claude Code, Codex, Cursor, Gemini CLI, OpenCode) to install and start Socrate locally, research real resources with the agent's own model and web search (no API key needed), validate and verify every link with the Socrate CLI, import the finished learning plan, and return the local URL.
---

# Socrate Learning Plan — Unattended Coding-Agent Skill

Use this skill whenever the user asks you to build a structured learning plan, curriculum, skill tree, or study workspace in **Socrate**—even if they only give you a subject name.

**Core principle:** Do all curriculum design and web research with your own model and web tools. Never ask the user for an OpenAI/LLM API key, and never interrupt the user for missing preferences when sensible defaults apply.

## 0. Locate the Socrate repository

- If you are already inside the Socrate repo (contains `package.json` with `"socrate": "tsx cli/socrate.ts"`), run commands here.
- If this skill was installed globally, read the sibling file `.socrate-repo-path` beside this `SKILL.md` (or check `SOCRATE_REPO_PATH`) and `cd` into that directory before running `pnpm socrate` commands.

## 1. Defaults (proceed immediately from just a subject)

If the user omitted any field, apply these defaults without stopping to ask:

| Field | Default |
|---|---|
| `subject` | Required — inferred from user request |
| `level` | `"intermediate"` (`"beginner"` if they say "from scratch" / "new to"; `"advanced"` if they ask for internals/frontier) |
| `weeklyHours` | `6` |
| `learningStyle` | `"hands-on"` (options: `"visual"`, `"auditory"`, `"hands-on"`, `"reading"`) |
| `goal` | `"Build practical working mastery of <subject> through verified lectures, readings, and a concrete capstone project."` |
| `totalWeeks` | `4` (scale to `6–8` for broad subjects or `< 5` hrs/week) |

## 2. Ensure Socrate is installed and running locally (unattended)

Run these non-interactive JSON commands from the Socrate repo root:

```bash
pnpm install
pnpm -s socrate setup
pnpm -s socrate start
```

- `pnpm install` must run first on a fresh copy, because the CLI itself needs the installed dependencies. If `pnpm` is missing, use `corepack enable pnpm` or prefix commands with `npx -y pnpm`.
- `setup` builds `dist/` if it is missing.
- `start` is idempotent: if Socrate is already running, it returns the existing URL without error; otherwise it starts the local server in the background and waits until `/api/health` passes.
- Save the returned `appUrl` (default `http://127.0.0.1:3456/app`) to report at the end.

## 3. Build the 6-part curriculum using your own model + web access

Read `references/schema.json` and `references/example-plan.json` beside this `SKILL.md` (or run `pnpm -s socrate schema`). Design all six sections tailored to `subject`, `level`, `weeklyHours`, `learningStyle`, and `goal`:

1. **Prerequisite Skill Tree (`skillTree`)**: 5–8 topic nodes across `foundation`, `core`, `applied`, and `mastery` tiers with explicit `prerequisites` IDs, `complexity` (1–5), `estimatedHours`, `keyConcepts`, and `completed: false`.
2. **Timed Weekly Roadmap (`roadmap`)**: 3–6 weekly milestones (`weekStart`, `weekEnd`, `title`, `objective`, `estimatedHours`, `topicIds`, `deliverable`) sized realistically to `weeklyHours`.
3. **Ranked Real Resources (`resources`)**: 6–10 real, currently live resources (`video`, `reading`, `interactive`, `project`) ranked `1..N` and linked to valid `topicId`s:
   - Prefer real, well-known **YouTube lectures/talks** (11-char `youtubeId` + `https://www.youtube.com/watch?v=<id>`) so they play embedded inside Socrate's Study Studio with timestamped note-taking.
   - Pair with authoritative **readings, papers, docs, or interactive labs** from real URLs you verified via web search/fetch.
   - Never invent or guess a YouTube ID or URL.
4. **Practice Exercises & SM-2 Spaced Repetition (`exercises`, `srsCards`)**:
   - 3–6 hands-on `exercises` (`"exercise"`, `"scenario"`, or `"checkpoint"`) with concrete `prompt`, `successCriteria`, and `estimatedMinutes`.
   - 5–8 `srsCards` with sharp `front`/`back` Q&A, `intervalDays: 0`, `easeFactor: 2.5`, `repetitions: 0`, `nextReviewAt` set to today's ISO timestamp.
5. **Progress Checkpoints & Self-Assessment Rubric (`assessmentCriteria`)**:
   - 4–6 concrete `assessmentCriteria` with `dimension`, `indicator`, `evidencePrompt`, and initial `rating: "not_yet"`.
6. **Balanced Weekly Schedule (`schedule`)**:
   - 5–7 `schedule` blocks across `Mon`–`Sun` summing close to `weeklyHours * 60` minutes, balanced across `theory`, `practice`, `review`, and `rest`, all with `completed: false`.

## 4. Validate, verify every link, and fix failures automatically

Write the plan to a temporary JSON file (e.g. `/tmp/socrate-plan-<slug>.json`) and run:

```bash
pnpm -s socrate validate /tmp/socrate-plan-<slug>.json
pnpm -s socrate verify-links /tmp/socrate-plan-<slug>.json --write
```

- If `validate` exits `2`: inspect the JSON `issues` array (schema errors or broken `topicId` / `prerequisites` references), fix the JSON file, and re-run until exit `0`.
- If `verify-links` exits `2`: inspect every item in `results` where `ok: false` (dead URL, 404, or YouTube video whose oEmbed failed / disabled embedding). Search for a real working replacement, update the JSON file, and re-run `pnpm -s socrate verify-links <file> --write` until exit `0`.
- `--write` automatically populates accurate `embeddable: true | false` flags (from `X-Frame-Options` / `Content-Security-Policy`) and normalized `youtubeId` fields.

## 5. Import into Socrate and verify live sync

```bash
pnpm -s socrate import /tmp/socrate-plan-<slug>.json
```

- `import` validates and writes atomically to the shared `data/socrate-data.json` store.
- If Socrate is open in the user's browser, the app receives the new plan automatically over `/api/events` (SSE) with **no manual reload**.
- Optional follow-up commands for ongoing study:
  - `pnpm -s socrate list` / `pnpm -s socrate get <planId>`
  - `pnpm -s socrate add-note <planId> --topic <id> --resource <id> --timestamp 10:42 --content "..."`
  - `pnpm -s socrate progress <planId> --topic <id> --done`
  - `pnpm -s socrate progress <planId> --srs <cardId> --quality good`

## 6. Report to the user

End with a concise summary containing:
- The plan title, level, weekly hours, and counts (topics, verified resources, SRS cards, weekly milestones).
- How many links passed verification (and any non-embeddable readings marked for one-click external open).
- The local URL to open Socrate right away (e.g. `http://127.0.0.1:3456/app`).
