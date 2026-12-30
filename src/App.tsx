import { useEffect, useMemo, useState } from "react";
import {
  Award,
  Brain,
  Calendar,
  CalendarRange,
  Download,
  GitBranch,
  Home,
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
  subscribeToServerEvents,
  type SyncMode,
} from "@/lib/api";
import { LandingPage } from "@/components/landing/LandingPage";
import { StudioView } from "@/components/views/StudioView";
import { SkillTreeView } from "@/components/views/SkillTreeView";
import { RoadmapView } from "@/components/views/RoadmapView";
import { PracticeSrsView } from "@/components/views/PracticeSrsView";
import { ProgressRubricView } from "@/components/views/ProgressRubricView";
import { ScheduleView } from "@/components/views/ScheduleView";
import { CreatePlanModal } from "@/components/modals/CreatePlanModal";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

type WorkspaceTab = "studio" | "tree" | "roadmap" | "practice" | "rubric" | "schedule";
type AppRoute = "landing" | "workspace";

const THEME_KEY = "socrate.theme.v1";

function resolveInitialRoute(): AppRoute {
  if (typeof window === "undefined") return "landing";
  const path = window.location.pathname;
  const hash = window.location.hash;
  if (path.startsWith("/app") || hash === "#app") return "workspace";
  return "landing";
}

function SocrateMark() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
      <rect x="3" y="16.5" width="18" height="4" rx="1.5" className="fill-ultramarine" />
      <rect x="5.5" y="10.5" width="13" height="4" rx="1.5" className="fill-viridian" />
      <rect x="8.5" y="4.5" width="7" height="4" rx="1.5" className="fill-vermilion" />
    </svg>
  );
}

export function App() {
  const [route, setRoute] = useState<AppRoute>(resolveInitialRoute);
  const [plans, setPlans] = useState<LearningPlan[]>(() => structuredClone(STARTER_PLANS));
  const [notes, setNotes] = useState<Note[]>(() => structuredClone(STARTER_NOTES));
  const [syncMode, setSyncMode] = useState<SyncMode>("local");

  const [activePlanId, setActivePlanId] = useState<string>(() => STARTER_PLANS[0]?.id ?? "");
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("studio");
  const [activeResourceId, setActiveResourceId] = useState<string>(
    () => STARTER_PLANS[0]?.resources[0]?.id ?? ""
  );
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
    const onPopState = () => setRoute(resolveInitialRoute());
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    loadInitialState().then(({ data, mode }) => {
      setPlans(data.plans);
      setNotes(data.notes);
      setSyncMode(mode);
      if (data.plans[0]) {
        setActivePlanId((cur) => (data.plans.some((p) => p.id === cur) ? cur : data.plans[0].id));
        setActiveResourceId((cur) => cur || data.plans[0].resources[0]?.id || "");
      }
    });
  }, []);

  // Live-sync changes written by the CLI or MCP server without manual page reload
  useEffect(() => {
    if (syncMode !== "server") return;
    return subscribeToServerEvents((data) => {
      setPlans((prev) => {
        const prevIds = new Set(prev.map((p) => p.id));
        const added = data.plans.find((p) => !prevIds.has(p.id));
        if (added) {
          toast.success(`Synced new plan: ${added.subject}`);
        }
        return data.plans;
      });
      setNotes(data.notes);
      if (data.plans[0]) {
        setActivePlanId((cur) => (data.plans.some((p) => p.id === cur) ? cur : data.plans[0].id));
      }
    });
  }, [syncMode]);

  const navigateTo = (next: AppRoute, planId?: string) => {
    if (planId) {
      setActivePlanId(planId);
      const found = plans.find((p) => p.id === planId);
      setActiveResourceId(found?.resources[0]?.id ?? "");
      setActiveTab("studio");
    }
    setRoute(next);
    const targetUrl = next === "workspace" ? "/app" : "/";
    if (window.location.pathname !== targetUrl) {
      window.history.pushState({}, "", targetUrl);
    }
    window.scrollTo({ top: 0 });
  };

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
    a.download = `${activePlan.id}.socrate.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${activePlan.id}.socrate.json`);
  };

  const toggleTheme = () => setTheme((t) => (t === "dark" ? "light" : "dark"));

  if (route === "landing") {
    return (
      <>
        <Toaster position="bottom-right" richColors />
        <LandingPage
          plans={plans}
          theme={theme}
          onToggleTheme={toggleTheme}
          onEnterApp={(planId) => navigateTo("workspace", planId)}
        />
      </>
    );
  }

  const navItems: { id: WorkspaceTab; label: string; icon: typeof PlaySquare; color: string; badge?: number }[] = [
    { id: "studio", label: "Studio", icon: PlaySquare, color: "text-teal" },
    { id: "tree", label: "Skill Tree", icon: GitBranch, color: "text-cobalt" },
    { id: "roadmap", label: "Roadmap", icon: CalendarRange, color: "text-coral" },
    { id: "practice", label: "Practice & SRS", icon: Brain, color: "text-amber", badge: stats?.dueSrs || undefined },
    { id: "rubric", label: "Rubric", icon: Award, color: "text-cobalt" },
    { id: "schedule", label: "Schedule", icon: Calendar, color: "text-teal" },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <Toaster position="bottom-right" richColors />

      {/* Clean Minimal Top Bar */}
      <header className="sticky top-0 z-30 border-b border-border bg-background/92 backdrop-blur-md">
        <div className="wrap flex h-14 items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            {/* Mobile Path Switcher Drawer */}
            <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
              <SheetTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="md:hidden"
                  aria-label="Open learning paths"
                >
                  <Menu />
                </Button>
              </SheetTrigger>
              <SheetContent>
                <SheetTitle className="flex items-center gap-2 text-base font-semibold">
                  <SocrateMark />
                  Learning Paths
                </SheetTitle>
                <SheetDescription className="mt-1 text-xs text-muted-foreground">
                  Choose a path or create a new curriculum.
                </SheetDescription>
                <Separator className="my-4" />
                <div className="socrate-scroll flex flex-1 flex-col gap-2 overflow-y-auto">
                  {plans.map((p) => {
                    const st = computePlanStats(p);
                    const isActive = p.id === activePlan?.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handleSelectPlan(p.id)}
                        className={cn(
                          "socrate-press flex flex-col gap-1.5 rounded-lg border p-3 text-left cursor-pointer",
                          isActive
                            ? "border-primary/50 bg-secondary"
                            : "border-transparent bg-transparent hover:bg-secondary/60"
                        )}
                      >
                        <span className="text-sm font-medium text-foreground">{p.subject}</span>
                        <div className="flex items-center justify-between text-xs text-muted-foreground tabular-nums">
                          <span className="capitalize">{p.level} · {p.weeklyHours}h/wk</span>
                          <span>{st.percentComplete}%</span>
                        </div>
                        <Progress value={st.percentComplete} />
                      </button>
                    );
                  })}
                </div>
                <div className="mt-4 flex flex-col gap-2">
                  <Button
                    className="w-full"
                    onClick={() => {
                      setMobileNavOpen(false);
                      setCreateOpen(true);
                    }}
                  >
                    <Plus data-icon="inline-start" />
                    New Plan
                  </Button>
                  <Button
                    variant="ghost"
                    className="w-full"
                    onClick={() => {
                      setMobileNavOpen(false);
                      navigateTo("landing");
                    }}
                  >
                    <Home data-icon="inline-start" />
                    Back to Overview
                  </Button>
                </div>
              </SheetContent>
            </Sheet>

            {/* Brand -> Back to Landing Page */}
            <button
              type="button"
              onClick={() => navigateTo("landing")}
              title="Back to Socrate overview"
              className="socrate-press flex items-center gap-2 rounded-md py-1 text-foreground hover:opacity-85 cursor-pointer"
            >
              <SocrateMark />
              <span className="font-[family-name:var(--font-display)] text-base font-semibold tracking-tight sm:text-lg">Socrate</span>
            </button>

            <span className="hidden text-border md:inline">/</span>

            {/* Clean Full-Name Plan Switcher (fixes truncated pills) */}
            {activePlan && (
              <div className="hidden w-[300px] md:block lg:w-[340px]">
                <Select value={activePlan.id} onValueChange={handleSelectPlan}>
                  <SelectTrigger
                    aria-label="Switch learning path"
                    className="h-8 border-transparent bg-secondary/70 text-xs font-medium hover:bg-secondary"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {plans.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.subject}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={handleExportPlanJson}
              className="hidden text-muted-foreground hover:text-foreground sm:inline-flex"
              title="Export current plan as JSON"
            >
              <Download data-icon="inline-start" />
              Export
            </Button>

            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus data-icon="inline-start" />
              New Plan
            </Button>

            <Button
              variant="ghost"
              size="icon"
              aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
              onClick={toggleTheme}
            >
              {theme === "dark" ? <Sun /> : <Moon />}
            </Button>
          </div>
        </div>
      </header>

      {/* Main Workspace */}
      <main id="main-content" className="wrap flex flex-1 flex-col gap-5 py-4 sm:gap-6 sm:py-6">
        {activePlan && stats && (
          <>
            {/* Compact, Quiet Plan Header (keeps mobile video near the top) */}
            <section className="flex flex-col gap-3 border-b border-border pb-3 sm:gap-4 sm:pb-4">
              <div className="flex flex-col justify-between gap-3 md:flex-row md:items-end">
                <div className="flex max-w-3xl flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground tabular-nums">
                    <span className="font-medium capitalize text-primary">{activePlan.level}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activePlan.weeklyHours} hrs/week</span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">{activePlan.learningStyle}</span>
                  </div>
                  <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                    {activePlan.subject}
                  </h1>
                  <p className="hidden text-sm leading-relaxed text-muted-foreground sm:block">
                    {activePlan.goal}
                  </p>
                </div>

                {/* Calm inline progress indicator (intentional zero-progress state) */}
                <div className="flex w-full flex-col gap-1.5 md:w-56">
                  <div className="flex items-center justify-between text-xs tabular-nums">
                    <span className="text-muted-foreground">
                      {stats.percentComplete === 0 ? "Ready to start" : "Progress"}
                    </span>
                    <span className="font-medium text-foreground">
                      {stats.percentComplete}% · {stats.completedResources}/{stats.totalResources}
                    </span>
                  </div>
                  <Progress value={stats.percentComplete} />
                </div>
              </div>

              {/* Clean Underline Navigation Rail (no boxed tabs) */}
              <div
                className="flex items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                role="tablist"
                aria-label="Workspace views"
              >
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
                        "socrate-press inline-flex shrink-0 items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium cursor-pointer",
                        isActive
                          ? "bg-secondary text-foreground"
                          : "text-muted-foreground hover:bg-secondary/50 hover:text-foreground"
                      )}
                    >
                      <Icon className={cn("size-4", isActive ? item.color : "text-muted-foreground")} />
                      {item.label}
                      {item.badge !== undefined && (
                        <span className="rounded-full bg-amber/15 px-1.5 py-0.5 text-xs font-semibold text-amber tabular-nums">
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Active View */}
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

      <CreatePlanModal
        open={createOpen}
        onOpenChange={setCreateOpen}
        onSavePlan={handleSavePlan}
      />
    </div>
  );
}
