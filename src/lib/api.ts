import type { LearningPlan, MasteryLevel, Note, ResourceStatus, StoreData } from "@shared/schema";
import { reviewSrsCard, type ReviewQuality } from "@shared/srs";
import { STARTER_NOTES, STARTER_PLANS } from "@shared/starter-plans";

const LOCAL_STORAGE_KEY = "socrate.store.v1";

export type SyncMode = "server" | "local";

function readLocalStore(): StoreData {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StoreData;
      if (Array.isArray(parsed.plans) && Array.isArray(parsed.notes)) {
        return parsed;
      }
    }
  } catch {
    // ignore corrupted local storage
  }
  const seeded: StoreData = {
    version: 1,
    plans: structuredClone(STARTER_PLANS),
    notes: structuredClone(STARTER_NOTES),
  };
  writeLocalStore(seeded);
  return seeded;
}

function writeLocalStore(data: StoreData): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore quota errors
  }
}

export async function loadInitialState(): Promise<{ data: StoreData; mode: SyncMode }> {
  try {
    const res = await fetch("/api/state", { headers: { Accept: "application/json" } });
    if (res.ok) {
      const data = (await res.json()) as StoreData;
      writeLocalStore(data);
      return { data, mode: "server" };
    }
  } catch {
    // static build or local API not running -> fall back cleanly to browser storage
  }
  return { data: readLocalStore(), mode: "local" };
}

export async function apiUpsertPlan(plan: LearningPlan, mode: SyncMode): Promise<LearningPlan> {
  if (mode === "server") {
    const res = await fetch("/api/plans", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(plan),
    });
    if (res.ok) {
      const json = (await res.json()) as { plan: LearningPlan };
      return json.plan;
    }
  }
  const local = readLocalStore();
  const idx = local.plans.findIndex((p) => p.id === plan.id);
  const updated = { ...plan, updatedAt: new Date().toISOString() };
  if (idx >= 0) local.plans[idx] = updated;
  else local.plans.unshift(updated);
  writeLocalStore(local);
  return updated;
}

export async function apiDeletePlan(planId: string, mode: SyncMode): Promise<void> {
  if (mode === "server") {
    const res = await fetch(`/api/plans/${encodeURIComponent(planId)}`, { method: "DELETE" });
    if (res.ok) return;
  }
  const local = readLocalStore();
  local.plans = local.plans.filter((p) => p.id !== planId);
  local.notes = local.notes.filter((n) => n.planId !== planId);
  writeLocalStore(local);
}

export interface ProgressPatch {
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

export async function apiUpdateProgress(
  planId: string,
  patch: ProgressPatch,
  mode: SyncMode
): Promise<LearningPlan | undefined> {
  if (mode === "server") {
    const res = await fetch(`/api/plans/${encodeURIComponent(planId)}/progress`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      const json = (await res.json()) as { plan: LearningPlan };
      return json.plan;
    }
  }
  const local = readLocalStore();
  const plan = local.plans.find((p) => p.id === planId);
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
    if (idx >= 0) plan.srsCards[idx] = reviewSrsCard(plan.srsCards[idx], patch.srsQuality);
  }
  plan.updatedAt = new Date().toISOString();
  writeLocalStore(local);
  return structuredClone(plan);
}

export async function apiAddNote(
  input: { planId: string; topicId?: string; resourceId?: string; timestampSec?: number; content: string },
  mode: SyncMode
): Promise<Note> {
  if (mode === "server") {
    const res = await fetch(`/api/plans/${encodeURIComponent(input.planId)}/notes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    if (res.ok) {
      const json = (await res.json()) as { note: Note };
      return json.note;
    }
  }
  const local = readLocalStore();
  const now = new Date().toISOString();
  const note: Note = {
    id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    planId: input.planId,
    topicId: input.topicId,
    resourceId: input.resourceId,
    timestampSec: input.timestampSec,
    content: input.content.trim(),
    createdAt: now,
    updatedAt: now,
  };
  local.notes.push(note);
  writeLocalStore(local);
  return note;
}

export async function apiDeleteNote(noteId: string, mode: SyncMode): Promise<void> {
  if (mode === "server") {
    const res = await fetch(`/api/notes/${encodeURIComponent(noteId)}`, { method: "DELETE" });
    if (res.ok) return;
  }
  const local = readLocalStore();
  local.notes = local.notes.filter((n) => n.id !== noteId);
  writeLocalStore(local);
}

export function subscribeToServerEvents(onState: (data: StoreData) => void): () => void {
  if (typeof window === "undefined" || typeof EventSource === "undefined") {
    return () => {};
  }
  const source = new EventSource("/api/events");
  const handleState = (event: MessageEvent) => {
    try {
      const data = JSON.parse(event.data) as StoreData;
      if (Array.isArray(data.plans) && Array.isArray(data.notes)) {
        writeLocalStore(data);
        onState(data);
      }
    } catch {
      // ignore malformed frame
    }
  };
  source.addEventListener("state", handleState as EventListener);
  return () => {
    source.removeEventListener("state", handleState as EventListener);
    source.close();
  };
}
