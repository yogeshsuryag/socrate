# Socrate — Structured Learning System

Socrate is a local-first structured learning workspace that turns a learning goal into a **skill tree**, **timed roadmap**, **ranked playlist of embedded videos and readings**, **timestamped study notebook**, **SM-2 spaced repetition deck**, **assessment rubric**, and **weekly study schedule**.

It ships with three fully populated starter paths tailored for ML and AI engineering—every YouTube lecture and reading link verified—plus a local API server, an **MCP server** for AI agents, and a reusable **agent skill** (`skills/socrate-learning-plan/SKILL.md`).

## Features

- **Studio (Embedded Learning & Timestamped Notes)**:
  - YouTube lectures play in an embedded player with live time tracking.
  - Readings that allow framing open in-app; frame-blocked publishers open one click away with clear attribution (never rehosted).
  - Pin notes to exact video timestamps (`@ MM:SS`) and click any timestamp chip to jump straight back to that moment.
  - Export all plan notes as clean Markdown (`.md` download or clipboard copy).
- **Interactive Skill Tree**: Layered progression (`Foundation → Core → Applied → Mastery`) with complexity levels (1–5), prerequisite highlighting, and one-click jump to Studio.
- **Timed Roadmap**: Weekly milestones sized to your `weeklyHours` budget with concrete deliverables.
- **Practice & SM-2 Spaced Repetition**: Working 4-grade SM-2 review queue (`Again`, `Hard`, `Good`, `Easy`) alongside exercises, real-world scenarios, and checkpoints.
- **Progress & Assessment Rubric**: Observable mastery indicators and 4-level self-assessment criteria (`Not Yet` → `Mastered`).
- **Weekly Study Schedule**: 7-day plan balancing Theory, Practice, Spaced Review, and Rest.
- **Create, Import & BYO-Key Plans**: Build manually, import validated JSON, or draft with a local-only OpenAI-compatible API key (stored strictly in `localStorage`, never committed, never fabricating URLs).
- **Shared Storage & Static Fallback**: Runs against a local Node API server sharing `data/socrate-data.json` with the MCP server, and gracefully falls back to browser `localStorage` when served as a static build.

## Run Unattended with Any Coding Agent (No API Key Needed)

Socrate ships with a portable **Agent Skill** (`skills/socrate-learning-plan/SKILL.md`), root agent discovery files (`AGENTS.md`, `CLAUDE.md`, `GEMINI.md`), and a non-interactive JSON CLI (`pnpm socrate`). Any coding agent — **Claude Code, Codex, Cursor, Gemini CLI, or OpenCode** — can install and start Socrate locally, research real resources with its own model and web access, verify every link, and import the plan unattended.

Just give your coding agent a prompt like:
> *"Use the socrate-learning-plan skill to build a learning plan for Distributed Consensus & Raft."*

### Install the Skill with the Vercel Skills CLI

Install `socrate-learning-plan` into any project with [Vercel's skills CLI](https://github.com/vercel-labs/skills) ([skills.sh](https://skills.sh)):

```bash
npx skills add yogeshsuryag/socrate
```

Useful variants:

```bash
npx skills add yogeshsuryag/socrate --list                          # show the available skill without installing
npx skills add yogeshsuryag/socrate --skill socrate-learning-plan -y # non-interactive, detected agents
npx skills add yogeshsuryag/socrate -a claude-code -y               # target Claude Code (.claude/skills/)
npx skills add yogeshsuryag/socrate -a codex -a cursor -y           # target other agents (.agents/skills/)
npx skills add yogeshsuryag/socrate -g -a claude-code -y            # install globally for Claude Code (~/.claude/skills/)
```

A project install puts the skill in the agent's skills folder of the current project, for example `.claude/skills/socrate-learning-plan/` or `.agents/skills/socrate-learning-plan/`. A global install (`-g`) puts it in the matching folder under your home directory. The whole skill folder comes along, including `references/` and `scripts/locate-repo.mjs`. When the skill runs outside this repo, the agent uses that locator to find an existing Socrate checkout (through `SOCRATE_REPO_PATH`, a `.socrate-repo-path` pointer, or `~/Projects/socrate`), or to clone `https://github.com/yogeshsuryag/socrate` into `~/Projects/socrate` if there is none.

The canonical copy is `skills/socrate-learning-plan/`. The copies in `.agents/skills/`, `.claude/skills/`, and `.cursor/skills/` are mirrors for agents working inside this repo. The skills CLI treats copies with the same name as one skill, so `--list` shows `socrate-learning-plan` once.

### Global Skill Installation from a Local Checkout
```bash
pnpm skills:install-global
```
This installs `socrate-learning-plan` into `~/.agents/skills/`, `~/.claude/skills/`, and `~/.cursor/skills/` with a `.socrate-repo-path` pointer back to this repo. To keep repo-local mirrors (`.agents/skills`, `.claude/skills`, `.cursor/skills`) in sync after editing `skills/socrate-learning-plan/`, run `pnpm skills:sync`.

### Non-Interactive CLI (`pnpm socrate <command>`)
All commands emit JSON and exit `0` (ok), `1` (error), or `2` (validation/link failure). Plans imported via CLI appear automatically in any open Socrate browser tab over SSE (`/api/events`) without reloading.

```bash
pnpm install                         # required once on a fresh copy
pnpm socrate setup                     # build dist/ if missing
pnpm socrate start                     # start local server in background (idempotent), prints URL
pnpm socrate status                    # check running status, port, and plan count
pnpm socrate stop                      # stop background server
pnpm socrate schema                    # print LearningPlan JSON schema
pnpm socrate validate <file.json>      # validate Zod schema + topicId/prerequisite integrity
pnpm socrate verify-links <file.json> --write  # check YouTube oEmbed + HTTP reachability & iframe headers
pnpm socrate import <file.json>        # validate and import into data/socrate-data.json
pnpm socrate list                      # list all plans with progress & due SRS counts
pnpm socrate get <planId>              # fetch full plan JSON
pnpm socrate notes <planId>            # list notes for a plan
pnpm socrate add-note <planId> --content "..." --timestamp 10:42
pnpm socrate progress <planId> --topic <id> --done
```

## Quick Start

```bash
pnpm install
pnpm dev
```

- Web app: `http://localhost:5173`
- Local API server: `http://127.0.0.1:3456`
- Shared data file: `./data/socrate-data.json` (override with `SOCRATE_DATA_PATH`)

### Production Build & Tests

```bash
pnpm test
pnpm typecheck
pnpm build
```

## MCP Server Configuration

Socrate includes a stdio MCP server at `mcp/index.ts` exposing 6 tools:
- `list_plans` — list plans with completion stats and due SRS counts
- `get_plan` — fetch full plan details by ID
- `upsert_plan` — create or update a plan from validated JSON
- `list_notes` — read notes (or export Markdown) filtered by plan/topic/resource
- `add_note` — add a topic, resource, or timestamped video note
- `update_progress` — update resource status, topic mastery, milestones, exercises, rubric ratings, schedule blocks, or SM-2 SRS reviews

Example MCP client config (Cursor / Claude Desktop):

```json
{
  "mcpServers": {
    "socrate": {
      "command": "pnpm",
      "args": ["--dir", "/workspace/learning-system", "mcp"],
      "env": {
        "SOCRATE_DATA_PATH": "/workspace/learning-system/data/socrate-data.json"
      }
    }
  }
}
```

## Agent Skill

Copy or reference `skills/socrate-learning-plan/SKILL.md` so agents know how to verify YouTube IDs (via oEmbed) and reading URLs before saving a plan through `upsert_plan`.

## Plan JSON Schema

The canonical Zod schema lives in `shared/schema.ts` (`LearningPlanSchema`). Top-level fields:

```json
{
  "id": "my-plan-slug",
  "subject": "Subject Title",
  "tagline": "Short summary",
  "level": "beginner | intermediate | advanced",
  "weeklyHours": 5,
  "learningStyle": "visual | auditory | hands-on | reading",
  "goal": "Concrete target outcome",
  "createdAt": "2026-12-29T12:00:00.000Z",
  "updatedAt": "2026-12-29T12:00:00.000Z",
  "skillTree": [],
  "roadmap": [],
  "resources": [],
  "exercises": [],
  "srsCards": [],
  "assessmentCriteria": [],
  "schedule": []
}
```
