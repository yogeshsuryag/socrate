import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { SocrateStore } from "../shared/storage";
import {
  LearningPlanSchema,
  MasteryLevelSchema,
  ResourceStatusSchema,
} from "../shared/schema";
import { computePlanStats, exportNotesToMarkdown } from "../shared/srs";

const store = new SocrateStore();

const server = new McpServer({
  name: "socrate-learning-system",
  version: "0.1.0",
});

server.tool(
  "list_plans",
  "List all learning plans stored in Socrate with completion stats and due spaced-repetition counts.",
  {},
  async () => {
    const plans = store.listPlans().map((plan) => ({
      id: plan.id,
      subject: plan.subject,
      level: plan.level,
      weeklyHours: plan.weeklyHours,
      learningStyle: plan.learningStyle,
      goal: plan.goal,
      stats: computePlanStats(plan),
      updatedAt: plan.updatedAt,
    }));
    return {
      content: [{ type: "text", text: JSON.stringify(plans, null, 2) }],
    };
  }
);

server.tool(
  "get_plan",
  "Get a complete Socrate learning plan by ID, including skill tree, roadmap, resources, exercises, SRS cards, rubric, and schedule.",
  { planId: z.string().min(1) },
  async ({ planId }) => {
    const plan = store.getPlan(planId);
    if (!plan) {
      return {
        isError: true,
        content: [{ type: "text", text: `Plan not found: ${planId}` }],
      };
    }
    return {
      content: [{ type: "text", text: JSON.stringify(plan, null, 2) }],
    };
  }
);

server.tool(
  "upsert_plan",
  "Create or update a Socrate learning plan from JSON matching the LearningPlan schema. Always verify YouTube IDs and reading URLs before saving.",
  { planJson: z.string().describe("JSON string matching Socrate's LearningPlan schema") },
  async ({ planJson }) => {
    try {
      const raw = JSON.parse(planJson);
      const parsed = LearningPlanSchema.parse(raw);
      const saved = store.upsertPlan(parsed);
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({ saved: true, id: saved.id, subject: saved.subject }, null, 2),
          },
        ],
      };
    } catch (err) {
      return {
        isError: true,
        content: [{ type: "text", text: `Failed to validate/save plan: ${err instanceof Error ? err.message : String(err)}` }],
      };
    }
  }
);

server.tool(
  "list_notes",
  "Read notes for a learning plan, optionally filtered by topicId or resourceId, or exported as Markdown.",
  {
    planId: z.string().min(1),
    topicId: z.string().optional(),
    resourceId: z.string().optional(),
    asMarkdown: z.boolean().optional(),
  },
  async ({ planId, topicId, resourceId, asMarkdown }) => {
    const plan = store.getPlan(planId);
    if (!plan) {
      return { isError: true, content: [{ type: "text", text: `Plan not found: ${planId}` }] };
    }
    const notes = store.listNotes(planId, topicId, resourceId);
    if (asMarkdown) {
      return { content: [{ type: "text", text: exportNotesToMarkdown(plan, notes) }] };
    }
    return { content: [{ type: "text", text: JSON.stringify(notes, null, 2) }] };
  }
);

server.tool(
  "add_note",
  "Add a study note to a Socrate plan, optionally scoped to a topic, resource, and video timestamp (in seconds).",
  {
    planId: z.string().min(1),
    content: z.string().min(1),
    topicId: z.string().optional(),
    resourceId: z.string().optional(),
    timestampSec: z.number().int().min(0).optional(),
  },
  async ({ planId, content, topicId, resourceId, timestampSec }) => {
    const plan = store.getPlan(planId);
    if (!plan) {
      return { isError: true, content: [{ type: "text", text: `Plan not found: ${planId}` }] };
    }
    const note = store.addNote({ planId, content, topicId, resourceId, timestampSec });
    return { content: [{ type: "text", text: JSON.stringify(note, null, 2) }] };
  }
);

server.tool(
  "update_progress",
  "Update progress on a Socrate plan: resource status, topic completion, milestone, exercise, rubric rating, schedule block, or SM-2 SRS card review.",
  {
    planId: z.string().min(1),
    resourceId: z.string().optional(),
    resourceStatus: ResourceStatusSchema.optional(),
    topicId: z.string().optional(),
    topicCompleted: z.boolean().optional(),
    milestoneId: z.string().optional(),
    milestoneCompleted: z.boolean().optional(),
    exerciseId: z.string().optional(),
    exerciseCompleted: z.boolean().optional(),
    criterionId: z.string().optional(),
    criterionRating: MasteryLevelSchema.optional(),
    scheduleBlockId: z.string().optional(),
    scheduleCompleted: z.boolean().optional(),
    srsCardId: z.string().optional(),
    srsQuality: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]).optional(),
  },
  async ({ planId, ...patch }) => {
    const updated = store.updateProgress(planId, patch);
    if (!updated) {
      return { isError: true, content: [{ type: "text", text: `Plan not found: ${planId}` }] };
    }
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify({ updated: true, planId: updated.id, stats: computePlanStats(updated) }, null, 2),
        },
      ],
    };
  }
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error("Socrate MCP server error:", err);
  process.exit(1);
});
