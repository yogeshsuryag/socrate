import { CheckCircle2, Circle, Coffee, Flame, Layers, RotateCcw } from "lucide-react";
import type { LearningPlan, ScheduleBlock } from "@shared/schema";
import { cn } from "@/lib/utils";

interface ScheduleViewProps {
  plan: LearningPlan;
  onToggleBlock: (blockId: string, completed: boolean) => void;
}

const DAYS: ScheduleBlock["day"][] = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const FOCUS_META: Record<
  ScheduleBlock["focus"],
  { label: string; icon: typeof Layers; colorClass: string; tileClass: string }
> = {
  theory: { label: "Theory", icon: Layers, colorClass: "text-cobalt", tileClass: "bg-cobalt/8 hover:bg-cobalt/12" },
  practice: { label: "Practice", icon: Flame, colorClass: "text-teal", tileClass: "bg-teal/8 hover:bg-teal/12" },
  review: { label: "Review", icon: RotateCcw, colorClass: "text-amber", tileClass: "bg-amber/10 hover:bg-amber/15" },
  rest: { label: "Rest", icon: Coffee, colorClass: "text-muted-foreground", tileClass: "bg-secondary/60 hover:bg-secondary" },
};

export function ScheduleView({ plan, onToggleBlock }: ScheduleViewProps) {
  const totalMinutes = plan.schedule.reduce((acc, b) => acc + b.minutes, 0);
  const theoryMin = plan.schedule.filter((b) => b.focus === "theory").reduce((a, b) => a + b.minutes, 0);
  const practiceMin = plan.schedule.filter((b) => b.focus === "practice").reduce((a, b) => a + b.minutes, 0);
  const reviewMin = plan.schedule.filter((b) => b.focus === "review").reduce((a, b) => a + b.minutes, 0);
  const completedBlocks = plan.schedule.filter((b) => b.completed).length;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-x-8 gap-y-2 border-b border-border pb-4 text-sm tabular-nums">
        <div>
          <span className="text-muted-foreground">Weekly load: </span>
          <span className="font-semibold text-foreground">
            {(totalMinutes / 60).toFixed(1)}h / {plan.weeklyHours}h
          </span>
        </div>
        <div>
          <span className="text-muted-foreground">Theory / Practice: </span>
          <span className="font-semibold text-foreground">
            {theoryMin}m / {practiceMin}m
          </span>
        </div>
        <div>
          <span className="text-muted-foreground">Spaced review: </span>
          <span className="font-semibold text-foreground">{reviewMin}m</span>
        </div>
        <div className="ml-auto text-muted-foreground">
          {completedBlocks} of {plan.schedule.length} sessions done
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-7">
        {DAYS.map((day) => {
          const blocks = plan.schedule.filter((b) => b.day === day);
          const dayMin = blocks.reduce((acc, b) => acc + b.minutes, 0);
          return (
            <div
              key={day}
              className="flex flex-col gap-2.5 rounded-xl border border-border bg-card p-3.5"
            >
              <div className="flex items-center justify-between text-xs tabular-nums">
                <span className="font-semibold text-foreground">{day}</span>
                <span className="text-muted-foreground">{dayMin > 0 ? `${dayMin}m` : "Rest"}</span>
              </div>

              <div className="flex flex-1 flex-col gap-2">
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
                          "socrate-press flex flex-col gap-2 rounded-lg p-2.5 text-left cursor-pointer",
                          block.completed
                            ? "bg-success/12"
                            : meta.tileClass
                        )}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className={cn("inline-flex items-center gap-1 text-xs font-medium", meta.colorClass)}>
                            <Icon className="size-3" />
                            {meta.label}
                          </span>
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
                  <div className="flex flex-1 items-center justify-center rounded-lg bg-secondary/35 p-4 text-center text-xs text-muted-foreground">
                    Recovery
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
