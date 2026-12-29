import { Suspense, lazy } from "react";
import {
  ArrowRight,
  BookOpen,
  Brain,
  Calendar,
  GitBranch,
  Moon,
  PlaySquare,
  Sun,
  Terminal,
} from "lucide-react";
import type { LearningPlan } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const CairnScene3D = lazy(() => import("./CairnScene3D"));

interface LandingPageProps {
  plans: LearningPlan[];
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onEnterApp: (planId?: string) => void;
}

function CairnMark() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
      <rect x="3" y="16.5" width="18" height="4" rx="2" className="fill-cobalt" />
      <rect x="5.5" y="10.5" width="13" height="4" rx="2" className="fill-teal" />
      <rect x="8.5" y="4.5" width="7" height="4" rx="2" className="fill-coral" />
    </svg>
  );
}

const CAPABILITIES = [
  {
    icon: PlaySquare,
    tint: "bg-teal/12 text-teal",
    title: "Embedded study studio",
    description:
      "Watch YouTube lectures and read embeddable articles directly inside the workspace. Pin notes to live video timestamps and click any timestamp to jump straight back.",
  },
  {
    icon: GitBranch,
    tint: "bg-cobalt/12 text-cobalt",
    title: "Skill tree and timed roadmap",
    description:
      "Break a subject into foundations, core mechanics, applied systems, and mastery with explicit prerequisites and weekly milestones sized to your hours.",
  },
  {
    icon: Brain,
    tint: "bg-amber/15 text-amber",
    title: "Spaced repetition and practice",
    description:
      "Review concepts with a built-in SM-2 spaced repetition queue alongside hands-on exercises, engineering scenarios, and self-assessment rubrics.",
  },
  {
    icon: Calendar,
    tint: "bg-coral/12 text-coral",
    title: "Balanced weekly schedule",
    description:
      "Map your weekly study hours across theory, practice, spaced review, and rest so progress stays sustainable week after week.",
  },
  {
    icon: BookOpen,
    tint: "bg-teal/12 text-teal",
    title: "Portable Markdown and JSON",
    description:
      "Export all topic and timestamped notes as Markdown with deep links, or import and export entire learning plans using a validated JSON schema.",
  },
  {
    icon: Terminal,
    tint: "bg-cobalt/12 text-cobalt",
    title: "Local-first and agent-ready",
    description:
      "Runs locally with a shared data file and a bundled MCP server plus agent skill so AI assistants can author verified plans, add notes, and update progress.",
  },
];

const PATH_ACCENTS = [
  { bar: "bg-cobalt", text: "text-cobalt" },
  { bar: "bg-teal", text: "text-teal" },
  { bar: "bg-coral", text: "text-coral" },
];

export function LandingPage({
  plans,
  theme,
  onToggleTheme,
  onEnterApp,
}: LandingPageProps) {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-border/80 bg-background/90 backdrop-blur-md">
        <div className="wrap flex h-16 items-center justify-between gap-4">
          <a href="#top" className="flex items-center gap-2.5 text-foreground">
            <CairnMark />
            <span className="font-[family-name:var(--font-display)] text-lg font-semibold tracking-tight">
              Cairn
            </span>
          </a>

          <nav aria-label="Landing navigation" className="hidden items-center gap-7 text-sm text-muted-foreground md:flex">
            <a href="#capabilities" className="transition-colors hover:text-foreground">
              Workspace
            </a>
            <a href="#paths" className="transition-colors hover:text-foreground">
              Starter Paths
            </a>
            <a href="#local-agents" className="transition-colors hover:text-foreground">
              Local &amp; MCP
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
              onClick={onToggleTheme}
            >
              {theme === "dark" ? <Sun /> : <Moon />}
            </Button>
            <Button onClick={() => onEnterApp()}>
              Open Workspace
              <ArrowRight data-icon="inline-end" />
            </Button>
          </div>
        </div>
      </header>

      <main id="main-content" className="flex-1">
        {/* Hero Section with Colourful 3D Floating Scene */}
        <section id="top" className="cairn-hero-wash flex min-h-[calc(100svh-4rem)] items-center border-b border-border/70">
          <div className="wrap grid grid-cols-1 items-center gap-8 py-8 sm:py-14 lg:grid-cols-[minmax(0,1.06fr)_minmax(0,0.94fr)] lg:gap-12 lg:py-16">
            <div className="flex flex-col items-start gap-6">
              <p className="text-sm font-medium text-teal">
                Structured learning workspace for engineers
              </p>
              <h1 className="text-4xl font-semibold tracking-tight text-foreground sm:text-5xl lg:leading-tight">
                A thoughtful place to turn technical subjects into working mastery.
              </h1>
              <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                Cairn brings together a prerequisite skill tree, timed weekly roadmap, embedded YouTube and reading studio, timestamped notes, and SM-2 spaced repetition in one local-first app.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button size="lg" onClick={() => onEnterApp()}>
                  Open Workspace
                  <ArrowRight data-icon="inline-end" />
                </Button>
                <Button variant="outline" size="lg" asChild>
                  <a href="#paths">Browse Starter Paths</a>
                </Button>
              </div>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 pt-2 text-sm text-muted-foreground tabular-nums">
                <span className="inline-flex items-center gap-2">
                  <span className="size-2 rounded-full bg-cobalt" />
                  3 verified ML &amp; agent paths
                </span>
                <span className="inline-flex items-center gap-2">
                  <span className="size-2 rounded-full bg-teal" />
                  Embedded video &amp; notes
                </span>
                <span className="inline-flex items-center gap-2">
                  <span className="size-2 rounded-full bg-coral" />
                  Local-first &amp; MCP
                </span>
              </div>
            </div>

            <div className="relative flex items-center justify-center">
              <Suspense
                fallback={
                  <div className="flex h-[320px] w-full items-center justify-center rounded-2xl bg-secondary/40 text-sm text-muted-foreground sm:h-[400px] lg:h-[470px]">
                    Loading 3D scene...
                  </div>
                }
              >
                <CairnScene3D theme={theme} />
              </Suspense>
            </div>
          </div>
        </section>

        {/* Capabilities Section */}
        <section id="capabilities" className="border-b border-border/70 py-16 sm:py-24">
          <div className="wrap flex flex-col gap-12">
            <div className="flex max-w-2xl flex-col gap-3">
              <h2 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
                Everything needed to study deeply, without switching tabs.
              </h2>
              <p className="text-base leading-relaxed text-muted-foreground">
                Each learning plan maps your subject, current level, weekly hours, learning style, and goal into six connected views.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
              {CAPABILITIES.map((cap) => {
                const Icon = cap.icon;
                return (
                  <div key={cap.title} className="flex flex-col gap-3">
                    <div className={cn("flex size-10 items-center justify-center rounded-lg", cap.tint)}>
                      <Icon className="size-4.5" />
                    </div>
                    <h3 className="text-lg font-semibold text-foreground">{cap.title}</h3>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {cap.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Starter Paths Section */}
        <section id="paths" className="border-b border-border/70 bg-secondary/50 py-16 sm:py-24">
          <div className="wrap flex flex-col gap-10">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div className="flex max-w-xl flex-col gap-2">
                <h2 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
                  Starter paths with verified lectures and readings.
                </h2>
                <p className="text-base text-muted-foreground">
                  Open any curriculum immediately or import your own plan as JSON.
                </p>
              </div>
              <Button variant="outline" onClick={() => onEnterApp()}>
                Open Workspace
              </Button>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              {plans.slice(0, 3).map((plan, idx) => {
                const accent = PATH_ACCENTS[idx % PATH_ACCENTS.length];
                return (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => onEnterApp(plan.id)}
                    className="cairn-card-hover group relative flex flex-col justify-between gap-6 overflow-hidden rounded-xl border border-border bg-card p-6 text-left cursor-pointer"
                  >
                    <span className={cn("absolute inset-x-0 top-0 h-1", accent.bar)} />
                    <div className="flex flex-col gap-3 pt-1">
                      <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground tabular-nums">
                        <span className={cn("capitalize font-semibold", accent.text)}>{plan.level}</span>
                        <span aria-hidden="true">·</span>
                        <span>{plan.weeklyHours} hrs/week</span>
                        <span aria-hidden="true">·</span>
                        <span>{plan.resources.length} resources</span>
                      </div>
                      <h3 className="text-xl font-semibold leading-snug text-foreground">
                        {plan.subject}
                      </h3>
                      <p className="text-sm leading-relaxed text-muted-foreground">
                        {plan.goal}
                      </p>
                    </div>

                    <div className="flex items-center justify-between border-t border-border/80 pt-4 text-sm font-medium text-foreground">
                      <span>Start this path</span>
                      <ArrowRight className={cn("size-4 transition-transform group-hover:translate-x-0.5", accent.text)} />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Local-first & Agent Integration */}
        <section id="local-agents" className="py-16 sm:py-24">
          <div className="wrap flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
            <div className="flex max-w-2xl flex-col gap-3">
              <h2 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
                Built for local study and AI agent workflows.
              </h2>
              <p className="text-base leading-relaxed text-muted-foreground">
                Your plans and timestamped notes stay on your machine. Connect any MCP-compatible agent to create verified curricula, append notes, or log spaced-repetition reviews—or use the app completely standalone in the browser.
              </p>
            </div>
            <Button size="lg" onClick={() => onEnterApp()}>
              Launch Cairn Workspace
              <ArrowRight data-icon="inline-end" />
            </Button>
          </div>
        </section>
      </main>

      <footer className="border-t border-border/70 py-6">
        <div className="wrap flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
          <span className="flex items-center gap-2 font-[family-name:var(--font-display)] font-semibold text-foreground">
            <CairnMark />
            Cairn
          </span>
          <span>Local-first structured learning workspace</span>
        </div>
      </footer>
    </div>
  );
}
