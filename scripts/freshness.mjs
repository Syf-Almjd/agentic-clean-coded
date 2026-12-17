#!/usr/bin/env node
// Compares what the repo pins with the latest versions, read live from the source:
// Node (nodejs.org), GitHub Actions (GitHub tags), actionlint and Spec Kit (GitHub releases), bundled third-party
// Markdown (tools/sources.json) and the optional tools in tools/catalog.json (npm, PyPI, GitHub).
// Usage: node scripts/freshness.mjs [--strict]   --strict exits 1 when anything is behind or could not be checked.
// Optional tools are informational: we never install them, so they never fail --strict.
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";
import { behind as behindUpstream, readSources } from "./vendor.mjs";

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

// Node: .node-version vs latest LTS
try {
  const lts = (await json("https://nodejs.org/dist/index.json")).find((r) => r.lts).version.slice(1);
  if (existsSync(".node-version")) add("runtime", "node", readFileSync(".node-version", "utf8").trim(), lts, ".node-version");
} catch (e) { add("runtime", "node", "?", null, String(e.message)); }


// GitHub Actions: highest vN tag per action (keyed by repo@pin so stale pins in earlier files are never hidden)
const uses = new Map();
for (const dir of [".github/workflows"]) {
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

// Pinned actionlint release archives in workflows (exact pins: any newer release counts)
if (existsSync(".github/workflows")) {
  for (const f of readdirSync(".github/workflows")) {
    for (const m of readFileSync(`.github/workflows/${f}`, "utf8").matchAll(/actionlint_(\d+\.\d+\.\d+)_linux_amd64\.tar\.gz/g)) {
      try { add("tool", "actionlint", m[1], (await json("https://api.github.com/repos/rhysd/actionlint/releases/latest", ghHeaders)).tag_name, `.github/workflows/${f}`, true); }
      catch (e) { add("tool", "actionlint", m[1], null, String(e.message)); }
    }
  }
}

// Spec Kit: the bundled files and the CLI that CI checks them against (exact pins, a missing pin counts as unknown)
for (const [name, file, pattern] of [
  ["spec-kit bundle", "speckit/codex/specify/init-options.json", /"speckit_version": "(\d+\.\d+\.\d+)"/],
  ["spec-kit CI", ".github/workflows/ci.yml", /spec-kit\.git@v(\d+\.\d+\.\d+)/],
]) {
  let pinned;
  try {
    pinned = readFileSync(file, "utf8").match(pattern)?.[1];
    add("tool", name, pinned, (await json("https://api.github.com/repos/github/spec-kit/releases/latest", ghHeaders)).tag_name, file, true);
  } catch (e) { add("tool", name, pinned, null, String(e.message)); }
}

// Bundled Markdown: behind only when a file we ship changed upstream, not on every new commit
try {
  await Promise.all(Object.entries(readSources()).map(async ([name, source]) => {
    const pinned = source.commit.slice(0, 7);
    const row = { kind: "bundled", name, pinned, latest: "unknown", status: "?" };
    try {
      const { latest, files } = await behindUpstream(source);
      rows.push({ ...row, latest: latest.slice(0, 7), status: files.length ? "BEHIND" : "ok", where: files.join(", ") || "tools/sources.json" });
    } catch (e) { rows.push({ ...row, where: String(e.message) }); }
  }));
} catch (e) { add("bundled", "tools/sources.json", "?", null, String(e.message)); }

// Optional tools: informational. "github:main" pins a commit, so any newer commit is worth a look.
const latestTool = async ({ package: pkg, repo }) => {
  const [registry, name] = pkg.split(/:(.*)/);
  if (registry === "npm") return (await json(`https://registry.npmjs.org/${name}/latest`)).version;
  if (registry === "pypi") return (await json(`https://pypi.org/pypi/${name}/json`)).info.version;
  const api = `https://api.github.com/repos/${new URL(repo).pathname.slice(1)}`;
  return name === "main" ? (await json(`${api}/commits/main`, ghHeaders)).sha : (await json(`${api}/releases/latest`, ghHeaders)).tag_name;
};
const tools = Object.values(JSON.parse(readFileSync("tools/catalog.json", "utf8"))).flatMap((category) => Object.entries(category));
await Promise.all(tools.map(async ([name, tool]) => {
  const short = (v) => (/^[0-9a-f]{40}$/.test(v) ? v.slice(0, 7) : v.replace(/^v/, ""));
  const row = { kind: "optional", name, pinned: short(tool.version), latest: "unknown", status: "?", info: true };
  try {
    const latest = short(await latestTool(tool));
    rows.push({ ...row, latest, status: latest === row.pinned ? "ok" : "newer available", where: "tools/catalog.json" });
  } catch (e) { rows.push({ ...row, where: String(e.message) }); }
}));

rows.sort((a, b) => (a.status === "ok") - (b.status === "ok") || a.kind.localeCompare(b.kind));
console.log("| Kind | Name | Pinned | Latest | Status | Where |\n|---|---|---|---|---|---|");
for (const r of rows) console.log(`| ${r.kind} | ${r.name} | ${r.pinned} | ${r.latest} | ${r.status} | ${r.where} |`);
const required = rows.filter((r) => !r.info);
const behind = required.filter((r) => r.status.includes("BEHIND")).length;
const unknown = required.filter((r) => r.status === "?").length;
console.log(`\nfreshness: ${behind} behind, ${unknown} unknown.`);
// Strict mode (nightly) fails on drift and on anything it could not check, so a broken check never looks green.
if (strict && (behind || unknown)) process.exit(1);
