import { useMemo, useRef, useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  Circle,
  Clock,
  Code2,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Pin,
  Play,
  PlayCircle,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import type { LearningPlan, Note, Resource, ResourceStatus, ResourceType } from "@shared/schema";
import { exportNotesToMarkdown, formatTimestamp, parseTimestamp } from "@shared/srs";
import { YouTubePlayer, type YouTubePlayerHandle } from "./YouTubePlayer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty } from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";

interface StudioViewProps {
  plan: LearningPlan;
  notes: Note[];
  activeResourceId: string;
  onSelectResource: (resourceId: string) => void;
  onUpdateResourceStatus: (resourceId: string, status: ResourceStatus) => void;
  onAddNote: (input: { topicId?: string; resourceId?: string; timestampSec?: number; content: string }) => Promise<void>;
  onDeleteNote: (noteId: string) => Promise<void>;
}

const NEXT_STATUS: Record<ResourceStatus, ResourceStatus> = {
  not_started: "in_progress",
  in_progress: "completed",
  completed: "not_started",
};

const TYPE_ICON: Record<ResourceType, typeof PlayCircle> = {
  video: PlayCircle,
  reading: BookOpen,
  interactive: Code2,
  project: FileText,
};

export function StudioView({
  plan,
  notes,
  activeResourceId,
  onSelectResource,
  onUpdateResourceStatus,
  onAddNote,
  onDeleteNote,
}: StudioViewProps) {
  const playerRef = useRef<YouTubePlayerHandle | null>(null);
  const [liveSeconds, setLiveSeconds] = useState<number>(0);
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [noteScope, setNoteScope] = useState<"resource" | "all">("resource");
  const [noteDraft, setNoteDraft] = useState("");
  const [timestampInput, setTimestampInput] = useState("");
  const [savingNote, setSavingNote] = useState(false);

  const topicMap = useMemo(
    () => new Map(plan.skillTree.map((t) => [t.id, t])),
    [plan.skillTree]
  );

  const sortedResources = useMemo(
    () => [...plan.resources].sort((a, b) => a.rank - b.rank),
    [plan.resources]
  );

  const filteredResources = useMemo(() => {
    if (typeFilter === "all") return sortedResources;
    return sortedResources.filter((r) => r.type === typeFilter);
  }, [sortedResources, typeFilter]);

  const activeResource: Resource | undefined =
    sortedResources.find((r) => r.id === activeResourceId) ?? sortedResources[0];

  const activeTopic = activeResource ? topicMap.get(activeResource.topicId) : undefined;

  const visibleNotes = useMemo(() => {
    const planNotes = notes.filter((n) => n.planId === plan.id);
    if (noteScope === "all" || !activeResource) {
      return [...planNotes].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    }
    return planNotes
      .filter((n) => n.resourceId === activeResource.id || (!n.resourceId && n.topicId === activeResource.topicId))
      .sort((a, b) => (a.timestampSec ?? 0) - (b.timestampSec ?? 0));
  }, [notes, plan.id, noteScope, activeResource]);

  const handlePinTimestamp = () => {
    const t = playerRef.current?.getCurrentTime() ?? liveSeconds;
    setTimestampInput(formatTimestamp(t));
    toast.success(`Pinned timestamp @ ${formatTimestamp(t)}`);
  };

  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteDraft.trim()) return;
    setSavingNote(true);
    try {
      const parsedTs = parseTimestamp(timestampInput);
      await onAddNote({
        topicId: activeResource?.topicId,
        resourceId: activeResource?.id,
        timestampSec: parsedTs,
        content: noteDraft.trim(),
      });
      setNoteDraft("");
      setTimestampInput("");
      toast.success("Note saved");
    } finally {
      setSavingNote(false);
    }
  };

  const handleJumpToTimestamp = (note: Note) => {
    if (note.resourceId && note.resourceId !== activeResource?.id) {
      onSelectResource(note.resourceId);
      setTimeout(() => {
        if (note.timestampSec !== undefined) playerRef.current?.seekTo(note.timestampSec);
      }, 650);
    } else if (note.timestampSec !== undefined) {
      playerRef.current?.seekTo(note.timestampSec);
    }
  };

  const handleExportMarkdown = (copyOnly: boolean) => {
    const md = exportNotesToMarkdown(plan, notes);
    if (copyOnly) {
      navigator.clipboard?.writeText(md);
      toast.success("Markdown notes copied to clipboard");
      return;
    }
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${plan.id}-notes.md`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${plan.id}-notes.md`);
  };

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-[290px_minmax(0,1fr)_330px]">
      {/* Left: Ranked Resource Playlist */}
      <Card className="order-2 flex flex-col overflow-hidden xl:order-1">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="text-sm font-medium">Ranked Playlist</CardTitle>
            <span className="font-mono text-xs text-muted-foreground">
              {plan.resources.filter((r) => r.status === "completed").length}/{plan.resources.length}
            </span>
          </div>
          <ToggleGroup
            type="single"
            value={typeFilter}
            onValueChange={(v) => v && setTypeFilter(v)}
            className="w-full justify-start"
          >
            <ToggleGroupItem value="all">All</ToggleGroupItem>
            <ToggleGroupItem value="video">Video</ToggleGroupItem>
            <ToggleGroupItem value="reading">Read</ToggleGroupItem>
            <ToggleGroupItem value="project">Build</ToggleGroupItem>
          </ToggleGroup>
        </CardHeader>
        <Separator />
        <div className="flex max-h-[620px] flex-col gap-1.5 overflow-y-auto p-2.5">
          {filteredResources.map((res) => {
            const Icon = TYPE_ICON[res.type];
            const isSelected = activeResource?.id === res.id;
            const topic = topicMap.get(res.topicId);
            return (
              <div
                key={res.id}
                className={cn(
                  "group flex items-start gap-2.5 rounded-md border p-2.5 transition-colors",
                  isSelected
                    ? "border-primary/45 bg-secondary/90"
                    : "border-transparent bg-transparent hover:border-border hover:bg-secondary/45"
                )}
              >
                <button
                  type="button"
                  onClick={() => onUpdateResourceStatus(res.id, NEXT_STATUS[res.status])}
                  aria-label={`Mark "${res.title}" as ${NEXT_STATUS[res.status]}`}
                  className="cairn-press mt-0.5 shrink-0 text-muted-foreground hover:text-primary cursor-pointer"
                >
                  {res.status === "completed" ? (
                    <CheckCircle2 className="size-4 text-success" />
                  ) : res.status === "in_progress" ? (
                    <Clock className="size-4 text-warning" />
                  ) : (
                    <Circle className="size-4" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onSelectResource(res.id)}
                  className="flex min-w-0 flex-1 flex-col gap-1 text-left cursor-pointer"
                >
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-xs text-muted-foreground">
                      #{String(res.rank).padStart(2, "0")}
                    </span>
                    <Icon className="size-3.5 shrink-0 text-primary" />
                    <span className="font-mono text-xs text-muted-foreground">
                      {res.durationMinutes}m
                    </span>
                  </div>
                  <p className="line-clamp-2 text-xs font-medium leading-snug text-foreground">
                    {res.title}
                  </p>
                  {topic && (
                    <span className="truncate text-xs text-muted-foreground">
                      {topic.title}
                    </span>
                  )}
                </button>
              </div>
            );
          })}
          {filteredResources.length === 0 && (
            <Empty
              title="No matching resources"
              description="Switch the filter above to view videos, readings, or projects."
            />
          )}
        </div>
      </Card>

      {/* Center: Embedded Player / In-App Reader */}
      <div className="order-1 flex flex-col gap-4 xl:order-2">
        {activeResource ? (
          <>
            {activeResource.youtubeId ? (
              <YouTubePlayer
                ref={playerRef}
                videoId={activeResource.youtubeId}
                title={activeResource.title}
                onTimeTick={setLiveSeconds}
              />
            ) : activeResource.embeddable && activeResource.url ? (
              <div className="flex flex-col overflow-hidden rounded-lg border border-border bg-card">
                <div className="flex items-center justify-between gap-2 border-b border-border bg-secondary/60 px-3.5 py-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <BookOpen className="size-4 shrink-0 text-primary" />
                    <span className="truncate font-mono text-xs text-muted-foreground">
                      {activeResource.url}
                    </span>
                  </div>
                  <Button variant="outline" size="sm" asChild>
                    <a href={activeResource.url} target="_blank" rel="noreferrer">
                      <ExternalLink data-icon="inline-start" />
                      Open tab
                    </a>
                  </Button>
                </div>
                <iframe
                  src={activeResource.url}
                  title={activeResource.title}
                  className="h-[480px] w-full bg-white"
                  sandbox="allow-scripts allow-same-origin allow-popups"
                />
              </div>
            ) : (
              <Card className="bg-secondary/35">
                <CardHeader>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline">{activeResource.type}</Badge>
                    <Badge variant="secondary">Opens externally</Badge>
                    <span className="font-mono text-xs text-muted-foreground">
                      {activeResource.durationMinutes} min
                    </span>
                  </div>
                  <CardTitle className="text-xl">{activeResource.title}</CardTitle>
                  <CardDescription>
                    {activeResource.author ? `By ${activeResource.author}. ` : ""}
                    This publisher blocks inline framing, so Cairn links straight to the canonical source without rehosting content.
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-wrap items-center gap-3">
                  {activeResource.url ? (
                    <Button asChild>
                      <a href={activeResource.url} target="_blank" rel="noreferrer">
                        <ExternalLink data-icon="inline-start" />
                        Open Original Source
                      </a>
                    </Button>
                  ) : (
                    <Badge variant="warning">URL needs verification</Badge>
                  )}
                  <Button
                    variant="outline"
                    onClick={() =>
                      onUpdateResourceStatus(
                        activeResource.id,
                        activeResource.status === "completed" ? "in_progress" : "completed"
                      )
                    }
                  >
                    <CheckCircle2 data-icon="inline-start" />
                    {activeResource.status === "completed" ? "Completed" : "Mark Completed"}
                  </Button>
                </CardContent>
              </Card>
            )}

            {/* Resource Details Strip */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="secondary">Rank #{activeResource.rank}</Badge>
                      {activeTopic && <Badge variant="outline">{activeTopic.title}</Badge>}
                      <span className="font-mono text-xs text-muted-foreground">
                        {activeResource.durationMinutes} min
                      </span>
                    </div>
                    <CardTitle className="text-lg">{activeResource.title}</CardTitle>
                    {activeResource.author && (
                      <p className="text-xs text-muted-foreground">{activeResource.author}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant={activeResource.status === "completed" ? "secondary" : "default"}
                      size="sm"
                      onClick={() =>
                        onUpdateResourceStatus(activeResource.id, NEXT_STATUS[activeResource.status])
                      }
                    >
                      <CheckCircle2 data-icon="inline-start" />
                      {activeResource.status === "completed"
                        ? "Completed"
                        : activeResource.status === "in_progress"
                        ? "In Progress"
                        : "Start Resource"}
                    </Button>
                    {activeResource.url && (
                      <Button variant="outline" size="sm" asChild>
                        <a href={activeResource.url} target="_blank" rel="noreferrer">
                          <ExternalLink data-icon="inline-start" />
                          Source
                        </a>
                      </Button>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                <p className="text-sm leading-relaxed text-muted-foreground">
                  <span className="font-medium text-foreground">Why it matters: </span>
                  {activeResource.whyItMatters}
                </p>
                {activeTopic && activeTopic.keyConcepts.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {activeTopic.keyConcepts.map((c) => (
                      <Badge key={c} variant="outline" className="font-mono text-xs">
                        {c}
                      </Badge>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </>
        ) : (
          <Empty
            title="No resources in this plan yet"
            description="Add resources or import a plan JSON to study inside Cairn."
          />
        )}
      </div>

      {/* Right: Timestamped Notebook */}
      <Card className="order-3 flex flex-col overflow-hidden">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="text-sm font-medium">Study Notebook</CardTitle>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                className="size-7"
                title="Copy notes as Markdown"
                aria-label="Copy notes as Markdown"
                onClick={() => handleExportMarkdown(true)}
              >
                <Copy />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="size-7"
                title="Download Markdown notes"
                aria-label="Download Markdown notes"
                onClick={() => handleExportMarkdown(false)}
              >
                <Download />
              </Button>
            </div>
          </div>
          <ToggleGroup
            type="single"
            value={noteScope}
            onValueChange={(v) => v && setNoteScope(v as "resource" | "all")}
            className="w-full justify-start"
          >
            <ToggleGroupItem value="resource">This Resource</ToggleGroupItem>
            <ToggleGroupItem value="all">
              All Plan ({notes.filter((n) => n.planId === plan.id).length})
            </ToggleGroupItem>
          </ToggleGroup>
        </CardHeader>
        <Separator />

        {/* Composer */}
        <form onSubmit={handleSaveNote} className="flex flex-col gap-2.5 border-b border-border bg-secondary/25 p-3.5">
          <Textarea
            value={noteDraft}
            onChange={(e) => setNoteDraft(e.target.value)}
            placeholder="Capture a key insight, equation, or implementation detail..."
            className="min-h-20 resize-none text-xs leading-relaxed"
          />
          <div className="flex items-center gap-2">
            {activeResource?.youtubeId && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handlePinTimestamp}
                  className="shrink-0"
                >
                  <Pin data-icon="inline-start" />
                  {formatTimestamp(liveSeconds)}
                </Button>
                <Input
                  value={timestampInput}
                  onChange={(e) => setTimestampInput(e.target.value)}
                  placeholder="MM:SS"
                  aria-label="Video timestamp"
                  className="h-8 w-20 font-mono text-xs"
                />
              </>
            )}
            <Button type="submit" size="sm" disabled={savingNote || !noteDraft.trim()} className="ml-auto">
              Save Note
            </Button>
          </div>
        </form>

        {/* Notes List */}
        <div className="flex max-h-[430px] flex-col gap-2.5 overflow-y-auto p-3.5">
          {visibleNotes.map((note) => {
            const res = plan.resources.find((r) => r.id === note.resourceId);
            return (
              <div
                key={note.id}
                className="group flex flex-col gap-1.5 rounded-md border border-border bg-background/70 p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {note.timestampSec !== undefined && (
                      <button
                        type="button"
                        onClick={() => handleJumpToTimestamp(note)}
                        className="cairn-press inline-flex items-center gap-1 rounded-sm bg-primary/12 px-1.5 py-0.5 font-mono text-xs font-medium text-primary hover:bg-primary/20 cursor-pointer"
                      >
                        <Play className="size-2.5 fill-current" />
                        {formatTimestamp(note.timestampSec)}
                      </button>
                    )}
                    {noteScope === "all" && res && (
                      <span className="max-w-[160px] truncate text-xs text-muted-foreground">
                        {res.title}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteNote(note.id)}
                    aria-label="Delete note"
                    className="opacity-0 transition-opacity group-hover:opacity-100 text-muted-foreground hover:text-destructive cursor-pointer"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
                <p className="whitespace-pre-wrap text-xs leading-relaxed text-foreground">
                  {note.content}
                </p>
              </div>
            );
          })}
          {visibleNotes.length === 0 && (
            <Empty
              title="No notes here yet"
              description="Pin a video timestamp or jot down a takeaway as you study."
            />
          )}
        </div>
      </Card>
    </div>
  );
}
