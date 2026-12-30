import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { LearningPlanSchema } from "../shared/schema";
import {
  computePlanStats,
  exportNotesToMarkdown,
  formatTimestamp,
  parseTimestamp,
  reviewSrsCard,
} from "../shared/srs";
import { STARTER_PLANS } from "../shared/starter-plans";
import type { Note } from "../shared/schema";

const SAMPLE_NOTES: Note[] = [
  {
    id: "note-starter-1",
    planId: "llm-systems-internals",
    topicId: "llm-t2",
    resourceId: "llm-r1",
    timestampSec: 642,
    content: "Key intuition: embeddings aren't static dictionary entries—attention layers iteratively refine each token vector inside the shared residual stream.",
    createdAt: "2026-12-28T14:15:00.000Z",
    updatedAt: "2026-12-28T14:15:00.000Z",
  },
  {
    id: "note-starter-2",
    planId: "llm-systems-internals",
    topicId: "llm-t3",
    resourceId: "llm-r2",
    timestampSec: 495,
    content: "W_Q and W_K project into a lower-dimensional shared matching space (d_head = 64 or 128). Mask future tokens to -inf BEFORE softmax so probabilities sum to 1.",
    createdAt: "2026-12-29T08:30:00.000Z",
    updatedAt: "2026-12-29T08:30:00.000Z",
  },
  {
    id: "note-starter-3",
    planId: "production-ai-agents",
    topicId: "ag-t1",
    resourceId: "ag-r1",
    timestampSec: 318,
    content: "Start with the simplest composable workflow first. Reach for an autonomous agent loop only when the number of steps cannot be predicted ahead of time.",
    createdAt: "2026-12-29T09:10:00.000Z",
    updatedAt: "2026-12-29T09:10:00.000Z",
  },
];

import { SocrateStore } from "../shared/storage";

describe("Starter plans & schema integrity", () => {
  it("validates all 3 starter learning paths against LearningPlanSchema", () => {
    expect(STARTER_PLANS.length).toBe(3);
    for (const plan of STARTER_PLANS) {
      const parsed = LearningPlanSchema.parse(plan);
      expect(parsed.skillTree.length).toBeGreaterThanOrEqual(4);
      expect(parsed.roadmap.length).toBeGreaterThanOrEqual(2);
      expect(parsed.resources.length).toBeGreaterThanOrEqual(5);
      expect(parsed.exercises.length).toBeGreaterThanOrEqual(2);
      expect(parsed.srsCards.length).toBeGreaterThanOrEqual(2);
      expect(parsed.assessmentCriteria.length).toBeGreaterThanOrEqual(2);
      expect(parsed.schedule.length).toBeGreaterThanOrEqual(5);
    }
  });
});

describe("SM-2 spaced repetition & timestamps", () => {
  it("schedules intervals properly on Good/Easy and resets on Again", () => {
    const base = STARTER_PLANS[0].srsCards[0];
    const now = new Date("2026-12-29T12:00:00.000Z");

    const r1 = reviewSrsCard(base, 3, now);
    expect(r1.repetitions).toBe(1);
    expect(r1.intervalDays).toBe(1);

    const r2 = reviewSrsCard(r1, 3, now);
    expect(r2.repetitions).toBe(2);
    expect(r2.intervalDays).toBe(6);

    const reset = reviewSrsCard(r2, 1, now);
    expect(reset.repetitions).toBe(0);
    expect(reset.intervalDays).toBe(1);
  });

  it("formats and parses timestamps cleanly", () => {
    expect(formatTimestamp(642)).toBe("10:42");
    expect(formatTimestamp(3665)).toBe("1:01:05");
    expect(parseTimestamp("10:42")).toBe(642);
    expect(parseTimestamp("1:01:05")).toBe(3665);
  });

  it("exports timestamped notes to Markdown with YouTube deep links", () => {
    const md = exportNotesToMarkdown(STARTER_PLANS[0], SAMPLE_NOTES);
    expect(md).toContain("# LLM Systems & Transformer Internals — Study Notes");
    expect(md).toContain("https://www.youtube.com/watch?v=wjZofJX0v4M&t=642s");
  });
});

describe("SocrateStore shared persistence", () => {
  it("seeds, persists notes, and updates progress atomically", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "socrate-test-"));
    const dataPath = path.join(tmpDir, "socrate-data.json");
    const store = new SocrateStore(dataPath);

    const plans = store.listPlans();
    expect(plans.length).toBe(3);

    const note = store.addNote({
      planId: plans[0].id,
      topicId: plans[0].skillTree[0].id,
      resourceId: plans[0].resources[0].id,
      timestampSec: 120,
      content: "Test pinned note",
    });
    expect(store.listNotes(plans[0].id).some((n) => n.id === note.id)).toBe(true);

    const updated = store.updateProgress(plans[0].id, {
      resourceId: plans[0].resources[0].id,
      resourceStatus: "completed",
      srsCardId: plans[0].srsCards[0].id,
      srsQuality: 4,
    });
    expect(updated).toBeDefined();
    expect(computePlanStats(updated!).percentComplete).toBeGreaterThan(0);

    fs.rmSync(tmpDir, { recursive: true, force: true });
  });
});
