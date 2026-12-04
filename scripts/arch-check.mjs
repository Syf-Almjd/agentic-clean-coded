#!/usr/bin/env node
// Enforces the dependency rule, Hard Rule 8 (no console.* in service layers),
// and the simplicity limits in docs/architecture.md.
// Usage: node scripts/arch-check.mjs [root] [--write-baseline] [--changed <baseRef>]
import { readdirSync, readFileSync, writeFileSync, statSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join, relative, resolve, sep } from "node:path";

const args = process.argv.slice(2);
let rootArg = null;
let writeBaseline = false;
let changedBase = null;
for (let i = 0; i < args.length; i++) {
  if (args[i] === "--write-baseline") writeBaseline = true;
  else if (args[i] === "--changed") {
    changedBase = args[++i];
    if (!changedBase || changedBase.startsWith("-")) { console.log("arch-check: --changed needs a base ref, e.g. origin/main"); process.exit(2); }
  }
  else if (!args[i].startsWith("-") && !rootArg) rootArg = args[i];
}
const root = resolve(rootArg ?? process.cwd());

const configPath = join(root, ".agentic.json");
const config = existsSync(configPath) ? JSON.parse(readFileSync(configPath, "utf8")) : {};
const MAX_LINES = Number(config.maxLines) || 300;
const IGNORE = Array.isArray(config.ignore) ? config.ignore : [];

const TEMPLATE_ROOTS = ["services", "apps", "packages"];
const FALLBACK_ROOTS = ["src", "app", "lib", "backend", "frontend", "server", "client", "api"];
const ROOTS = Array.isArray(config.roots) && config.roots.length
  ? config.roots
  : TEMPLATE_ROOTS.some((d) => existsSync(join(root, d)))
    ? TEMPLATE_ROOTS
    : FALLBACK_ROOTS.filter((d) => existsSync(join(root, d)));

const SKIP = new Set([
  "node_modules", "dist", ".next", ".dart_tool", "build", ".turbo",
  "generated", ".git", "coverage", "__pycache__", ".venv", "venv", "vendor",
]);
const isSource = (name) => /\.(ts|tsx|js|jsx|mjs|dart|py|go)$/.test(name) && !name.endsWith(".d.ts");
const isImportChecked = (rel) => /\.(ts|tsx|js|jsx|mjs|dart)$/.test(rel);
const isTest = (f) => /\.(test|spec)\.[cm]?[jt]sx?$|_test\.(dart|go)$|(^|\/)test_[^/]+\.py$|_test\.py$/.test(f);
const isIgnored = (rel) => IGNORE.some((p) => rel === p || rel.startsWith(p.endsWith("/") ? p : `${p}/`));

function* walk(dir) {
  if (!existsSync(dir)) return;
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* walk(p);
    else if (isSource(name)) yield p;
  }
}

function changedFiles(base) {
  const out = new Set();
  const run = (gitArgs) => {
    for (const l of execFileSync("git", gitArgs, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).split("\n")) {
      const t = l.trim();
      if (t) out.add(t.split(sep).join("/"));
    }
  };
  try {
    run(["diff", "--name-only", "--relative", `${base}...HEAD`, "--"]);
    run(["diff", "--name-only", "--relative", "HEAD", "--"]); // uncommitted edits
    run(["ls-files", "--others", "--exclude-standard"]);
  } catch (e) {
    console.log(`arch-check: cannot list changes against "${base}": ${String(e.stderr ?? e.message).trim().split("\n")[0]}`);
    process.exit(2);
  }
  return out;
}

const imports = (src) => [...src.matchAll(/(?:import|export)[^'"]*?from\s+['"]([^'"]+)['"]|import\s+['"]([^'"]+)['"]/g)].map((m) => m[1] ?? m[2]);
const FRAMEWORKS = ["fastify", "pg", "nodemailer", "jose", "@app/service-kit"];

const rules = [
  { name: "domain is pure", where: /^services\/[^/]+\/src\/domain\//,
    bad: (i) => /(^|\/)(application|infrastructure|http)\//.test(i) || FRAMEWORKS.includes(i) || i === "@app/contracts" },
  { name: "application depends only on domain and ports", where: /^services\/[^/]+\/src\/application\//,
    bad: (i) => /(^|\/)(infrastructure|http)\//.test(i) || FRAMEWORKS.includes(i) },
  { name: "web routes stay thin", where: /^apps\/web\/app\//, bad: (i) => i.startsWith("@/lib/"), text: /\bfetch\(/, textLabel: "direct network call" },
  { name: "web views go through their view-model", where: /^apps\/web\/features\/.*\.tsx$/, bad: (i) => i.startsWith("@/lib/"), text: /\bfetch\(/, textLabel: "direct network call" },
  { name: "mobile views go through their view-model", where: /^apps\/mobile\/lib\/features\/.*_view\.dart$/, bad: (i) => i.startsWith("package:http") || i.includes("/data/") },
  { name: "services use service-kit logger, not console", where: /^services\/[^/]+\/src\/(domain|application|infrastructure|http)\//, text: /\bconsole\.(log|info|warn|error|debug)\s*\(/, textLabel: "console.*" },
];

const only = !writeBaseline && changedBase ? changedFiles(changedBase) : null;
const oversized = new Map();
const ruleViolations = new Map();

for (const top of ROOTS) {
  for (const file of walk(join(root, top))) {
    const rel = relative(root, file).split(sep).join("/");
    if (rel.startsWith("apps/web/") && !/^apps\/web\/(app|features|lib)\//.test(rel)) continue;
    if (isTest(rel) || isIgnored(rel)) continue;
    if (only && !only.has(rel)) continue;
    const src = readFileSync(file, "utf8");
    const lines = src.split("\n").length;
    if (lines > MAX_LINES) oversized.set(rel, lines);

    if (isImportChecked(rel)) {
      const service = rel.match(/^services\/([^/]+)\//)?.[1];
      for (const imp of imports(src)) {
        if (service && (/\.\.\/\.\.\/\.\.\/services\//.test(imp) || (/^@app\/(?!contracts|service-kit|config)/.test(imp) && imp !== `@app/${service}`))) {
          const key = `${rel}|cross-service-import|${imp}`;
          ruleViolations.set(key, `${rel}: imports another service (${imp}). Talk through packages/contracts.`);
        }
        for (const r of rules) {
          if (r.bad && r.where.test(rel) && r.bad(imp)) {
            const key = `${rel}|${r.name}|${imp}`;
            ruleViolations.set(key, `${rel}: "${r.name}" broken by import ${imp}`);
          }
        }
      }
      for (const r of rules) {
        if (r.text && r.where.test(rel) && r.text.test(src)) {
          const detail = r.textLabel ?? "pattern";
          const key = `${rel}|${r.name}|${detail}`;
          ruleViolations.set(key, `${rel}: "${r.name}" broken by ${detail}`);
        }
      }
    }
  }
}

const baselinePath = join(root, ".arch-baseline.json");
if (writeBaseline) {
  const lineLimits = Object.fromEntries([...oversized.entries()].sort(([a], [b]) => a.localeCompare(b)));
  const violations = [...ruleViolations.keys()].sort();
  writeFileSync(baselinePath, JSON.stringify({ version: 1, maxLines: MAX_LINES, lineLimits, violations }, null, 2) + "\n");
  console.log(`arch-check: wrote .arch-baseline.json (${Object.keys(lineLimits).length} oversized file(s), ${violations.length} rule violation(s))`);
  process.exit(0);
}

const baseline = existsSync(baselinePath) ? JSON.parse(readFileSync(baselinePath, "utf8")) : null;
const baseLines = baseline?.lineLimits ?? {};
const baseViolations = new Set(baseline?.violations ?? []);
const problems = [];

for (const [rel, lines] of [...oversized.entries()].sort(([a], [b]) => a.localeCompare(b))) {
  if (rel in baseLines) {
    if (lines > baseLines[rel]) {
      problems.push(`${rel}: grew to ${lines} lines (baseline ${baseLines[rel]}, max ${MAX_LINES}). Don't grow grandfathered files.`);
    }
  } else {
    problems.push(`${rel}: ${lines} lines (max ${MAX_LINES}). Split it by responsibility.`);
  }
}
for (const [key, msg] of [...ruleViolations.entries()].sort(([a], [b]) => a.localeCompare(b))) {
  if (!baseViolations.has(key)) problems.push(msg);
}

if (baseline && !only) {
  let fixed = 0;
  for (const rel of Object.keys(baseLines)) if (!oversized.has(rel)) fixed++;
  for (const key of baseViolations) if (!ruleViolations.has(key)) fixed++;
  if (fixed > 0) console.log(`HINT  ${fixed} grandfathered item(s) fixed. Run: node scripts/arch-check.mjs --write-baseline`);
}

if (problems.length) {
  console.log(problems.map((p) => `ARCH  ${p}`).join("\n"));
  console.log(`\narch-check: ${problems.length} problem(s). See docs/architecture.md.`);
  process.exit(1);
}
console.log("arch-check: ok");
