---
name: socrate-learning-plan
description: Unattended workflow for any coding agent (Claude Code, Codex, Cursor, Gemini CLI, OpenCode) to install and start Socrate locally, research real resources with the agent's own model and web search (no API key needed), validate and verify every link with the Socrate CLI, import the finished learning plan, and return the local URL.
---

# Socrate Learning Plan — Unattended Coding-Agent Skill

Use this skill whenever the user asks you to build a structured learning plan, curriculum, skill tree, or study workspace in **Socrate**—even if they only give you a subject name.

**Core principle:** Do all curriculum design and web research with your own model and web tools. Never ask the user for an OpenAI/LLM API key, and never interrupt the user for missing preferences when sensible defaults apply.

## 0. Locate (or fetch) the Socrate repository

This skill may be running inside the Socrate repo, or it may have been installed somewhere else: into another project or globally by `npx skills add yogeshsuryag/socrate`, or by `pnpm skills:install-global`. Either way, first find the Socrate checkout. **All Socrate CLI commands in the later steps run from the Socrate repo root**, never from the folder where this skill happens to be installed.

Run the locator that ships inside this skill folder, next to this `SKILL.md`. Replace `<skill-dir>` with the absolute path of the directory that contains this `SKILL.md`:

```bash
node "<skill-dir>/scripts/locate-repo.mjs"
```

It prints JSON such as `{ "ok": true, "repoPath": "/home/you/Projects/socrate", "source": "...", "cloned": false }` and never prompts. It looks, in order, at:

1. the current directory and its parents (you are inside a Socrate checkout);
2. the `SOCRATE_REPO_PATH` environment variable;
3. a `.socrate-repo-path` file beside this `SKILL.md` (written by `pnpm skills:install-global`);
4. `~/.socrate-repo-path`;
5. `~/Projects/socrate`, `~/projects/socrate`, and `~/.socrate/repo`;
6. if none of those is a Socrate checkout, it runs `git clone https://github.com/yogeshsuryag/socrate ~/Projects/socrate` (or `~/.socrate/repo` if `~/Projects/socrate` already exists and is something else) and returns that path with `"cloned": true`.

Save `repoPath` and run every later Socrate command inside it, for example:

```bash
cd "<repoPath>" && pnpm -s socrate status
```

If the locator exits `1`, read its `error` (for example git or the network is unavailable) and fix that cause. Do not ask the user where Socrate is unless cloning is impossible.

If you cannot run the locator, do the same search by hand in the same order, and clone the repo yourself if it is missing.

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

Run these non-interactive JSON commands from the Socrate repo root (`repoPath` from step 0):

```bash
cd "<repoPath>"
pnpm install
pnpm -s socrate setup
pnpm -s socrate start
```

- `pnpm install` must run first on a fresh copy, because the CLI itself needs the installed dependencies.
- If `pnpm` is not on `PATH`, do not stop and do not install anything system-wide. Use `npx -y pnpm@10` in place of `pnpm` for the install, and build before starting, because `setup` and `start` call `pnpm` internally:

  ```bash
  npx -y pnpm@10 install
  npx -y pnpm@10 build
  npx -y pnpm@10 -s socrate start
  ```

  Then use `npx -y pnpm@10 -s socrate <command>` for the remaining commands.
- `setup` builds `dist/` if it is missing.
- `start` is idempotent: if Socrate is already running, it returns the existing URL without error; otherwise it starts the local server in the background and waits until `/api/health` passes.
- Save the returned `appUrl` (default `http://127.0.0.1:3456/app`) to report at the end.

## 3. Build the 6-part curriculum using your own model + web access

Read `references/schema.json` and `references/example-plan.json` in this skill's own folder, beside this `SKILL.md` (paths are relative to `<skill-dir>`, not to the Socrate repo), or run `pnpm -s socrate schema` from the repo root. Design all six sections tailored to `subject`, `level`, `weeklyHours`, `learningStyle`, and `goal`:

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
