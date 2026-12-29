import type { LearningPlan, MasteryLevel } from "@shared/schema";
import { computePlanStats } from "@shared/srs";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
      sub: `${stats.completedHours} / ${stats.totalHours} estimated hrs`,
      pct: stats.percentComplete,
    },
    {
      label: "Skill Nodes",
      value: `${stats.completedTopics}/${stats.totalTopics}`,
      sub: "Topics marked mastered",
      pct: stats.totalTopics ? Math.round((stats.completedTopics / stats.totalTopics) * 100) : 0,
    },
    {
      label: "Playlist Resources",
      value: `${stats.completedResources}/${stats.totalResources}`,
      sub: "Lectures, readings & builds",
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
    <div className="flex flex-col gap-6">
      {/* Measurable Progress Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {metrics.map((m) => (
          <Card key={m.label}>
            <CardHeader className="pb-2">
              <CardDescription className="font-mono text-xs uppercase tracking-wider">
                {m.label}
              </CardDescription>
              <CardTitle className="font-mono text-2xl">{m.value}</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              <Progress value={m.pct} />
              <span className="text-xs text-muted-foreground">{m.sub}</span>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Assessment Criteria Rubric */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-medium">Assessment Criteria & Evidence Rubric</h2>
            <p className="text-xs text-muted-foreground">
              Rate yourself honestly against observable engineering evidence—not passive watch time.
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          {plan.assessmentCriteria.map((criterion) => {
            const topic = criterion.topicId ? topicMap.get(criterion.topicId) : undefined;
            return (
              <Card key={criterion.id}>
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <CardTitle className="text-base">{criterion.dimension}</CardTitle>
                        {topic && <Badge variant="outline">{topic.title}</Badge>}
                      </div>
                      <CardDescription>{criterion.indicator}</CardDescription>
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
                </CardHeader>
                <CardContent>
                  <div className="rounded-md border border-border bg-secondary/40 px-3 py-2 text-xs text-muted-foreground">
                    <span className="font-medium text-foreground">Evidence check: </span>
                    {criterion.evidencePrompt}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
}
