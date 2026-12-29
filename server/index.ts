import http from "node:http";
import { URL } from "node:url";
import { CairnStore } from "../shared/storage";
import { LearningPlanSchema } from "../shared/schema";

const PORT = Number(process.env.CAIRN_PORT || 3456);
const store = new CairnStore();

function sendJson(res: http.ServerResponse, status: number, body: unknown) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
  });
  res.end(JSON.stringify(body));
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
  // Only the local app may talk to this API. Reject other websites and DNS rebinding.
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
      return sendJson(res, 200, { ok: true, service: "cairn-api" });
    }

    if (req.method === "GET" && p === "/api/state") {
      return sendJson(res, 200, store.read());
    }

    if (req.method === "GET" && p === "/api/plans") {
      return sendJson(res, 200, { plans: store.listPlans() });
    }

    if (req.method === "POST" && p === "/api/plans") {
      const body = await readBody(req);
      const parsed = LearningPlanSchema.safeParse(body);
      if (!parsed.success) {
        return sendJson(res, 400, { error: "Invalid plan schema", issues: parsed.error.issues });
      }
      const saved = store.upsertPlan(parsed.data);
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
        const saved = store.upsertPlan({ ...body, id: planId });
        return sendJson(res, 200, { plan: saved });
      }
      if (req.method === "DELETE") {
        const ok = store.deletePlan(planId);
        return ok ? sendJson(res, 200, { deleted: true }) : sendJson(res, 404, { error: "Plan not found" });
      }
    }

    const progressMatch = p.match(/^\/api\/plans\/([^/]+)\/progress$/);
    if (progressMatch && req.method === "PATCH") {
      const planId = decodeURIComponent(progressMatch[1]);
      const body = (await readBody(req)) as Parameters<CairnStore["updateProgress"]>[1];
      const updated = store.updateProgress(planId, body);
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
        return sendJson(res, 201, { note });
      }
    }

    const noteItemMatch = p.match(/^\/api\/notes\/([^/]+)$/);
    if (noteItemMatch) {
      const noteId = decodeURIComponent(noteItemMatch[1]);
      if (req.method === "PATCH") {
        const body = (await readBody(req)) as { content: string };
        const updated = store.updateNote(noteId, body.content);
        return updated ? sendJson(res, 200, { note: updated }) : sendJson(res, 404, { error: "Note not found" });
      }
      if (req.method === "DELETE") {
        const ok = store.deleteNote(noteId);
        return ok ? sendJson(res, 200, { deleted: true }) : sendJson(res, 404, { error: "Note not found" });
      }
    }

    return sendJson(res, 404, { error: "Not found" });
  } catch (err) {
    return sendJson(res, 500, { error: err instanceof Error ? err.message : String(err) });
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Cairn local API listening on http://127.0.0.1:${PORT}`);
});
