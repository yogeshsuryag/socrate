import { useMemo, useState } from "react";
import { ArrowRight, CheckCircle2, Circle, GitBranch, PlayCircle } from "lucide-react";
import type { LearningPlan, SkillTier, TopicNode } from "@shared/schema";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

interface SkillTreeViewProps {
  plan: LearningPlan;
  onToggleTopic: (topicId: string, completed: boolean) => void;
  onOpenResourceInStudio: (resourceId: string) => void;
}

const TIERS: { id: SkillTier; label: string; subtitle: string }[] = [
  { id: "foundation", label: "01 · Foundations", subtitle: "First principles & prerequisites" },
  { id: "core", label: "02 · Core Mechanics", subtitle: "Essential architecture & math" },
  { id: "applied", label: "03 · Applied Systems", subtitle: "Implementation & debugging" },
  { id: "mastery", label: "04 · Mastery", subtitle: "Production trade-offs & frontier" },
];

export function SkillTreeView({
  plan,
  onToggleTopic,
  onOpenResourceInStudio,
}: SkillTreeViewProps) {
  const [selectedId, setSelectedId] = useState<string>(plan.skillTree[0]?.id ?? "");

  const topicMap = useMemo(
    () => new Map(plan.skillTree.map((t) => [t.id, t])),
    [plan.skillTree]
  );

  const selectedTopic: TopicNode | undefined =
    topicMap.get(selectedId) ?? plan.skillTree[0];

  const unlockedBySelected = useMemo(() => {
    if (!selectedTopic) return new Set<string>();
    return new Set(
      plan.skillTree
        .filter((t) => t.prerequisites.includes(selectedTopic.id))
        .map((t) => t.id)
    );
  }, [plan.skillTree, selectedTopic]);

  const prereqSet = useMemo(
    () => new Set(selectedTopic?.prerequisites ?? []),
    [selectedTopic]
  );

  const selectedResources = useMemo(() => {
    if (!selectedTopic) return [];
    return plan.resources
      .filter((r) => r.topicId === selectedTopic.id)
      .sort((a, b) => a.rank - b.rank);
  }, [plan.resources, selectedTopic]);

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
      {/* Layered Progression Graph */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {TIERS.map((tier) => {
          const nodes = plan.skillTree.filter((t) => t.tier === tier.id);
          if (nodes.length === 0) return null;
          return (
            <Card key={tier.id} className="flex flex-col">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="font-mono text-xs tracking-tight text-primary">
                    {tier.label}
                  </CardTitle>
                  <span className="font-mono text-xs text-muted-foreground">
                    {nodes.filter((n) => n.completed).length}/{nodes.length}
                  </span>
                </div>
                <CardDescription className="text-xs">{tier.subtitle}</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-2.5">
                {nodes.map((node) => {
                  const isSelected = selectedTopic?.id === node.id;
                  const isPrereq = prereqSet.has(node.id);
                  const isUnlocked = unlockedBySelected.has(node.id);
                  const prereqsMet = node.prerequisites.every((pid) => topicMap.get(pid)?.completed);

                  return (
                    <div
                      key={node.id}
                      onClick={() => setSelectedId(node.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelectedId(node.id);
                        }
                      }}
                      className={cn(
                        "cairn-card-hover flex flex-col gap-2 rounded-lg border p-3.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer",
                        isSelected
                          ? "border-primary bg-secondary/90"
                          : isPrereq
                          ? "border-warning/60 bg-warning/5"
                          : isUnlocked
                          ? "border-success/60 bg-success/5"
                          : "border-border bg-background/60"
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleTopic(node.id, !node.completed);
                            }}
                            aria-label={`Toggle ${node.title} completion`}
                            className="cairn-press mt-0.5 text-muted-foreground hover:text-primary cursor-pointer"
                          >
                            {node.completed ? (
                              <CheckCircle2 className="size-4 text-success" />
                            ) : (
                              <Circle className="size-4" />
                            )}
                          </button>
                          <span className="text-sm font-medium leading-snug text-foreground">
                            {node.title}
                          </span>
                        </div>
                        <span className="shrink-0 font-mono text-xs text-muted-foreground">
                          {node.estimatedHours}h
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pl-6">
                        <div className="flex items-center gap-1" title={`Complexity ${node.complexity}/5`}>
                          {Array.from({ length: 5 }).map((_, i) => (
                            <span
                              key={i}
                              className={cn(
                                "size-1.5 rounded-full",
                                i < node.complexity ? "bg-primary" : "bg-border"
                              )}
                            />
                          ))}
                          <span className="ml-1 font-mono text-xs text-muted-foreground">
                            L{node.complexity}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {isPrereq && <Badge variant="warning">Prerequisite</Badge>}
                          {isUnlocked && <Badge variant="success">Unlocks next</Badge>}
                          {!prereqsMet && !node.completed && !isPrereq && !isUnlocked && (
                            <Badge variant="outline">Needs prereq</Badge>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Right Inspector */}
      {selectedTopic && (
        <Card className="h-fit lg:sticky lg:top-20">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <Badge variant="secondary" className="font-mono capitalize">
                {selectedTopic.tier}
              </Badge>
              <span className="font-mono text-xs text-muted-foreground">
                Complexity {selectedTopic.complexity}/5 · {selectedTopic.estimatedHours}h
              </span>
            </div>
            <CardTitle className="text-lg">{selectedTopic.title}</CardTitle>
            <CardDescription>{selectedTopic.summary}</CardDescription>
          </CardHeader>
          <Separator />
          <CardContent className="flex flex-col gap-4 pt-4">
            {/* Prerequisites */}
            <div className="flex flex-col gap-1.5">
              <span className="flex items-center gap-1.5 text-xs font-medium tracking-tight text-muted-foreground">
                <GitBranch className="size-3.5" />
                Prerequisites
              </span>
              {selectedTopic.prerequisites.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {selectedTopic.prerequisites.map((pid) => {
                    const p = topicMap.get(pid);
                    return (
                      <button
                        key={pid}
                        type="button"
                        onClick={() => setSelectedId(pid)}
                        className="cairn-press inline-flex items-center gap-1 rounded-sm border border-border bg-secondary px-2 py-1 text-xs hover:border-primary cursor-pointer"
                      >
                        {p?.completed ? (
                          <CheckCircle2 className="size-3 text-success" />
                        ) : (
                          <Circle className="size-3 text-muted-foreground" />
                        )}
                        {p?.title ?? pid}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">Entry point — no prerequisites required.</p>
              )}
            </div>

            {/* Key Concepts */}
            {selectedTopic.keyConcepts.length > 0 && (
              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-medium tracking-tight text-muted-foreground">
                  Key Concepts
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {selectedTopic.keyConcepts.map((concept) => (
                    <Badge key={concept} variant="outline" className="font-mono text-xs">
                      {concept}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {/* Linked Resources */}
            <div className="flex flex-col gap-2">
              <span className="text-xs font-medium tracking-tight text-muted-foreground">
                Linked Resources ({selectedResources.length})
              </span>
              {selectedResources.length > 0 ? (
                <div className="flex flex-col gap-1.5">
                  {selectedResources.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => onOpenResourceInStudio(r.id)}
                      className="cairn-press flex items-center justify-between gap-2 rounded-md border border-border bg-background/70 px-3 py-2 text-left text-xs hover:border-primary cursor-pointer"
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <PlayCircle className="size-3.5 shrink-0 text-primary" />
                        <span className="truncate font-medium">{r.title}</span>
                      </span>
                      <ArrowRight className="size-3.5 shrink-0 text-muted-foreground" />
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">No resources attached to this node yet.</p>
              )}
            </div>

            <Button
              variant={selectedTopic.completed ? "secondary" : "default"}
              onClick={() => onToggleTopic(selectedTopic.id, !selectedTopic.completed)}
            >
              <CheckCircle2 data-icon="inline-start" />
              {selectedTopic.completed ? "Marked Mastered" : "Mark Topic Mastered"}
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
