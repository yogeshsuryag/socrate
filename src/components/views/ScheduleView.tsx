import { CheckCircle2, Circle, Coffee, Flame, Layers, RotateCcw } from "lucide-react";
import type { LearningPlan, ScheduleBlock } from "@shared/schema";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface ScheduleViewProps {
  plan: LearningPlan;
  onToggleBlock: (blockId: string, completed: boolean) => void;
}

const DAYS: ScheduleBlock["day"][] = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const FOCUS_META: Record<
  ScheduleBlock["focus"],
  { label: string; icon: typeof Layers; variant: "secondary" | "default" | "warning" | "outline" }
> = {
  theory: { label: "Theory", icon: Layers, variant: "secondary" },
  practice: { label: "Practice", icon: Flame, variant: "default" },
  review: { label: "Review", icon: RotateCcw, variant: "warning" },
  rest: { label: "Rest", icon: Coffee, variant: "outline" },
};

export function ScheduleView({ plan, onToggleBlock }: ScheduleViewProps) {
  const totalMinutes = plan.schedule.reduce((acc, b) => acc + b.minutes, 0);
  const theoryMin = plan.schedule.filter((b) => b.focus === "theory").reduce((a, b) => a + b.minutes, 0);
  const practiceMin = plan.schedule.filter((b) => b.focus === "practice").reduce((a, b) => a + b.minutes, 0);
  const reviewMin = plan.schedule.filter((b) => b.focus === "review").reduce((a, b) => a + b.minutes, 0);
  const completedBlocks = plan.schedule.filter((b) => b.completed).length;

  return (
    <div className="flex flex-col gap-5">
      {/* Balance Summary */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card>
          <CardHeader className="p-4 pb-1">
            <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
              Weekly Load
            </span>
            <CardTitle className="font-mono text-xl">
              {(totalMinutes / 60).toFixed(1)}h / {plan.weeklyHours}h
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="p-4 pb-1">
            <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
              Theory / Practice
            </span>
            <CardTitle className="font-mono text-xl">
              {theoryMin}m / {practiceMin}m
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="p-4 pb-1">
            <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
              Spaced Review
            </span>
            <CardTitle className="font-mono text-xl">{reviewMin}m</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="p-4 pb-1">
            <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
              Sessions Done
            </span>
            <CardTitle className="font-mono text-xl">
              {completedBlocks}/{plan.schedule.length}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* 7-Day Grid */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-7">
        {DAYS.map((day) => {
          const blocks = plan.schedule.filter((b) => b.day === day);
          const dayMin = blocks.reduce((acc, b) => acc + b.minutes, 0);
          return (
            <Card key={day} className="flex flex-col">
              <CardHeader className="flex-row items-center justify-between p-3.5 pb-2">
                <span className="font-mono text-xs font-medium uppercase tracking-wider text-foreground">
                  {day}
                </span>
                <span className="font-mono text-[11px] text-muted-foreground">
                  {dayMin > 0 ? `${dayMin}m` : "Rest"}
                </span>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col gap-2 px-3 pb-3.5">
                {blocks.length > 0 ? (
                  blocks.map((block) => {
                    const meta = FOCUS_META[block.focus];
                    const Icon = meta.icon;
                    return (
                      <button
                        key={block.id}
                        type="button"
                        onClick={() => onToggleBlock(block.id, !block.completed)}
                        className={cn(
                          "cairn-press flex flex-col gap-2 rounded-md border p-2.5 text-left cursor-pointer",
                          block.completed
                            ? "border-success/40 bg-success/8"
                            : "border-border bg-background/70 hover:border-primary/50"
                        )}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <Badge variant={meta.variant} className="text-[10px]">
                            <Icon className="size-2.5" />
                            {meta.label}
                          </Badge>
                          {block.completed ? (
                            <CheckCircle2 className="size-3.5 text-success" />
                          ) : (
                            <Circle className="size-3.5 text-muted-foreground" />
                          )}
                        </div>
                        <p className="text-xs font-medium leading-snug text-foreground">
                          {block.title}
                        </p>
                      </button>
                    );
                  })
                ) : (
                  <div className="flex flex-1 items-center justify-center rounded-md border border-dashed border-border/70 p-4 text-center text-xs text-muted-foreground">
                    Recovery & Rest
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
