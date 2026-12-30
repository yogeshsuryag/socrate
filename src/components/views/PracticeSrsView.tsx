import { useMemo, useState } from "react";
import { Brain, CheckCircle2, Circle, Eye, RotateCcw, Sparkles } from "lucide-react";
import { toast } from "sonner";
import type { LearningPlan } from "@shared/schema";
import { isCardDue, type ReviewQuality } from "@shared/srs";
import { Button } from "@/components/ui/button";
import { Empty } from "@/components/ui/empty";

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
    toast.success(`Scheduled (${label})`);
  };

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
      {/* Left: SM-2 Spaced Repetition Queue */}
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Brain className="size-4 text-primary" />
            <h2 className="text-base font-semibold text-foreground">Spaced Repetition</h2>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs font-medium text-muted-foreground tabular-nums">
              {dueCards.length} due
            </span>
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
          <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5">
            <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground tabular-nums">
              <span className="font-medium text-primary">
                {topicMap.get(currentCard.topicId)?.title ?? currentCard.topicId}
              </span>
              <span>
                Ease {currentCard.easeFactor.toFixed(2)} · Interval {currentCard.intervalDays}d
              </span>
            </div>

            <h3 className="text-lg font-medium leading-snug text-foreground">
              {currentCard.front}
            </h3>

            {revealed ? (
              <div className="socrate-fade-in flex flex-col gap-4">
                <div className="rounded-lg bg-secondary/60 p-4 text-sm leading-relaxed text-foreground">
                  {currentCard.back}
                </div>
                <div className="grid grid-cols-4 gap-2">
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
                </div>
              </div>
            ) : (
              <Button variant="outline" className="w-full" onClick={() => setRevealed(true)}>
                <Eye data-icon="inline-start" />
                Reveal Answer
              </Button>
            )}
          </div>
        ) : (
          <Empty
            icon={<Sparkles className="size-5 text-success" />}
            title="All caught up on reviews"
            description="Every spaced-repetition card in this plan is scheduled ahead. Switch to Practice All to drill early."
            action={
              plan.srsCards.length > 0 ? (
                <Button variant="outline" size="sm" onClick={() => setPracticeAll(true)}>
                  Practice All ({plan.srsCards.length})
                </Button>
              ) : undefined
            }
          />
        )}

        {plan.srsCards.length > 0 && (
          <div className="flex flex-col gap-1.5 pt-2">
            <span className="text-xs font-medium text-muted-foreground tabular-nums">
              Deck ({plan.srsCards.length} cards)
            </span>
            {plan.srsCards.map((c) => {
              const due = isCardDue(c);
              return (
                <div
                  key={c.id}
                  className="flex items-center justify-between gap-3 border-b border-border/70 py-2.5 text-sm last:border-b-0"
                >
                  <span className="truncate text-foreground">{c.front}</span>
                  <span
                    className={
                      due
                        ? "shrink-0 text-xs font-medium text-warning tabular-nums"
                        : "shrink-0 text-xs text-muted-foreground tabular-nums"
                    }
                  >
                    {due ? "Due now" : `In ${c.intervalDays}d`}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Right: Exercises, Scenarios & Checkpoints */}
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-foreground">Practice &amp; Checkpoints</h2>
          <span className="text-xs text-muted-foreground tabular-nums">
            {plan.exercises.filter((e) => e.completed).length} of {plan.exercises.length} complete
          </span>
        </div>

        <div className="flex flex-col gap-3">
          {plan.exercises.map((ex) => {
            const topic = topicMap.get(ex.topicId);
            return (
              <div
                key={ex.id}
                className="socrate-card-hover flex flex-col gap-3 rounded-xl border border-border bg-card p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground tabular-nums">
                      <span className={ex.kind === "checkpoint" ? "font-semibold capitalize text-teal" : ex.kind === "scenario" ? "font-semibold capitalize text-coral" : "font-semibold capitalize text-cobalt"}>{ex.kind}</span>
                      {topic && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{topic.title}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>{ex.estimatedMinutes} min</span>
                    </div>
                    <h3 className="text-base font-semibold text-foreground">{ex.title}</h3>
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
                <p className="text-sm leading-relaxed text-foreground">{ex.prompt}</p>
                <p className="rounded-lg bg-secondary/55 px-3.5 py-2.5 text-xs leading-relaxed text-muted-foreground">
                  <span className="font-medium text-foreground">Success criteria: </span>
                  {ex.successCriteria}
                </p>
              </div>
            );
          })}
          {plan.exercises.length === 0 && (
            <Empty
              title="No practice items yet"
              description="Add exercises, real-world scenarios, or checkpoints to validate mastery."
            />
          )}
        </div>
      </div>
    </div>
  );
}
