import type { LearningPlan, Note, SrsCard } from "./schema";

export type ReviewQuality = 1 | 2 | 3 | 4; // 1=Again, 2=Hard, 3=Good, 4=Easy

/**
 * SM-2 spaced repetition update.
 * Maps 4-button UX (Again=1, Hard=2, Good=3, Easy=4) onto SM-2 intervals.
 */
export function reviewSrsCard(
  card: SrsCard,
  quality: ReviewQuality,
  now: Date = new Date()
): SrsCard {
  const sm2q = quality === 1 ? 1 : quality === 2 ? 3 : quality === 3 ? 4 : 5;
  let repetitions = card.repetitions;
  let intervalDays = card.intervalDays;
  let easeFactor = card.easeFactor;

  if (sm2q < 3) {
    repetitions = 0;
    intervalDays = 1;
  } else {
    if (repetitions === 0) {
      intervalDays = quality === 4 ? 4 : 1;
    } else if (repetitions === 1) {
      intervalDays = quality === 2 ? 3 : quality === 4 ? 8 : 6;
    } else {
      const mult = quality === 2 ? 1.2 : quality === 4 ? easeFactor * 1.3 : easeFactor;
      intervalDays = Math.max(1, Math.round(intervalDays * mult));
    }
    repetitions += 1;
  }

  easeFactor = Math.max(
    1.3,
    Number((easeFactor + (0.1 - (5 - sm2q) * (0.08 + (5 - sm2q) * 0.02))).toFixed(2))
  );

  const next = new Date(now.getTime() + intervalDays * 86_400_000);
  return {
    ...card,
    repetitions,
    intervalDays,
    easeFactor,
    lastReviewedAt: now.toISOString(),
    nextReviewAt: next.toISOString(),
  };
}

export function isCardDue(card: SrsCard, now: Date = new Date()): boolean {
  return new Date(card.nextReviewAt).getTime() <= now.getTime();
}

export function formatTimestamp(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

export function parseTimestamp(input: string): number | undefined {
  const clean = input.trim();
  if (!clean) return undefined;
  const parts = clean.split(":").map((p) => Number(p));
  if (parts.some((n) => Number.isNaN(n) || n < 0)) return undefined;
  if (parts.length === 1) return Math.floor(parts[0]);
  if (parts.length === 2) return Math.floor(parts[0] * 60 + parts[1]);
  if (parts.length === 3) return Math.floor(parts[0] * 3600 + parts[1] * 60 + parts[2]);
  return undefined;
}

export function computePlanStats(plan: LearningPlan, now: Date = new Date()) {
  const totalResources = plan.resources.length;
  const completedResources = plan.resources.filter((r) => r.status === "completed").length;
  const totalTopics = plan.skillTree.length;
  const completedTopics = plan.skillTree.filter((t) => t.completed).length;
  const totalExercises = plan.exercises.length;
  const completedExercises = plan.exercises.filter((e) => e.completed).length;
  const dueSrs = plan.srsCards.filter((c) => isCardDue(c, now)).length;
  const masteredCriteria = plan.assessmentCriteria.filter(
    (c) => c.rating === "proficient" || c.rating === "mastered"
  ).length;
  const totalHours = plan.skillTree.reduce((acc, t) => acc + t.estimatedHours, 0);
  const completedHours = plan.skillTree
    .filter((t) => t.completed)
    .reduce((acc, t) => acc + t.estimatedHours, 0);

  const denominator = totalResources + totalTopics + totalExercises;
  const numerator = completedResources + completedTopics + completedExercises;
  const percentComplete = denominator === 0 ? 0 : Math.round((numerator / denominator) * 100);

  return {
    totalResources,
    completedResources,
    totalTopics,
    completedTopics,
    totalExercises,
    completedExercises,
    dueSrs,
    totalSrs: plan.srsCards.length,
    masteredCriteria,
    totalCriteria: plan.assessmentCriteria.length,
    totalHours,
    completedHours,
    percentComplete,
  };
}

export function exportNotesToMarkdown(plan: LearningPlan, notes: Note[]): string {
  const planNotes = notes
    .filter((n) => n.planId === plan.id)
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

  const lines: string[] = [
    `# ${plan.subject} — Study Notes`,
    "",
    `> **Goal:** ${plan.goal}`,
    `> **Level:** ${plan.level} · **Pace:** ${plan.weeklyHours} hrs/week · **Style:** ${plan.learningStyle}`,
    "",
  ];

  if (planNotes.length === 0) {
    lines.push("_No notes recorded yet._");
    return lines.join("\n");
  }

  const topicMap = new Map(plan.skillTree.map((t) => [t.id, t]));
  const resourceMap = new Map(plan.resources.map((r) => [r.id, r]));

  const byTopic = new Map<string, Note[]>();
  for (const note of planNotes) {
    const key = note.topicId || "__general__";
    const list = byTopic.get(key) ?? [];
    list.push(note);
    byTopic.set(key, list);
  }

  for (const [topicId, topicNotes] of byTopic.entries()) {
    const topic = topicMap.get(topicId);
    lines.push(`## ${topic ? topic.title : "General Notes"}`);
    lines.push("");

    for (const note of topicNotes) {
      const resource = note.resourceId ? resourceMap.get(note.resourceId) : undefined;
      const meta: string[] = [];
      if (resource) {
        if (resource.youtubeId && note.timestampSec !== undefined) {
          const ts = formatTimestamp(note.timestampSec);
          meta.push(`[${resource.title} @ ${ts}](https://www.youtube.com/watch?v=${resource.youtubeId}&t=${note.timestampSec}s)`);
        } else if (resource.url) {
          meta.push(`[${resource.title}](${resource.url})`);
        } else {
          meta.push(resource.title);
        }
      } else if (note.timestampSec !== undefined) {
        meta.push(`@ ${formatTimestamp(note.timestampSec)}`);
      }

      if (meta.length > 0) {
        lines.push(`- **${meta.join(" · ")}** — ${note.content}`);
      } else {
        lines.push(`- ${note.content}`);
      }
    }
    lines.push("");
  }

  return lines.join("\n");
}
