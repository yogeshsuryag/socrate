import { useMemo, useState } from "react";
import { Brain, CheckCircle2, Circle, Eye, RotateCcw, Sparkles } from "lucide-react";
import { toast } from "sonner";
import type { LearningPlan } from "@shared/schema";
import { isCardDue, type ReviewQuality } from "@shared/srs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty } from "@/components/ui/empty";
import { Separator } from "@/components/ui/separator";

interface PracticeSrsViewProps {
  plan: LearningPlan;
  onReviewCard: (cardId: string, quality: ReviewQuality) => Promise<void>;
  onToggleExercise: (exerciseId: string, completed: boolean) => void;
}

export function PracticeSrsView({
  plan,
  onReviewCard,
  onToggleExercise,
}: PracticeSrsViewProps) {
  const [revealed, setRevealed] = useState(false);
  const [practiceAll, setPracticeAll] = useState(false);
  const [reviewIdx, setReviewIdx] = useState(0);

  const topicMap = useMemo(
    () => new Map(plan.skillTree.map((t) => [t.id, t])),
    [plan.skillTree]
  );

  const dueCards = useMemo(
    () => plan.srsCards.filter((c) => isCardDue(c)),
    [plan.srsCards]
  );

  const activeDeck = practiceAll ? plan.srsCards : dueCards;
  const currentCard = activeDeck[reviewIdx % Math.max(1, activeDeck.length)];

  const handleRate = async (quality: ReviewQuality, label: string) => {
    if (!currentCard) return;
    await onReviewCard(currentCard.id, quality);
    setRevealed(false);
    setReviewIdx((prev) => (practiceAll ? prev + 1 : 0));
    toast.success(`Scheduled ("${label}")`);
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
      {/* Left: Working SM-2 Spaced Repetition Deck */}
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Brain className="size-4 text-primary" />
            <h2 className="text-base font-medium">Spaced Repetition Queue</h2>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={dueCards.length > 0 ? "warning" : "success"} className="font-mono">
              {dueCards.length} due
            </Badge>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setPracticeAll((p) => !p);
                setReviewIdx(0);
                setRevealed(false);
              }}
            >
              <RotateCcw data-icon="inline-start" />
              {practiceAll ? "Due Only" : "Practice All"}
            </Button>
          </div>
        </div>

        {currentCard ? (
          <Card className="flex flex-col justify-between">
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <Badge variant="outline">
                  {topicMap.get(currentCard.topicId)?.title ?? currentCard.topicId}
                </Badge>
                <span className="font-mono text-xs text-muted-foreground">
                  Ease {currentCard.easeFactor.toFixed(2)} · Interval {currentCard.intervalDays}d
                </span>
              </div>
              <CardTitle className="pt-2 text-lg leading-snug">{currentCard.front}</CardTitle>
            </CardHeader>

            <CardContent>
              {revealed ? (
                <div className="cairn-fade-in rounded-lg border border-border bg-secondary/50 p-4 text-sm leading-relaxed text-foreground">
                  {currentCard.back}
                </div>
              ) : (
                <Button variant="outline" className="w-full" onClick={() => setRevealed(true)}>
                  <Eye data-icon="inline-start" />
                  Reveal Answer
                </Button>
              )}
            </CardContent>

            {revealed && (
              <>
                <Separator />
                <CardFooter className="grid grid-cols-4 gap-2 pt-4">
                  <Button variant="outline" size="sm" onClick={() => handleRate(1, "Again · 1d")}>
                    Again
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => handleRate(2, "Hard")}>
                    Hard
                  </Button>
                  <Button variant="default" size="sm" onClick={() => handleRate(3, "Good")}>
                    Good
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => handleRate(4, "Easy")}>
                    Easy
                  </Button>
                </CardFooter>
              </>
            )}
          </Card>
        ) : (
          <Empty
            icon={<Sparkles className="size-6 text-success" />}
            title="All caught up on reviews"
            description="Every spaced-repetition card in this plan is scheduled for a future date. Switch to Practice All to drill ahead."
            action={
              plan.srsCards.length > 0 ? (
                <Button variant="outline" size="sm" onClick={() => setPracticeAll(true)}>
                  Practice All ({plan.srsCards.length})
                </Button>
              ) : undefined
            }
          />
        )}

        {/* Upcoming schedule summary */}
        {plan.srsCards.length > 0 && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Deck Overview ({plan.srsCards.length} cards)
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              {plan.srsCards.map((c) => {
                const due = isCardDue(c);
                return (
                  <div
                    key={c.id}
                    className="flex items-center justify-between gap-2 rounded-md border border-border/70 px-3 py-2 text-xs"
                  >
                    <span className="truncate text-foreground">{c.front}</span>
                    <Badge variant={due ? "warning" : "secondary"} className="shrink-0 font-mono">
                      {due ? "Due now" : `In ${c.intervalDays}d`}
                    </Badge>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        )}
      </div>

      {/* Right: Exercises, Scenarios & Checkpoints */}
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-medium">Practice, Scenarios & Checkpoints</h2>
          <span className="font-mono text-xs text-muted-foreground">
            {plan.exercises.filter((e) => e.completed).length}/{plan.exercises.length} complete
          </span>
        </div>

        <div className="flex flex-col gap-3">
          {plan.exercises.map((ex) => {
            const topic = topicMap.get(ex.topicId);
            return (
              <Card key={ex.id} className="cairn-card-hover">
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge
                          variant={
                            ex.kind === "checkpoint"
                              ? "default"
                              : ex.kind === "scenario"
                              ? "warning"
                              : "secondary"
                          }
                          className="capitalize"
                        >
                          {ex.kind}
                        </Badge>
                        {topic && <Badge variant="outline">{topic.title}</Badge>}
                        <span className="font-mono text-xs text-muted-foreground">
                          {ex.estimatedMinutes}m
                        </span>
                      </div>
                      <CardTitle className="text-base">{ex.title}</CardTitle>
                    </div>
                    <Button
                      variant={ex.completed ? "secondary" : "outline"}
                      size="sm"
                      onClick={() => onToggleExercise(ex.id, !ex.completed)}
                    >
                      {ex.completed ? (
                        <CheckCircle2 data-icon="inline-start" className="text-success" />
                      ) : (
                        <Circle data-icon="inline-start" />
                      )}
                      {ex.completed ? "Passed" : "Mark Done"}
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="flex flex-col gap-2.5">
                  <p className="text-sm leading-relaxed text-foreground">{ex.prompt}</p>
                  <div className="rounded-md border border-border bg-secondary/40 px-3 py-2 text-xs text-muted-foreground">
                    <span className="font-medium text-foreground">Success criteria: </span>
                    {ex.successCriteria}
                  </div>
                </CardContent>
              </Card>
            );
          })}
          {plan.exercises.length === 0 && (
            <Empty
              title="No practice items yet"
              description="Add exercises, scenarios, or checkpoints to validate mastery."
            />
          )}
        </div>
      </div>
    </div>
  );
}
