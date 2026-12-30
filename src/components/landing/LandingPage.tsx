import { Suspense, lazy, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Brain,
  Calendar,
  CheckCircle2,
  Clock,
  GitBranch,
  Moon,
  PlaySquare,
  Sun,
  Terminal,
} from "lucide-react";
import type { LearningPlan } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const SocrateScene3D = lazy(() => import("./SocrateScene3D"));

interface LandingPageProps {
  plans: LearningPlan[];
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onEnterApp: (planId?: string) => void;
}

type SpecimenTab = "studio" | "tree" | "srs";

const MCP_SNIPPET = "list_plans()       -> LearningPlan[]\nget_plan(id)       -> LearningPlan\nupsert_plan(plan)  -> validated Zod write\nlist_notes(planId) -> timestamped Markdown\nadd_note(note)     -> pin to video MM:SS\nupdate_progress()  -> topic + SM-2 review";

function SocrateMark() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
      <rect x="3" y="16.5" width="18" height="4" rx="1.5" className="fill-ultramarine" />
      <rect x="5.5" y="10.5" width="13" height="4" rx="1.5" className="fill-viridian" />
      <rect x="8.5" y="4.5" width="7" height="4" rx="1.5" className="fill-vermilion" />
    </svg>
  );
}

const INDEX_ROWS = [
  {
    index: "01",
    pigment: "bg-viridian",
    title: "Embedded study studio",
    detail: "YouTube lectures and articles beside live timestamped notes. Click any marker to seek back.",
    icon: PlaySquare,
  },
  {
    index: "02",
    pigment: "bg-ultramarine",
    title: "Prerequisite skill tree",
    detail: "Four mastery tiers with explicit dependencies and weekly milestones sized to your hours.",
    icon: GitBranch,
  },
  {
    index: "03",
    pigment: "bg-ochre",
    title: "SM-2 spaced repetition",
    detail: "Built-in review queue paired with coding exercises and self-assessment rubrics.",
    icon: Brain,
  },
  {
    index: "04",
    pigment: "bg-vermilion",
    title: "Weekly study schedule",
    detail: "Distributes your weekly hours across theory, practice, review, and rest.",
    icon: Calendar,
  },
  {
    index: "05",
    pigment: "bg-viridian",
    title: "Portable Markdown & JSON",
    detail: "Export timestamped notes with deep links or import full curricula from validated JSON.",
    icon: BookOpen,
  },
  {
    index: "06",
    pigment: "bg-ultramarine",
    title: "Local file & MCP server",
    detail: "Shared local JSON store with an MCP server so agents can author verified plans and log notes.",
    icon: Terminal,
  },
];

const PATH_ACCENTS = [
  { numeral: "I", bar: "bg-ultramarine", text: "text-ultramarine", featured: true },
  { numeral: "II", bar: "bg-viridian", text: "text-viridian-ink", featured: false },
  { numeral: "III", bar: "bg-vermilion", text: "text-vermilion-ink", featured: false },
];

export function LandingPage({
  plans,
  theme,
  onToggleTheme,
  onEnterApp,
}: LandingPageProps) {
  const [specimen, setSpecimen] = useState<SpecimenTab>("studio");

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-border bg-background/92 backdrop-blur-md">
        <div className="wrap flex h-16 items-center justify-between gap-4">
          <a href="#top" className="flex items-center gap-2.5 text-foreground">
            <SocrateMark />
            <span className="font-[family-name:var(--font-display)] text-lg font-medium tracking-tight">
              Socrate
            </span>
          </a>

          <nav aria-label="Landing navigation" className="hidden items-center gap-7 text-sm text-muted-foreground md:flex">
            <a href="#specimen" className="transition-colors hover:text-foreground">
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
        {/* Screen 1: Hero with Museum-Lit 3D Floating Sculpture */}
        <section id="top" className="socrate-hero-wash flex min-h-[calc(100svh-4rem)] items-center border-b border-border">
          <div className="wrap grid grid-cols-1 items-center gap-8 py-8 sm:py-14 lg:grid-cols-[minmax(0,1.06fr)_minmax(0,0.94fr)] lg:gap-12 lg:py-16">
            <div className="socrate-fade-in flex flex-col items-start gap-6" data-enter="hero">
              <p className="socrate-placard text-viridian-ink">
                No. 01 · Local-first learning workspace for engineers
              </p>
              <h1 className="text-4xl font-medium tracking-tight text-foreground sm:text-5xl lg:leading-tight">
                Turn technical subjects into{" "}
                <em className="italic font-normal text-ultramarine">working mastery</em>{" "}
                inside one study studio.
              </h1>
              <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                Socrate combines a prerequisite skill tree, embedded lecture player, timestamped notebook, and SM-2 review queue in a single local workspace, without browser tab sprawl.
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
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-border/80 pt-4 text-sm text-muted-foreground tabular-nums">
                <span className="inline-flex items-center gap-2">
                  <span className="size-1.5 rounded-full bg-ultramarine" />
                  3 verified ML &amp; agent paths
                </span>
                <span className="inline-flex items-center gap-2">
                  <span className="size-1.5 rounded-full bg-viridian" />
                  19 curated lectures &amp; readings
                </span>
                <span className="inline-flex items-center gap-2">
                  <span className="size-1.5 rounded-full bg-vermilion" />
                  Local JSON + MCP server
                </span>
              </div>
            </div>

            <div className="relative flex items-center justify-center">
              <Suspense
                fallback={
                  <div className="flex h-[320px] w-full items-center justify-center rounded-md border border-border bg-secondary/40 text-sm text-muted-foreground sm:h-[400px] lg:h-[470px]">
                    Loading 3D scene...
                  </div>
                }
              >
                <SocrateScene3D theme={theme} />
              </Suspense>
            </div>
          </div>
        </section>

        {/* Screen 2: Live Workspace Specimen + Editorial Index (replaces generic 6-card grid) */}
        <section id="specimen" className="border-b border-border py-16 sm:py-24">
          <div className="wrap flex flex-col gap-12">
            <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
              <div className="flex max-w-2xl flex-col gap-3">
                <p className="socrate-placard text-muted-foreground">Plate I · Inside the workspace</p>
                <h2 className="text-3xl font-medium tracking-tight text-foreground sm:text-4xl">
                  Six study views bound to{" "}
                  <em className="italic font-normal text-vermilion-ink">one living plan</em>.
                </h2>
              </div>
              <p className="max-w-md text-base leading-relaxed text-muted-foreground">
                Inspect how lectures, prerequisites, and spaced reviews stay linked, then open the full studio with one click.
              </p>
            </div>

            <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:gap-10">
              {/* Interactive Monograph Specimen Plate */}
              <div className="overflow-hidden rounded-md border border-border bg-card">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-secondary/50 px-5 py-3">
                  <span className="socrate-placard text-muted-foreground">
                    Live Specimen · LLM Systems &amp; Transformer Internals
                  </span>
                  <div role="tablist" aria-label="Workspace specimen views" className="flex items-center gap-1">
                    {(
                      [
                        { id: "studio", label: "Studio & Notes", dot: "bg-viridian" },
                        { id: "tree", label: "Skill Tree", dot: "bg-ultramarine" },
                        { id: "srs", label: "SM-2 Review", dot: "bg-ochre" },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        role="tab"
                        type="button"
                        aria-selected={specimen === tab.id}
                        onClick={() => setSpecimen(tab.id)}
                        className={cn(
                          "socrate-press inline-flex items-center gap-1.5 rounded-sm px-2.5 py-1 text-xs font-medium cursor-pointer",
                          specimen === tab.id
                            ? "border border-border bg-card text-foreground"
                            : "text-muted-foreground hover:text-foreground"
                        )}
                      >
                        <span className={cn("size-1.5 rounded-full", tab.dot)} />
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-6">
                  {specimen === "studio" && (
                    <div className="flex flex-col gap-5">
                      <div className="flex items-center justify-between border-b border-border pb-3">
                        <div>
                          <p className="socrate-placard text-viridian-ink">Resource 01 · Embedded Lecture</p>
                          <h3 className="mt-1 text-lg font-medium text-foreground">
                            Transformers, the tech behind LLMs (3Blue1Brown)
                          </h3>
                        </div>
                        <span className="font-mono text-xs text-muted-foreground tabular-nums">27 min</span>
                      </div>
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="flex flex-col gap-2 rounded-sm border border-border bg-secondary/40 p-4">
                          <div className="flex items-center gap-2 font-mono text-xs text-ultramarine">
                            <Clock className="size-3.5" />
                            <span>10:42 · Pinned timestamp</span>
                          </div>
                          <p className="text-sm leading-relaxed text-foreground">
                            Embeddings are not static dictionary lookups: attention blocks iteratively refine each token vector inside the shared residual stream.
                          </p>
                        </div>
                        <div className="flex flex-col gap-2 rounded-sm border border-border bg-secondary/40 p-4">
                          <div className="flex items-center gap-2 font-mono text-xs text-vermilion-ink">
                            <Clock className="size-3.5" />
                            <span>19:15 · Follow-up question</span>
                          </div>
                          <p className="text-sm leading-relaxed text-foreground">
                            Compare sinusoidal positional encoding against RoPE when extrapolating past training context length.
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {specimen === "tree" && (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {[
                        { step: "01", tier: "Foundations", title: "Tokenization & Byte-Pair Encoding", hours: "4h", dot: "bg-ultramarine", text: "text-ultramarine", done: true },
                        { step: "02", tier: "Core Mechanics", title: "Scaled Dot-Product & Multi-Head Attention", hours: "6h", dot: "bg-viridian", text: "text-viridian-ink", done: false },
                        { step: "03", tier: "Applied Systems", title: "Training Loop, Mixed Precision & nanoGPT", hours: "6h", dot: "bg-vermilion", text: "text-vermilion-ink", done: false },
                        { step: "04", tier: "Mastery", title: "Post-Training: SFT, RLHF & Reasoning", hours: "5h", dot: "bg-ochre", text: "text-ochre-ink", done: false },
                      ].map((node) => (
                        <div
                          key={node.step}
                          className="flex flex-col gap-1.5 rounded-sm border border-border bg-background/60 p-3.5"
                        >
                          <div className="flex items-center justify-between text-xs">
                            <span className={cn("socrate-placard inline-flex items-center gap-1.5", node.text)}>
                              <span className={cn("size-1.5 rounded-full", node.dot)} />
                              {node.step} · {node.tier}
                            </span>
                            <span className="font-mono text-muted-foreground tabular-nums">{node.hours}</span>
                          </div>
                          <p className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                            {node.done && <CheckCircle2 className="size-3.5 shrink-0 text-viridian-ink" />}
                            <span>{node.title}</span>
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  {specimen === "srs" && (
                    <div className="flex flex-col gap-4">
                      <div className="flex items-center justify-between">
                        <span className="socrate-placard text-ochre-ink">SM-2 Queue · Card 1 of 3 due</span>
                        <span className="font-mono text-xs text-muted-foreground tabular-nums">Ease 2.50 · Interval 1d</span>
                      </div>
                      <div className="rounded-sm border border-border bg-secondary/35 p-4">
                        <p className="text-base font-medium text-foreground">
                          Why divide dot-product attention logits by sqrt(d_k) before applying softmax?
                        </p>
                        <p className="mt-2 border-t border-border pt-2 text-sm leading-relaxed text-muted-foreground">
                          Without scaling, variance grows linearly with d_k, pushing softmax into flat regions with near-zero gradients.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                        <span className="rounded-sm border border-vermilion/35 bg-vermilion/8 px-2.5 py-1 text-vermilion-ink">Again · 1d</span>
                        <span className="rounded-sm border border-ochre/40 bg-ochre/10 px-2.5 py-1 text-ochre-ink">Hard · 2d</span>
                        <span className="rounded-sm border border-viridian/35 bg-viridian/8 px-2.5 py-1 text-viridian-ink">Good · 6d</span>
                        <span className="rounded-sm border border-ultramarine/35 bg-ultramarine/8 px-2.5 py-1 text-ultramarine">Easy · 10d</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Museum-Placard Editorial Index List */}
              <div className="flex flex-col divide-y divide-border border-y border-border">
                {INDEX_ROWS.map((row) => (
                  <div key={row.index} className="grid grid-cols-[2.25rem_minmax(0,1fr)] items-baseline gap-3 py-3.5">
                    <span className="socrate-placard flex items-center gap-1.5 text-muted-foreground">
                      <span className={cn("size-1.5 rounded-full", row.pigment)} />
                      {row.index}
                    </span>
                    <div className="flex flex-col gap-0.5">
                      <h3 className="text-base font-medium text-foreground">{row.title}</h3>
                      <p className="text-sm leading-relaxed text-muted-foreground">{row.detail}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Screen 3: Starter Paths Exhibition Catalog (with Editorial Pigment Lead Plate) */}
        <section id="paths" className="border-b border-border bg-secondary/45 py-16 sm:py-24">
          <div className="wrap flex flex-col gap-10">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div className="flex max-w-xl flex-col gap-2">
                <p className="socrate-placard text-muted-foreground">Plate II · Curated monographs</p>
                <h2 className="text-3xl font-medium tracking-tight text-foreground sm:text-4xl">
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
                const isLead = accent.featured;
                return (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => onEnterApp(plan.id)}
                    className={cn(
                      "socrate-card-hover group relative flex flex-col justify-between gap-6 overflow-hidden rounded-md border p-6 text-left cursor-pointer",
                      isLead
                        ? "border-ultramarine bg-ultramarine text-primary-foreground"
                        : "border-border bg-card text-foreground"
                    )}
                  >
                    {!isLead && (
                      <span aria-hidden="true" className={cn("absolute inset-x-0 top-0 h-0.5", accent.bar)} />
                    )}
                    <div className="flex flex-col gap-3">
                      <div
                        className={cn(
                          "flex items-center justify-between gap-2 text-xs tabular-nums",
                          isLead ? "text-primary-foreground/80" : "text-muted-foreground"
                        )}
                      >
                        <span className={cn("socrate-placard", isLead ? "text-primary-foreground" : accent.text)}>
                          Vol. {accent.numeral} · {plan.level}
                        </span>
                        <span className="font-mono text-xs">
                          {plan.weeklyHours}h/wk · {plan.resources.length} items
                        </span>
                      </div>
                      <h3
                        className={cn(
                          "text-xl font-medium leading-snug transition-colors",
                          isLead ? "text-primary-foreground" : "text-foreground group-hover:text-primary"
                        )}
                      >
                        {plan.subject}
                      </h3>
                      <p
                        className={cn(
                          "line-clamp-3 text-sm leading-relaxed",
                          isLead ? "text-primary-foreground/85" : "text-muted-foreground"
                        )}
                      >
                        {plan.goal}
                      </p>
                    </div>

                    <div
                      className={cn(
                        "flex items-center justify-between border-t pt-4 text-sm font-medium",
                        isLead
                          ? "border-primary-foreground/25 text-primary-foreground"
                          : "border-border text-foreground"
                      )}
                    >
                      <span>Start this path</span>
                      <ArrowRight
                        className={cn(
                          "size-4 transition-transform group-hover:translate-x-0.5",
                          isLead ? "text-primary-foreground" : accent.text
                        )}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Screen 4: Local-first & Agent Integration Colophon */}
        <section id="local-agents" className="py-16 sm:py-24">
          <div className="wrap grid grid-cols-1 items-center gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:gap-12">
            <div className="flex flex-col items-start gap-4">
              <p className="socrate-placard text-ochre-ink">Colophon · Local-first &amp; MCP</p>
              <h2 className="text-3xl font-medium tracking-tight text-foreground sm:text-4xl">
                Built for local study and{" "}
                <em className="italic font-normal text-ultramarine">AI agent workflows</em>.
              </h2>
              <p className="max-w-xl text-base leading-relaxed text-muted-foreground">
                Your curricula and timestamped notes live in a plain JSON store on your machine. Connect any MCP-compatible assistant to author verified plans, append notes, or log spaced-repetition reviews, or run standalone in the browser.
              </p>
              <div className="pt-1">
                <Button size="lg" onClick={() => onEnterApp()}>
                  Launch Socrate Workspace
                  <ArrowRight data-icon="inline-end" />
                </Button>
              </div>
            </div>

            <div className="rounded-md border border-border bg-card p-5 font-mono text-xs leading-relaxed text-muted-foreground">
              <div className="mb-3 flex items-center justify-between border-b border-border pb-2.5 text-foreground">
                <span>mcp/index.ts · stdio server</span>
                <span className="text-viridian-ink">6 tools</span>
              </div>
              <pre className="overflow-x-auto text-foreground/90">{MCP_SNIPPET}</pre>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border py-6">
        <div className="wrap flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
          <span className="flex items-center gap-2 font-[family-name:var(--font-display)] font-medium text-foreground">
            <SocrateMark />
            Socrate
          </span>
          <span className="socrate-placard text-muted-foreground">Local-first structured learning workspace</span>
        </div>
      </footer>
    </div>
  );
}
