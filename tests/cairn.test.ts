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
import { STARTER_NOTES, STARTER_PLANS } from "../shared/starter-plans";
import { CairnStore } from "../shared/storage";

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
    const md = exportNotesToMarkdown(STARTER_PLANS[0], STARTER_NOTES);
    expect(md).toContain("# LLM Systems & Transformer Internals — Study Notes");
    expect(md).toContain("https://www.youtube.com/watch?v=wjZofJX0v4M&t=642s");
  });
});

describe("CairnStore shared persistence", () => {
  it("seeds, persists notes, and updates progress atomically", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "cairn-test-"));
    const dataPath = path.join(tmpDir, "cairn-data.json");
    const store = new CairnStore(dataPath);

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
