#!/usr/bin/env node
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "..");
const SOURCE_DIR = path.join(REPO_ROOT, "skills", "socrate-learning-plan");

const REPO_TARGETS = [
  path.join(REPO_ROOT, ".agents", "skills", "socrate-learning-plan"),
  path.join(REPO_ROOT, ".claude", "skills", "socrate-learning-plan"),
  path.join(REPO_ROOT, ".cursor", "skills", "socrate-learning-plan"),
];

const HOME = os.homedir();
const GLOBAL_TARGETS = [
  path.join(HOME, ".agents", "skills", "socrate-learning-plan"),
  path.join(HOME, ".claude", "skills", "socrate-learning-plan"),
  path.join(HOME, ".cursor", "skills", "socrate-learning-plan"),
];

function listFiles(dir, base = dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === ".socrate-repo-path") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listFiles(full, base));
    else out.push(path.relative(base, full));
  }
  return out.sort();
}

function copySkill(src, dest, writeRepoPointer = false) {
  fs.rmSync(dest, { recursive: true, force: true });
  fs.mkdirSync(dest, { recursive: true });
  for (const rel of listFiles(src)) {
    const from = path.join(src, rel);
    const to = path.join(dest, rel);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.copyFileSync(from, to);
  }
  if (writeRepoPointer) {
    fs.writeFileSync(path.join(dest, ".socrate-repo-path"), REPO_ROOT + "\n", "utf8");
  }
}

function checkTarget(src, dest) {
  const srcFiles = listFiles(src);
  const destFiles = listFiles(dest);
  if (JSON.stringify(srcFiles) !== JSON.stringify(destFiles)) {
    return `File list mismatch in ${dest}`;
  }
  for (const rel of srcFiles) {
    const a = fs.readFileSync(path.join(src, rel));
    const b = fs.readFileSync(path.join(dest, rel));
    if (!a.equals(b)) return `Content drift in ${path.join(dest, rel)}`;
  }
  return null;
}

const args = new Set(process.argv.slice(2));
if (args.has("--check")) {
  const errors = REPO_TARGETS.map((t) => checkTarget(SOURCE_DIR, t)).filter(Boolean);
  if (errors.length > 0) {
    console.error(JSON.stringify({ ok: false, errors }, null, 2));
    process.exit(1);
  }
  console.log(JSON.stringify({ ok: true, checked: REPO_TARGETS.length }));
  process.exit(0);
}

if (args.has("--global")) {
  for (const t of GLOBAL_TARGETS) {
    copySkill(SOURCE_DIR, t, true);
  }
  console.log(JSON.stringify({ ok: true, installedGlobal: GLOBAL_TARGETS, repoPath: REPO_ROOT }, null, 2));
  process.exit(0);
}

for (const t of REPO_TARGETS) {
  copySkill(SOURCE_DIR, t, false);
}
console.log(JSON.stringify({ ok: true, synced: REPO_TARGETS }, null, 2));
