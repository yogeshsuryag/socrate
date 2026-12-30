import fs from "node:fs";
import path from "node:path";
import {
  LearningPlanSchema,
  NoteSchema,
  StoreDataSchema,
  type LearningPlan,
  type MasteryLevel,
  type Note,
  type ResourceStatus,
  type StoreData,
} from "./schema";
import { reviewSrsCard, type ReviewQuality } from "./srs";
import { STARTER_NOTES, STARTER_PLANS } from "./starter-plans";

export function resolveDataPath(): string {
  if (process.env.SOCRATE_DATA_PATH) {
    return path.resolve(process.env.SOCRATE_DATA_PATH);
  }
  return path.resolve(process.cwd(), "data", "socrate-data.json");
}

function getDefaultData(): StoreData {
  return {
    version: 1,
    plans: structuredClone(STARTER_PLANS),
    notes: structuredClone(STARTER_NOTES),
  };
}

export class SocrateStore {
  private readonly filePath: string;

  constructor(filePath: string = resolveDataPath()) {
    this.filePath = filePath;
  }

  getFilePath(): string {
    return this.filePath;
  }

  read(): StoreData {
    if (!fs.existsSync(this.filePath)) {
      const seeded = getDefaultData();
      this.write(seeded);
      return seeded;
    }
    try {
      const raw = fs.readFileSync(this.filePath, "utf8");
      const parsed = JSON.parse(raw);
      return StoreDataSchema.parse(parsed);
    } catch {
      const seeded = getDefaultData();
      this.write(seeded);
      return seeded;
    }
  }

  write(data: StoreData): void {
    const dir = path.dirname(this.filePath);
    fs.mkdirSync(dir, { recursive: true });
    const tmp = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + "\n", "utf8");
    fs.renameSync(tmp, this.filePath);
  }

  listPlans(): LearningPlan[] {
    return this.read().plans;
  }

  getPlan(planId: string): LearningPlan | undefined {
    return this.read().plans.find((p) => p.id === planId);
  }

  upsertPlan(input: unknown): LearningPlan {
    const plan = LearningPlanSchema.parse(input);
    const data = this.read();
    const idx = data.plans.findIndex((p) => p.id === plan.id);
    const updated: LearningPlan = {
      ...plan,
      updatedAt: new Date().toISOString(),
    };
    if (idx >= 0) {
      data.plans[idx] = updated;
    } else {
      data.plans.unshift(updated);
    }
    this.write(data);
    return updated;
  }

  deletePlan(planId: string): boolean {
    const data = this.read();
    const before = data.plans.length;
    data.plans = data.plans.filter((p) => p.id !== planId);
    data.notes = data.notes.filter((n) => n.planId !== planId);
    if (data.plans.length === before) return false;
    this.write(data);
    return true;
  }

  listNotes(planId?: string, topicId?: string, resourceId?: string): Note[] {
    return this.read().notes.filter((n) => {
      if (planId && n.planId !== planId) return false;
      if (topicId && n.topicId !== topicId) return false;
      if (resourceId && n.resourceId !== resourceId) return false;
      return true;
    });
  }

  addNote(input: {
    planId: string;
    topicId?: string;
    resourceId?: string;
    timestampSec?: number;
    content: string;
  }): Note {
    const data = this.read();
    const now = new Date().toISOString();
    const note = NoteSchema.parse({
      id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      planId: input.planId,
      topicId: input.topicId,
      resourceId: input.resourceId,
      timestampSec: input.timestampSec,
      content: input.content.trim(),
      createdAt: now,
      updatedAt: now,
    });
    data.notes.push(note);
    this.write(data);
    return note;
  }

  updateNote(noteId: string, content: string): Note | undefined {
    const data = this.read();
    const note = data.notes.find((n) => n.id === noteId);
    if (!note) return undefined;
    note.content = content.trim();
    note.updatedAt = new Date().toISOString();
    this.write(data);
    return note;
  }

  deleteNote(noteId: string): boolean {
    const data = this.read();
    const before = data.notes.length;
    data.notes = data.notes.filter((n) => n.id !== noteId);
    if (data.notes.length === before) return false;
    this.write(data);
    return true;
  }

  updateProgress(
    planId: string,
    patch: {
      resourceId?: string;
      resourceStatus?: ResourceStatus;
      topicId?: string;
      topicCompleted?: boolean;
      milestoneId?: string;
      milestoneCompleted?: boolean;
      exerciseId?: string;
      exerciseCompleted?: boolean;
      criterionId?: string;
      criterionRating?: MasteryLevel;
      scheduleBlockId?: string;
      scheduleCompleted?: boolean;
      srsCardId?: string;
      srsQuality?: ReviewQuality;
    }
  ): LearningPlan | undefined {
    const data = this.read();
    const plan = data.plans.find((p) => p.id === planId);
    if (!plan) return undefined;

    if (patch.resourceId && patch.resourceStatus) {
      const r = plan.resources.find((x) => x.id === patch.resourceId);
      if (r) r.status = patch.resourceStatus;
    }
    if (patch.topicId !== undefined && patch.topicCompleted !== undefined) {
      const t = plan.skillTree.find((x) => x.id === patch.topicId);
      if (t) t.completed = patch.topicCompleted;
    }
    if (patch.milestoneId !== undefined && patch.milestoneCompleted !== undefined) {
      const m = plan.roadmap.find((x) => x.id === patch.milestoneId);
      if (m) m.completed = patch.milestoneCompleted;
    }
    if (patch.exerciseId !== undefined && patch.exerciseCompleted !== undefined) {
      const e = plan.exercises.find((x) => x.id === patch.exerciseId);
      if (e) e.completed = patch.exerciseCompleted;
    }
    if (patch.criterionId && patch.criterionRating) {
      const c = plan.assessmentCriteria.find((x) => x.id === patch.criterionId);
      if (c) c.rating = patch.criterionRating;
    }
    if (patch.scheduleBlockId !== undefined && patch.scheduleCompleted !== undefined) {
      const b = plan.schedule.find((x) => x.id === patch.scheduleBlockId);
      if (b) b.completed = patch.scheduleCompleted;
    }
    if (patch.srsCardId && patch.srsQuality) {
      const idx = plan.srsCards.findIndex((x) => x.id === patch.srsCardId);
      if (idx >= 0) {
        plan.srsCards[idx] = reviewSrsCard(plan.srsCards[idx], patch.srsQuality);
      }
    }

    plan.updatedAt = new Date().toISOString();
    this.write(data);
    return plan;
  }
}
