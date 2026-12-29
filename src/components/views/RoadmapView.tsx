import { CalendarRange, CheckCircle2, Circle, Clock, Target } from "lucide-react";
import type { LearningPlan } from "@shared/schema";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-secondary/45 px-4 py-3">
        <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
          <span className="font-mono text-foreground">
            {totalWeeks} {totalWeeks === 1 ? "week" : "weeks"} planned
          </span>
          <span>·</span>
          <span className="font-mono text-foreground">{plan.weeklyHours} hrs/week pace</span>
          <span>·</span>
          <span className="font-mono text-foreground">{totalHours} total estimated hrs</span>
        </div>
        <Badge variant="outline" className="font-mono">
          {plan.roadmap.filter((m) => m.completed).length}/{plan.roadmap.length} milestones complete
        </Badge>
      </div>

      <div className="relative flex flex-col gap-4 pl-4 before:absolute before:left-[7px] before:top-3 before:bottom-3 before:w-px before:bg-border">
        {plan.roadmap.map((milestone, index) => (
          <div key={milestone.id} className="relative">
            <span
              className={cn(
                "absolute -left-4 top-5 flex size-3.5 items-center justify-center rounded-full border-2 bg-background",
                milestone.completed ? "border-success bg-success" : "border-primary"
              )}
            />
            <Card className="cairn-card-hover">
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={milestone.completed ? "success" : "secondary"} className="font-mono">
                        Week {milestone.weekStart}
                        {milestone.weekEnd > milestone.weekStart ? `–${milestone.weekEnd}` : ""}
                      </Badge>
                      <span className="inline-flex items-center gap-1 font-mono text-xs text-muted-foreground">
                        <Clock className="size-3" />
                        {milestone.estimatedHours}h
                      </span>
                      <span className="font-mono text-xs text-muted-foreground">
                        Milestone {String(index + 1).padStart(2, "0")}
                      </span>
                    </div>
                    <CardTitle className="text-lg">{milestone.title}</CardTitle>
                    <CardDescription>{milestone.objective}</CardDescription>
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
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                <div className="flex items-start gap-2 rounded-md border border-border bg-secondary/40 p-3 text-xs">
                  <Target className="mt-0.5 size-3.5 shrink-0 text-primary" />
                  <div>
                    <span className="font-medium text-foreground">Deliverable: </span>
                    <span className="text-muted-foreground">{milestone.deliverable}</span>
                  </div>
                </div>
                {milestone.topicIds.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {milestone.topicIds.map((tid) => {
                      const topic = topicMap.get(tid);
                      return (
                        <Badge key={tid} variant={topic?.completed ? "success" : "outline"}>
                          {topic?.title ?? tid}
                        </Badge>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        ))}
      </div>
    </div>
  );
}
