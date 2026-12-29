---
name: cairn-learning-plan
description: Build a verified, structured learning plan JSON for Cairn (skill tree, timed roadmap, ranked verified resources, practice/SRS, rubric, and weekly schedule) and save it via Cairn's MCP server or JSON import.
---

# Cairn Learning Plan Authoring Skill

Use this skill whenever the user wants a new structured learning plan inside **Cairn**.

## 1. Gather the 5 Inputs

Confirm or infer from the user:
1. **subject** — What they want to learn (e.g. "LLM Systems & Transformer Internals")
2. **level** — `beginner` | `intermediate` | `advanced`
3. **weeklyHours** — Realistic weekly study budget (e.g. `5` or `6`)
4. **learningStyle** — `visual` | `auditory` | `hands-on` | `reading`
5. **goal** — Concrete, observable outcome they want to achieve

## 2. Verify Every Resource URL Before Including It

**Never fabricate or guess a YouTube ID or reading URL.**
- **YouTube videos**: Verify each candidate 11-character video ID with YouTube oEmbed:
  `GET https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=<ID>&format=json`
  Include `youtubeId` and `embeddable: true` only when oEmbed returns HTTP 200.
- **Readings / Docs / Projects**: Run an HTTP HEAD/GET check and confirm HTTP 200.
  Set `embeddable: true` only when neither `X-Frame-Options: DENY/SAMEORIGIN` nor `CSP frame-ancestors 'none'/'self'` blocks framing; otherwise set `embeddable: false` so Cairn shows a one-click external launch card.
- If you cannot verify a link, leave `url: ""`, omit `youtubeId`, and set `needsVerification: true`.

## 3. Produce All 6 Curriculum Outputs

Construct a single JSON object matching `LearningPlanSchema` in `shared/schema.ts`:
1. `skillTree`: 4–8 `TopicNode` items across tiers (`foundation`, `core`, `applied`, `mastery`) with `complexity` (1–5), `estimatedHours`, `prerequisites` (array of topic IDs), and `keyConcepts`.
2. `roadmap`: Timed weekly `Milestone` blocks whose `estimatedHours` fit `weeklyHours`, each with a concrete `deliverable`.
3. `resources`: Ranked playlist (`rank: 1..N`) mixing `video`, `reading`, `interactive`, and `project` items linked to `topicId`, with `whyItMatters`.
4. `exercises` & `srsCards`: Practical `exercise`, `scenario`, and `checkpoint` prompts with `successCriteria`, plus SM-2 `srsCards` (`easeFactor: 2.5`, `intervalDays: 0`, `repetitions: 0`, `nextReviewAt` set to current ISO timestamp).
5. `assessmentCriteria`: Observable rubric dimensions with `indicator`, `evidencePrompt`, and initial `rating: "not_yet"`.
6. `schedule`: Mon–Sun `ScheduleBlock` entries balancing `theory`, `practice`, `review`, and `rest` within `weeklyHours`.

## 4. Save Into Cairn

- **Via MCP server**: Call `upsert_plan` with `{ planJson: JSON.stringify(plan) }`.
- **Without MCP**: Give the user the JSON file to import via **New Plan → Import JSON**.
