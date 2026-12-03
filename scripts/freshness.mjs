#!/usr/bin/env node
// Compares what the repo pins with the latest versions, read live from the source:
// Node (nodejs.org), pnpm (npm registry), GitHub Actions (GitHub tags), npm dependencies (pnpm outdated).
// Usage: node scripts/freshness.mjs [--strict]   --strict exits 1 when anything is a major version behind.
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { execSync, spawnSync } from "node:child_process";

const strict = process.argv.includes("--strict");
const rows = [];
const add = (kind, name, pinned, latest, where) => {
  const major = (v) => Number(String(v).replace(/^[^\d]*/, "").split(".")[0]);
  const behind = latest != null && major(pinned) < major(latest);
  rows.push({ kind, name, pinned, latest: latest ?? "unknown", status: latest == null ? "?" : behind ? "MAJOR BEHIND" : "ok", where });
};
const json = async (url, headers = {}) => {
  const r = await fetch(url, { headers: { "user-agent": "freshness-check", ...headers }, signal: AbortSignal.timeout(10_000) });
  if (!r.ok) throw new Error(`${url} → ${r.status}`);
  return r.json();
};
const ghToken = process.env.GH_TOKEN ?? process.env.GITHUB_TOKEN ?? (() => { try { return execSync("gh auth token", { stdio: ["ignore", "pipe", "ignore"] }).toString().trim(); } catch { return ""; } })();
const ghHeaders = ghToken ? { authorization: `Bearer ${ghToken}` } : {};

// Node: .node-version and Dockerfiles vs latest LTS
try {
  const lts = (await json("https://nodejs.org/dist/index.json")).find((r) => r.lts).version.slice(1);
  if (existsSync(".node-version")) add("runtime", "node", readFileSync(".node-version", "utf8").trim(), lts, ".node-version");
  for (const f of readdirSync("infra/docker").filter((f) => f.endsWith("Dockerfile"))) {
    const m = readFileSync(`infra/docker/${f}`, "utf8").match(/FROM node:(\d+)/);
    if (m) add("runtime", "node image", m[1], lts, `infra/docker/${f}`);
  }
} catch (e) { add("runtime", "node", "?", null, String(e.message)); }

// pnpm: packageManager vs npm registry
try {
  const pinned = JSON.parse(readFileSync("package.json", "utf8")).packageManager?.split("@")[1];
  add("tool", "pnpm", pinned, (await json("https://registry.npmjs.org/pnpm/latest")).version, "package.json packageManager");
} catch (e) { add("tool", "pnpm", "?", null, String(e.message)); }

// GitHub Actions: highest vN tag per action
const uses = new Map();
for (const f of readdirSync(".github/workflows")) {
  for (const m of readFileSync(`.github/workflows/${f}`, "utf8").matchAll(/uses:\s*([\w.-]+\/[\w.-]+)(?:\/[\w./-]+)?@(v\d+)/g)) {
    uses.set(m[1], { pinned: m[2], file: f });
  }
}
await Promise.all([...uses].map(async ([repo, { pinned, file }]) => {
  try {
    const refs = await json(`https://api.github.com/repos/${repo}/git/matching-refs/tags/v`, ghHeaders);
    const top = Math.max(...refs.map((r) => Number(r.ref.match(/tags\/v(\d+)/)?.[1] ?? 0)));
    add("action", repo, pinned, `v${top}`, `.github/workflows/${file}`);
  } catch (e) { add("action", repo, pinned, null, String(e.message)); }
}));

// npm dependencies: majors only (Dependabot handles minor and patch)
const out = spawnSync("pnpm", ["outdated", "-r", "--format", "json"], { encoding: "utf8" });
try {
  for (const [name, d] of Object.entries(JSON.parse(out.stdout || "{}"))) add("npm", name, d.current, d.latest, (d.dependentPackages ?? []).map((p) => p.name).join(", ") || "root");
} catch { add("npm", "pnpm outdated", "?", null, "could not parse output"); }

rows.sort((a, b) => (a.status === b.status ? a.kind.localeCompare(b.kind) : a.status === "ok" ? 1 : -1));
console.log("| Kind | Name | Pinned | Latest | Status | Where |\n|---|---|---|---|---|---|");
for (const r of rows) console.log(`| ${r.kind} | ${r.name} | ${r.pinned} | ${r.latest} | ${r.status} | ${r.where} |`);
const behind = rows.filter((r) => r.status === "MAJOR BEHIND").length;
console.log(`\nfreshness: ${behind} major version(s) behind, ${rows.filter((r) => r.status === "?").length} unknown.`);
if (strict && behind) process.exit(1);
