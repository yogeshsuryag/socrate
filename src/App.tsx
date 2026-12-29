import { useEffect, useMemo, useState } from "react";
import {
  Award,
  Brain,
  Calendar,
  CalendarRange,
  Database,
  Download,
  GitBranch,
  HardDrive,
  Menu,
  Moon,
  PlaySquare,
  Plus,
  Sun,
} from "lucide-react";
import { Toaster, toast } from "sonner";
import type { LearningPlan, MasteryLevel, Note, ResourceStatus } from "@shared/schema";
import { computePlanStats, type ReviewQuality } from "@shared/srs";
import { STARTER_NOTES, STARTER_PLANS } from "@shared/starter-plans";
import {
  apiAddNote,
  apiDeleteNote,
  apiUpdateProgress,
  apiUpsertPlan,
  loadInitialState,
  type SyncMode,
} from "@/lib/api";
import { StudioView } from "@/components/views/StudioView";
import { SkillTreeView } from "@/components/views/SkillTreeView";
import { RoadmapView } from "@/components/views/RoadmapView";
import { PracticeSrsView } from "@/components/views/PracticeSrsView";
import { ProgressRubricView } from "@/components/views/ProgressRubricView";
import { ScheduleView } from "@/components/views/ScheduleView";
import { CreatePlanModal } from "@/components/modals/CreatePlanModal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

type WorkspaceTab = "studio" | "tree" | "roadmap" | "practice" | "rubric" | "schedule";

const THEME_KEY = "cairn.theme.v1";

function CairnMark() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="shrink-0 text-primary"
    >
      <rect x="3" y="16.5" width="18" height="4" rx="2" fill="currentColor" />
      <rect x="5.5" y="10.5" width="13" height="4" rx="2" fill="currentColor" fillOpacity="0.78" />
      <rect x="8.5" y="4.5" width="7" height="4" rx="2" fill="currentColor" fillOpacity="0.52" />
    </svg>
  );
}

export function App() {
  const [plans, setPlans] = useState<LearningPlan[]>(() => structuredClone(STARTER_PLANS));
  const [notes, setNotes] = useState<Note[]>(() => structuredClone(STARTER_NOTES));
  const [syncMode, setSyncMode] = useState<SyncMode>("local");
  const [loading, setLoading] = useState(false);

  const [activePlanId, setActivePlanId] = useState<string>(() => STARTER_PLANS[0]?.id ?? "");
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("studio");
  const [activeResourceId, setActiveResourceId] = useState<string>(() => STARTER_PLANS[0]?.resources[0]?.id ?? "");
  const [createOpen, setCreateOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [theme, setTheme] = useState<"light" | "dark">(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === "dark" || saved === "light") return saved;
    } catch {
      // ignore
    }
    return "light";
  });

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    loadInitialState().then(({ data, mode }) => {
      setPlans(data.plans);
      setNotes(data.notes);
      setSyncMode(mode);
      if (data.plans[0]) {
        setActivePlanId(data.plans[0].id);
        setActiveResourceId(data.plans[0].resources[0]?.id ?? "");
      }
      setLoading(false);
    });
  }, []);

  const activePlan = useMemo(
    () => plans.find((p) => p.id === activePlanId) ?? plans[0],
    [plans, activePlanId]
  );

  const stats = useMemo(
    () => (activePlan ? computePlanStats(activePlan) : null),
    [activePlan]
  );

  const handleSelectPlan = (planId: string) => {
    setActivePlanId(planId);
    const next = plans.find((p) => p.id === planId);
    setActiveResourceId(next?.resources[0]?.id ?? "");
    setMobileNavOpen(false);
  };

  const applyProgressPatch = async (patch: Parameters<typeof apiUpdateProgress>[1]) => {
    if (!activePlan) return;
    const updated = await apiUpdateProgress(activePlan.id, patch, syncMode);
    if (updated) {
      setPlans((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    }
  };

  const handleSavePlan = async (plan: LearningPlan) => {
    const saved = await apiUpsertPlan(plan, syncMode);
    setPlans((prev) => {
      const exists = prev.some((p) => p.id === saved.id);
      return exists ? prev.map((p) => (p.id === saved.id ? saved : p)) : [saved, ...prev];
    });
    setActivePlanId(saved.id);
    setActiveResourceId(saved.resources[0]?.id ?? "");
  };

  const handleAddNote = async (input: {
    topicId?: string;
    resourceId?: string;
    timestampSec?: number;
    content: string;
  }) => {
    if (!activePlan) return;
    const created = await apiAddNote({ ...input, planId: activePlan.id }, syncMode);
    setNotes((prev) => [...prev, created]);
  };

  const handleDeleteNote = async (noteId: string) => {
    await apiDeleteNote(noteId, syncMode);
    setNotes((prev) => prev.filter((n) => n.id !== noteId));
    toast.success("Note removed");
  };

  const handleExportPlanJson = () => {
    if (!activePlan) return;
    const blob = new Blob([JSON.stringify(activePlan, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${activePlan.id}.cairn.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${activePlan.id}.cairn.json`);
  };

  const navItems: { id: WorkspaceTab; label: string; icon: typeof PlaySquare; badge?: number }[] = [
    { id: "studio", label: "Studio", icon: PlaySquare },
    { id: "tree", label: "Skill Tree", icon: GitBranch },
    { id: "roadmap", label: "Roadmap", icon: CalendarRange },
    { id: "practice", label: "Practice & SRS", icon: Brain, badge: stats?.dueSrs || undefined },
    { id: "rubric", label: "Progress & Rubric", icon: Award },
    { id: "schedule", label: "Schedule", icon: Calendar },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <Toaster position="bottom-right" richColors />

      {/* Top Editorial Masthead */}
      <header className="sticky top-0 z-30 border-b border-border bg-background/92 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-[1400px] items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            {/* Mobile Plan Drawer */}
            <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
              <SheetTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="lg:hidden"
                  aria-label="Open learning plans"
                >
                  <Menu />
                </Button>
              </SheetTrigger>
              <SheetContent>
                <SheetTitle className="flex items-center gap-2 text-base font-medium">
                  <CairnMark />
                  Cairn Paths
                </SheetTitle>
                <SheetDescription className="mt-1 text-xs text-muted-foreground">
                  Switch active learning path or create a new curriculum.
                </SheetDescription>
                <Separator className="my-4" />
                <div className="flex flex-1 flex-col gap-2 overflow-y-auto">
                  {plans.map((p) => {
                    const st = computePlanStats(p);
                    const isActive = p.id === activePlan?.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handleSelectPlan(p.id)}
                        className={cn(
                          "cairn-press flex flex-col gap-1.5 rounded-lg border p-3 text-left cursor-pointer",
                          isActive
                            ? "border-primary bg-secondary"
                            : "border-border bg-background/60 hover:border-primary/40"
                        )}
                      >
                        <span className="text-sm font-medium text-foreground">{p.subject}</span>
                        <div className="flex items-center justify-between font-mono text-xs text-muted-foreground">
                          <span>{p.weeklyHours}h/wk · {p.level}</span>
                          <span>{st.percentComplete}%</span>
                        </div>
                        <Progress value={st.percentComplete} />
                      </button>
                    );
                  })}
                </div>
                <Button
                  className="mt-4 w-full"
                  onClick={() => {
                    setMobileNavOpen(false);
                    setCreateOpen(true);
                  }}
                >
                  <Plus data-icon="inline-start" />
                  New Learning Plan
                </Button>
              </SheetContent>
            </Sheet>

            <div className="flex items-center gap-2">
              <CairnMark />
              <span className="text-base font-semibold tracking-tight">Cairn</span>
            </div>

            <Separator orientation="vertical" className="hidden h-5 lg:block" />

            {/* Desktop Path Switcher Pills */}
            <nav aria-label="Learning paths" className="hidden items-center gap-1 lg:flex">
              {plans.map((p) => {
                const isActive = p.id === activePlan?.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleSelectPlan(p.id)}
                    className={cn(
                      "cairn-press max-w-[210px] truncate rounded-md px-2.5 py-1.5 text-xs font-medium cursor-pointer",
                      isActive
                        ? "bg-secondary text-foreground"
                        : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                    )}
                  >
                    {p.subject}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-2">
            <Badge
              variant="outline"
              className="hidden gap-1.5 font-mono text-xs sm:inline-flex"
              title={
                syncMode === "server"
                  ? "Synced with local Cairn API & MCP store"
                  : "Running in static browser-storage mode"
              }
            >
              {syncMode === "server" ? (
                <Database className="size-3 text-success" />
              ) : (
                <HardDrive className="size-3 text-muted-foreground" />
              )}
              {syncMode === "server" ? "Local Store" : "Browser Store"}
            </Badge>

            <Button variant="outline" size="sm" onClick={handleExportPlanJson} className="hidden sm:inline-flex">
              <Download data-icon="inline-start" />
              JSON
            </Button>

            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus data-icon="inline-start" />
              New Plan
            </Button>

            <Button
              variant="ghost"
              size="icon"
              aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
              onClick={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
            >
              {theme === "dark" ? <Sun /> : <Moon />}
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main id="main-workspace" className="mx-auto flex w-full max-w-[1400px] flex-1 flex-col gap-6 px-4 py-6 sm:px-6">
        {loading || !activePlan || !stats ? (
          <div className="flex flex-1 items-center justify-center py-20 text-sm text-muted-foreground">
            Loading workspace...
          </div>
        ) : (
          <>
            {/* Editorial Plan Header */}
            <section className="flex flex-col gap-4 border-b border-border pb-5">
              <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
                <div className="flex max-w-3xl flex-col gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="secondary" className="font-mono capitalize">
                      {activePlan.level}
                    </Badge>
                    <Badge variant="outline" className="font-mono">
                      {activePlan.weeklyHours} hrs/week
                    </Badge>
                    <Badge variant="outline" className="capitalize">
                      {activePlan.learningStyle}
                    </Badge>
                  </div>
                  <h1 className="text-2xl font-medium tracking-tight text-foreground sm:text-3xl">
                    {activePlan.subject}
                  </h1>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {activePlan.goal}
                  </p>
                </div>

                {/* Compact Mastery Gauge */}
                <div className="flex w-full flex-col gap-1.5 rounded-lg border border-border bg-card px-4 py-3 md:w-64">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-foreground">Path Progress</span>
                    <span className="font-mono font-medium text-primary">{stats.percentComplete}%</span>
                  </div>
                  <Progress value={stats.percentComplete} />
                  <div className="flex items-center justify-between font-mono text-xs text-muted-foreground">
                    <span>{stats.completedResources}/{stats.totalResources} resources</span>
                    <span>{stats.dueSrs} SRS due</span>
                  </div>
                </div>
              </div>

              {/* 6-Section Studio Rail */}
              <div className="flex items-center gap-1 overflow-x-auto pt-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="tablist" aria-label="Workspace views">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setActiveTab(item.id)}
                      className={cn(
                        "cairn-press inline-flex shrink-0 items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium cursor-pointer",
                        isActive
                          ? "border-primary/40 bg-card text-foreground shadow-xs"
                          : "border-transparent bg-transparent text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                      )}
                    >
                      <Icon className={cn("size-4", isActive && "text-primary")} />
                      {item.label}
                      {item.badge !== undefined && (
                        <span className="rounded-sm bg-primary px-1.5 py-0.5 font-mono text-xs text-primary-foreground">
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Active Workspace View */}
            <section key={`${activePlan.id}-${activeTab}`}>
              {activeTab === "studio" && (
                <StudioView
                  plan={activePlan}
                  notes={notes}
                  activeResourceId={activeResourceId}
                  onSelectResource={setActiveResourceId}
                  onUpdateResourceStatus={(resourceId: string, resourceStatus: ResourceStatus) =>
                    applyProgressPatch({ resourceId, resourceStatus })
                  }
                  onAddNote={handleAddNote}
                  onDeleteNote={handleDeleteNote}
                />
              )}

              {activeTab === "tree" && (
                <SkillTreeView
                  plan={activePlan}
                  onToggleTopic={(topicId, topicCompleted) =>
                    applyProgressPatch({ topicId, topicCompleted })
                  }
                  onOpenResourceInStudio={(resourceId) => {
                    setActiveResourceId(resourceId);
                    setActiveTab("studio");
                  }}
                />
              )}

              {activeTab === "roadmap" && (
                <RoadmapView
                  plan={activePlan}
                  onToggleMilestone={(milestoneId, milestoneCompleted) =>
                    applyProgressPatch({ milestoneId, milestoneCompleted })
                  }
                />
              )}

              {activeTab === "practice" && (
                <PracticeSrsView
                  plan={activePlan}
                  onReviewCard={async (srsCardId: string, srsQuality: ReviewQuality) => {
                    await applyProgressPatch({ srsCardId, srsQuality });
                  }}
                  onToggleExercise={(exerciseId, exerciseCompleted) =>
                    applyProgressPatch({ exerciseId, exerciseCompleted })
                  }
                />
              )}

              {activeTab === "rubric" && (
                <ProgressRubricView
                  plan={activePlan}
                  onRateCriterion={(criterionId: string, criterionRating: MasteryLevel) =>
                    applyProgressPatch({ criterionId, criterionRating })
                  }
                />
              )}

              {activeTab === "schedule" && (
                <ScheduleView
                  plan={activePlan}
                  onToggleBlock={(scheduleBlockId, scheduleCompleted) =>
                    applyProgressPatch({ scheduleBlockId, scheduleCompleted })
                  }
                />
              )}
            </section>
          </>
        )}
      </main>

      <footer className="border-t border-border bg-card/50">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs text-muted-foreground sm:px-6">
          <span>Cairn — Local-first structured learning workspace</span>
          <span className="font-mono">MCP server: pnpm mcp · Data shared via data/cairn-data.json</span>
        </div>
      </footer>

      <CreatePlanModal
        open={createOpen}
        onOpenChange={setCreateOpen}
        onSavePlan={handleSavePlan}
      />
    </div>
  );
}
