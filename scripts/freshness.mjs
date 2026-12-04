#!/usr/bin/env node
// Compares what the repo pins with the latest versions, read live from the source:
// Node (nodejs.org), pnpm (npm registry), GitHub Actions (GitHub tags), npm dependencies (pnpm outdated).
// Usage: node scripts/freshness.mjs [--strict]   --strict exits 1 when anything is behind or could not be checked.
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { execSync, spawnSync } from "node:child_process";

const strict = process.argv.includes("--strict");
const rows = [];
const parse = (v) => {
  const m = String(v ?? "").match(/(\d+)(?:\.(\d+))?(?:\.(\d+))?/);
  return m ? m.slice(1).map((x) => Number(x ?? 0)) : null;
};
// "behind" = a newer major, or a newer minor on 0.x (breaking by semver), or any newer version for exact tool pins.
function compare(pinned, latest, exact) {
  const a = parse(pinned), b = parse(latest);
  if (!a || !b) return "?";
  if (a[0] < b[0]) return "MAJOR BEHIND";
  if (a[0] === 0 && b[0] === 0 && a[1] < b[1]) return "MAJOR BEHIND";
  if (exact && (a[1] < b[1] || (a[1] === b[1] && a[2] < b[2]))) return "BEHIND";
  return "ok";
}
const add = (kind, name, pinned, latest, where, exact = false) =>
  rows.push({ kind, name, pinned: pinned ?? "?", latest: latest ?? "unknown", status: latest == null ? "?" : compare(pinned, latest, exact), where });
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
  if (existsSync("infra/docker")) {
    for (const f of readdirSync("infra/docker").filter((f) => f.endsWith("Dockerfile"))) {
      const m = readFileSync(`infra/docker/${f}`, "utf8").match(/FROM node:(\d+)/);
      if (m) add("runtime", "node image", m[1], lts, `infra/docker/${f}`);
    }
  }
} catch (e) { add("runtime", "node", "?", null, String(e.message)); }

// pnpm: packageManager vs npm registry
if (existsSync("package.json")) {
  try {
    const pinned = JSON.parse(readFileSync("package.json", "utf8")).packageManager?.split("@")[1];
    if (pinned) add("tool", "pnpm", pinned, (await json("https://registry.npmjs.org/pnpm/latest")).version, "package.json packageManager");
  } catch (e) { add("tool", "pnpm", "?", null, String(e.message)); }
}

// GitHub Actions: highest vN tag per action (keyed by repo@pin so stale pins in earlier files are never hidden)
const uses = new Map();
for (const dir of [".github/workflows", "scripts/templates/adopt"]) {
  if (!existsSync(dir)) continue;
  for (const f of readdirSync(dir).filter((f) => f.endsWith(".yml") || f.endsWith(".yaml"))) {
    for (const m of readFileSync(`${dir}/${f}`, "utf8").matchAll(/uses:\s*([\w.-]+\/[\w.-]+)(?:\/[\w./-]+)?@(v\d+)/g)) {
      uses.set(`${m[1]}@${m[2]}`, { repo: m[1], pinned: m[2], file: `${dir}/${f}` });
    }
  }
}
await Promise.all([...uses.values()].map(async ({ repo, pinned, file }) => {
  try {
    const refs = await json(`https://api.github.com/repos/${repo}/git/matching-refs/tags/v`, ghHeaders);
    const top = Math.max(...refs.map((r) => Number(r.ref.match(/tags\/v(\d+)/)?.[1] ?? 0)));
    add("action", repo, pinned, `v${top}`, file);
  } catch (e) { add("action", repo, pinned, null, String(e.message)); }
}));

// Pinned tool images in workflows, e.g. rhysd/actionlint:1.7.12 (exact pins: any newer release counts)
if (existsSync(".github/workflows")) {
  for (const f of readdirSync(".github/workflows")) {
    for (const m of readFileSync(`.github/workflows/${f}`, "utf8").matchAll(/rhysd\/actionlint:(\d+\.\d+\.\d+)/g)) {
      try { add("tool", "actionlint", m[1], (await json("https://api.github.com/repos/rhysd/actionlint/releases/latest", ghHeaders)).tag_name, `.github/workflows/${f}`, true); }
      catch (e) { add("tool", "actionlint", m[1], null, String(e.message)); }
    }
  }
}

// npm dependencies: majors only (Dependabot handles minor and patch).
// pnpm outdated exits 0 when all current and 1 when something is outdated. Anything else is an error, not "all current".
const out = spawnSync("pnpm", ["outdated", "-r", "--format", "json"], { encoding: "utf8" });
if (out.error || ![0, 1].includes(out.status) || (out.status === 1 && !out.stdout.trim())) {
  add("npm", "pnpm outdated", "?", null, `failed: ${out.error?.message ?? out.stderr.trim().split("\n").pop() ?? `exit ${out.status}`}`);
} else {
  try {
    for (const [name, d] of Object.entries(JSON.parse(out.stdout.trim() || "{}"))) {
      add("npm", name, d.current, d.latest, (d.dependentPackages ?? []).map((p) => p.name).join(", ") || "root");
    }
  } catch { add("npm", "pnpm outdated", "?", null, "could not parse output"); }
}

rows.sort((a, b) => (a.status === "ok") - (b.status === "ok") || a.kind.localeCompare(b.kind));
console.log("| Kind | Name | Pinned | Latest | Status | Where |\n|---|---|---|---|---|---|");
for (const r of rows) console.log(`| ${r.kind} | ${r.name} | ${r.pinned} | ${r.latest} | ${r.status} | ${r.where} |`);
const behind = rows.filter((r) => r.status.includes("BEHIND")).length;
const unknown = rows.filter((r) => r.status === "?").length;
console.log(`\nfreshness: ${behind} behind, ${unknown} unknown.`);
// Strict mode (nightly) fails on drift and on anything it could not check, so a broken check never looks green.
if (strict && (behind || unknown)) process.exit(1);
