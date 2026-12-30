import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { STARTER_PLANS } from "../shared/starter-plans";

const REPO_ROOT = path.resolve(__dirname, "..");
const TSX_BIN = path.join(REPO_ROOT, "node_modules", ".bin", process.platform === "win32" ? "tsx.cmd" : "tsx");
const CLI_PATH = path.join(REPO_ROOT, "cli", "socrate.ts");

function runCli(args: string[], dataPath: string): Promise<{ status: number | null; stdout: string; stderr: string; json: any }> {
  return new Promise((resolve) => {
    const child = spawn(TSX_BIN, [CLI_PATH, ...args], {
      cwd: REPO_ROOT,
      env: { ...process.env, SOCRATE_DATA_PATH: dataPath },
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (d) => (stdout += d.toString()));
    child.stderr.on("data", (d) => (stderr += d.toString()));
    child.on("close", (status) => {
      let json: any = null;
      try {
        json = JSON.parse(stdout.trim());
      } catch {
        // non-json stdout
      }
      resolve({ status, stdout, stderr, json });
    });
  });
}

describe("Socrate non-interactive CLI", () => {
  let tmpDir: string;
  let dataPath: string;
  let mockServer: http.Server;
  let mockPort: number;

  beforeAll(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "socrate-cli-test-"));
    dataPath = path.join(tmpDir, "socrate-data.json");

    mockServer = http.createServer((req, res) => {
      if (req.url === "/embeddable") {
        res.writeHead(200, { "Content-Type": "text/html" });
        res.end("<html><body>Embeddable article</body></html>");
      } else if (req.url === "/xfo-deny") {
        res.writeHead(200, { "Content-Type": "text/html", "X-Frame-Options": "DENY" });
        res.end("<html><body>No iframe</body></html>");
      } else if (req.url === "/csp-block") {
        res.writeHead(200, {
          "Content-Type": "text/html",
          "Content-Security-Policy": "frame-ancestors 'none'",
        });
        res.end("<html><body>CSP blocked</body></html>");
      } else {
        res.writeHead(404, { "Content-Type": "text/plain" });
        res.end("Not found");
      }
    });

    await new Promise<void>((resolve) => {
      mockServer.listen(0, "127.0.0.1", () => {
        const addr = mockServer.address();
        mockPort = typeof addr === "object" && addr ? addr.port : 0;
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => mockServer.close(() => resolve()));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("validates a good plan and rejects broken schema and referential integrity", async () => {
    const goodPath = path.join(tmpDir, "good.json");
    fs.writeFileSync(goodPath, JSON.stringify(STARTER_PLANS[0], null, 2));
    const good = await runCli(["validate", goodPath], dataPath);
    expect(good.status).toBe(0);
    expect(good.json.valid).toBe(true);

    const badRef = structuredClone(STARTER_PLANS[0]);
    badRef.resources[0].topicId = "nonexistent-topic";
    const badPath = path.join(tmpDir, "bad-ref.json");
    fs.writeFileSync(badPath, JSON.stringify(badRef, null, 2));
    const bad = await runCli(["validate", badPath], dataPath);
    expect(bad.status).toBe(2);
    expect(bad.json.valid).toBe(false);
    expect(bad.json.issues.some((i: any) => i.message.includes("nonexistent-topic"))).toBe(true);
  });

  it("verifies links, detects frame-blocking headers, updates embeddable with --write, and rejects 404s", async () => {
    const base = structuredClone(STARTER_PLANS[0]);
    base.id = "cli-link-test";
    const tId = base.skillTree[0].id;
    base.resources = [
      {
        id: "r-ok-embed",
        topicId: tId,
        title: "Embeddable Doc",
        author: "Test Author",
        type: "reading",
        url: `http://127.0.0.1:${mockPort}/embeddable`,
        embeddable: false,
        durationMinutes: 10,
        rank: 1,
        whyItMatters: "Test embeddable",
        status: "not_started",
      },
      {
        id: "r-xfo",
        topicId: tId,
        title: "XFO Blocked Doc",
        author: "Test Author",
        type: "reading",
        url: `http://127.0.0.1:${mockPort}/xfo-deny`,
        embeddable: true,
        durationMinutes: 10,
        rank: 2,
        whyItMatters: "Test XFO",
        status: "not_started",
      },
      {
        id: "r-csp",
        topicId: tId,
        title: "CSP Blocked Doc",
        author: "Test Author",
        type: "reading",
        url: `http://127.0.0.1:${mockPort}/csp-block`,
        embeddable: true,
        durationMinutes: 10,
        rank: 3,
        whyItMatters: "Test CSP",
        status: "not_started",
      },
    ];
    const okFile = path.join(tmpDir, "links-ok.json");
    fs.writeFileSync(okFile, JSON.stringify(base, null, 2));

    const vOk = await runCli(["verify-links", okFile, "--write"], dataPath);
    expect(vOk.status).toBe(0);
    expect(vOk.json.ok).toBe(true);
    const rewritten = JSON.parse(fs.readFileSync(okFile, "utf8"));
    expect(rewritten.resources[0].embeddable).toBe(true);
    expect(rewritten.resources[1].embeddable).toBe(false);
    expect(rewritten.resources[2].embeddable).toBe(false);

    // Dead 404 link must fail with exit code 2
    base.resources.push({
      id: "r-dead",
      topicId: tId,
      title: "Dead Link",
      author: "Test Author",
        type: "reading",
      url: `http://127.0.0.1:${mockPort}/does-not-exist`,
      embeddable: false,
      durationMinutes: 5,
      rank: 4,
      whyItMatters: "Should fail",
      status: "not_started",
    });
    const deadFile = path.join(tmpDir, "links-dead.json");
    fs.writeFileSync(deadFile, JSON.stringify(base, null, 2));
    const vDead = await runCli(["verify-links", deadFile], dataPath);
    expect(vDead.status).toBe(2);
    expect(vDead.json.ok).toBe(false);
    expect(vDead.json.failedCount).toBe(1);
  });

  it("imports a plan, lists/gets it, adds timestamped notes, and updates progress", async () => {
    const plan = structuredClone(STARTER_PLANS[0]);
    plan.id = "cli-sample-plan";
    plan.subject = "CLI Imported Systems Course";
    const file = path.join(tmpDir, "import.json");
    fs.writeFileSync(file, JSON.stringify(plan, null, 2));

    const imp = await runCli(["import", file], dataPath);
    expect(imp.status).toBe(0);
    expect(imp.json.imported).toBe(true);

    const listed = await runCli(["list"], dataPath);
    expect(listed.status).toBe(0);
    expect(listed.json.plans.some((p: any) => p.id === "cli-sample-plan")).toBe(true);

    const fetched = await runCli(["get", "cli-sample-plan"], dataPath);
    expect(fetched.status).toBe(0);
    expect(fetched.json.plan.subject).toBe("CLI Imported Systems Course");

    const addedNote = await runCli(
      ["add-note", "cli-sample-plan", "--topic", plan.skillTree[0].id, "--timestamp", "02:30", "--content", "Key CLI note"],
      dataPath
    );
    expect(addedNote.status).toBe(0);
    expect(addedNote.json.note.timestampSec).toBe(150);

    const notes = await runCli(["notes", "cli-sample-plan"], dataPath);
    expect(notes.status).toBe(0);
    expect(notes.json.count).toBe(1);

    const prog = await runCli(["progress", "cli-sample-plan", "--topic", plan.skillTree[0].id, "--done"], dataPath);
    expect(prog.status).toBe(0);
    expect(prog.json.stats.completedTopics).toBeGreaterThanOrEqual(1);
  });

  it("keeps mirrored agent skill directories in sync with canonical skills/socrate-learning-plan", () => {
    const syncCheck = spawnSync("node", [path.join(REPO_ROOT, "scripts", "sync-skills.mjs"), "--check"], {
      cwd: REPO_ROOT,
      encoding: "utf8",
    });
    expect(syncCheck.status).toBe(0);
  });

  it("validates the bundled SKILL example-plan.json cleanly", async () => {
    const examplePath = path.join(REPO_ROOT, "skills", "socrate-learning-plan", "references", "example-plan.json");
    const res = await runCli(["validate", examplePath], dataPath);
    expect(res.status).toBe(0);
    expect(res.json.valid).toBe(true);
  });
});
