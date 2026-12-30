import { CalendarRange, CheckCircle2, Circle, Target } from "lucide-react";
import type { LearningPlan } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { Empty } from "@/components/ui/empty";
import { cn } from "@/lib/utils";

interface RoadmapViewProps {
  plan: LearningPlan;
  onToggleMilestone: (milestoneId: string, completed: boolean) => void;
}

export function RoadmapView({ plan, onToggleMilestone }: RoadmapViewProps) {
  const topicMap = new Map(plan.skillTree.map((t) => [t.id, t]));
  const totalWeeks = plan.roadmap.reduce((max, m) => Math.max(max, m.weekEnd), 0);
  const totalHours = plan.roadmap.reduce((acc, m) => acc + m.estimatedHours, 0);

  if (plan.roadmap.length === 0) {
    return (
      <Empty
        icon={<CalendarRange className="size-6" />}
        title="No roadmap milestones yet"
        description="Import or edit this plan's JSON to define timed weekly milestones."
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground tabular-nums">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-medium text-foreground">
            {totalWeeks} {totalWeeks === 1 ? "week" : "weeks"}
          </span>
          <span aria-hidden="true">·</span>
          <span>{plan.weeklyHours} hrs/week pace</span>
          <span aria-hidden="true">·</span>
          <span>{totalHours} estimated hrs</span>
        </div>
        <span>
          {plan.roadmap.filter((m) => m.completed).length} of {plan.roadmap.length} milestones complete
        </span>
      </div>

      <div className="relative flex flex-col gap-5 pl-5 before:absolute before:left-[7px] before:top-3 before:bottom-3 before:w-px before:bg-border">
        {plan.roadmap.map((milestone) => (
          <div key={milestone.id} className="relative">
            <span
              className={cn(
                "absolute -left-5 top-5 flex size-3.5 items-center justify-center rounded-full border-2 bg-background",
                milestone.completed ? "border-success bg-success" : "border-primary"
              )}
            />
            <div className="socrate-card-hover flex flex-col gap-3 rounded-xl border border-border bg-card p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground tabular-nums">
                    <span className="font-medium text-primary">
                      Week {milestone.weekStart}
                      {milestone.weekEnd > milestone.weekStart ? `–${milestone.weekEnd}` : ""}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{milestone.estimatedHours} hrs</span>
                  </div>
                  <h3 className="text-base font-semibold text-foreground">{milestone.title}</h3>
                  <p className="text-sm text-muted-foreground">{milestone.objective}</p>
                </div>
                <Button
                  variant={milestone.completed ? "secondary" : "outline"}
                  size="sm"
                  onClick={() => onToggleMilestone(milestone.id, !milestone.completed)}
                >
                  {milestone.completed ? (
                    <CheckCircle2 data-icon="inline-start" className="text-success" />
                  ) : (
                    <Circle data-icon="inline-start" />
                  )}
                  {milestone.completed ? "Completed" : "Mark Done"}
                </Button>
              </div>

              <div className="flex items-start gap-2 rounded-lg bg-secondary/55 px-3.5 py-2.5 text-sm">
                <Target className="mt-0.5 size-4 shrink-0 text-primary" />
                <div>
                  <span className="font-medium text-foreground">Deliverable: </span>
                  <span className="text-muted-foreground">{milestone.deliverable}</span>
                </div>
              </div>

              {milestone.topicIds.length > 0 && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  {milestone.topicIds.map((tid) => {
                    const topic = topicMap.get(tid);
                    return (
                      <span key={tid} className={cn(topic?.completed && "text-success font-medium")}>
                        {topic?.title ?? tid}
                      </span>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
