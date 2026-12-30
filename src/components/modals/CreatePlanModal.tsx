import { useState } from "react";
import { AlertCircle, Check, Copy, KeyRound, Plus, Sparkles, Terminal, Upload } from "lucide-react";
import { toast } from "sonner";
import {
  LearningPlanSchema,
  type LearningPlan,
  type LearningStyle,
  type Level,
} from "@shared/schema";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

const BYO_KEY_STORAGE = "socrate.byo.llm.v1";

interface CreatePlanModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSavePlan: (plan: LearningPlan) => Promise<void>;
}

function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48) || `plan-${Date.now()}`;
}

export function CreatePlanModal({ open, onOpenChange, onSavePlan }: CreatePlanModalProps) {
  // Manual builder state
  const [subject, setSubject] = useState("");
  const [level, setLevel] = useState<Level>("intermediate");
  const [weeklyHours, setWeeklyHours] = useState("5");
  const [learningStyle, setLearningStyle] = useState<LearningStyle>("hands-on");
  const [goal, setGoal] = useState("");
  const [topicsRaw, setTopicsRaw] = useState("Foundations & Mental Models\nCore Architecture\nHands-on Project");

  const [copiedPrompt, setCopiedPrompt] = useState(false);

  // JSON import state
  const [jsonText, setJsonText] = useState("");
  const [jsonError, setJsonError] = useState<string | null>(null);

  // Optional BYO OpenAI-compatible key (stored ONLY in localStorage)
  const savedCfg = (() => {
    try {
      return JSON.parse(localStorage.getItem(BYO_KEY_STORAGE) || "{}");
    } catch {
      return {};
    }
  })();
  const [apiBase, setApiBase] = useState<string>(savedCfg.apiBase || "https://api.openai.com/v1");
  const [apiModel, setApiModel] = useState<string>(savedCfg.apiModel || "gpt-4o-mini");
  const [apiKey, setApiKey] = useState<string>(savedCfg.apiKey || "");
  const [generating, setGenerating] = useState(false);

  const handleManualCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !goal.trim()) {
      toast.error("Subject and goal are required.");
      return;
    }
    const hrs = Math.max(1, Math.min(60, Number(weeklyHours) || 5));
    const now = new Date().toISOString();
    const id = slugify(subject);
    const topicLines = topicsRaw
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    const tiers = ["foundation", "core", "applied", "mastery"] as const;

    const skillTree = (topicLines.length > 0 ? topicLines : ["Core Foundations"]).map((title, i) => ({
      id: `${id}-t${i + 1}`,
      title,
      summary: `Structured module covering ${title} aligned with your ${learningStyle} learning style.`,
      tier: tiers[Math.min(i, tiers.length - 1)],
      complexity: Math.min(5, i + 2),
      estimatedHours: Math.max(2, Math.round(hrs * 0.8)),
      prerequisites: i > 0 ? [`${id}-t${i}`] : [],
      keyConcepts: [title],
      completed: false,
    }));

    const plan: LearningPlan = {
      id,
      subject: subject.trim(),
      tagline: goal.trim(),
      level,
      weeklyHours: hrs,
      learningStyle,
      goal: goal.trim(),
      createdAt: now,
      updatedAt: now,
      skillTree,
      roadmap: skillTree.map((t, i) => ({
        id: `${id}-m${i + 1}`,
        weekStart: i + 1,
        weekEnd: i + 1,
        title: t.title,
        objective: `Build working fluency in ${t.title}.`,
        estimatedHours: hrs,
        topicIds: [t.id],
        deliverable: `Complete notes, checkpoint, and practical artifact for ${t.title}.`,
        completed: false,
      })),
      resources: [],
      exercises: [
        {
          id: `${id}-e1`,
          topicId: skillTree[0].id,
          kind: "checkpoint",
          title: `Baseline Checkpoint: ${skillTree[0].title}`,
          prompt: `Explain ${skillTree[0].title} from memory and build a minimal working example.`,
          successCriteria: "Can reproduce the core mechanism without looking up syntax or notes.",
          estimatedMinutes: 30,
          completed: false,
        },
      ],
      srsCards: [
        {
          id: `${id}-srs1`,
          topicId: skillTree[0].id,
          front: `What are the core first principles of ${skillTree[0].title}?`,
          back: `Summarize the mental model, invariants, and trade-offs you recorded in your Studio notes.`,
          easeFactor: 2.5,
          intervalDays: 0,
          repetitions: 0,
          nextReviewAt: now,
        },
      ],
      assessmentCriteria: [
        {
          id: `${id}-ac1`,
          topicId: skillTree[0].id,
          dimension: "Applied Mastery",
          indicator: `Can independently execute toward: ${goal.trim()}`,
          evidencePrompt: "Link a completed project, benchmark, or written synthesis.",
          rating: "not_yet",
        },
      ],
      schedule: [
        { id: `${id}-sc1`, day: "Mon", focus: "theory", title: `Study ${skillTree[0].title}`, minutes: Math.round((hrs * 60) * 0.3), topicId: skillTree[0].id, completed: false },
        { id: `${id}-sc2`, day: "Wed", focus: "practice", title: "Hands-on Implementation Block", minutes: Math.round((hrs * 60) * 0.4), topicId: skillTree[0].id, completed: false },
        { id: `${id}-sc3`, day: "Fri", focus: "review", title: "Spaced Repetition & Checkpoint", minutes: Math.round((hrs * 60) * 0.2), completed: false },
        { id: `${id}-sc4`, day: "Sun", focus: "rest", title: "Rest & Consolidation", minutes: 0, completed: false },
      ],
    };

    await onSavePlan(plan);
    toast.success(`Created plan "${plan.subject}"`);
    onOpenChange(false);
    setSubject("");
    setGoal("");
  };

  const handleImportJson = async () => {
    setJsonError(null);
    try {
      const parsedRaw = JSON.parse(jsonText);
      const validated = LearningPlanSchema.parse(parsedRaw);
      await onSavePlan(validated);
      toast.success(`Imported "${validated.subject}"`);
      setJsonText("");
      onOpenChange(false);
    } catch (err) {
      setJsonError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setJsonText(text);
    setJsonError(null);
  };

  const handleGenerateWithKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!apiKey.trim() || !subject.trim() || !goal.trim()) {
      toast.error("Enter an API key, subject, and goal.");
      return;
    }
    localStorage.setItem(BYO_KEY_STORAGE, JSON.stringify({ apiBase, apiModel, apiKey }));
    setGenerating(true);
    try {
      const prompt = [
        "Return ONLY valid JSON matching the Socrate LearningPlan schema (no markdown fences).",
        `Subject: ${subject}`,
        `Level: ${level}, Weekly Hours: ${weeklyHours}, Learning Style: ${learningStyle}`,
        `Goal: ${goal}`,
        "CRITICAL RULE: NEVER invent or guess URLs or YouTube IDs. For every resource, set url to empty string \"\", omit youtubeId, and set needsVerification: true so the user can attach verified links.",
        "Include skillTree (4-6 nodes with prerequisites), roadmap (2-4 milestones), resources (3-5 suggested titles with empty url and needsVerification: true), exercises (2-3), srsCards (3-4 with nextReviewAt set to ISO timestamp), assessmentCriteria (2-3), and schedule (Mon-Sun with theory/practice/review/rest).",
      ].join("\n");

      const res = await fetch(`${apiBase.replace(/\/$/, "")}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey.trim()}`,
        },
        body: JSON.stringify({
          model: apiModel,
          temperature: 0.3,
          messages: [
            { role: "system", content: "You output strict JSON for the Socrate learning system. Never fabricate URLs." },
            { role: "user", content: prompt },
          ],
        }),
      });
      if (!res.ok) throw new Error(`API error ${res.status}`);
      const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
      const content = data.choices?.[0]?.message?.content?.trim() || "";
      const cleaned = content.replace(/^\`\`\`json\s*|\`\`\`$/g, "").trim();
      setJsonText(cleaned);
      toast.success("Draft generated! Review in the Import JSON tab before saving.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Generation failed");
    } finally {
      setGenerating(false);
    }
  };

  const agentPrompt = `Use the socrate-learning-plan skill to create a complete, link-verified learning plan in Socrate for "${subject.trim() || "Distributed Consensus & Raft"}" (level: ${level}, ${weeklyHours || "6"} hrs/week, style: ${learningStyle}${goal.trim() ? `, goal: ${goal.trim()}` : ""}). Start Socrate locally if needed, validate and verify all links with pnpm socrate, import the plan, and share the local URL.`;

  const handleCopyAgentPrompt = async () => {
    try {
      await navigator.clipboard.writeText(agentPrompt);
      setCopiedPrompt(true);
      toast.success("Prompt copied — paste into Claude Code, Codex, Cursor, Gemini CLI, or OpenCode.");
      setTimeout(() => setCopiedPrompt(false), 2000);
    } catch {
      toast.error("Could not copy automatically — select and copy the prompt text.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create or Import Learning Plan</DialogTitle>
          <DialogDescription>
            Hand a one-line prompt to your coding agent (no API key needed), build manually, import JSON, or optionally use a local API key.
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="agent" className="mt-4 flex flex-col gap-4">
          <TabsList className="w-full flex-wrap justify-start">
            <TabsTrigger value="agent">
              <Terminal />
              Coding Agent
            </TabsTrigger>
            <TabsTrigger value="manual">
              <Plus />
              Manual
            </TabsTrigger>
            <TabsTrigger value="import">
              <Upload />
              Import JSON
            </TabsTrigger>
            <TabsTrigger value="byo">
              <Sparkles />
              API Key (Optional)
            </TabsTrigger>
          </TabsList>

          <TabsContent value="agent" className="flex flex-col gap-4">
            <p className="text-sm leading-relaxed text-muted-foreground">
              Run Socrate unattended with Claude Code, Codex, Cursor, Gemini CLI, or OpenCode. Your agent uses its own model and web search—no API key required—and new plans appear here automatically without reloading.
            </p>
            <FieldGroup>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="agent-subject">Subject</FieldLabel>
                  <Input
                    id="agent-subject"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="e.g. Distributed Consensus & Raft"
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="agent-goal">Goal (optional)</FieldLabel>
                  <Input
                    id="agent-goal"
                    value={goal}
                    onChange={(e) => setGoal(e.target.value)}
                    placeholder="e.g. Build a working Raft node in Go"
                  />
                </Field>
              </div>
              <Field>
                <FieldLabel htmlFor="agent-prompt-box">Prompt for your coding agent</FieldLabel>
                <Textarea
                  id="agent-prompt-box"
                  readOnly
                  value={agentPrompt}
                  className="min-h-28 font-mono text-xs"
                />
                <FieldDescription>
                  Works inside this repo automatically, or from any folder after running <code>pnpm skills:install-global</code>.
                </FieldDescription>
              </Field>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                  Close
                </Button>
                <Button type="button" onClick={handleCopyAgentPrompt}>
                  {copiedPrompt ? <Check data-icon="inline-start" /> : <Copy data-icon="inline-start" />}
                  {copiedPrompt ? "Copied" : "Copy Prompt"}
                </Button>
              </div>
            </FieldGroup>
          </TabsContent>

          <TabsContent value="manual">
            <form onSubmit={handleManualCreate}>
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="plan-subject">Subject</FieldLabel>
                  <Input
                    id="plan-subject"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="e.g. Distributed Consensus & Raft"
                    required
                  />
                </Field>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <Field>
                    <FieldLabel htmlFor="plan-level">Current Level</FieldLabel>
                    <Select value={level} onValueChange={(v) => setLevel(v as Level)}>
                      <SelectTrigger id="plan-level">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          <SelectItem value="beginner">Beginner</SelectItem>
                          <SelectItem value="intermediate">Intermediate</SelectItem>
                          <SelectItem value="advanced">Advanced</SelectItem>
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </Field>

                  <Field>
                    <FieldLabel htmlFor="plan-hours">Weekly Hours</FieldLabel>
                    <Input
                      id="plan-hours"
                      type="number"
                      min={1}
                      max={60}
                      value={weeklyHours}
                      onChange={(e) => setWeeklyHours(e.target.value)}
                    />
                  </Field>

                  <Field>
                    <FieldLabel htmlFor="plan-style">Learning Style</FieldLabel>
                    <Select value={learningStyle} onValueChange={(v) => setLearningStyle(v as LearningStyle)}>
                      <SelectTrigger id="plan-style">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          <SelectItem value="visual">Visual</SelectItem>
                          <SelectItem value="auditory">Auditory</SelectItem>
                          <SelectItem value="hands-on">Hands-on</SelectItem>
                          <SelectItem value="reading">Reading</SelectItem>
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </Field>
                </div>

                <Field>
                  <FieldLabel htmlFor="plan-goal">Concrete Goal</FieldLabel>
                  <Input
                    id="plan-goal"
                    value={goal}
                    onChange={(e) => setGoal(e.target.value)}
                    placeholder="e.g. Implement leader election and log replication with fault-injection tests"
                    required
                  />
                </Field>

                <Field>
                  <FieldLabel htmlFor="plan-topics">Initial Skill Tree Topics (one per line)</FieldLabel>
                  <Textarea
                    id="plan-topics"
                    value={topicsRaw}
                    onChange={(e) => setTopicsRaw(e.target.value)}
                    className="min-h-24 font-mono text-xs"
                  />
                </Field>

                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                    Cancel
                  </Button>
                  <Button type="submit">Create Plan</Button>
                </div>
              </FieldGroup>
            </form>
          </TabsContent>

          <TabsContent value="import" className="flex flex-col gap-4">
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="json-file">Upload Plan JSON</FieldLabel>
                <Input id="json-file" type="file" accept=".json,application/json" onChange={handleFileUpload} />
                <FieldDescription>
                  Validated against Socrate's Zod schema (compatible with the bundled MCP server and SKILL.md).
                </FieldDescription>
              </Field>
              <Field>
                <FieldLabel htmlFor="json-text">Or Paste Plan JSON</FieldLabel>
                <Textarea
                  id="json-text"
                  value={jsonText}
                  onChange={(e) => setJsonText(e.target.value)}
                  placeholder='{"id": "...", "subject": "...", "level": "intermediate", ...}'
                  className="min-h-44 font-mono text-xs"
                />
              </Field>
              {jsonError && (
                <Alert className="border-destructive/40 bg-destructive/10">
                  <AlertCircle className="size-4 text-destructive" />
                  <div>
                    <AlertTitle>Schema validation error</AlertTitle>
                    <AlertDescription className="font-mono">{jsonError}</AlertDescription>
                  </div>
                </Alert>
              )}
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                  Cancel
                </Button>
                <Button type="button" disabled={!jsonText.trim()} onClick={handleImportJson}>
                  Validate & Import
                </Button>
              </div>
            </FieldGroup>
          </TabsContent>

          <TabsContent value="byo">
            <form onSubmit={handleGenerateWithKey} className="flex flex-col gap-4">
              <Alert>
                <KeyRound className="size-4 text-primary" />
                <div>
                  <AlertTitle>Local-only API key</AlertTitle>
                  <AlertDescription>
                    Your OpenAI-compatible key stays strictly in browser localStorage and is never committed or sent to any Socrate backend. Generated plans never fabricate URLs—resource links are left blank for verification.
                  </AlertDescription>
                </div>
              </Alert>

              <FieldGroup>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field>
                    <FieldLabel htmlFor="byo-base">API Base URL</FieldLabel>
                    <Input id="byo-base" value={apiBase} onChange={(e) => setApiBase(e.target.value)} />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="byo-model">Model</FieldLabel>
                    <Input id="byo-model" value={apiModel} onChange={(e) => setApiModel(e.target.value)} />
                  </Field>
                </div>
                <Field>
                  <FieldLabel htmlFor="byo-key">API Key</FieldLabel>
                  <Input
                    id="byo-key"
                    type="password"
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder="sk-..."
                  />
                </Field>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field>
                    <FieldLabel htmlFor="byo-subject">Subject</FieldLabel>
                    <Input
                      id="byo-subject"
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      placeholder="e.g. Compilers & LLVM IR"
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="byo-goal">Goal</FieldLabel>
                    <Input
                      id="byo-goal"
                      value={goal}
                      onChange={(e) => setGoal(e.target.value)}
                      placeholder="e.g. Build a toy language targeting LLVM"
                    />
                  </Field>
                </div>
                <div className="flex justify-end gap-2">
                  <Button type="submit" disabled={generating}>
                    <Sparkles data-icon="inline-start" />
                    {generating ? "Generating Draft..." : "Generate Draft JSON"}
                  </Button>
                </div>
              </FieldGroup>
            </form>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
