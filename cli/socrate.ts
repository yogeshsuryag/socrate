#!/usr/bin/env node
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SocrateStore, resolveDataPath } from "../shared/storage";
import { computePlanStats, parseTimestamp, type ReviewQuality } from "../shared/srs";
import { extractYouTubeId, validateLearningPlan } from "../shared/validate";
import type { MasteryLevel, ResourceStatus } from "../shared/schema";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "..");
const RUNTIME_DIR = path.join(REPO_ROOT, ".socrate");
const PID_FILE = path.join(RUNTIME_DIR, "server.pid");
const LOG_FILE = path.join(RUNTIME_DIR, "server.log");
const DEFAULT_PORT = Number(process.env.SOCRATE_PORT || 3456);

function emit(payload: Record<string, unknown>, exitCode = 0): never {
  process.stdout.write(JSON.stringify(payload, null, 2) + "\n");
  process.exit(exitCode);
}

function parseFlags(args: string[]): { positional: string[]; flags: Record<string, string | boolean> } {
  const positional: string[] = [];
  const flags: Record<string, string | boolean> = {};
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a.startsWith("--")) {
      const eq = a.indexOf("=");
      if (eq !== -1) {
        flags[a.slice(2, eq)] = a.slice(eq + 1);
      } else {
        const key = a.slice(2);
        const next = args[i + 1];
        if (next !== undefined && !next.startsWith("--")) {
          flags[key] = next;
          i++;
        } else {
          flags[key] = true;
        }
      }
    } else {
      positional.push(a);
    }
  }
  return { positional, flags };
}

function isPidAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function readPidFile(): { pid: number; port: number } | null {
  try {
    if (!fs.existsSync(PID_FILE)) return null;
    const raw = JSON.parse(fs.readFileSync(PID_FILE, "utf8")) as { pid?: number; port?: number };
    if (typeof raw.pid === "number" && typeof raw.port === "number") {
      return { pid: raw.pid, port: raw.port };
    }
  } catch {
    // ignore corrupt pid file
  }
  return null;
}

async function checkHealth(port: number): Promise<boolean> {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 1500);
    const res = await fetch(`http://127.0.0.1:${port}/api/health`, { signal: ctrl.signal });
    clearTimeout(timer);
    return res.ok;
  } catch {
    return false;
  }
}

function getSchemaSpec() {
  const schemaPath = path.join(REPO_ROOT, "skills", "socrate-learning-plan", "references", "schema.json");
  if (fs.existsSync(schemaPath)) {
    return JSON.parse(fs.readFileSync(schemaPath, "utf8"));
  }
  return {
    type: "object",
    required: [
      "id", "createdAt", "updatedAt", "subject", "level", "weeklyHours",
      "learningStyle", "goal", "skillTree", "roadmap", "resources",
      "exercises", "srsCards", "assessmentCriteria", "schedule",
    ],
  };
}

interface LinkCheckItem {
  resourceId: string;
  title: string;
  type: string;
  url: string;
  ok: boolean;
  status?: number;
  embeddable: boolean;
  youtubeId?: string;
  reason?: string;
}

async function verifySingleResource(
  res: { id: string; title: string; type: string; url: string; youtubeId?: string; embeddable?: boolean },
  timeoutMs: number
): Promise<LinkCheckItem> {
  const ytId = res.type === "video" ? extractYouTubeId(res.url, res.youtubeId) : undefined;
  const ua = "Mozilla/5.0 (compatible; SocrateLinkVerifier/1.0)";

  if (ytId) {
    const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${ytId}`)}&format=json`;
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), timeoutMs);
      const r = await fetch(oembedUrl, { headers: { "User-Agent": ua }, signal: ctrl.signal });
      clearTimeout(t);
      if (r.ok) {
        return {
          resourceId: res.id,
          title: res.title,
          type: res.type,
          url: res.url,
          ok: true,
          status: r.status,
          embeddable: true,
          youtubeId: ytId,
        };
      }
      return {
        resourceId: res.id,
        title: res.title,
        type: res.type,
        url: res.url,
        ok: false,
        status: r.status,
        embeddable: false,
        youtubeId: ytId,
        reason: `YouTube oEmbed returned HTTP ${r.status} (video unavailable or embedding disabled)`,
      };
    } catch (err) {
      return {
        resourceId: res.id,
        title: res.title,
        type: res.type,
        url: res.url,
        ok: false,
        embeddable: false,
        youtubeId: ytId,
        reason: `YouTube oEmbed request failed: ${err instanceof Error ? err.message : String(err)}`,
      };
    }
  }

  // Non-YouTube resource: check reachability (HEAD -> fallback GET) and frame headers
  const tryFetch = async (method: "HEAD" | "GET") => {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      return await fetch(res.url, {
        method,
        redirect: "follow",
        headers: { "User-Agent": ua, Accept: "text/html,application/xhtml+xml,*/*;q=0.8" },
        signal: ctrl.signal,
      });
    } finally {
      clearTimeout(t);
    }
  };

  try {
    let r = await tryFetch("HEAD");
    if (r.status === 405 || r.status === 403 || r.status === 501) {
      r = await tryFetch("GET");
    }
    const ok = r.status >= 200 && r.status < 400;
    const xfo = (r.headers.get("x-frame-options") || "").toLowerCase();
    const csp = (r.headers.get("content-security-policy") || "").toLowerCase();
    const blockedByXfo = xfo.includes("deny") || xfo.includes("sameorigin");
    const frameAncestors = csp.match(/frame-ancestors\s+([^;]+)/)?.[1]?.trim() || "";
    const blockedByCsp =
      Boolean(frameAncestors) &&
      !frameAncestors.includes("*") &&
      !frameAncestors.includes("http:") &&
      !frameAncestors.includes("localhost");

    const embeddable = ok && !blockedByXfo && !blockedByCsp;
    return {
      resourceId: res.id,
      title: res.title,
      type: res.type,
      url: res.url,
      ok,
      status: r.status,
      embeddable,
      reason: ok ? undefined : `HTTP ${r.status}`,
    };
  } catch (err) {
    return {
      resourceId: res.id,
      title: res.title,
      type: res.type,
      url: res.url,
      ok: false,
      embeddable: false,
      reason: err instanceof Error ? err.message : String(err),
    };
  }
}

async function runVerifyLinks(filePath: string, writeBack: boolean, timeoutMs: number) {
  const abs = path.resolve(filePath);
  if (!fs.existsSync(abs)) {
    emit({ ok: false, error: `File not found: ${abs}` }, 1);
  }
  const raw = JSON.parse(fs.readFileSync(abs, "utf8"));
  const val = validateLearningPlan(raw);
  if (!val.valid || !val.plan) {
    emit({ ok: false, error: "Plan failed schema validation before link verification", issues: val.issues }, 2);
  }

  const results: LinkCheckItem[] = [];
  for (const r of val.plan.resources) {
    results.push(await verifySingleResource(r, timeoutMs));
  }

  if (writeBack) {
    const byId = new Map(results.map((x) => [x.resourceId, x]));
    for (const r of val.plan.resources) {
      const item = byId.get(r.id);
      if (item) {
        r.embeddable = item.embeddable;
        if (item.youtubeId) r.youtubeId = item.youtubeId;
      }
    }
    fs.writeFileSync(abs, JSON.stringify(val.plan, null, 2) + "\n", "utf8");
  }

  const failed = results.filter((r) => !r.ok);
  return {
    ok: failed.length === 0,
    total: results.length,
    passed: results.length - failed.length,
    failedCount: failed.length,
    embeddableCount: results.filter((r) => r.embeddable).length,
    updatedFile: writeBack ? abs : undefined,
    results,
  };
}

async function main() {
  const [, , cmd, ...rest] = process.argv;
  const { positional, flags } = parseFlags(rest);
  const store = new SocrateStore();

  if (!cmd || cmd === "--help" || cmd === "help") {
    emit({
      ok: true,
      usage: "pnpm socrate <command> [options]",
      commands: [
        "setup", "doctor", "start [--port 3456] [--rebuild]", "stop", "status",
        "schema", "validate <file>", "verify-links <file> [--write] [--timeout 8000]",
        "import <file> [--verify-links]", "list", "get <planId>",
        "notes <planId> [--topic <id>] [--resource <id>]",
        "add-note <planId> --content <text> [--topic <id>] [--resource <id>] [--timestamp <sec|MM:SS>]",
        "progress <planId> [--topic <id> --done|--undone] [--resource <id> --status <status>] [--milestone <id> --done] [--exercise <id> --done] [--schedule <id> --done] [--srs <id> --quality <again|hard|good|easy>]",
      ],
    });
  }

  if (cmd === "doctor" || cmd === "setup") {
    const nodeMajor = Number(process.versions.node.split(".")[0]);
    const hasModules = fs.existsSync(path.join(REPO_ROOT, "node_modules"));
    let hasDist = fs.existsSync(path.join(REPO_ROOT, "dist", "index.html"));
    const actions: string[] = [];

    if (cmd === "setup") {
      if (!hasModules) {
        const ins = spawnSync("pnpm", ["install", "--frozen-lockfile"], { cwd: REPO_ROOT, encoding: "utf8" });
        if (ins.status !== 0) {
          emit({ ok: false, error: "pnpm install failed", stderr: ins.stderr?.slice(0, 800) }, 1);
        }
        actions.push("installed dependencies");
      }
      if (!hasDist || flags.rebuild) {
        const bld = spawnSync("pnpm", ["build"], { cwd: REPO_ROOT, encoding: "utf8" });
        if (bld.status !== 0) {
          emit({ ok: false, error: "pnpm build failed", stderr: bld.stderr?.slice(0, 800) }, 1);
        }
        hasDist = true;
        actions.push("built production bundle (dist/)");
      }
    }

    const dataPath = resolveDataPath();
    const pidInfo = readPidFile();
    const port = pidInfo?.port ?? DEFAULT_PORT;
    const running = await checkHealth(port);

    emit({
      ok: nodeMajor >= 18,
      nodeVersion: process.versions.node,
      repoRoot: REPO_ROOT,
      nodeModulesReady: fs.existsSync(path.join(REPO_ROOT, "node_modules")),
      distReady: hasDist,
      dataPath,
      serverRunning: running,
      url: running ? `http://127.0.0.1:${port}` : null,
      actions,
    }, nodeMajor >= 18 ? 0 : 1);
  }

  if (cmd === "start") {
    const port = Number(flags.port || DEFAULT_PORT);
    const alreadyHealthy = await checkHealth(port);
    const existingPid = readPidFile();
    if (alreadyHealthy) {
      emit({
        ok: true,
        alreadyRunning: true,
        pid: existingPid?.port === port ? existingPid.pid : null,
        url: `http://127.0.0.1:${port}`,
        appUrl: `http://127.0.0.1:${port}/app`,
        dataPath: resolveDataPath(),
      });
    }

    // Ensure dist/ is built so the single server serves both the web app and API
    const distIndex = path.join(REPO_ROOT, "dist", "index.html");
    if (!fs.existsSync(distIndex) || flags.rebuild) {
      const bld = spawnSync("pnpm", ["build"], { cwd: REPO_ROOT, encoding: "utf8" });
      if (bld.status !== 0) {
        emit({ ok: false, error: "Failed to build web app before starting server", stderr: bld.stderr?.slice(0, 800) }, 1);
      }
    }

    fs.mkdirSync(RUNTIME_DIR, { recursive: true });
    const outFd = fs.openSync(LOG_FILE, "a");
    const tsxBin = path.join(REPO_ROOT, "node_modules", ".bin", process.platform === "win32" ? "tsx.cmd" : "tsx");
    const child = spawn(tsxBin, [path.join(REPO_ROOT, "server", "index.ts")], {
      cwd: REPO_ROOT,
      detached: true,
      stdio: ["ignore", outFd, outFd],
      env: { ...process.env, SOCRATE_PORT: String(port) },
    });
    child.unref();
    fs.closeSync(outFd);

    fs.writeFileSync(PID_FILE, JSON.stringify({ pid: child.pid, port, startedAt: new Date().toISOString() }, null, 2));

    for (let i = 0; i < 40; i++) {
      if (await checkHealth(port)) {
        emit({
          ok: true,
          alreadyRunning: false,
          pid: child.pid,
          url: `http://127.0.0.1:${port}`,
          appUrl: `http://127.0.0.1:${port}/app`,
          logFile: LOG_FILE,
          dataPath: resolveDataPath(),
        });
      }
      await new Promise((r) => setTimeout(r, 200));
    }

    emit({ ok: false, error: `Server failed to become healthy on port ${port}`, logFile: LOG_FILE }, 1);
  }

  if (cmd === "stop") {
    const info = readPidFile();
    if (!info) {
      emit({ ok: true, stopped: false, message: "No running Socrate server PID file found." });
    }
    let stopped = false;
    if (isPidAlive(info.pid)) {
      try {
        process.kill(info.pid, "SIGTERM");
        stopped = true;
      } catch {
        // ignore
      }
    }
    try { fs.unlinkSync(PID_FILE); } catch { /* ignore */ }
    emit({ ok: true, stopped, pid: info.pid, port: info.port });
  }

  if (cmd === "status") {
    const info = readPidFile();
    const port = Number(flags.port || info?.port || DEFAULT_PORT);
    const running = await checkHealth(port);
    const plans = store.listPlans();
    emit({
      ok: true,
      running,
      pid: info && isPidAlive(info.pid) ? info.pid : null,
      url: running ? `http://127.0.0.1:${port}` : null,
      appUrl: running ? `http://127.0.0.1:${port}/app` : null,
      dataPath: store.getFilePath(),
      planCount: plans.length,
    });
  }

  if (cmd === "schema") {
    emit({ ok: true, schema: getSchemaSpec() });
  }

  if (cmd === "validate") {
    const file = positional[0];
    if (!file) emit({ ok: false, error: "Usage: pnpm socrate validate <file>" }, 1);
    const abs = path.resolve(file);
    if (!fs.existsSync(abs)) emit({ ok: false, error: `File not found: ${abs}` }, 1);
    let raw: unknown;
    try {
      raw = JSON.parse(fs.readFileSync(abs, "utf8"));
    } catch (err) {
      emit({ ok: false, error: `Invalid JSON: ${err instanceof Error ? err.message : String(err)}` }, 2);
    }
    const res = validateLearningPlan(raw);
    if (!res.valid || !res.plan) {
      emit({ ok: false, valid: false, issues: res.issues }, 2);
    }
    emit({
      ok: true,
      valid: true,
      summary: {
        id: res.plan.id,
        subject: res.plan.subject,
        topics: res.plan.skillTree.length,
        resources: res.plan.resources.length,
        roadmapWeeks: res.plan.roadmap.length,
        exercises: res.plan.exercises.length,
        srsCards: res.plan.srsCards.length,
        scheduleBlocks: res.plan.schedule.length,
      },
    });
  }

  if (cmd === "verify-links") {
    const file = positional[0];
    if (!file) emit({ ok: false, error: "Usage: pnpm socrate verify-links <file> [--write] [--timeout 8000]" }, 1);
    const writeBack = Boolean(flags.write);
    const timeoutMs = Number(flags.timeout || 8000);
    const report = await runVerifyLinks(file, writeBack, timeoutMs);
    emit(report, report.ok ? 0 : 2);
  }

  if (cmd === "import") {
    const file = positional[0];
    if (!file) emit({ ok: false, error: "Usage: pnpm socrate import <file> [--verify-links]" }, 1);
    const abs = path.resolve(file);
    if (!fs.existsSync(abs)) emit({ ok: false, error: `File not found: ${abs}` }, 1);
    let raw: unknown;
    try {
      raw = JSON.parse(fs.readFileSync(abs, "utf8"));
    } catch (err) {
      emit({ ok: false, error: `Invalid JSON: ${err instanceof Error ? err.message : String(err)}` }, 2);
    }
    const val = validateLearningPlan(raw);
    if (!val.valid || !val.plan) {
      emit({ ok: false, error: "Plan failed validation", issues: val.issues }, 2);
    }
    if (flags["verify-links"]) {
      const report = await runVerifyLinks(abs, true, Number(flags.timeout || 8000));
      if (!report.ok) {
        emit({ ok: false, error: "Link verification failed", report }, 2);
      }
      // Reload updated embeddable flags
      const updatedRaw = JSON.parse(fs.readFileSync(abs, "utf8"));
      const saved = store.upsertPlan(updatedRaw);
      const info = readPidFile();
      const port = info?.port ?? DEFAULT_PORT;
      const running = await checkHealth(port);
      emit({
        ok: true,
        imported: true,
        plan: { id: saved.id, subject: saved.subject, resourceCount: saved.resources.length },
        dataPath: store.getFilePath(),
        appUrl: running ? `http://127.0.0.1:${port}/app` : null,
      });
    }
    const saved = store.upsertPlan(val.plan);
    const info = readPidFile();
    const port = info?.port ?? DEFAULT_PORT;
    const running = await checkHealth(port);
    emit({
      ok: true,
      imported: true,
      plan: { id: saved.id, subject: saved.subject, resourceCount: saved.resources.length },
      dataPath: store.getFilePath(),
      appUrl: running ? `http://127.0.0.1:${port}/app` : null,
    });
  }

  if (cmd === "list") {
    const plans = store.listPlans().map((p) => {
      const stats = computePlanStats(p);
      return {
        id: p.id,
        subject: p.subject,
        level: p.level,
        weeklyHours: p.weeklyHours,
        learningStyle: p.learningStyle,
        topics: p.skillTree.length,
        resources: p.resources.length,
        dueSrs: stats.dueSrs,
        percent: stats.percent,
        updatedAt: p.updatedAt,
      };
    });
    emit({ ok: true, plans });
  }

  if (cmd === "get") {
    const planId = positional[0];
    if (!planId) emit({ ok: false, error: "Usage: pnpm socrate get <planId>" }, 1);
    const plan = store.getPlan(planId);
    if (!plan) emit({ ok: false, error: `Plan not found: ${planId}` }, 1);
    emit({ ok: true, plan });
  }

  if (cmd === "notes") {
    const planId = positional[0];
    const topicId = typeof flags.topic === "string" ? flags.topic : undefined;
    const resourceId = typeof flags.resource === "string" ? flags.resource : undefined;
    const notes = store.listNotes(planId, topicId, resourceId);
    emit({ ok: true, count: notes.length, notes });
  }

  if (cmd === "add-note") {
    const planId = positional[0];
    const content = typeof flags.content === "string" ? flags.content : positional.slice(1).join(" ");
    if (!planId || !content.trim()) {
      emit({ ok: false, error: "Usage: pnpm socrate add-note <planId> --content <text> [--topic <id>] [--resource <id>] [--timestamp <sec|MM:SS>]" }, 1);
    }
    if (!store.getPlan(planId)) {
      emit({ ok: false, error: `Plan not found: ${planId}` }, 1);
    }
    let timestampSec: number | undefined;
    if (typeof flags.timestamp === "string") {
      timestampSec = flags.timestamp.includes(":")
        ? parseTimestamp(flags.timestamp)
        : Number(flags.timestamp);
    }
    const note = store.addNote({
      planId,
      content,
      topicId: typeof flags.topic === "string" ? flags.topic : undefined,
      resourceId: typeof flags.resource === "string" ? flags.resource : undefined,
      timestampSec: Number.isFinite(timestampSec) ? timestampSec : undefined,
    });
    emit({ ok: true, note });
  }

  if (cmd === "progress") {
    const planId = positional[0];
    if (!planId) {
      emit({ ok: false, error: "Usage: pnpm socrate progress <planId> [--topic <id> --done|--undone] [--resource <id> --status <status>] [--srs <id> --quality <again|hard|good|easy>]" }, 1);
    }
    const patch: Parameters<SocrateStore["updateProgress"]>[1] = {};
    if (typeof flags.topic === "string") {
      patch.topicId = flags.topic;
      patch.topicCompleted = !flags.undone;
    }
    if (typeof flags.resource === "string" && typeof flags.status === "string") {
      patch.resourceId = flags.resource;
      patch.resourceStatus = flags.status as ResourceStatus;
    }
    if (typeof flags.milestone === "string") {
      patch.milestoneId = flags.milestone;
      patch.milestoneCompleted = !flags.undone;
    }
    if (typeof flags.exercise === "string") {
      patch.exerciseId = flags.exercise;
      patch.exerciseCompleted = !flags.undone;
    }
    if (typeof flags.criterion === "string" && typeof flags.rating === "string") {
      patch.criterionId = flags.criterion;
      patch.criterionRating = flags.rating as MasteryLevel;
    }
    if (typeof flags.schedule === "string") {
      patch.scheduleBlockId = flags.schedule;
      patch.scheduleCompleted = !flags.undone;
    }
    if (typeof flags.srs === "string" && typeof flags.quality === "string") {
      patch.srsCardId = flags.srs;
      patch.srsQuality = flags.quality as ReviewQuality;
    }
    const updated = store.updateProgress(planId, patch);
    if (!updated) emit({ ok: false, error: `Plan not found: ${planId}` }, 1);
    emit({ ok: true, planId: updated.id, stats: computePlanStats(updated) });
  }

  emit({ ok: false, error: `Unknown command: ${cmd}` }, 1);
}

main().catch((err) => {
  emit({ ok: false, error: err instanceof Error ? err.message : String(err) }, 1);
});
