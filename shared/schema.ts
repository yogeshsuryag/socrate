import { z } from "zod";

export const LevelSchema = z.enum(["beginner", "intermediate", "advanced"]);
export type Level = z.infer<typeof LevelSchema>;

export const LearningStyleSchema = z.enum(["visual", "auditory", "hands-on", "reading"]);
export type LearningStyle = z.infer<typeof LearningStyleSchema>;

export const ResourceTypeSchema = z.enum(["video", "reading", "interactive", "project"]);
export type ResourceType = z.infer<typeof ResourceTypeSchema>;

export const ResourceStatusSchema = z.enum(["not_started", "in_progress", "completed"]);
export type ResourceStatus = z.infer<typeof ResourceStatusSchema>;

export const MasteryLevelSchema = z.enum(["not_yet", "developing", "proficient", "mastered"]);
export type MasteryLevel = z.infer<typeof MasteryLevelSchema>;

export const SkillTierSchema = z.enum(["foundation", "core", "applied", "mastery"]);
export type SkillTier = z.infer<typeof SkillTierSchema>;

export const TopicNodeSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  summary: z.string(),
  tier: SkillTierSchema,
  complexity: z.number().int().min(1).max(5),
  estimatedHours: z.number().positive(),
  prerequisites: z.array(z.string()).default([]),
  keyConcepts: z.array(z.string()).default([]),
  completed: z.boolean().default(false),
});
export type TopicNode = z.infer<typeof TopicNodeSchema>;

export const ResourceSchema = z.object({
  id: z.string().min(1),
  topicId: z.string().min(1),
  rank: z.number().int().min(1),
  title: z.string().min(1),
  author: z.string().default(""),
  type: ResourceTypeSchema,
  url: z.string().url().or(z.literal("")),
  youtubeId: z.string().regex(/^[a-zA-Z0-9_-]{11}$/).optional(),
  embeddable: z.boolean().default(false),
  durationMinutes: z.number().int().positive(),
  whyItMatters: z.string(),
  status: ResourceStatusSchema.default("not_started"),
  needsVerification: z.boolean().optional(),
});
export type Resource = z.infer<typeof ResourceSchema>;

export const MilestoneSchema = z.object({
  id: z.string().min(1),
  weekStart: z.number().int().min(1),
  weekEnd: z.number().int().min(1),
  title: z.string().min(1),
  objective: z.string(),
  estimatedHours: z.number().positive(),
  topicIds: z.array(z.string()),
  deliverable: z.string(),
  completed: z.boolean().default(false),
});
export type Milestone = z.infer<typeof MilestoneSchema>;

export const ExerciseSchema = z.object({
  id: z.string().min(1),
  topicId: z.string().min(1),
  kind: z.enum(["exercise", "scenario", "checkpoint"]),
  title: z.string().min(1),
  prompt: z.string(),
  successCriteria: z.string(),
  estimatedMinutes: z.number().int().positive(),
  completed: z.boolean().default(false),
});
export type Exercise = z.infer<typeof ExerciseSchema>;

export const SrsCardSchema = z.object({
  id: z.string().min(1),
  topicId: z.string().min(1),
  front: z.string().min(1),
  back: z.string().min(1),
  easeFactor: z.number().min(1.3).default(2.5),
  intervalDays: z.number().int().min(0).default(0),
  repetitions: z.number().int().min(0).default(0),
  nextReviewAt: z.string(), // ISO date string
  lastReviewedAt: z.string().optional(),
});
export type SrsCard = z.infer<typeof SrsCardSchema>;

export const AssessmentCriterionSchema = z.object({
  id: z.string().min(1),
  topicId: z.string().optional(),
  dimension: z.string().min(1),
  indicator: z.string().min(1),
  evidencePrompt: z.string(),
  rating: MasteryLevelSchema.default("not_yet"),
});
export type AssessmentCriterion = z.infer<typeof AssessmentCriterionSchema>;

export const ScheduleBlockSchema = z.object({
  id: z.string().min(1),
  day: z.enum(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]),
  focus: z.enum(["theory", "practice", "review", "rest"]),
  title: z.string().min(1),
  minutes: z.number().int().min(0),
  topicId: z.string().optional(),
  completed: z.boolean().default(false),
});
export type ScheduleBlock = z.infer<typeof ScheduleBlockSchema>;

export const NoteSchema = z.object({
  id: z.string().min(1),
  planId: z.string().min(1),
  topicId: z.string().optional(),
  resourceId: z.string().optional(),
  timestampSec: z.number().int().min(0).optional(),
  content: z.string().min(1),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Note = z.infer<typeof NoteSchema>;

export const LearningPlanSchema = z.object({
  id: z.string().min(1),
  subject: z.string().min(1),
  tagline: z.string().default(""),
  level: LevelSchema,
  weeklyHours: z.number().min(1).max(60),
  learningStyle: LearningStyleSchema,
  goal: z.string().min(1),
  createdAt: z.string(),
  updatedAt: z.string(),
  skillTree: z.array(TopicNodeSchema).min(1),
  roadmap: z.array(MilestoneSchema).default([]),
  resources: z.array(ResourceSchema).default([]),
  exercises: z.array(ExerciseSchema).default([]),
  srsCards: z.array(SrsCardSchema).default([]),
  assessmentCriteria: z.array(AssessmentCriterionSchema).default([]),
  schedule: z.array(ScheduleBlockSchema).default([]),
});
export type LearningPlan = z.infer<typeof LearningPlanSchema>;

export const StoreDataSchema = z.object({
  version: z.number().int().default(1),
  plans: z.array(LearningPlanSchema),
  notes: z.array(NoteSchema),
});
export type StoreData = z.infer<typeof StoreDataSchema>;
