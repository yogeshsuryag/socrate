#!/usr/bin/env node
// Locate the Socrate repository, cloning it if it is not present anywhere.
// Prints one JSON object: { ok, repoPath, source, cloned }. Never prompts.
//
// Search order:
//   1. The current directory and its parents (agent is inside a Socrate checkout)
//   2. $SOCRATE_REPO_PATH
//   3. .socrate-repo-path beside this skill's SKILL.md (written by \`pnpm skills:install-global\`)
//   4. ~/.socrate-repo-path
//   5. ~/Projects/socrate, ~/projects/socrate, ~/.socrate/repo
//   6. git clone https://github.com/yogeshsuryag/socrate into ~/Projects/socrate
//      (or ~/.socrate/repo if ~/Projects/socrate exists but is not Socrate)
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const SKILL_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const REPO_URL = process.env.SOCRATE_REPO_URL || "https://github.com/yogeshsuryag/socrate.git";
const HOME = os.homedir();

function emit(payload, code = 0) {
  process.stdout.write(JSON.stringify(payload, null, 2) + "\n");
  process.exit(code);
}

function isSocrate(dir) {
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8"));
    return typeof pkg?.scripts?.socrate === "string" && fs.existsSync(path.join(dir, "cli", "socrate.ts"));
  } catch {
    return false;
  }
}

function readPointer(file) {
  try {
    const value = fs.readFileSync(file, "utf8").trim();
    return value ? path.resolve(value.replace(/^~(?=\/|$)/, HOME)) : null;
  } catch {
    return null;
  }
}

const candidates = [];
let dir = process.cwd();
for (;;) {
  candidates.push([dir, "cwd"]);
  const parent = path.dirname(dir);
  if (parent === dir) break;
  dir = parent;
}
if (process.env.SOCRATE_REPO_PATH) candidates.push([path.resolve(process.env.SOCRATE_REPO_PATH), "SOCRATE_REPO_PATH"]);
const sibling = readPointer(path.join(SKILL_DIR, ".socrate-repo-path"));
if (sibling) candidates.push([sibling, "skill .socrate-repo-path"]);
const homePointer = readPointer(path.join(HOME, ".socrate-repo-path"));
if (homePointer) candidates.push([homePointer, "~/.socrate-repo-path"]);
for (const c of [path.join(HOME, "Projects", "socrate"), path.join(HOME, "projects", "socrate"), path.join(HOME, ".socrate", "repo")]) {
  candidates.push([c, "default location"]);
}

for (const [candidate, source] of candidates) {
  if (isSocrate(candidate)) emit({ ok: true, repoPath: candidate, source, cloned: false });
}

if (process.argv.includes("--no-clone")) {
  emit({ ok: false, error: "Socrate repository not found", checked: candidates.map(([c]) => c) }, 1);
}

let target = path.join(HOME, "Projects", "socrate");
if (fs.existsSync(target)) target = path.join(HOME, ".socrate", "repo");
if (fs.existsSync(target)) {
  emit({ ok: false, error: "Clone targets already exist but are not Socrate checkouts: " + path.join(HOME, "Projects", "socrate") + ", " + target }, 1);
}
fs.mkdirSync(path.dirname(target), { recursive: true });
const clone = spawnSync("git", ["clone", "--quiet", REPO_URL, target], {
  stdio: ["ignore", "inherit", "pipe"],
  encoding: "utf8",
  env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
});
if (clone.status !== 0 || !isSocrate(target)) {
  emit({ ok: false, error: "git clone failed", url: REPO_URL, target, stderr: (clone.stderr || "").slice(0, 800) }, 1);
}
emit({ ok: true, repoPath: target, source: "cloned from " + REPO_URL, cloned: true });
