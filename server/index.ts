import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { URL } from "node:url";
import { SocrateStore } from "../shared/storage";
import { validateLearningPlan } from "../shared/validate";

const PORT = Number(process.env.SOCRATE_PORT || 3456);
const store = new SocrateStore();
const DIST_DIR = path.resolve(process.cwd(), "dist");

const MIME_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
};

const sseClients = new Set<http.ServerResponse>();
let lastBroadcastSnapshot = "";

function broadcastState() {
  if (sseClients.size === 0) return;
  const payload = JSON.stringify(store.read());
  if (payload === lastBroadcastSnapshot) return;
  lastBroadcastSnapshot = payload;
  const frame = `event: state\ndata: ${payload}\n\n`;
  for (const client of sseClients) {
    try {
      client.write(frame);
    } catch {
      sseClients.delete(client);
    }
  }
}

// Watch the data directory so external writes (CLI, MCP server) push live to open browser tabs
const dataFilePath = store.getFilePath();
const dataDir = path.dirname(dataFilePath);
const dataFileName = path.basename(dataFilePath);
fs.mkdirSync(dataDir, { recursive: true });
let watchTimer: NodeJS.Timeout | null = null;
try {
  fs.watch(dataDir, (_eventType, filename) => {
    if (!filename || filename === dataFileName || filename.startsWith(dataFileName)) {
      if (watchTimer) clearTimeout(watchTimer);
      watchTimer = setTimeout(() => {
        broadcastState();
      }, 120);
    }
  });
} catch {
  // fallback heartbeat below still keeps clients synced
}

// Lightweight heartbeat to keep SSE connections alive
const heartbeat = setInterval(() => {
  for (const client of sseClients) {
    try {
      client.write(": ping\n\n");
    } catch {
      sseClients.delete(client);
    }
  }
}, 25000);
heartbeat.unref();

function sendJson(res: http.ServerResponse, status: number, body: unknown) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
  });
  res.end(JSON.stringify(body));
}

function tryServeStatic(reqPath: string, res: http.ServerResponse): boolean {
  if (!fs.existsSync(path.join(DIST_DIR, "index.html"))) return false;
  const cleanPath = reqPath === "/" ? "/index.html" : reqPath;
  const resolved = path.resolve(DIST_DIR, "." + cleanPath);
  if (!resolved.startsWith(DIST_DIR)) return false;

  let filePath = resolved;
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    // SPA fallback for /app and client routes
    filePath = path.join(DIST_DIR, "index.html");
  }
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || "application/octet-stream";
  res.writeHead(200, { "Content-Type": contentType });
  fs.createReadStream(filePath).pipe(res);
  return true;
}

async function readBody(req: http.IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
  }
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  return raw ? JSON.parse(raw) : {};
}

const server = http.createServer(async (req, res) => {
  if (!req.url || !req.method) {
    return sendJson(res, 400, { error: "Bad request" });
  }
  // Only local requests may talk to this server. Reject external origins and DNS rebinding.
  const localHost = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;
  const origin = req.headers.origin;
  let originOk = true;
  if (origin) {
    try { originOk = localHost.test(new URL(origin).host); } catch { originOk = false; }
  }
  if (!originOk || !localHost.test(req.headers.host ?? "")) {
    return sendJson(res, 403, { error: "Forbidden" });
  }
  if (req.method === "OPTIONS") {
    return sendJson(res, 204, {});
  }

  const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
  const p = url.pathname;

  try {
    if (req.method === "GET" && p === "/api/health") {
      return sendJson(res, 200, {
        ok: true,
        service: "socrate-api",
        port: PORT,
        dataPath: dataFilePath,
        staticReady: fs.existsSync(path.join(DIST_DIR, "index.html")),
      });
    }

    if (req.method === "GET" && p === "/api/events") {
      res.writeHead(200, {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      });
      sseClients.add(res);
      const initial = JSON.stringify(store.read());
      lastBroadcastSnapshot = initial;
      res.write(`event: state\ndata: ${initial}\n\n`);
      req.on("close", () => {
        sseClients.delete(res);
      });
      return;
    }

    if (req.method === "GET" && p === "/api/state") {
      return sendJson(res, 200, store.read());
    }

    if (req.method === "GET" && p === "/api/plans") {
      return sendJson(res, 200, { plans: store.listPlans() });
    }

    if (req.method === "POST" && p === "/api/plans") {
      const body = await readBody(req);
      const validation = validateLearningPlan(body);
      if (!validation.valid || !validation.plan) {
        return sendJson(res, 400, { error: "Invalid plan schema", issues: validation.issues });
      }
      const saved = store.upsertPlan(validation.plan);
      broadcastState();
      return sendJson(res, 201, { plan: saved });
    }

    const planMatch = p.match(/^\/api\/plans\/([^/]+)$/);
    if (planMatch) {
      const planId = decodeURIComponent(planMatch[1]);
      if (req.method === "GET") {
        const plan = store.getPlan(planId);
        return plan ? sendJson(res, 200, { plan }) : sendJson(res, 404, { error: "Plan not found" });
      }
      if (req.method === "PUT") {
        const body = (await readBody(req)) as Record<string, unknown>;
        const validation = validateLearningPlan({ ...body, id: planId });
        if (!validation.valid || !validation.plan) {
          return sendJson(res, 400, { error: "Invalid plan schema", issues: validation.issues });
        }
        const saved = store.upsertPlan(validation.plan);
        broadcastState();
        return sendJson(res, 200, { plan: saved });
      }
      if (req.method === "DELETE") {
        const ok = store.deletePlan(planId);
        if (ok) broadcastState();
        return ok ? sendJson(res, 200, { deleted: true }) : sendJson(res, 404, { error: "Plan not found" });
      }
    }

    const progressMatch = p.match(/^\/api\/plans\/([^/]+)\/progress$/);
    if (progressMatch && req.method === "PATCH") {
      const planId = decodeURIComponent(progressMatch[1]);
      const body = (await readBody(req)) as Parameters<SocrateStore["updateProgress"]>[1];
      const updated = store.updateProgress(planId, body);
      if (updated) broadcastState();
      return updated
        ? sendJson(res, 200, { plan: updated })
        : sendJson(res, 404, { error: "Plan not found" });
    }

    const notesMatch = p.match(/^\/api\/plans\/([^/]+)\/notes$/);
    if (notesMatch) {
      const planId = decodeURIComponent(notesMatch[1]);
      if (req.method === "GET") {
        const topicId = url.searchParams.get("topicId") || undefined;
        const resourceId = url.searchParams.get("resourceId") || undefined;
        return sendJson(res, 200, { notes: store.listNotes(planId, topicId, resourceId) });
      }
      if (req.method === "POST") {
        const body = (await readBody(req)) as {
          topicId?: string;
          resourceId?: string;
          timestampSec?: number;
          content: string;
        };
        if (!body.content || !body.content.trim()) {
          return sendJson(res, 400, { error: "Note content is required" });
        }
        const note = store.addNote({ ...body, planId });
        broadcastState();
        return sendJson(res, 201, { note });
      }
    }

    const noteItemMatch = p.match(/^\/api\/notes\/([^/]+)$/);
    if (noteItemMatch) {
      const noteId = decodeURIComponent(noteItemMatch[1]);
      if (req.method === "PATCH") {
        const body = (await readBody(req)) as { content: string };
        const updated = store.updateNote(noteId, body.content);
        if (updated) broadcastState();
        return updated ? sendJson(res, 200, { note: updated }) : sendJson(res, 404, { error: "Note not found" });
      }
      if (req.method === "DELETE") {
        const ok = store.deleteNote(noteId);
        if (ok) broadcastState();
        return ok ? sendJson(res, 200, { deleted: true }) : sendJson(res, 404, { error: "Note not found" });
      }
    }

    if (!p.startsWith("/api/") && (req.method === "GET" || req.method === "HEAD")) {
      if (tryServeStatic(p, res)) return;
    }

    return sendJson(res, 404, { error: "Not found" });
  } catch (err) {
    return sendJson(res, 500, { error: err instanceof Error ? err.message : String(err) });
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Socrate local server listening on http://127.0.0.1:${PORT}`);
});
