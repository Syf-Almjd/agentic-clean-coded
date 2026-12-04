import { readFileSync, readdirSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";
import { join, relative, resolve, sep } from "node:path";

export const root = process.env.CLAUDE_PROJECT_DIR || process.cwd();
export const input = () => { try { return JSON.parse(readFileSync(0, "utf8")); } catch { return {}; } };
export const block = (msg) => { process.stderr.write(msg + "\n"); process.exit(2); };
export const branch = () => { try { return execSync("git branch --show-current", { cwd: root }).toString().trim(); } catch { return ""; } };

// Minimal parser for ownership.yml's fixed shape: `key: [a/, b/]`.
export function ownership() {
  const file = join(root, "ownership.yml");
  if (!existsSync(file)) return { shared: [], lanes: {} };
  const text = readFileSync(file, "utf8");
  const list = (s) => s.split(",").map((x) => x.trim()).filter(Boolean);
  const shared = list(text.match(/^shared:\s*\[(.*)\]/m)?.[1] ?? "");
  const lanes = {};
  for (const m of text.matchAll(/^\s{2}([\w-]+):\s*\[(.*)\]/gm)) lanes[m[1]] = list(m[2]);
  return { shared, lanes };
}

// Claims in work/claims/ whose Branch matches the current branch.
export function claimsForBranch(b) {
  const dir = join(root, "work/claims");
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => f.endsWith(".md") && !f.startsWith("_")).map((f) => {
    const t = readFileSync(join(dir, f), "utf8");
    return { file: f, text: t, lane: t.match(/^Lane:\s*(\S+)/m)?.[1], branch: t.match(/Branch:\s*(\S+)/)?.[1] };
  }).filter((c) => c.branch === b);
}

export const rel = (p) => relative(root, resolve(root, p)).split(sep).join("/");
