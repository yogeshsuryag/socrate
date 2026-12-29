# Cairn — Structured Learning System

Cairn is a local-first structured learning workspace that turns a learning goal into a **skill tree**, **timed roadmap**, **ranked playlist of embedded videos and readings**, **timestamped study notebook**, **SM-2 spaced repetition deck**, **assessment rubric**, and **weekly study schedule**.

It ships with three fully populated starter paths tailored for ML and AI engineering—every YouTube lecture and reading link verified—plus a local API server, an **MCP server** for AI agents, and a reusable **agent skill** (`skills/cairn-learning-plan/SKILL.md`).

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
- **Shared Storage & Static Fallback**: Runs against a local Node API server sharing `data/cairn-data.json` with the MCP server, and gracefully falls back to browser `localStorage` when served as a static build.

## Run Unattended with Any Coding Agent (No API Key Needed)

Cairn ships with a portable **Agent Skill** (`skills/cairn-learning-plan/SKILL.md`), root agent discovery files (`AGENTS.md`, `CLAUDE.md`, `GEMINI.md`), and a non-interactive JSON CLI (`pnpm cairn`). Any coding agent — **Claude Code, Codex, Cursor, Gemini CLI, or OpenCode** — can install and start Cairn locally, research real resources with its own model and web access, verify every link, and import the plan unattended.

Just give your coding agent a prompt like:
> *"Use the cairn-learning-plan skill to build a learning plan for Distributed Consensus & Raft."*

### Global Skill Installation (use Cairn from any folder)
```bash
pnpm skills:install-global
```
This installs `cairn-learning-plan` into `~/.agents/skills/`, `~/.claude/skills/`, and `~/.cursor/skills/` with a `.cairn-repo-path` pointer back to this repo. To keep repo-local mirrors (`.agents/skills`, `.claude/skills`, `.cursor/skills`) in sync after editing `skills/cairn-learning-plan/`, run `pnpm skills:sync`.

### Non-Interactive CLI (`pnpm cairn <command>`)
All commands emit JSON and exit `0` (ok), `1` (error), or `2` (validation/link failure). Plans imported via CLI appear automatically in any open Cairn browser tab over SSE (`/api/events`) without reloading.

```bash
pnpm install                         # required once on a fresh copy
pnpm cairn setup                     # build dist/ if missing
pnpm cairn start                     # start local server in background (idempotent), prints URL
pnpm cairn status                    # check running status, port, and plan count
pnpm cairn stop                      # stop background server
pnpm cairn schema                    # print LearningPlan JSON schema
pnpm cairn validate <file.json>      # validate Zod schema + topicId/prerequisite integrity
pnpm cairn verify-links <file.json> --write  # check YouTube oEmbed + HTTP reachability & iframe headers
pnpm cairn import <file.json>        # validate and import into data/cairn-data.json
pnpm cairn list                      # list all plans with progress & due SRS counts
pnpm cairn get <planId>              # fetch full plan JSON
pnpm cairn notes <planId>            # list notes for a plan
pnpm cairn add-note <planId> --content "..." --timestamp 10:42
pnpm cairn progress <planId> --topic <id> --done
```

## Quick Start

```bash
pnpm install
pnpm dev
```

- Web app: `http://localhost:5173`
- Local API server: `http://127.0.0.1:3456`
- Shared data file: `./data/cairn-data.json` (override with `CAIRN_DATA_PATH`)

### Production Build & Tests

```bash
pnpm test
pnpm typecheck
pnpm build
```

## MCP Server Configuration

Cairn includes a stdio MCP server at `mcp/index.ts` exposing 6 tools:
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
    "cairn": {
      "command": "pnpm",
      "args": ["--dir", "/workspace/learning-system", "mcp"],
      "env": {
        "CAIRN_DATA_PATH": "/workspace/learning-system/data/cairn-data.json"
      }
    }
  }
}
```

## Agent Skill

Copy or reference `skills/cairn-learning-plan/SKILL.md` so agents know how to verify YouTube IDs (via oEmbed) and reading URLs before saving a plan through `upsert_plan`.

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
