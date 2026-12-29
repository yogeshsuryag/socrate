import { LearningPlanSchema, type LearningPlan } from "./schema";

export interface ValidationIssue {
  path: string;
  message: string;
}

export interface ValidationResult {
  valid: boolean;
  plan?: LearningPlan;
  issues: ValidationIssue[];
}

export function validateLearningPlan(input: unknown): ValidationResult {
  const parsed = LearningPlanSchema.safeParse(input);
  if (!parsed.success) {
    return {
      valid: false,
      issues: parsed.error.issues.map((i) => ({
        path: i.path.join(".") || "(root)",
        message: i.message,
      })),
    };
  }

  const plan = parsed.data;
  const issues: ValidationIssue[] = [];

  if (plan.skillTree.length === 0) {
    issues.push({ path: "skillTree", message: "Skill tree must contain at least one topic." });
  }
  if (plan.resources.length === 0) {
    issues.push({ path: "resources", message: "Plan must contain at least one resource." });
  }

  const topicIds = new Set<string>();
  for (let i = 0; i < plan.skillTree.length; i++) {
    const t = plan.skillTree[i];
    if (topicIds.has(t.id)) {
      issues.push({ path: `skillTree.${i}.id`, message: `Duplicate topic id "${t.id}".` });
    }
    topicIds.add(t.id);
  }

  for (let i = 0; i < plan.skillTree.length; i++) {
    const t = plan.skillTree[i];
    for (const pre of t.prerequisites) {
      if (pre === t.id) {
        issues.push({ path: `skillTree.${i}.prerequisites`, message: `Topic "${t.id}" cannot depend on itself.` });
      } else if (!topicIds.has(pre)) {
        issues.push({ path: `skillTree.${i}.prerequisites`, message: `Unknown prerequisite topic id "${pre}".` });
      }
    }
  }

  const resourceIds = new Set<string>();
  for (let i = 0; i < plan.resources.length; i++) {
    const r = plan.resources[i];
    if (resourceIds.has(r.id)) {
      issues.push({ path: `resources.${i}.id`, message: `Duplicate resource id "${r.id}".` });
    }
    resourceIds.add(r.id);
    if (!topicIds.has(r.topicId)) {
      issues.push({ path: `resources.${i}.topicId`, message: `Resource "${r.id}" references unknown topicId "${r.topicId}".` });
    }
  }

  for (let i = 0; i < plan.roadmap.length; i++) {
    for (const tid of plan.roadmap[i].topicIds) {
      if (!topicIds.has(tid)) {
        issues.push({ path: `roadmap.${i}.topicIds`, message: `Milestone "${plan.roadmap[i].id}" references unknown topicId "${tid}".` });
      }
    }
  }

  for (let i = 0; i < plan.exercises.length; i++) {
    if (!topicIds.has(plan.exercises[i].topicId)) {
      issues.push({ path: `exercises.${i}.topicId`, message: `Exercise "${plan.exercises[i].id}" references unknown topicId "${plan.exercises[i].topicId}".` });
    }
  }

  for (let i = 0; i < plan.srsCards.length; i++) {
    if (!topicIds.has(plan.srsCards[i].topicId)) {
      issues.push({ path: `srsCards.${i}.topicId`, message: `SRS card "${plan.srsCards[i].id}" references unknown topicId "${plan.srsCards[i].topicId}".` });
    }
  }

  return issues.length === 0 ? { valid: true, plan, issues: [] } : { valid: false, issues };
}

export function extractYouTubeId(url: string, explicitId?: string): string | undefined {
  if (explicitId && /^[a-zA-Z0-9_-]{11}$/.test(explicitId)) return explicitId;
  try {
    const u = new URL(url);
    if (u.hostname.includes("youtu.be")) {
      const id = u.pathname.replace(/^\/+/, "").split("/")[0];
      if (/^[a-zA-Z0-9_-]{11}$/.test(id)) return id;
    }
    if (u.hostname.includes("youtube.com")) {
      const v = u.searchParams.get("v");
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
      const embedMatch = u.pathname.match(/^\/(embed|shorts|live)\/([a-zA-Z0-9_-]{11})/);
      if (embedMatch) return embedMatch[2];
    }
  } catch {
    // invalid URL handled by schema
  }
  return undefined;
}
