import type { LearningPlan, MasteryLevel } from "@shared/schema";
import { computePlanStats } from "@shared/srs";
import { Progress } from "@/components/ui/progress";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

interface ProgressRubricViewProps {
  plan: LearningPlan;
  onRateCriterion: (criterionId: string, rating: MasteryLevel) => void;
}

const RATINGS: { value: MasteryLevel; label: string }[] = [
  { value: "not_yet", label: "Not Yet" },
  { value: "developing", label: "Developing" },
  { value: "proficient", label: "Proficient" },
  { value: "mastered", label: "Mastered" },
];

export function ProgressRubricView({ plan, onRateCriterion }: ProgressRubricViewProps) {
  const stats = computePlanStats(plan);
  const topicMap = new Map(plan.skillTree.map((t) => [t.id, t]));

  const metrics = [
    {
      label: "Overall Mastery",
      value: `${stats.percentComplete}%`,
      sub:
        stats.completedHours === 0
          ? `${stats.totalHours} estimated hrs planned`
          : `${stats.completedHours} of ${stats.totalHours} hrs completed`,
      pct: stats.percentComplete,
    },
    {
      label: "Skill Nodes",
      value: `${stats.completedTopics}/${stats.totalTopics}`,
      sub: "Topics mastered",
      pct: stats.totalTopics ? Math.round((stats.completedTopics / stats.totalTopics) * 100) : 0,
    },
    {
      label: "Playlist Resources",
      value: `${stats.completedResources}/${stats.totalResources}`,
      sub: "Lectures, readings and builds",
      pct: stats.totalResources
        ? Math.round((stats.completedResources / stats.totalResources) * 100)
        : 0,
    },
    {
      label: "Rubric Proficient+",
      value: `${stats.masteredCriteria}/${stats.totalCriteria}`,
      sub: "Self-assessed criteria",
      pct: stats.totalCriteria
        ? Math.round((stats.masteredCriteria / stats.totalCriteria) * 100)
        : 0,
    },
  ];

  return (
    <div className="flex flex-col gap-8">
      <div className="grid grid-cols-2 gap-6 border-b border-border pb-6 lg:grid-cols-4">
        {metrics.map((m) => (
          <div key={m.label} className="flex flex-col gap-2">
            <span className="text-xs font-medium text-muted-foreground">{m.label}</span>
            <span className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">
              {m.value}
            </span>
            <Progress value={m.pct} />
            <span className="text-xs text-muted-foreground tabular-nums">{m.sub}</span>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-base font-semibold text-foreground">Assessment Rubric</h2>
          <p className="text-sm text-muted-foreground">
            Rate yourself against observable engineering evidence as you finish topics and projects.
          </p>
        </div>

        <div className="flex flex-col divide-y divide-border rounded-xl border border-border bg-card">
          {plan.assessmentCriteria.map((criterion) => {
            const topic = criterion.topicId ? topicMap.get(criterion.topicId) : undefined;
            return (
              <div key={criterion.id} className="flex flex-col gap-3 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-semibold text-foreground">
                        {criterion.dimension}
                      </h3>
                      {topic && (
                        <span className="text-xs font-medium text-primary">{topic.title}</span>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground">{criterion.indicator}</p>
                  </div>
                  <ToggleGroup
                    type="single"
                    value={criterion.rating}
                    onValueChange={(val) => {
                      if (val) onRateCriterion(criterion.id, val as MasteryLevel);
                    }}
                  >
                    {RATINGS.map((r) => (
                      <ToggleGroupItem key={r.value} value={r.value}>
                        {r.label}
                      </ToggleGroupItem>
                    ))}
                  </ToggleGroup>
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  <span className="font-medium text-foreground">Evidence check: </span>
                  {criterion.evidencePrompt}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
