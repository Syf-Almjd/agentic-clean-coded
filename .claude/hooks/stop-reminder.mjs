// Stop: if code changed this session but the handoff wasn't touched, remind once.
import { execSync } from "node:child_process";
import { input, branch, root } from "./lib.mjs";

const data = input();
if (data.stop_hook_active) process.exit(0);
const b = branch();
if (!b || b === "main") process.exit(0);
let changed = [];
try { changed = execSync("git status --porcelain --untracked-files=all", { cwd: root }).toString().split("\n").filter(Boolean).map((l) => l.slice(3)); } catch { process.exit(0); }
const isMeta = (f) => /^(work|reports|docs|\.claude|\.github)\//.test(f) || /^\.[^/]+$/.test(f) || f.endsWith(".md") || f === "ownership.yml";
const code = changed.some((f) => !isMeta(f));
const handoff = changed.some((f) => f.startsWith(`work/handoffs/${b.replaceAll("/", "-")}`));
if (code && !handoff) {
  console.log(JSON.stringify({ decision: "block", reason: "Code changed but the handoff is not updated. Run /handoff, and /lesson if you learned something. Update any AGENTS.md or docs this change affects." }));
}
