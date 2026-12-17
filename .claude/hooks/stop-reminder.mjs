// Stop: if code changed but the handoff is missing or older than that change, remind once.
import { execSync } from "node:child_process";
import { lstatSync } from "node:fs";
import { dirname, join } from "node:path";
import { input, branch, root } from "./lib.mjs";

const data = input();
if (data.stop_hook_active) process.exit(0);
const b = branch();
if (!b || b === "main") process.exit(0);
let changed = [];
try {
  const out = execSync("git status --porcelain -z --untracked-files=all", { cwd: root }).toString().split("\0").filter(Boolean);
  for (let i = 0; i < out.length; i++) {
    changed.push(out[i].slice(3));
    if (/[RC]/.test(out[i].slice(0, 2))) changed.push(out[++i]); // -z puts the old path in its own field
  }
} catch { process.exit(0); }
const isMeta = (f) => /^(work|reports|docs|\.claude|\.github)\//.test(f) || /^\.[^/]+$/.test(f) || f.endsWith(".md") || f === "ownership.yml";
const code = changed.filter((f) => !isMeta(f));
const mtime = (p) => { try { return lstatSync(p).mtimeMs; } catch { return null; } };
// A deleted path has no mtime; the deletion updated its closest surviving folder.
const changedAt = (p) => mtime(p) ?? changedAt(dirname(p));
// The handoff is ignored by Git, so compare file times instead of looking for it in `git status`.
const handoff = mtime(join(root, "work/handoffs", `${b.replaceAll("/", "-")}.md`));
if (code.length && (handoff === null || code.some((f) => changedAt(join(root, f)) > handoff))) {
  console.log(JSON.stringify({ decision: "block", reason: "Code changed but the handoff is not updated. Run /handoff, and /lesson if you learned something. Update any AGENTS.md or docs this change affects." }));
}
