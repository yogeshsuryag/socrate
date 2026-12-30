import { useMemo, useState } from "react";
import { ArrowRight, CheckCircle2, Circle, GitBranch, PlayCircle } from "lucide-react";
import type { LearningPlan, SkillTier, TopicNode } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface SkillTreeViewProps {
  plan: LearningPlan;
  onToggleTopic: (topicId: string, completed: boolean) => void;
  onOpenResourceInStudio: (resourceId: string) => void;
}

const TIERS: { id: SkillTier; step: string; label: string; subtitle: string; text: string; dot: string; border: string }[] = [
  { id: "foundation", step: "01", label: "Foundations", subtitle: "First principles and prerequisites", text: "text-ultramarine", dot: "bg-ultramarine", border: "border-ultramarine/45" },
  { id: "core", step: "02", label: "Core Mechanics", subtitle: "Essential architecture and math", text: "text-viridian-ink", dot: "bg-viridian", border: "border-viridian/45" },
  { id: "applied", step: "03", label: "Applied Systems", subtitle: "Implementation and debugging", text: "text-vermilion-ink", dot: "bg-vermilion", border: "border-vermilion/45" },
  { id: "mastery", step: "04", label: "Mastery", subtitle: "Production trade-offs and frontier", text: "text-ochre-ink", dot: "bg-ochre", border: "border-ochre/50" },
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
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
      {/* Clean Tier Grid without heavy double-nested boxes */}
      <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
        {TIERS.map((tier) => {
          const nodes = plan.skillTree.filter((t) => t.tier === tier.id);
          if (nodes.length === 0) return null;
          return (
            <div key={tier.id} className="flex flex-col gap-3">
              <div className={cn("flex items-baseline justify-between gap-2 border-b pb-2", tier.border)}>
                <div className="flex items-baseline gap-2">
                  <span className={cn("text-xs font-semibold tabular-nums", tier.text)}>{tier.step}</span>
                  <h2 className="text-base font-semibold text-foreground">{tier.label}</h2>
                </div>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {nodes.filter((n) => n.completed).length}/{nodes.length}
                </span>
              </div>

              <div className="flex flex-col gap-2.5">
                {nodes.map((node) => {
                  const isSelected = selectedTopic?.id === node.id;
                  const isPrereq = prereqSet.has(node.id);
                  const isUnlocked = unlockedBySelected.has(node.id);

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
                        "socrate-card-hover flex flex-col gap-2 rounded-xl border p-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer",
                        isSelected
                          ? "border-primary bg-secondary/80"
                          : isPrereq
                          ? "border-warning/60 bg-warning/5"
                          : isUnlocked
                          ? "border-success/60 bg-success/5"
                          : "border-border bg-card"
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleTopic(node.id, !node.completed);
                            }}
                            aria-label={`Toggle ${node.title} completion`}
                            className="socrate-press mt-0.5 text-muted-foreground hover:text-primary cursor-pointer"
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
                        <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                          {node.estimatedHours}h
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 pl-6.5 text-xs text-muted-foreground">
                        <div className="flex items-center gap-1" title={`Complexity ${node.complexity}/5`}>
                          {Array.from({ length: 5 }).map((_, i) => (
                            <span
                              key={i}
                              className={cn(
                                "size-1.5 rounded-full",
                                i < node.complexity ? tier.dot : "bg-border"
                              )}
                            />
                          ))}
                          <span className="ml-1 tabular-nums">Level {node.complexity}</span>
                        </div>
                        {isPrereq && <span className="font-medium text-warning">Prerequisite</span>}
                        {isUnlocked && <span className="font-medium text-success">Unlocks next</span>}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Right Inspector */}
      {selectedTopic && (
        <aside className="flex h-fit flex-col gap-5 rounded-xl border border-border bg-card p-5 lg:sticky lg:top-20">
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs text-muted-foreground tabular-nums">
              <span className="font-medium capitalize text-primary">{selectedTopic.tier}</span>
              <span>Complexity {selectedTopic.complexity}/5 · {selectedTopic.estimatedHours}h</span>
            </div>
            <h3 className="text-lg font-semibold text-foreground">{selectedTopic.title}</h3>
            <p className="text-sm leading-relaxed text-muted-foreground">{selectedTopic.summary}</p>
          </div>

          <div className="flex flex-col gap-2 border-t border-border pt-4">
            <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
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
                      className="socrate-press inline-flex items-center gap-1.5 rounded-md bg-secondary px-2.5 py-1 text-xs font-medium text-foreground hover:bg-accent cursor-pointer"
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

          {selectedTopic.keyConcepts.length > 0 && (
            <div className="flex flex-col gap-2">
              <span className="text-xs font-medium text-muted-foreground">Key concepts</span>
              <p className="text-sm leading-relaxed text-foreground">
                {selectedTopic.keyConcepts.join(" · ")}
              </p>
            </div>
          )}

          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium text-muted-foreground tabular-nums">
              Linked resources ({selectedResources.length})
            </span>
            {selectedResources.length > 0 ? (
              <div className="flex flex-col gap-1.5">
                {selectedResources.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => onOpenResourceInStudio(r.id)}
                    className="socrate-press flex items-center justify-between gap-2 rounded-lg bg-secondary/70 px-3 py-2 text-left text-xs font-medium text-foreground hover:bg-secondary cursor-pointer"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <PlayCircle className="size-3.5 shrink-0 text-primary" />
                      <span className="truncate">{r.title}</span>
                    </span>
                    <ArrowRight className="size-3.5 shrink-0 text-muted-foreground" />
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">No resources linked to this topic yet.</p>
            )}
          </div>

          <Button
            variant={selectedTopic.completed ? "secondary" : "default"}
            onClick={() => onToggleTopic(selectedTopic.id, !selectedTopic.completed)}
          >
            <CheckCircle2 data-icon="inline-start" />
            {selectedTopic.completed ? "Completed" : "Mark Topic Complete"}
          </Button>
        </aside>
      )}
    </div>
  );
}
